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
      badge: 'bg-red-700 text-white',
      titleColor: 'text-red-900',
      icon: <AlertTriangle className="w-12 h-12 text-red-700 shrink-0" />,
      title:
        language === 'hi-IN'
          ? 'यह स्कैम लग रहा है'
          : language === 'hinglish'
            ? 'Yeh SCAM lag raha hai'
            : 'This looks like a SCAM',
    },
    LOOKS_SAFE: {
      bg: 'bg-emerald-50 border-emerald-400',
      badge: 'bg-emerald-700 text-white',
      titleColor: 'text-emerald-900',
      icon: <CheckCircle2 className="w-12 h-12 text-emerald-700 shrink-0" />,
      title:
        language === 'hi-IN'
          ? 'यह सुरक्षित लग रहा है'
          : language === 'hinglish'
            ? 'Yeh SAFE lag raha hai'
            : 'This LOOKS SAFE',
    },
    NOT_SURE: {
      bg: 'bg-amber-50 border-amber-400',
      badge: 'bg-amber-700 text-white',
      titleColor: 'text-amber-950',
      icon: <HelpCircle className="w-12 h-12 text-amber-700 shrink-0" />,
      title:
        language === 'hi-IN'
          ? 'पक्का नहीं कह सकते (सावधान रहें)'
          : language === 'hinglish'
            ? 'Sure nahi keh sakte (Not Sure)'
            : 'NOT SURE — Be Cautious',
    },
  }[result.classification];

  return (
    <div className={`border-2 rounded-3xl p-6 sm:p-7 shadow-lg space-y-5 ${config.bg}`}>
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0">
          {config.icon}
        </div>
        <div className="space-y-1">
          <span className={`inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full ${config.badge}`}>
            {result.classification.replace('_', ' ')}
          </span>
          <h2 className={`text-2xl sm:text-3xl font-extrabold leading-tight ${config.titleColor}`}>
            {config.title}
          </h2>
        </div>
      </div>

      {!result.aiAvailable && (
        <div className="bg-white/90 border border-amber-300 rounded-2xl p-4 text-base text-amber-950 font-semibold">
          {language === 'en-IN'
            ? 'Note: AI analysis is temporarily unavailable. Showing safe fallback guidance.'
            : 'Dhyan dein: AI jaanch abhi uplabdh nahi hai. Suraksha salah dikhayi ja rahi hai.'}
        </div>
      )}

      {result.safetyNotice && (
        <div className="bg-red-100 border-2 border-red-400 rounded-2xl p-4 text-lg font-bold text-red-900">
          {result.safetyNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 text-xl text-slate-900 leading-relaxed">
        <div className="bg-white/90 rounded-2xl p-4 border border-slate-200/80">
          <span className="font-extrabold text-navy-900 block text-sm uppercase tracking-wide mb-1">
            {language === 'hi-IN' ? 'Karan' : 'Reason'}
          </span>
          <p>{result.reason}</p>
        </div>
        <div className="bg-white/90 rounded-2xl p-4 border border-slate-200/80">
          <span className="font-extrabold text-navy-900 block text-sm uppercase tracking-wide mb-1">
            {language === 'hi-IN' ? 'Kya karein' : language === 'hinglish' ? 'Kya karein' : 'What to do'}
          </span>
          <p className="font-semibold">{result.nextAction}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => voiceService.speak(result.spokenResponse, language)}
          className="min-h-[56px] flex-1 inline-flex items-center justify-center gap-2 bg-navy-800 text-white text-lg font-bold px-5 py-3 rounded-2xl hover:bg-navy-900 shadow"
        >
          <Volume2 className="w-6 h-6" />
          {language === 'en-IN' ? 'Replay Voice' : 'Dobara Sunein'}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="min-h-[56px] flex-1 inline-flex items-center justify-center gap-2 bg-white border-2 border-navy-800 text-navy-900 text-lg font-bold px-5 py-3 rounded-2xl hover:bg-slate-100"
        >
          <RotateCcw className="w-6 h-6" />
          {language === 'en-IN' ? 'Check Another' : 'Naya Message Check Karein'}
        </button>
      </div>
    </div>
  );
}
