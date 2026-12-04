import { AlertTriangle, CheckCircle2, HelpCircle, RotateCcw, Volume2 } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { voiceService } from '../services/voiceService';
import { ScamAnalyzeResponse } from '../types';

interface ResultCardProps {
  result: ScamAnalyzeResponse;
  onReset: () => void;
}

export function ResultCard({ result, onReset }: ResultCardProps) {
  const { language } = useLanguage();

  const config = {
    SCAM: {
      bg: 'bg-red-50 border-red-400',
      titleColor: 'text-red-800',
      icon: <AlertTriangle className="w-14 h-14 text-red-700 shrink-0" />,
      title:
        language === 'hi-IN'
          ? 'Yeh scam lag raha hai'
          : language === 'hinglish'
            ? 'Yeh SCAM lag raha hai'
            : 'This looks like a SCAM',
    },
    LOOKS_SAFE: {
      bg: 'bg-emerald-50 border-emerald-400',
      titleColor: 'text-emerald-800',
      icon: <CheckCircle2 className="w-14 h-14 text-emerald-700 shrink-0" />,
      title:
        language === 'hi-IN'
          ? 'Yeh surakshit lag raha hai'
          : language === 'hinglish'
            ? 'Yeh SAFE lag raha hai'
            : 'This LOOKS SAFE',
    },
    NOT_SURE: {
      bg: 'bg-amber-50 border-amber-400',
      titleColor: 'text-amber-900',
      icon: <HelpCircle className="w-14 h-14 text-amber-700 shrink-0" />,
      title:
        language === 'hi-IN'
          ? 'Pakka nahi keh sakte (Not Sure)'
          : language === 'hinglish'
            ? 'Sure nahi keh sakte (Not Sure)'
            : 'NOT SURE — Be Cautious',
    },
  }[result.classification];

  return (
    <div className={`border-2 rounded-2xl p-6 shadow-md space-y-5 ${config.bg}`}>
      <div className="flex items-center gap-4">
        {config.icon}
        <h2 className={`text-2xl sm:text-3xl font-extrabold ${config.titleColor}`}>{config.title}</h2>
      </div>

      {!result.aiAvailable && (
        <div className="bg-white/80 border border-amber-300 rounded-xl p-3 text-base text-amber-900 font-medium">
          {language === 'en-IN'
            ? 'Note: AI analysis is temporarily unavailable. Showing safe fallback guidance.'
            : 'Dhyan dein: AI jaanch abhi uplabdh nahi hai. Suraksha salah dikhayi ja rahi hai.'}
        </div>
      )}

      {result.safetyNotice && (
        <div className="bg-red-100 border border-red-400 rounded-xl p-4 text-lg font-bold text-red-900">
          {result.safetyNotice}
        </div>
      )}

      <div className="space-y-3 text-xl text-slate-900 leading-relaxed">
        <p>
          <span className="font-bold">
            {language === 'hi-IN' ? 'Karan: ' : language === 'hinglish' ? 'Reason: ' : 'Reason: '}
          </span>
          {result.reason}
        </p>
        <p>
          <span className="font-bold">
            {language === 'hi-IN' ? 'Kya karein: ' : language === 'hinglish' ? 'Kya karein: ' : 'What to do: '}
          </span>
          {result.nextAction}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => voiceService.speak(result.spokenResponse, language)}
          className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-navy-800 text-white text-lg font-bold px-5 py-3 rounded-xl hover:bg-navy-900"
        >
          <Volume2 className="w-6 h-6" />
          {language === 'en-IN' ? 'Replay Voice' : 'Dobara Sunein'}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-white border-2 border-navy-800 text-navy-900 text-lg font-bold px-5 py-3 rounded-xl hover:bg-slate-100"
        >
          <RotateCcw className="w-6 h-6" />
          {language === 'en-IN' ? 'Check Another' : 'Naya Message Check Karein'}
        </button>
      </div>
    </div>
  );
}
