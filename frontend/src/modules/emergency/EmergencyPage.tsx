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
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BilingualSummaryCard } from '../../components/BilingualSummaryCard';
import { ConversationalVoicePanel } from '../../components/ConversationalVoicePanel';
import { useLanguage } from '../../hooks/useLanguage';
import { apiService } from '../../services/apiService';
import { voiceService } from '../../services/voiceService';
import { ConversationState, EmergencySummaryResponse, SupportedLanguage } from '../../types';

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

  // Hands-free conversation state
  const [convActive, setConvActive] = useState(false);
  const [convState, setConvState] = useState<ConversationState>('ready');
  const [isMuted, setIsMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [detectedLang, setDetectedLang] = useState<SupportedLanguage | undefined>(undefined);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sessionIdRef = useRef<string>('');
  const activeLangRef = useRef<SupportedLanguage>(language);

  const submitAnswer = useCallback(
    async (rawText: string, skip = false) => {
      const sid = sessionIdRef.current;
      if (!sid) return;
      if (!skip && !rawText.trim()) return;

      setLoading(true);
      setSafetyNotice(null);
      setErrorMsg(null);
      setConvState('thinking');

      try {
        const res = await apiService.collectEmergency(
          sid,
          rawText.trim(),
          activeLangRef.current,
          skip
        );

        const nextLang = res.detectedLanguage || activeLangRef.current;
        activeLangRef.current = nextLang;
        setDetectedLang(nextLang);
        setAnswer('');

        if (res.safetyNotice) {
          setSafetyNotice(res.safetyNotice);
        }

        if (res.completed || !res.nextQuestion) {
          setCurrentQuestion(null);
          voiceService.endConversation();
          setConvActive(false);
          const sumRes = await apiService.getEmergencySummary(sid, nextLang);
          setSummary(sumRes);
          await voiceService.speak(sumRes.spokenSummary, nextLang, {
            autoResumeListening: false,
          });
        } else {
          setCurrentQuestion(res.nextQuestion);
          const toSpeak = res.safetyNotice
            ? `${res.safetyNotice} ${res.nextQuestion}`
            : res.nextQuestion;
          await voiceService.speak(toSpeak, nextLang, {
            autoResumeListening: convActive,
          });
          setVoiceWarning(voiceService.getVoiceWarning());
        }
      } catch (err) {
        setConvState('error');
        setErrorMsg(err instanceof Error ? err.message : 'Could not save answer. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [convActive]
  );

  useEffect(() => {
    voiceService.setCallbacks({
      onTranscript: (txt) => {
        setLiveTranscript(txt);
        setAnswer(txt);
      },
      onConversationStateChange: (nextState, detail) => {
        setConvState(nextState);
        if (nextState === 'error' && detail) {
          setErrorMsg(detail);
        }
      },
      onUtteranceComplete: (finalText) => {
        setLiveTranscript(finalText);
        submitAnswer(finalText, false);
      },
    });
  }, [submitAnswer]);

  useEffect(() => {
    activeLangRef.current = language;
    voiceService.speak(IMMEDIATE_SPEECH[language], language, { autoResumeListening: false });

    apiService
      .startEmergency(language)
      .then((res) => {
        setSessionId(res.sessionId);
        sessionIdRef.current = res.sessionId;
        setCurrentQuestion(res.firstQuestion);
      })
      .catch(() => {
        // Emergency actions (1930 & portal) remain usable even if API fails
      });

    return () => {
      voiceService.endConversation();
    };
  }, [language]);

  const handleStartConversation = () => {
    setErrorMsg(null);
    setLiveTranscript('');
    setConvActive(true);
    setIsMuted(false);
    if (currentQuestion) {
      voiceService.startConversation(activeLangRef.current);
    }
  };

  const handleEndConversation = () => {
    voiceService.endConversation();
    setConvActive(false);
    setIsMuted(false);
    setConvState('ready');
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    voiceService.setMuted(next);
  };

  const handleInterrupt = () => {
    setLiveTranscript('');
    voiceService.interruptAndListen();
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
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="min-h-[48px] inline-flex items-center gap-2 text-slate-900 font-bold text-lg px-3 py-2 rounded-xl hover:bg-slate-200"
        >
          <ArrowLeft className="w-6 h-6" />
          {language === 'en-IN' ? 'Home' : 'Wapas'}
        </Link>
        <button
          type="button"
          onClick={() =>
            voiceService.speak(IMMEDIATE_SPEECH[language], language, {
              autoResumeListening: false,
            })
          }
          className="min-h-[48px] inline-flex items-center gap-2 bg-red-100 text-red-900 font-bold px-4 py-2 rounded-xl"
        >
          <Volume2 className="w-5 h-5" />
          {language === 'en-IN' ? 'Replay Advice' : 'Salah Dobara Sunein'}
        </button>
      </div>

      {/* Immediate Priority Actions */}
      <div className="bg-red-50 border-2 border-red-500 rounded-3xl p-6 space-y-5 shadow-md">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-red-900">
          {language === 'hi-IN' ? 'तुरंत सुरक्षा कदम' : language === 'en-IN' ? 'Immediate Emergency Steps' : 'Turant Suraksha Kadam'}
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
            className="min-h-[68px] flex items-center justify-center gap-3 bg-[#1d5ce6] text-white text-lg font-bold rounded-2xl px-5 py-4 shadow hover:bg-[#174bc0] text-center"
          >
            <ExternalLink className="w-6 h-6 shrink-0" />
            OPEN CYBERCRIME PORTAL
          </a>
        </div>

        <div className="bg-white border border-red-200 rounded-2xl p-4 flex items-start gap-3">
          <Building2 className="w-7 h-7 text-[#1d5ce6] shrink-0 mt-1" />
          <p className="text-lg text-slate-800">
            {language === 'hi-IN'
              ? 'अपने बैंक को कॉल करने के लिए केवल अपने बैंक कार्ड के पीछे लिखा नंबर, आधिकारिक बैंकिंग ऐप, या बैंक की आधिकारिक वेबसाइट का नंबर ही इस्तेमाल करें।'
              : language === 'en-IN'
                ? 'To contact your bank, use ONLY the official number printed on the back of your bank card, inside your official banking app, or on your bank’s official website.'
                : 'Apne bank ko call karne ke liye sirf apne bank card ke peeche likha number, official banking app, ya bank ki official website ka number hi istemal karein.'}
          </p>
        </div>
      </div>

      {safetyNotice && (
        <div className="bg-red-100 border-2 border-red-500 text-red-900 rounded-2xl p-4 text-lg font-bold" role="alert">
          {safetyNotice}
        </div>
      )}

      {/* Hands-free conversational collector or Summary */}
      {summary ? (
        <div className="soft-card border-2 border-blue-200 rounded-3xl p-6 space-y-5">
          <h2 className="text-2xl font-extrabold text-slate-900">
            {language === 'en-IN' ? 'Your Incident Summary' : 'Aapki Ghatna ka Summary'}
          </h2>
          <p className="text-base text-amber-900 bg-amber-50 border border-amber-300 rounded-2xl p-3 font-medium">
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
              onClick={() =>
                voiceService.speak(summary.spokenSummary, detectedLang || language, {
                  autoResumeListening: false,
                })
              }
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-[#1d5ce6] text-white font-bold text-lg px-4 py-3 rounded-2xl hover:bg-[#174bc0]"
            >
              <Volume2 className="w-6 h-6" />
              {language === 'en-IN' ? 'Listen' : 'Sunein'}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-slate-100 border-2 border-slate-300 text-slate-900 font-bold text-lg px-4 py-3 rounded-2xl hover:bg-slate-200"
            >
              {copied ? <Check className="w-6 h-6 text-emerald-700" /> : <Copy className="w-6 h-6" />}
              {copied ? 'Copied!' : language === 'en-IN' ? 'Copy' : 'Copy Karein'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmShare(true)}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-emerald-700 text-white font-bold text-lg px-4 py-3 rounded-2xl hover:bg-emerald-800"
            >
              <Share2 className="w-6 h-6" />
              {language === 'en-IN' ? 'Share with Family' : 'Parivar ko Bhejein'}
            </button>
          </div>

          {confirmShare && (
            <div className="bg-[#eef3fd] border-2 border-blue-300 rounded-2xl p-4 space-y-3">
              <p className="text-lg font-bold text-slate-900">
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

          {summary.bilingualSummary && <BilingualSummaryCard data={summary.bilingualSummary} />}
        </div>
      ) : currentQuestion ? (
        <div className="space-y-4">
          <ConversationalVoicePanel
            state={convState}
            isActive={convActive}
            isMuted={isMuted}
            liveTranscript={liveTranscript}
            aiMessage={currentQuestion}
            detectedLanguage={detectedLang}
            voiceWarning={voiceWarning}
            errorMessage={errorMsg}
            onStart={handleStartConversation}
            onEnd={handleEndConversation}
            onToggleMute={handleToggleMute}
            onInterrupt={handleInterrupt}
          />

          <div className="soft-card rounded-3xl p-5 border border-slate-100 space-y-4">
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={language === 'en-IN' ? 'Or type your answer...' : 'Ya yahan likhein...'}
              className="w-full min-h-[54px] text-xl px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-[#1d5ce6] focus:outline-none"
            />

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => submitAnswer(answer, false)}
                disabled={loading || !answer.trim() || !sessionId}
                className="min-h-[54px] flex-1 bg-[#1d5ce6] text-white font-bold text-lg px-5 py-3 rounded-2xl hover:bg-[#174bc0] disabled:opacity-50"
              >
                {language === 'en-IN' ? 'Next' : 'Aage Badhein'}
              </button>
              <button
                type="button"
                onClick={() => submitAnswer('', true)}
                disabled={loading || !sessionId}
                className="min-h-[54px] inline-flex items-center justify-center gap-2 bg-slate-100 text-slate-800 font-bold text-lg px-5 py-3 rounded-2xl hover:bg-slate-200"
              >
                <SkipForward className="w-5 h-5" />
                {language === 'en-IN' ? 'Skip' : 'Chhodein'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
