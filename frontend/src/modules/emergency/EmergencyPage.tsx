import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  ExternalLink,
  PhoneCall,
  Share2,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { VoiceButton } from '../../components/VoiceButton';
import { useLanguage } from '../../hooks/useLanguage';
import { apiService } from '../../services/apiService';
import { voiceService } from '../../services/voiceService';
import { EmergencySummaryResponse } from '../../types';

const IMMEDIATE_SPEECH = {
  'hi-IN':
    'सबसे पहले शांत रहिए। अगर आपके पैसे चले गए हैं, तो अभी 1930 पर कॉल कीजिए। अपने बैंक के आधिकारिक कस्टमर-केयर नंबर पर भी तुरंत संपर्क कीजिए। किसी को OTP या PIN मत बताइए।',
  hinglish:
    'Sabse pehle shaant rahiye. Agar aapke paise gaye hain, abhi 1930 par call karein aur apne bank ke official customer-care number par turant contact karein. Kisi ko OTP ya PIN mat batayein.',
  'en-IN':
    'First, stay calm. If money has been taken, call 1930 immediately and contact your bank using its official customer-care number. Do not share your OTP or PIN.',
};

export function EmergencyPage() {
  const { language } = useLanguage();
  const [sessionId, setSessionId] = useState<string>('');
  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [safetyNotice, setSafetyNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<EmergencySummaryResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmShare, setConfirmShare] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Immediately speak emergency guidance without waiting for backend/AI
    voiceService.speak(IMMEDIATE_SPEECH[language], language);

    apiService
      .startEmergency(language)
      .then((res) => {
        setSessionId(res.sessionId);
        setCurrentQuestion(res.firstQuestion);
      })
      .catch(() => {
        // Emergency actions (1930 & portal) remain usable even if API fails
      });

    return () => {
      voiceService.cancelSpeech();
      voiceService.stopListening();
    };
  }, [language]);

  const handleAnswer = async (skip = false) => {
    if (!sessionId) return;
    if (!skip && !answer.trim()) return;
    setLoading(true);
    setSafetyNotice(null);
    try {
      const res = await apiService.collectEmergency(sessionId, answer.trim(), language, skip);
      if (res.safetyNotice) {
        setSafetyNotice(res.safetyNotice);
        voiceService.speak(res.safetyNotice, language);
      }
      setAnswer('');
      if (res.completed || !res.nextQuestion) {
        setCurrentQuestion(null);
        const sumRes = await apiService.getEmergencySummary(sessionId, language);
        setSummary(sumRes);
        voiceService.speak(sumRes.spokenSummary, language);
      } else {
        setCurrentQuestion(res.nextQuestion);
        voiceService.speak(res.nextQuestion, language);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!summary) return;
    await navigator.clipboard.writeText(summary.summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleConfirmedShare = async () => {
    if (!summary) return;
    setConfirmShare(false);
    if (navigator.share) {
      await navigator.share({
        title: 'SurakshaSathi Incident Summary',
        text: summary.summary,
      });
    } else {
      await handleCopy();
    }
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
        <button
          type="button"
          onClick={() => voiceService.speak(IMMEDIATE_SPEECH[language], language)}
          className="min-h-[48px] inline-flex items-center gap-2 bg-red-100 text-red-900 font-bold px-4 py-2 rounded-xl"
        >
          <Volume2 className="w-5 h-5" />
          {language === 'en-IN' ? 'Replay Advice' : 'Salah Dobara Sunein'}
        </button>
      </div>

      {/* Immediate Priority Actions */}
      <div className="bg-red-50 border-2 border-red-500 rounded-2xl p-6 space-y-5 shadow-md">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-red-900">
          {language === 'en-IN' ? 'Immediate Emergency Steps' : 'Turant Suraksha Kadam'}
        </h1>
        <p className="text-xl text-red-950 font-medium leading-relaxed">
          {IMMEDIATE_SPEECH[language]}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <a
            href="tel:1930"
            className="min-h-[68px] flex items-center justify-center gap-3 bg-red-700 text-white text-xl font-extrabold rounded-2xl px-6 py-4 shadow hover:bg-red-800"
          >
            <PhoneCall className="w-7 h-7" />
            CALL 1930
          </a>
          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[68px] flex items-center justify-center gap-3 bg-navy-800 text-white text-lg font-bold rounded-2xl px-5 py-4 shadow hover:bg-navy-900 text-center"
          >
            <ExternalLink className="w-6 h-6 shrink-0" />
            OPEN CYBERCRIME PORTAL
          </a>
        </div>

        <div className="bg-white border border-red-200 rounded-xl p-4 flex items-start gap-3">
          <Building2 className="w-7 h-7 text-navy-800 shrink-0 mt-1" />
          <p className="text-lg text-slate-800">
            {language === 'en-IN'
              ? 'To contact your bank, use ONLY the official number printed on the back of your bank card, inside your official banking app, or on your bank’s official website.'
              : 'Apne bank ko call karne ke liye sirf apne bank card ke peeche likha number, official banking app, ya bank ki official website ka number hi istemal karein.'}
          </p>
        </div>
      </div>

      {safetyNotice && (
        <div className="bg-red-100 border-2 border-red-500 text-red-900 rounded-xl p-4 text-lg font-bold" role="alert">
          {safetyNotice}
        </div>
      )}

      {/* One-question-at-a-time collector or Summary */}
      {summary ? (
        <div className="bg-white border-2 border-navy-200 rounded-2xl p-6 space-y-5 shadow-sm">
          <h2 className="text-2xl font-extrabold text-navy-900">
            {language === 'en-IN' ? 'Your Incident Summary' : 'Aapki Ghatna ka Summary'}
          </h2>
          <p className="text-base text-amber-800 bg-amber-50 border border-amber-300 rounded-xl p-3 font-medium">
            {language === 'en-IN'
              ? 'Note: This summary is for your reference when speaking to 1930 or your bank. It does not file an official complaint.'
              : 'Dhyan dein: Yeh summary sirf aapki madad ke liye hai. Isse official complaint darj nahi hoti — kripaya 1930 ya cybercrime.gov.in par report karein.'}
          </p>

          <dl className="divide-y divide-slate-200 text-lg">
            {Object.entries(summary.fields).map(([key, value]) => (
              <div key={key} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="font-bold text-slate-700">{key}</dt>
                <dd className="text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => voiceService.speak(summary.spokenSummary, language)}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-navy-800 text-white font-bold text-lg px-4 py-3 rounded-xl hover:bg-navy-900"
            >
              <Volume2 className="w-6 h-6" />
              {language === 'en-IN' ? 'Listen' : 'Sunein'}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-slate-100 border-2 border-slate-300 text-slate-900 font-bold text-lg px-4 py-3 rounded-xl hover:bg-slate-200"
            >
              {copied ? <Check className="w-6 h-6 text-emerald-700" /> : <Copy className="w-6 h-6" />}
              {copied ? 'Copied!' : language === 'en-IN' ? 'Copy' : 'Copy Karein'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmShare(true)}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-emerald-700 text-white font-bold text-lg px-4 py-3 rounded-xl hover:bg-emerald-800"
            >
              <Share2 className="w-6 h-6" />
              {language === 'en-IN' ? 'Share with Family' : 'Parivar ko Bhejein'}
            </button>
          </div>

          {confirmShare && (
            <div className="bg-navy-50 border-2 border-navy-300 rounded-xl p-4 space-y-3">
              <p className="text-lg font-bold text-navy-900">
                {language === 'en-IN'
                  ? 'Are you sure you want to share this incident summary?'
                  : 'Kya aap yeh incident summary share karna chahte hain?'}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleConfirmedShare}
                  className="min-h-[48px] bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl"
                >
                  {language === 'en-IN' ? 'Yes, Share' : 'Haan, Share Karein'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmShare(false)}
                  className="min-h-[48px] bg-white border border-slate-300 text-slate-800 font-bold px-5 py-2 rounded-xl"
                >
                  {language === 'en-IN' ? 'Cancel' : 'Nahi'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : currentQuestion ? (
        <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wide text-navy-700">
              {language === 'en-IN' ? 'Helper Question' : 'Madad ke liye Sawal'}
            </span>
            <button
              type="button"
              onClick={() => voiceService.speak(currentQuestion, language)}
              className="min-h-[44px] inline-flex items-center gap-1 text-navy-800 font-semibold px-3 py-1 rounded-lg hover:bg-slate-100"
            >
              <Volume2 className="w-5 h-5" />
              {language === 'en-IN' ? 'Listen' : 'Sunein'}
            </button>
          </div>

          <p className="text-2xl font-bold text-slate-900 leading-snug">{currentQuestion}</p>

          <VoiceButton onTranscript={(txt) => setAnswer(txt)} disabled={loading} />

          <input
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={language === 'en-IN' ? 'Or type your answer...' : 'Ya yahan likhein...'}
            className="w-full min-h-[54px] text-xl px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-navy-800 focus:outline-none"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleAnswer(false)}
              disabled={loading || !answer.trim()}
              className="min-h-[54px] flex-1 bg-navy-800 text-white font-bold text-lg px-5 py-3 rounded-xl hover:bg-navy-900 disabled:opacity-50"
            >
              {language === 'en-IN' ? 'Next' : 'Aage Badhein'}
            </button>
            <button
              type="button"
              onClick={() => handleAnswer(true)}
              disabled={loading}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 bg-slate-100 text-slate-800 font-bold text-lg px-5 py-3 rounded-xl hover:bg-slate-200"
            >
              <SkipForward className="w-5 h-5" />
              {language === 'en-IN' ? 'Skip' : 'Chhodein'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
