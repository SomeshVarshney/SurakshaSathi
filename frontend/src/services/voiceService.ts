import { ConversationState, SupportedLanguage } from '../types';
import { apiService } from './apiService';

export type RecognitionStatus =
  | 'idle'
  | 'listening'
  | 'unsupported'
  | 'permission-denied'
  | 'error';

export interface VoiceCallbacks {
  onTranscript?: (text: string, isFinal: boolean) => void;
  onStatusChange?: (status: RecognitionStatus, errorMessage?: string) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onConversationStateChange?: (state: ConversationState, detail?: string) => void;
  onUtteranceComplete?: (finalTranscript: string) => void;
}

export interface ConversationConfig {
  silenceThresholdMs?: number;
  minSpeechMs?: number;
  maxUtteranceMs?: number;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

const FEMALE_VOICE_HINTS = [
  'swara',
  'neerja',
  'heera',
  'kalpana',
  'lekha',
  'zira',
  'samantha',
  'aria',
  'jenny',
  'female',
  'woman',
  'google हिन्दी',
];

const MALE_VOICE_HINTS = ['madhur', 'prabhat', 'ravi', 'hemant', 'david', 'mark', 'male'];

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapLanguageToLocale(language: SupportedLanguage): string {
  if (language === 'hi-IN' || language === 'hinglish') return 'hi-IN';
  return 'en-IN';
}

function isFemaleVoice(voice: SpeechSynthesisVoice): boolean {
  const name = voice.name.toLowerCase();
  if (MALE_VOICE_HINTS.some((m) => name.includes(m))) return false;
  return FEMALE_VOICE_HINTS.some((f) => name.includes(f));
}

class VoiceService {
  private currentLanguage: SupportedLanguage = 'hi-IN';
  private recognition: SpeechRecognitionInstance | null = null;
  private status: RecognitionStatus = 'idle';
  private conversationState: ConversationState = 'ready';
  private isSpeaking = false;
  private callbacks: VoiceCallbacks = {};
  private availableVoices: SpeechSynthesisVoice[] = [];
  private voiceWarning: string | null = null;

  // Audio playback state (Edge TTS <audio> + fallback)
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private speakRequestId = 0;

  // Hands-free conversation turn state
  private conversationActive = false;
  private isMuted = false;
  private silenceTimer: number | null = null;
  private maxUtteranceTimer: number | null = null;
  private speechStartTime = 0;
  private latestTranscriptBuffer = '';
  private lastSubmittedTranscript = '';
  private lastSubmittedAt = 0;

