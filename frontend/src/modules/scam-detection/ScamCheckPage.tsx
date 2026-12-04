import { ArrowLeft, Image as ImageIcon, Loader2, Send, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createWorker } from 'tesseract.js';
import { BilingualSummaryCard } from '../../components/BilingualSummaryCard';
import { ConversationalVoicePanel } from '../../components/ConversationalVoicePanel';
import { ResultCard } from '../../components/ResultCard';
import { VoiceButton } from '../../components/VoiceButton';
import { useLanguage } from '../../hooks/useLanguage';
import { apiService } from '../../services/apiService';
import { voiceService } from '../../services/voiceService';
import {
  BilingualSummaryResponse,
  ConversationState,
  ConversationTurn,
  FollowUpAnswer,
  ScamAnalyzeResponse,
  ScamClassification,
  SupportedLanguage,
  SyntheticScamExample,
} from '../../types';

export function ScamCheckPage() {
  const { language } = useLanguage();
  const [message, setMessage] = useState('');
  const [followUpAnswers, setFollowUpAnswers] = useState<FollowUpAnswer[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [followUpInput, setFollowUpInput] = useState('');
  const [result, setResult] = useState<ScamAnalyzeResponse | null>(null);
  const [bilingualSummary, setBilingualSummary] = useState<BilingualSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [examples, setExamples] = useState<SyntheticScamExample[]>([]);

  // Hands-free conversation state
  const [convActive, setConvActive] = useState(false);
  const [convState, setConvState] = useState<ConversationState>('ready');
  const [isMuted, setIsMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [aiMessage, setAiMessage] = useState('');
  const [detectedLang, setDetectedLang] = useState<SupportedLanguage | undefined>(undefined);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);

  const historyRef = useRef<ConversationTurn[]>([]);
  const recentLangRef = useRef<SupportedLanguage>(language);
  const latestClassificationRef = useRef<ScamClassification>('NOT_SURE');

  const greeting =
    language === 'hi-IN'
      ? 'नमस्ते! आप मुझे वह मैसेज या कॉल बताइए जिसके बारे में आपको शक है।'
      : language === 'hinglish'
        ? 'Namaste! Mujhe woh message ya call batayein jis par aapko doubt hai.'
        : 'Tell me about the message or call that concerns you.';

  const handleConversationalUtterance = useCallback(
    async (utterance: string) => {
      setLiveTranscript(utterance);
      setConvState('thinking');
      setError(null);

      const userTurn: ConversationTurn = {
        role: 'user',
        text: utterance,
        language: recentLangRef.current,
      };
      const updatedHistory = [...historyRef.current, userTurn];
      historyRef.current = updatedHistory;

      try {
        const res = await apiService.analyzeScam(utterance, language, [], {
          recentLanguage: recentLangRef.current,
          conversationHistory: updatedHistory,
        });

        const replyLang = res.detectedLanguage || language;
        recentLangRef.current = replyLang;
        setDetectedLang(replyLang);
        latestClassificationRef.current = res.classification;
        setResult(res);

        const spokenDisplay = res.followUpQuestion
          ? `${res.spokenResponse} ${res.followUpQuestion}`
          : res.spokenResponse;
        const speechPayload = res.speechText || spokenDisplay;

        setAiMessage(spokenDisplay);
        historyRef.current = [
          ...updatedHistory,
          { role: 'assistant', text: spokenDisplay, language: replyLang },
        ];

        await voiceService.speak(speechPayload, replyLang, {
          autoResumeListening: true,
        });
        setVoiceWarning(voiceService.getVoiceWarning());
      } catch (err) {
        setConvState('error');
        setError(err instanceof Error ? err.message : 'Network error during analysis.');
      }
    },
    [language]
  );

  useEffect(() => {
    voiceService.setCallbacks({
      onTranscript: (txt) => {
        setLiveTranscript(txt);
        setMessage(txt);
      },
      onConversationStateChange: (nextState, detail) => {
        setConvState(nextState);
        if (nextState === 'error' && detail) {
          setError(detail);
        }
      },
      onUtteranceComplete: (finalText) => {
        handleConversationalUtterance(finalText);
      },
    });
  }, [handleConversationalUtterance]);

  useEffect(() => {
    apiService.getScamExamples().then(setExamples).catch(() => {});
    return () => {
      voiceService.endConversation();
    };
  }, []);

  const handleStartConversation = () => {
    setError(null);
    setBilingualSummary(null);
    setResult(null);
    setLiveTranscript('');
    setAiMessage(greeting);
    historyRef.current = [{ role: 'assistant', text: greeting, language }];
    recentLangRef.current = language;
    setConvActive(true);
    setIsMuted(false);
    voiceService.startConversation(language);
  };

  const handleEndConversation = async () => {
    voiceService.endConversation();
    setConvActive(false);
    setConvState('ready');
    setIsMuted(false);

    if (historyRef.current.some((t) => t.role === 'user')) {
      setLoading(true);
      try {
        const sum = await apiService.getScamSummary(
          historyRef.current,
          latestClassificationRef.current,
          recentLangRef.current
        );
        setBilingualSummary(sum);
      } catch {
        // Ignore summary error if offline
      } finally {
        setLoading(false);
      }
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    voiceService.setMuted(nextMuted);
  };

  const handleInterrupt = () => {
    setLiveTranscript('');
    voiceService.interruptAndListen();
  };

  const runAnalysis = async (msgText: string, answers: FollowUpAnswer[]) => {
    if (!msgText.trim()) return;
    setLoading(true);
    setError(null);
    setBilingualSummary(null);

    const userTurn: ConversationTurn = { role: 'user', text: msgText.trim(), language };
    historyRef.current = [...historyRef.current, userTurn];

    try {
      const res = await apiService.analyzeScam(msgText.trim(), language, answers, {
        recentLanguage: recentLangRef.current,
        conversationHistory: historyRef.current,
      });

      const replyLang = res.detectedLanguage || language;
      recentLangRef.current = replyLang;
      setDetectedLang(replyLang);
      latestClassificationRef.current = res.classification;

      if (res.followUpQuestion && answers.length < 2) {
        setPendingQuestion(res.followUpQuestion);
        setResult(null);
        voiceService.speak(res.followUpQuestion, replyLang, { autoResumeListening: false });
      } else {
        setPendingQuestion(null);
        setResult(res);
        historyRef.current = [
          ...historyRef.current,
          { role: 'assistant', text: res.spokenResponse, language: replyLang },
        ];
        voiceService.speak(res.speechText || res.spokenResponse, replyLang, {
          autoResumeListening: false,
        });
        setVoiceWarning(voiceService.getVoiceWarning());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setError(null);
    try {
      const worker = await createWorker('eng');
      const {
        data: { text },
      } = await worker.recognize(file);
      await worker.terminate();
      const cleaned = text.trim();
      if (!cleaned) {
        setError('Could not read text from this image. Please speak or type the message.');
      } else {
        setMessage(cleaned);
      }
    } catch {
      setError('Screenshot reading failed. Please speak or paste the message instead.');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleFollowUpSubmit = () => {
    if (!pendingQuestion || !followUpInput.trim()) return;
    const updated = [...followUpAnswers, { question: pendingQuestion, answer: followUpInput.trim() }];
    setFollowUpAnswers(updated);
    setFollowUpInput('');
    runAnalysis(message, updated);
  };

  const handleReset = () => {
    voiceService.endConversation();
    setConvActive(false);
    setMessage('');
    setFollowUpAnswers([]);
    setPendingQuestion(null);
    setFollowUpInput('');
    setResult(null);
    setBilingualSummary(null);
    setLiveTranscript('');
    setAiMessage('');
    historyRef.current = [];
    setError(null);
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
          onClick={() => voiceService.speak(greeting, language, { autoResumeListening: false })}
          className="min-h-[48px] inline-flex items-center gap-2 text-[#1d5ce6] font-bold text-base px-4 py-2 rounded-xl bg-[#eef3fd] hover:bg-[#dce7fc]"
        >
          <Volume2 className="w-5 h-5" />
          {language === 'en-IN' ? 'Listen' : 'Sunein'}
        </button>
      </div>

      <div className="soft-card rounded-3xl p-6 border border-slate-100 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {language === 'hi-IN' ? 'क्या यह स्कैम है?' : language === 'hinglish' ? 'Kya Yeh Scam Hai?' : 'Is This a Scam?'}
        </h1>
        <p className="text-lg text-slate-600 leading-relaxed">{greeting}</p>
      </div>

      {/* Hands-Free Real-Time Conversational Voice Panel */}
      <ConversationalVoicePanel
        state={convState}
        isActive={convActive}
        isMuted={isMuted}
        liveTranscript={liveTranscript}
        aiMessage={aiMessage}
        detectedLanguage={detectedLang}
        voiceWarning={voiceWarning}
        errorMessage={error}
        onStart={handleStartConversation}
        onEnd={handleEndConversation}
        onToggleMute={handleToggleMute}
        onInterrupt={handleInterrupt}
      />

      {bilingualSummary && <BilingualSummaryCard data={bilingualSummary} />}

      {result ? (
        <ResultCard result={result} onReset={handleReset} />
      ) : pendingQuestion ? (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 space-y-5 shadow-sm">
          <p className="text-sm font-bold uppercase tracking-wide text-amber-800">
            {language === 'en-IN'
              ? `Quick Question (${followUpAnswers.length + 1} of 2)`
              : `Ek Chhota Sawal (${followUpAnswers.length + 1} / 2)`}
          </p>
          <p className="text-2xl font-bold text-slate-900">{pendingQuestion}</p>

          <VoiceButton onTranscript={(txt) => setFollowUpInput(txt)} disabled={loading} />

          <div className="flex gap-2">
            <input
              type="text"
              value={followUpInput}
              onChange={(e) => setFollowUpInput(e.target.value)}
              placeholder={language === 'en-IN' ? 'Or type your answer...' : 'Ya yahan likhein...'}
              className="flex-1 min-h-[52px] text-lg px-4 py-2 rounded-xl border-2 border-slate-300 focus:border-[#1d5ce6] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleFollowUpSubmit}
              disabled={loading || !followUpInput.trim()}
              className="min-h-[52px] px-6 bg-[#1d5ce6] text-white font-bold text-lg rounded-xl hover:bg-[#174bc0] disabled:opacity-50 inline-flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              {language === 'en-IN' ? 'Send' : 'Bhejein'}
            </button>
          </div>
        </div>
      ) : (
        <div className="soft-card rounded-3xl p-6 border border-slate-100 space-y-5">
          <div className="space-y-2">
            <label htmlFor="scam-message-input" className="block text-lg font-bold text-slate-800">
              {language === 'en-IN'
                ? 'Or paste a message / upload a screenshot:'
                : 'Ya message paste karein / screenshot upload karein:'}
            </label>
            <textarea
              id="scam-message-input"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                language === 'en-IN'
                  ? 'Example: Someone called saying my bank KYC will be blocked...'
                  : 'Jaise: Kisi ne call karke kaha ki bank KYC band ho jayega...'
              }
              className="w-full text-xl p-4 rounded-2xl border-2 border-slate-200 focus:border-[#1d5ce6] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="min-h-[54px] inline-flex items-center justify-center gap-2 bg-slate-100 border-2 border-slate-200 text-slate-900 font-bold text-lg px-5 py-3 rounded-2xl cursor-pointer hover:bg-slate-200">
              {ocrLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <ImageIcon className="w-6 h-6" />}
              <span>
                {ocrLoading
                  ? 'Reading image...'
                  : language === 'en-IN'
                    ? 'Upload Screenshot'
                    : 'Screenshot Upload Karein'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleScreenshotUpload}
                className="hidden"
                disabled={ocrLoading}
              />
            </label>

            <button
              type="button"
              onClick={() => runAnalysis(message, [])}
              disabled={loading || !message.trim()}
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-[#1d5ce6] text-white font-extrabold text-xl px-6 py-3 rounded-2xl hover:bg-[#174bc0] disabled:opacity-50 shadow"
            >
              {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
              {language === 'en-IN' ? 'Check Now' : 'Abhi Jaanch Karein'}
            </button>
          </div>

          {examples.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-base font-bold text-slate-600">
                {language === 'en-IN' ? 'Try a sample message:' : 'Sample try karein:'}
              </p>
              <div className="flex flex-wrap gap-2">
                {examples.slice(0, 3).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setMessage(ex.message)}
                    className="min-h-[44px] text-base bg-[#eef3fd] text-[#1d5ce6] font-semibold px-4 py-2 rounded-xl hover:bg-[#dce7fc]"
                  >
                    {ex.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
