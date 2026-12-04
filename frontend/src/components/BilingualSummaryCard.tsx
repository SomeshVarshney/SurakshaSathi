import { AlertTriangle, CheckCircle2, HelpCircle, Volume2 } from 'lucide-react';
import { voiceService } from '../services/voiceService';
import { BilingualSummaryResponse } from '../types';

interface BilingualSummaryCardProps {
  data: BilingualSummaryResponse;
}

export function BilingualSummaryCard({ data }: BilingualSummaryCardProps) {
  const badgeColor =
    data.classification === 'SCAM'
      ? 'bg-red-600 text-white'
      : data.classification === 'LOOKS_SAFE'
        ? 'bg-emerald-700 text-white'
        : 'bg-amber-600 text-white';

  return (
    <div className="soft-card rounded-3xl p-6 border-2 border-blue-200 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-extrabold text-slate-900">
          Conversation Summary / बातचीत का सारांश
        </h2>
        <span className={`px-4 py-1.5 rounded-full text-sm font-extrabold ${badgeColor}`}>
          Risk Assessment: {data.classification}
        </span>
      </div>

      {/* English & Hindi Summaries */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#1d5ce6] text-base">English Summary</h3>
            <button
              type="button"
              onClick={() => voiceService.speak(data.summary.english, 'en-IN', { autoResumeListening: false })}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-bold text-[#1d5ce6] px-3 py-1 rounded-xl bg-white border border-blue-200"
            >
              <Volume2 className="w-4 h-4" /> Listen
            </button>
          </div>
          <p className="text-base sm:text-lg text-slate-800 leading-relaxed">{data.summary.english}</p>
        </div>

        <div className="bg-[#eef3fd]/60 rounded-2xl p-4 border border-blue-200 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#1d5ce6] text-base">हिंदी में सारांश</h3>
            <button
              type="button"
              onClick={() => voiceService.speak(data.summary.hindi, 'hi-IN', { autoResumeListening: false })}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-bold text-[#1d5ce6] px-3 py-1 rounded-xl bg-white border border-blue-200"
            >
              <Volume2 className="w-4 h-4" /> सुनें
            </button>
          </div>
          <p className="text-base sm:text-lg text-slate-900 leading-relaxed">{data.summary.hindi}</p>
        </div>
      </div>

      {/* Warning Signs */}
      <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-200 space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-amber-900 text-lg">
          <AlertTriangle className="w-5 h-5 text-amber-700" />
          <span>Warning Signs / चेतावनी के संकेत</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-base">
          <ul className="list-disc pl-5 space-y-1 text-slate-800">
            {data.warning_signs.english.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
          <ul className="list-disc pl-5 space-y-1 text-slate-900">
            {data.warning_signs.hindi.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recommended Actions */}
      <div className="bg-emerald-50/70 rounded-2xl p-4 border border-emerald-200 space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-emerald-900 text-lg">
          <CheckCircle2 className="w-5 h-5 text-emerald-700" />
          <span>Recommended Actions / हिंदी में क्या करें?</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-base">
          <ol className="list-decimal pl-5 space-y-1 text-slate-800">
            {data.recommended_actions.english.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ol>
          <ol className="list-decimal pl-5 space-y-1 text-slate-900">
            {data.recommended_actions.hindi.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ol>
        </div>
      </div>

      {/* Confirmed Facts vs Unknown Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-1.5">
          <p className="font-extrabold text-slate-800">Confirmed Facts</p>
          <ul className="list-disc pl-5 space-y-1 text-slate-700">
            {data.confirmed_facts.length > 0 ? (
              data.confirmed_facts.map((f, i) => <li key={i}>{f}</li>)
            ) : (
              <li>No additional facts confirmed.</li>
            )}
          </ul>
        </div>
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-1.5">
          <p className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-slate-500" /> Unknown Information
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-700">
            {data.unknown_information.length > 0 ? (
              data.unknown_information.map((u, i) => <li key={i}>{u}</li>)
            ) : (
              <li>None</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
