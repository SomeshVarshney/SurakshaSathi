import { Loader2, Mic, MicOff, Radio, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { apiService } from '../services/apiService';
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
  const [isRecordingFallback, setIsRecordingFallback] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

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
  const showMediaFallback =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined' &&
    (status === 'unsupported' || status === 'error');

  const handleToggle = () => {
    if (disabled || isTranscribing) return;
    setErrorMsg(null);
    if (isListening) {
      voiceService.stopListening();
    } else {
      voiceService.startListening(language);
    }
  };

  const handleMediaFallbackToggle = async () => {
    if (disabled || isTranscribing) return;
    setErrorMsg(null);

    if (isRecordingFallback && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingFallback(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = String(reader.result || '');
              resolve(res.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Failed to read audio recording'));
            reader.readAsDataURL(blob);
          });

          const result = await apiService.transcribeAudio(base64, mimeType, language);
          if (result.transcript) {
            onTranscript(result.transcript, true);
            setErrorMsg(null);
          } else {
            setErrorMsg(result.error || 'Could not transcribe audio. Please try again.');
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Audio transcription failed. Please type your message instead.'
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingFallback(true);
    } catch {
      setErrorMsg('Microphone permission denied or unavailable. Please allow mic access or type below.');
    }
  };

  const defaultLabel =
    language === 'hi-IN'
      ? isListening
        ? 'सुन रहा हूँ... (रोकने के लिए दबाएं)'
        : 'बोलने के लिए यहां दबाएं'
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
        disabled={disabled || isTranscribing}
        aria-pressed={isListening}
        className={`w-full max-w-sm min-h-[84px] rounded-2xl px-6 py-4 flex items-center justify-center gap-4 text-xl font-bold shadow-lg transition-all ${
          isListening
            ? 'bg-red-600 text-white ring-4 ring-red-200'
            : 'bg-navy-800 text-white hover:bg-navy-900'
        } ${disabled || isTranscribing ? 'opacity-50 cursor-not-allowed' : ''}`}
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

      {(showMediaFallback || isRecordingFallback || isTranscribing) && (
        <button
          type="button"
          onClick={handleMediaFallbackToggle}
          disabled={disabled || isTranscribing}
          className={`min-h-[52px] inline-flex items-center justify-center gap-2 font-bold px-5 py-2 rounded-xl border-2 ${
            isRecordingFallback
              ? 'bg-red-600 border-red-700 text-white'
              : 'bg-navy-50 border-navy-300 text-navy-900 hover:bg-navy-100'
          }`}
        >
          {isTranscribing ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{language === 'en-IN' ? 'Transcribing audio...' : 'Awaaz samajh raha hoon...'}</span>
            </>
          ) : isRecordingFallback ? (
            <>
              <Square className="w-5 h-5" />
              <span>{language === 'en-IN' ? 'Stop Recording' : 'Recording Rokein'}</span>
            </>
          ) : (
            <>
              <Radio className="w-5 h-5" />
              <span>
                {language === 'en-IN'
                  ? 'Record Audio (Fallback)'
                  : 'Awaaz Record Karein (Fallback)'}
              </span>
            </>
          )}
        </button>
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
