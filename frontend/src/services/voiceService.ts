import { SupportedLanguage } from '../types';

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

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapLanguageToLocale(language: SupportedLanguage): string {
  if (language === 'hi-IN') return 'hi-IN';
  if (language === 'hinglish') return 'hi-IN';
  return 'en-IN';
}

class VoiceService {
  private currentLanguage: SupportedLanguage = 'hi-IN';
  private recognition: SpeechRecognitionInstance | null = null;
  private status: RecognitionStatus = 'idle';
  private isSpeaking = false;
  private callbacks: VoiceCallbacks = {};
  private availableVoices: SpeechSynthesisVoice[] = [];
  private voiceWarning: string | null = null;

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
    if (!getSpeechRecognitionCtor()) {
      return 'unsupported';
    }
    return this.status;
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

  public startListening(language?: SupportedLanguage): boolean {
    const langToUse = language || this.currentLanguage;
    this.currentLanguage = langToUse;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.status = 'unsupported';
      this.callbacks.onStatusChange?.(
        'unsupported',
        'Voice recognition is not supported on this browser. Please type or use Chrome on Android/Desktop.'
      );
      return false;
    }

    this.cancelSpeech();
    this.stopListening();

    try {
      const recognition = new Ctor();
      recognition.lang = mapLanguageToLocale(langToUse);
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        this.status = 'listening';
        this.callbacks.onStatusChange?.('listening');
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
        this.callbacks.onTranscript?.(transcript.trim(), isFinal);
      };

      recognition.onerror = (event: { error: string }) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          this.status = 'permission-denied';
          this.callbacks.onStatusChange?.(
            'permission-denied',
            'Microphone permission was denied. Please allow microphone access in your browser settings and tap Retry.'
          );
        } else if (event.error === 'no-speech') {
          this.status = 'error';
          this.callbacks.onStatusChange?.(
            'error',
            'No speech detected. Please tap the microphone and speak clearly.'
          );
        } else {
          this.status = 'error';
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
      };

      this.recognition = recognition;
      recognition.start();
      return true;
    } catch {
      this.status = 'error';
      this.callbacks.onStatusChange?.(
        'error',
        'Could not start microphone. Please check permissions and retry.'
      );
      return false;
    }
  }

  public stopListening() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      this.recognition = null;
    }
    if (this.status === 'listening') {
      this.status = 'idle';
      this.callbacks.onStatusChange?.('idle');
    }
  }

  public speak(text: string, language?: SupportedLanguage): void {
    if (!text.trim() || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    const langToUse = language || this.currentLanguage;
    this.cancelSpeech();

    const utterance = new SpeechSynthesisUtterance(text);
    const targetLocale = mapLanguageToLocale(langToUse);
    utterance.lang = targetLocale;
    utterance.rate = 0.92; // Calm, clear pace for older users
    utterance.pitch = 1.0;

    if (this.availableVoices.length === 0) {
      this.loadVoices();
    }

    const preferredVoice =
      this.availableVoices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
      this.availableVoices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.split('-')[0])) ||
      this.availableVoices.find((v) => v.lang.toLowerCase().includes('en-in'));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
      this.voiceWarning = null;
    } else if (this.availableVoices.length > 0 && langToUse === 'hi-IN') {
      this.voiceWarning = 'Hindi voice is not installed on this device; using available system voice.';
    }

    utterance.onstart = () => {
      this.isSpeaking = true;
      this.callbacks.onSpeakingChange?.(true);
    };
    utterance.onend = () => {
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
    };
    utterance.onerror = () => {
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
    };

    window.speechSynthesis.speak(utterance);
  }

  public cancelSpeech() {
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
