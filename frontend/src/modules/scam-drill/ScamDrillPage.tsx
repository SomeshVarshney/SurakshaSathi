import {
  ArrowLeft,
  Award,
  CheckCircle2,
  PhoneOff,
  RotateCcw,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { VoiceButton } from '../../components/VoiceButton';
import { useLanguage } from '../../hooks/useLanguage';
import { apiService } from '../../services/apiService';
import { voiceService } from '../../services/voiceService';
import { DrillEvaluateResponse, DrillScenarioId } from '../../types';

const SCENARIOS: Array<{
  id: DrillScenarioId;
  titleEn: string;
  titleHi: string;
  descEn: string;
  descHi: string;
}> = [
  {
    id: 'fake_kyc',
    titleEn: 'Fake Bank KYC Call',
    titleHi: 'Nakli Bank KYC Call',
    descEn: 'Caller says your bank account will be blocked today.',
    descHi: 'Caller kehta hai aapka bank khata aaj band ho jayega.',
  },
  {
    id: 'fake_courier',
    titleEn: 'Fake Courier Parcel Call',
    titleHi: 'Nakli Courier Parcel Call',
    descEn: 'Caller demands a small fee to release a stopped parcel.',
    descHi: 'Caller parcel chhudane ke liye chhota payment maangta hai.',
  },
  {
    id: 'digital_arrest',
    titleEn: 'Fake Digital Arrest Call',
    titleHi: 'Nakli Digital Arrest Call',
    descEn: 'Caller pretends to be a government officer threatening a case.',
    descHi: 'Caller nakli sarkari afsar bankar darane ki koshish karta hai.',
  },
];

export function ScamDrillPage() {
  const { language } = useLanguage();
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [callerLine, setCallerLine] = useState('');
  const [userResponse, setUserResponse] = useState('');
  const [turn, setTurn] = useState(1);
  const [safetyWarning, setSafetyWarning] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<DrillEvaluateResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      voiceService.cancelSpeech();
      voiceService.stopListening();
    };
  }, []);

  const handleStart = async (scenario: DrillScenarioId) => {
    setLoading(true);
    setEvaluation(null);
    setSafetyWarning(null);
    setTurn(1);
    setUserResponse('');
    try {
      const res = await apiService.startDrill(scenario, language);
      setScenarioId(res.scenarioId);
      setCallerLine(res.callerMessage);
      voiceService.speak(res.callerMessage, language);
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async (textOverride?: string) => {
    const reply = (textOverride ?? userResponse).trim();
    if (!scenarioId || !reply) return;
    setLoading(true);
    try {
      const res = await apiService.respondDrill(scenarioId, reply, turn);
      setUserResponse('');
      if (res.safetyWarning) {
        setSafetyWarning(res.safetyWarning);
      }
      setCallerLine(res.callerResponse);
      voiceService.speak(res.callerResponse, language);

      if (res.isComplete) {
        const evalRes = await apiService.evaluateDrill(scenarioId);
        setEvaluation(evalRes);
        voiceService.speak(evalRes.feedback, language);
      } else {
        setTurn((t) => t + 1);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEndAndEvaluate = async () => {
    if (!scenarioId) return;
    setLoading(true);
    try {
      const evalRes = await apiService.evaluateDrill(scenarioId);
      setEvaluation(evalRes);
      voiceService.speak(evalRes.feedback, language);
    } finally {
      setLoading(false);
    }
  };

  const resetDrill = () => {
    voiceService.cancelSpeech();
    setScenarioId(null);
    setEvaluation(null);
    setSafetyWarning(null);
    setCallerLine('');
    setUserResponse('');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="min-h-[48px] inline-flex items-center gap-2 text-navy-900 font-bold text-lg px-3 py-2 rounded-xl hover:bg-slate-200"
        >
          <ArrowLeft className="w-6 h-6" />
          {language === 'en-IN' ? 'Home' : 'Wapas'}
        </Link>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          {language === 'hi-IN'
            ? 'स्कैम पहचानने का अभ्यास'
            : language === 'hinglish'
              ? 'Scam Pehchanne ka Abhyas'
              : 'Scam Practice Drill'}
        </h1>
        <p className="text-lg text-slate-700">
          {language === 'hi-IN'
            ? 'एक नकली कॉल के साथ सुरक्षित अभ्यास करें। आप कभी भी मना कर सकते हैं या कॉल काट सकते हैं।'
            : language === 'hinglish'
              ? 'Ek nakli call ke saath surakshit abhyas karein. Aap kabhi bhi mana kar sakte hain ya call kaat sakte hain.'
              : 'Practise safely with a fictional caller. You can refuse or hang up anytime.'}
        </p>
      </div>

      {!scenarioId ? (
        <div className="grid grid-cols-1 gap-4">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleStart(s.id)}
              disabled={loading}
              className="text-left bg-white border-2 border-navy-200 hover:border-navy-800 rounded-2xl p-6 shadow-sm transition-colors space-y-2"
            >
              <h2 className="text-2xl font-extrabold text-navy-900">
                {language === 'en-IN' ? s.titleEn : s.titleHi}
              </h2>
              <p className="text-lg text-slate-700">
                {language === 'en-IN' ? s.descEn : s.descHi}
              </p>
            </button>
          ))}
        </div>
      ) : evaluation ? (
        <div className="bg-white border-2 border-emerald-400 rounded-2xl p-6 space-y-5 shadow-md">
          <div className="flex items-center gap-3">
            <Award className="w-12 h-12 text-emerald-700 shrink-0" />
            <div>
              <h2 className="text-2xl font-extrabold text-navy-900">
                {language === 'en-IN' ? 'Practice Result' : 'Abhyas ka Result'}
              </h2>
              <p className="text-lg font-bold text-emerald-800">Score: {evaluation.score}/100</p>
            </div>
          </div>

          <p className="text-xl text-slate-900 leading-relaxed">{evaluation.feedback}</p>

          {evaluation.recognizedWarnings.length > 0 && (
            <div className="bg-emerald-50 rounded-xl p-4 space-y-2">
              <p className="font-bold text-emerald-900 text-lg">
                {language === 'en-IN' ? 'What you did well:' : 'Aapne kya achha kiya:'}
              </p>
              <ul className="space-y-1 text-lg text-emerald-950">
                {evaluation.recognizedWarnings.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {evaluation.missedWarnings.length > 0 && (
            <div className="bg-amber-50 rounded-xl p-4 space-y-2">
              <p className="font-bold text-amber-900 text-lg">
                {language === 'en-IN' ? 'Warning signs to watch next time:' : 'Agli baar in baaton par dhyan dein:'}
              </p>
              <ul className="space-y-1 text-lg text-amber-950">
                {evaluation.missedWarnings.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-navy-50 rounded-xl p-4">
            <p className="font-bold text-navy-900 text-lg">
              {language === 'en-IN' ? 'What to say next time:' : 'Agli baar yeh kahiye:'}
            </p>
            <p className="text-xl font-semibold text-navy-800 mt-1">"{evaluation.recommendedResponse}"</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => voiceService.speak(evaluation.feedback, language)}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-navy-800 text-white font-bold text-lg px-5 py-3 rounded-xl"
            >
              <Volume2 className="w-6 h-6" />
              {language === 'en-IN' ? 'Listen' : 'Sunein'}
            </button>
            <button
              type="button"
              onClick={resetDrill}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-white border-2 border-navy-800 text-navy-900 font-bold text-lg px-5 py-3 rounded-xl"
            >
              <RotateCcw className="w-6 h-6" />
              {language === 'en-IN' ? 'Try Another' : 'Doosra Abhyas'}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wide text-amber-800 bg-amber-100 px-3 py-1 rounded-full">
              {language === 'en-IN' ? 'Simulated Caller' : 'Nakli Caller (Abhyas)'}
            </span>
            <button
              type="button"
              onClick={() => voiceService.speak(callerLine, language)}
              className="min-h-[44px] inline-flex items-center gap-1 text-navy-800 font-semibold px-3 py-1 rounded-lg hover:bg-slate-100"
            >
              <Volume2 className="w-5 h-5" />
              {language === 'en-IN' ? 'Replay' : 'Dobara Sunein'}
            </button>
          </div>

          <p className="text-2xl font-bold text-slate-900 leading-snug bg-slate-50 p-4 rounded-xl border border-slate-200">
            "{callerLine}"
          </p>

          {safetyWarning && (
            <div className="bg-red-100 border-2 border-red-500 text-red-900 rounded-xl p-4 text-lg font-bold">
              {safetyWarning}
            </div>
          )}

          <VoiceButton onTranscript={(txt) => setUserResponse(txt)} disabled={loading} />

          <input
            type="text"
            value={userResponse}
            onChange={(e) => setUserResponse(e.target.value)}
            placeholder={language === 'en-IN' ? 'Or type your reply...' : 'Ya apna jawab likhein...'}
            className="w-full min-h-[54px] text-xl px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-navy-800 focus:outline-none"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleReply()}
              disabled={loading || !userResponse.trim()}
              className="min-h-[54px] flex-1 bg-navy-800 text-white font-bold text-lg px-5 py-3 rounded-xl hover:bg-navy-900 disabled:opacity-50"
            >
              {language === 'en-IN' ? 'Reply' : 'Jawab Dein'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleReply(
                  language === 'en-IN'
                    ? 'No, I will hang up and verify on the official number.'
                    : 'Nahi, main call kaat kar official number par verify karunga.'
                )
              }
              disabled={loading}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 bg-red-600 text-white font-bold text-lg px-5 py-3 rounded-xl hover:bg-red-700"
            >
              <PhoneOff className="w-5 h-5" />
              {language === 'en-IN' ? 'Refuse & Hang Up' : 'Mana Karein & Call Kaatein'}
            </button>
            <button
              type="button"
              onClick={handleEndAndEvaluate}
              disabled={loading}
              className="min-h-[54px] bg-slate-100 text-slate-900 font-bold text-lg px-4 py-3 rounded-xl hover:bg-slate-200"
            >
              {language === 'en-IN' ? 'Finish' : 'Result Dekhein'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
