import { Mic, MicOff, RotateCcw, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { RecognitionStatus, voiceService } from '../services/voiceService';

interface VoiceButtonProps {
  onTranscript: (text: string, isFinal: boolean) => void;
  disabled?: boolean;
  label?: string;
}

export function VoiceButton({ onTranscript, disabled = false, label }: VoiceButtonProps) {
  const { language } = useLanguage();
  const [status, setStatus] = useState<RecognitionStatus>(voiceService.getRecognitionStatus());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(voiceService.getIsSpeaking());

  useEffect(() => {
    voiceService.setCallbacks({
      onTranscript: (text, isFinal) => {
        onTranscript(text, isFinal);
      },
      onStatusChange: (nextStatus, msg) => {
        setStatus(nextStatus);
        setErrorMsg(msg || null);
      },
      onSpeakingChange: (speaking) => {
        setIsSpeaking(speaking);
      },
    });
  }, [onTranscript]);

  const isListening = status === 'listening';

  const handleToggle = () => {
    if (disabled) return;
    setErrorMsg(null);
    if (isListening) {
      voiceService.stopListening();
    } else {
      voiceService.startListening(language);
    }
  };

  const defaultLabel =
    language === 'hi-IN'
      ? isListening
        ? 'Sun raha hoon... (Rokne ke liye dabayein)'
        : 'Bolne ke liye yahan dabayein'
      : language === 'hinglish'
        ? isListening
          ? 'Sun raha hoon... (Stop karne ke liye tap karein)'
          : 'Bolne ke liye Mic dabayein'
        : isListening
          ? 'Listening... (Tap to stop)'
          : 'Tap to Speak';

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <button
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        aria-pressed={isListening}
        className={`w-full max-w-sm min-h-[84px] rounded-2xl px-6 py-4 flex items-center justify-center gap-4 text-xl font-bold shadow-lg transition-all ${
          isListening
            ? 'bg-red-600 text-white ring-4 ring-red-200'
            : 'bg-navy-800 text-white hover:bg-navy-900'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {isListening ? <MicOff className="w-9 h-9 shrink-0" /> : <Mic className="w-9 h-9 shrink-0" />}
        <span>{label || defaultLabel}</span>
      </button>

      {isListening && (
        <div className="flex items-center gap-2 text-red-700 font-semibold text-lg" role="status">
          <span className="inline-block w-3 h-3 rounded-full bg-red-600 animate-pulse" />
          <span>
            {language === 'en-IN' ? 'Microphone is listening...' : 'Microphone sun raha hai...'}
          </span>
        </div>
      )}

      {isSpeaking && (
        <div className="flex items-center gap-2 text-navy-800 font-semibold text-lg" role="status">
          <Volume2 className="w-5 h-5" />
          <span>{language === 'en-IN' ? 'Speaking...' : 'Bol raha hoon...'}</span>
        </div>
      )}

      {errorMsg && (
        <div
          className="w-full max-w-md bg-amber-50 border-2 border-amber-400 text-amber-950 rounded-xl p-4 text-base flex flex-col gap-3"
          role="alert"
        >
          <p className="font-medium">{errorMsg}</p>
          <button
            type="button"
            onClick={() => voiceService.startListening(language)}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-amber-700 text-white font-bold px-4 py-2 rounded-xl hover:bg-amber-800"
          >
            <RotateCcw className="w-5 h-5" />
            {language === 'en-IN' ? 'Retry Microphone' : 'Dobara Koshish Karein'}
          </button>
        </div>
      )}
    </div>
  );
}
