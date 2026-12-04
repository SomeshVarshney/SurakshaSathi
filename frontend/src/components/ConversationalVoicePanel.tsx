import {
  Hand,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Volume2,
} from 'lucide-react';
import { ConversationState, SupportedLanguage } from '../types';

interface ConversationalVoicePanelProps {
  state: ConversationState;
  isActive: boolean;
  isMuted: boolean;
  liveTranscript: string;
  aiMessage: string;
  detectedLanguage?: SupportedLanguage;
  voiceWarning?: string | null;
  errorMessage?: string | null;
  onStart: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
}

const STATE_LABELS: Record<ConversationState, { label: string; color: string }> = {
  ready: { label: 'Ready to talk', color: 'bg-slate-100 text-slate-800 border-slate-300' },
  listening: { label: 'Listening...', color: 'bg-emerald-100 text-emerald-900 border-emerald-400' },
  processing: { label: 'Processing speech...', color: 'bg-blue-100 text-blue-900 border-blue-400' },
  thinking: { label: 'Thinking...', color: 'bg-amber-100 text-amber-900 border-amber-400' },
  speaking: { label: 'Speaking...', color: 'bg-[#eef3fd] text-[#1d5ce6] border-[#1d5ce6]' },
  interrupted: { label: 'Interrupted — Listening...', color: 'bg-amber-100 text-amber-900 border-amber-400' },
  error: { label: 'Error', color: 'bg-red-100 text-red-900 border-red-400' },
};

export function ConversationalVoicePanel({
  state,
  isActive,
  isMuted,
  liveTranscript,
  aiMessage,
  detectedLanguage,
  voiceWarning,
  errorMessage,
  onStart,
  onEnd,
  onToggleMute,
  onInterrupt,
}: ConversationalVoicePanelProps) {
  const badge = STATE_LABELS[state];

  return (
    <div className="soft-card rounded-3xl p-5 sm:p-6 border border-blue-100 space-y-5">
      {/* Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          role="status"
          className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-extrabold border ${badge.color}`}
        >
          {(state === 'processing' || state === 'thinking') && (
            <Loader2 className="w-4 h-4 animate-spin" />
          )}
          {state === 'listening' && (
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-ping" />
          )}
          {state === 'speaking' && <Volume2 className="w-4 h-4" />}
          <span>{badge.label}</span>
        </span>

        {detectedLanguage && (
          <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
            Detected:{' '}
            {detectedLanguage === 'hi-IN'
              ? 'Hindi (Swara)'
              : detectedLanguage === 'hinglish'
                ? 'Hinglish (Swara)'
                : 'English (Neerja)'}
          </span>
        )}
      </div>

      {/* Subtle Waveform / Listening Indicator */}
      {isActive && state === 'listening' && !isMuted && (
        <div className="flex items-center justify-center gap-1.5 h-10 bg-emerald-50/70 rounded-2xl border border-emerald-200">
          {[14, 24, 32, 20, 28, 16, 24].map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}px`, animationDelay: `${i * 90}ms` }}
              className="w-1.5 rounded-full bg-emerald-600 animate-pulse"
            />
          ))}
          <span className="ml-3 text-sm font-bold text-emerald-900">
            Speak naturally — I’ll respond when you pause
          </span>
        </div>
      )}

      {/* Live Transcript Preview */}
      {liveTranscript && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
            You said
          </span>
          <p className="text-lg font-semibold text-slate-900">{liveTranscript}</p>
        </div>
      )}

      {/* AI Spoken Response Display */}
      {aiMessage && (
        <div className="bg-[#eef3fd] border border-blue-200 rounded-2xl p-4">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#1d5ce6] block mb-1">
            SurakshaSathi
          </span>
          <p className="text-lg sm:text-xl font-bold text-slate-900 leading-relaxed">{aiMessage}</p>
        </div>
      )}

      {voiceWarning && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl p-3 text-sm font-semibold">
          {voiceWarning}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-300 text-red-900 rounded-xl p-3 text-base font-semibold" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Primary Controls */}
      {!isActive ? (
        <button
          type="button"
          onClick={onStart}
          className="min-h-[64px] w-full rounded-full bg-[#1d5ce6] hover:bg-[#174bc0] text-white font-extrabold text-xl px-6 py-4 shadow-lg shadow-blue-600/20 flex items-center justify-center gap-3 transition-all"
        >
          <PhoneCall className="w-7 h-7" />
          <span>Start Conversation</span>
        </button>
      ) : (
        <div className="flex flex-wrap gap-3">
          {state === 'speaking' && (
            <button
              type="button"
              onClick={onInterrupt}
              className="min-h-[54px] flex-1 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-lg px-5 py-3 flex items-center justify-center gap-2 shadow"
            >
              <Hand className="w-5 h-5" />
              <span>Interrupt & Speak</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className={`min-h-[54px] flex-1 rounded-2xl font-bold text-lg px-5 py-3 flex items-center justify-center gap-2 border-2 ${
              isMuted
                ? 'bg-amber-100 border-amber-400 text-amber-950'
                : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={onEnd}
            className="min-h-[54px] flex-1 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-lg px-5 py-3 flex items-center justify-center gap-2 shadow"
          >
            <PhoneOff className="w-5 h-5" />
            <span>End Conversation</span>
          </button>
        </div>
      )}
    </div>
  );
}