  private config: Required<ConversationConfig> = {
    silenceThresholdMs: 1000,
    minSpeechMs: 350,
    maxUtteranceMs: 25000,
  };

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.loadVoices();
      };
    }
  }

  private loadVoices() {
    if (!('speechSynthesis' in window)) return;
    this.availableVoices = window.speechSynthesis.getVoices();
  }

  public configure(cfg: ConversationConfig) {
    this.config = { ...this.config, ...cfg };
  }

  public setCallbacks(callbacks: VoiceCallbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public setLanguage(language: SupportedLanguage) {
    this.currentLanguage = language;
    this.voiceWarning = null;
  }

  public getLanguage(): SupportedLanguage {
    return this.currentLanguage;
  }

  public getRecognitionStatus(): RecognitionStatus {
    if (!getSpeechRecognitionCtor()) return 'unsupported';
    return this.status;
  }

  public getConversationState(): ConversationState {
    return this.conversationState;
  }

  public getIsSpeaking(): boolean {
    return this.isSpeaking;
  }

  public getVoiceWarning(): string | null {
    return this.voiceWarning;
  }

  public isRecognitionSupported(): boolean {
    return Boolean(getSpeechRecognitionCtor());
  }

  private setConvState(state: ConversationState, detail?: string) {
    this.conversationState = state;
    this.callbacks.onConversationStateChange?.(state, detail);
  }

  private clearTurnTimers() {
    if (this.silenceTimer !== null) {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.maxUtteranceTimer !== null) {
      window.clearTimeout(this.maxUtteranceTimer);
      this.maxUtteranceTimer = null;
    }
  }

  public startConversation(language?: SupportedLanguage): boolean {
    if (language) this.currentLanguage = language;
    this.conversationActive = true;
    this.isMuted = false;
    return this.startListening(this.currentLanguage, true);
  }

  public endConversation() {
    this.conversationActive = false;
    this.isMuted = false;
    this.clearTurnTimers();
    this.stopListening();
    this.cancelSpeech();
    this.setConvState('ready');
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      this.clearTurnTimers();
      this.stopListening();
      if (this.conversationActive) {
        this.setConvState('ready', 'Microphone muted');
      }
    } else if (this.conversationActive && !this.isSpeaking) {
      this.startListening(this.currentLanguage, true);
    }
  }

  public interruptAndListen() {
    if (!this.conversationActive) {
      this.startConversation(this.currentLanguage);
      return;
    }
    this.cancelSpeech();
    this.setConvState('interrupted');
    window.setTimeout(() => {
      if (this.conversationActive && !this.isMuted) {
        this.startListening(this.currentLanguage, true);
      }
    }, 150);
  }

  private finalizeUtteranceIfValid() {
    this.clearTurnTimers();
    const text = this.latestTranscriptBuffer.trim();
    this.latestTranscriptBuffer = '';

    const speechDuration = this.speechStartTime > 0 ? Date.now() - this.speechStartTime : 0;
    this.speechStartTime = 0;

    if (!text || text.length < 2 || speechDuration < this.config.minSpeechMs) {
      // Too short / background noise -> quietly resume listening if in active conversation
      if (this.conversationActive && !this.isMuted && !this.isSpeaking) {
        this.startListening(this.currentLanguage, true);
      }
      return;
    }

    // Duplicate suppression within 3 seconds
    const now = Date.now();
    if (text === this.lastSubmittedTranscript && now - this.lastSubmittedAt < 3000) {
      return;
    }
    this.lastSubmittedTranscript = text;
    this.lastSubmittedAt = now;

    this.stopListening();
    this.setConvState('processing');
    this.callbacks.onUtteranceComplete?.(text);
  }

  public startListening(language?: SupportedLanguage, conversationalMode = false): boolean {
    const langToUse = language || this.currentLanguage;
    this.currentLanguage = langToUse;
    if (conversationalMode) {
      this.conversationActive = true;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.status = 'unsupported';
      this.setConvState('error', 'Speech recognition not supported in this browser.');
      this.callbacks.onStatusChange?.(
        'unsupported',
        'Voice recognition is not supported on this browser. Please use the Record Audio fallback or type below.'
      );
      return false;
    }

    this.cancelSpeech();
    this.stopListening();
    this.clearTurnTimers();
    this.latestTranscriptBuffer = '';
    this.speechStartTime = 0;

    try {
      const recognition = new Ctor();
      recognition.lang = mapLanguageToLocale(langToUse);
      recognition.interimResults = true;
      recognition.continuous = conversationalMode;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        this.status = 'listening';
        this.setConvState('listening');
        this.callbacks.onStatusChange?.('listening');

        if (conversationalMode) {
          this.maxUtteranceTimer = window.setTimeout(() => {
            if (this.latestTranscriptBuffer.trim()) {
              this.finalizeUtteranceIfValid();
            }
          }, this.config.maxUtteranceMs);
        }
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let transcript = '';
        let isFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            isFinal = true;
          }
        }
        const cleaned = transcript.trim();
        if (!cleaned) return;

        if (this.speechStartTime === 0) {
          this.speechStartTime = Date.now();
        }
        this.latestTranscriptBuffer = cleaned;
        this.callbacks.onTranscript?.(cleaned, isFinal);

        if (conversationalMode) {
          if (this.silenceTimer !== null) {
            window.clearTimeout(this.silenceTimer);
          }
          const delay = isFinal ? Math.min(this.config.silenceThresholdMs, 850) : this.config.silenceThresholdMs;
          this.silenceTimer = window.setTimeout(() => {
            this.finalizeUtteranceIfValid();
          }, delay);
        }
      };

      recognition.onerror = (event: { error: string }) => {
        this.clearTurnTimers();
        if (event.error === 'aborted') return;

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          this.status = 'permission-denied';
          this.conversationActive = false;
          this.setConvState('error', 'Microphone permission denied.');
          this.callbacks.onStatusChange?.(
            'permission-denied',
            'Microphone permission was denied. Please allow microphone access in browser settings and retry.'
          );
        } else if (event.error === 'no-speech') {
          if (this.conversationActive && !this.isMuted && !this.isSpeaking) {
            // In hands-free mode, silently restart listening on no-speech timeout
            this.status = 'idle';
            window.setTimeout(() => {
              if (this.conversationActive && !this.isMuted && !this.isSpeaking) {
                this.startListening(this.currentLanguage, true);
              }
            }, 250);
          } else {
            this.status = 'error';
            this.setConvState('error', 'No speech detected.');
            this.callbacks.onStatusChange?.(
              'error',
              'No speech detected. Please tap the microphone and speak clearly.'
            );
          }
        } else if (event.error === 'audio-capture') {
          this.status = 'error';
          this.conversationActive = false;
          this.setConvState('error', 'Microphone disconnected or unavailable.');
          this.callbacks.onStatusChange?.(
            'error',
            'Microphone disconnected or unavailable. Please check your device microphone.'
          );
        } else {
          this.status = 'error';
          this.setConvState('error', `Voice error: ${event.error}`);
          this.callbacks.onStatusChange?.(
            'error',
            `Voice input error (${event.error}). Please tap Retry or type your message.`
          );
        }
      };

      recognition.onend = () => {
        if (this.status === 'listening') {
          this.status = 'idle';
          this.callbacks.onStatusChange?.('idle');
        }
        // Auto-restart if still in active listening conversation and nothing was submitted
        if (
          conversationalMode &&
          this.conversationActive &&
          !this.isMuted &&
          !this.isSpeaking &&
          this.conversationState === 'listening'
        ) {
          if (this.latestTranscriptBuffer.trim().length >= 2) {
            this.finalizeUtteranceIfValid();
          } else {
            window.setTimeout(() => {
              if (
                this.conversationActive &&
                !this.isMuted &&
                !this.isSpeaking &&
                this.conversationState === 'listening'
              ) {
                this.startListening(this.currentLanguage, true);
              }
            }, 250);
          }
        }
      };

      this.recognition = recognition;
      recognition.start();
      return true;
    } catch {
      this.status = 'error';
      this.setConvState('error', 'Could not start microphone.');
      this.callbacks.onStatusChange?.(
        'error',
        'Could not start microphone. Please check permissions and retry.'
      );
      return false;
    }
  }

  public stopListening() {
    this.clearTurnTimers();
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore abort errors if already ended
      }
      this.recognition = null;
    }
    if (this.status === 'listening') {
      this.status = 'idle';
      this.callbacks.onStatusChange?.('idle');
    }
  }

  public async speak(
    text: string,
    language?: SupportedLanguage,
    options?: { onEnded?: () => void; autoResumeListening?: boolean }
  ): Promise<void> {
    if (!text.trim() || typeof window === 'undefined') {
      options?.onEnded?.();
      return;
    }

    const langToUse = language || this.currentLanguage;
    this.cancelSpeech();
    const requestId = ++this.speakRequestId;

    const handleSpeechDone = () => {
      if (requestId !== this.speakRequestId) return;
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
      options?.onEnded?.();

      const shouldResume =
        options?.autoResumeListening !== undefined
          ? options.autoResumeListening
          : this.conversationActive;

      if (shouldResume && this.conversationActive && !this.isMuted) {
        window.setTimeout(() => {
          if (this.conversationActive && !this.isMuted && !this.isSpeaking) {
            this.startListening(this.currentLanguage, true);
          }
        }, 300);
      } else if (!this.conversationActive) {
        this.setConvState('ready');
      }
    };

    // 1. Try Edge TTS (hi-IN-SwaraNeural / en-IN-NeerjaNeural) first
    const audioUrl = await apiService.synthesizeEdgeTts(text, langToUse);
    if (requestId !== this.speakRequestId) {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      return;
    }

    if (audioUrl) {
      this.voiceWarning = null;
      const audio = new Audio(audioUrl);
      this.currentAudio = audio;
      this.currentAudioUrl = audioUrl;

      audio.onplay = () => {
        if (requestId !== this.speakRequestId) return;
        this.isSpeaking = true;
        this.setConvState('speaking');
        this.callbacks.onSpeakingChange?.(true);
      };
      audio.onended = () => {
        if (this.currentAudioUrl) {
          URL.revokeObjectURL(this.currentAudioUrl);
          this.currentAudioUrl = null;
        }
        this.currentAudio = null;
        handleSpeechDone();
      };
      audio.onerror = () => {
        if (this.currentAudioUrl) {
          URL.revokeObjectURL(this.currentAudioUrl);
          this.currentAudioUrl = null;
        }
        this.currentAudio = null;
        this.speakWithBrowserFemaleFallback(text, langToUse, requestId, handleSpeechDone);
      };

      try {
        await audio.play();
        return;
      } catch {
        // Browser blocked autoplay or audio play failed -> fallback
        this.speakWithBrowserFemaleFallback(text, langToUse, requestId, handleSpeechDone);
        return;
      }
    }

    // 2. Fallback to browser SpeechSynthesis with female voice
    this.speakWithBrowserFemaleFallback(text, langToUse, requestId, handleSpeechDone);
  }

  private speakWithBrowserFemaleFallback(
    text: string,
    langToUse: SupportedLanguage,
    requestId: number,
    onDone: () => void
  ) {
    if (requestId !== this.speakRequestId) return;
    if (!('speechSynthesis' in window)) {
      this.voiceWarning = 'Audio playback is unavailable on this browser; please read the response.';
      onDone();
      return;
    }

    if (this.availableVoices.length === 0) {
      this.loadVoices();
    }

    const targetLocale = mapLanguageToLocale(langToUse);
    const langPrefix = targetLocale.split('-')[0];
    const femaleVoices = this.availableVoices.filter(isFemaleVoice);

    const preferredVoice =
      femaleVoices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
      femaleVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
      femaleVoices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
      femaleVoices[0];

    if (!preferredVoice) {
      // Do not fall back to male voices; keep text visible and warn
      this.voiceWarning = 'Female voice audio is unavailable on this device; please read the response above.';
      onDone();
      return;
    }

    this.voiceWarning = null;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = preferredVoice;
    utterance.lang = targetLocale;
    utterance.rate = 0.94;
    utterance.pitch = 1.02;

    utterance.onstart = () => {
      if (requestId !== this.speakRequestId) return;
      this.isSpeaking = true;
      this.setConvState('speaking');
      this.callbacks.onSpeakingChange?.(true);
    };
    utterance.onend = onDone;
    utterance.onerror = onDone;

    window.speechSynthesis.speak(utterance);
  }

  public cancelSpeech() {
    this.speakRequestId++;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.currentAudio = null;
    }
    if (this.currentAudioUrl) {
      URL.revokeObjectURL(this.currentAudioUrl);
      this.currentAudioUrl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.isSpeaking) {
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
    }
  }
}

export const voiceService = new VoiceService();
