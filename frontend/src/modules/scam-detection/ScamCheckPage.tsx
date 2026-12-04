import { ArrowLeft, Image as ImageIcon, Loader2, Send, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createWorker } from 'tesseract.js';
import { ResultCard } from '../../components/ResultCard';
import { VoiceButton } from '../../components/VoiceButton';
import { useLanguage } from '../../hooks/useLanguage';
import { apiService } from '../../services/apiService';
import { voiceService } from '../../services/voiceService';
import { FollowUpAnswer, ScamAnalyzeResponse, SyntheticScamExample } from '../../types';

export function ScamCheckPage() {
  const { language } = useLanguage();
  const [message, setMessage] = useState('');
  const [followUpAnswers, setFollowUpAnswers] = useState<FollowUpAnswer[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [followUpInput, setFollowUpInput] = useState('');
  const [result, setResult] = useState<ScamAnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [examples, setExamples] = useState<SyntheticScamExample[]>([]);

  const greeting =
    language === 'hi-IN'
      ? 'Namaste! Aap mujhe woh message ya call bataiye jiske baare mein aapko shak hai.'
      : language === 'hinglish'
        ? 'Namaste! Mujhe woh message ya call batayein jis par aapko doubt hai.'
        : 'Tell me about the message or call that concerns you.';

  useEffect(() => {
    voiceService.speak(greeting, language);
    apiService.getScamExamples().then(setExamples).catch(() => {});
    return () => {
      voiceService.cancelSpeech();
      voiceService.stopListening();
    };
  }, [language]);

  const runAnalysis = async (msgText: string, answers: FollowUpAnswer[]) => {
    if (!msgText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.analyzeScam(msgText.trim(), language, answers);
      if (res.followUpQuestion && answers.length < 2) {
        setPendingQuestion(res.followUpQuestion);
        setResult(null);
        voiceService.speak(res.followUpQuestion, language);
      } else {
        setPendingQuestion(null);
        setResult(res);
        voiceService.speak(res.spokenResponse, language);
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
    voiceService.cancelSpeech();
    setMessage('');
    setFollowUpAnswers([]);
    setPendingQuestion(null);
    setFollowUpInput('');
    setResult(null);
    setError(null);
    voiceService.speak(greeting, language);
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
          onClick={() => voiceService.speak(greeting, language)}
          className="min-h-[48px] inline-flex items-center gap-2 text-navy-800 font-semibold text-base px-3 py-2 rounded-xl bg-navy-50 hover:bg-navy-100"
        >
          <Volume2 className="w-5 h-5" />
          {language === 'en-IN' ? 'Listen' : 'Sunein'}
        </button>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          {language === 'en-IN' ? 'Is This a Scam?' : 'Kya Yeh Scam Hai?'}
        </h1>
        <p className="text-xl text-slate-700 leading-relaxed">{greeting}</p>
      </div>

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

          <VoiceButton
            onTranscript={(txt) => setFollowUpInput(txt)}
            disabled={loading}
          />

          <div className="flex gap-2">
            <input
              type="text"
              value={followUpInput}
              onChange={(e) => setFollowUpInput(e.target.value)}
              placeholder={language === 'en-IN' ? 'Or type your answer...' : 'Ya yahan likhein...'}
              className="flex-1 min-h-[52px] text-lg px-4 py-2 rounded-xl border-2 border-slate-300 focus:border-navy-800 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleFollowUpSubmit}
              disabled={loading || !followUpInput.trim()}
              className="min-h-[52px] px-6 bg-navy-800 text-white font-bold text-lg rounded-xl hover:bg-navy-900 disabled:opacity-50 inline-flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              {language === 'en-IN' ? 'Send' : 'Bhejein'}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6">
          <VoiceButton
            onTranscript={(txt) => setMessage(txt)}
            disabled={loading}
          />

          <div className="space-y-2">
            <label htmlFor="scam-message-input" className="block text-lg font-bold text-slate-800">
              {language === 'en-IN'
                ? 'Message or call details (you can speak, paste, or upload a screenshot):'
                : 'Message ya call ki jankari (boliye, paste karein, ya screenshot dalein):'}
            </label>
            <textarea
              id="scam-message-input"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                language === 'en-IN'
                  ? 'Example: Someone called saying my bank KYC will be blocked...'
                  : 'Jaise: Kisi ne call karke kaha ki bank KYC band ho jayega...'
              }
              className="w-full text-xl p-4 rounded-xl border-2 border-slate-300 focus:border-navy-800 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="min-h-[54px] inline-flex items-center justify-center gap-2 bg-slate-100 border-2 border-slate-300 text-slate-900 font-bold text-lg px-5 py-3 rounded-xl cursor-pointer hover:bg-slate-200">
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
              className="min-h-[54px] flex-1 inline-flex items-center justify-center gap-2 bg-emerald-700 text-white font-extrabold text-xl px-6 py-3 rounded-xl hover:bg-emerald-800 disabled:opacity-50 shadow"
            >
              {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
              {language === 'en-IN' ? 'Check Now' : 'Abhi Jaanch Karein'}
            </button>
          </div>

          {examples.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <p className="text-base font-bold text-slate-600">
                {language === 'en-IN' ? 'Try a sample message:' : 'Sample try karein:'}
              </p>
              <div className="flex flex-wrap gap-2">
                {examples.slice(0, 3).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setMessage(ex.message)}
                    className="min-h-[44px] text-base bg-navy-50 text-navy-900 font-semibold px-4 py-2 rounded-xl hover:bg-navy-100 border border-navy-100"
                  >
                    {ex.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-2 border-red-400 text-red-900 rounded-xl p-4 text-lg font-medium" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
