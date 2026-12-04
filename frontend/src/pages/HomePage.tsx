import {
  ArrowRight,
  GraduationCap,
  HeartHandshake,
  LockKeyhole,
  Mic,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../hooks/useLanguage';
import { voiceService } from '../services/voiceService';

export function HomePage() {
  const { language } = useLanguage();

  const greeting =
    language === 'hi-IN'
      ? 'नमस्ते! मैं आपकी डिजिटल सुरक्षा में मदद करूंगा।'
      : language === 'hinglish'
        ? 'Namaste! Main aapki digital suraksha mein madad karunga.'
        : 'Hello! I will help keep you safe from digital scams.';

  const subtitle =
    language === 'hi-IN'
      ? 'हिंदी, अंग्रेज़ी या हिंग्लिश में बोलें — संदिग्ध कॉल जांचें, 1930 मदद लें या अभ्यास करें।'
      : language === 'hinglish'
        ? 'Hindi, English ya Hinglish mein bolein — call check karein, 1930 madad lein ya practice karein.'
        : 'Speak in Hindi, English, or Hinglish to check suspicious calls, get 1930 help, or practise safely.';

  return (
    <div className="max-w-3xl mx-auto px-4 py-5 space-y-5">
      {/* Language Pill Switcher */}
      <LanguageSelector />

      {/* Authentic SurakshaSathi Voice-First Hero Card */}
      <section className="soft-card rounded-3xl p-6 sm:p-7 border border-blue-100 bg-gradient-to-br from-white via-white to-[#eef3fd] space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 bg-[#eef3fd] text-[#1d5ce6] px-3.5 py-1.5 rounded-full text-sm font-bold">
              <HeartHandshake className="w-4 h-4" />
              {language === 'hi-IN'
                ? 'आपका वॉइस सुरक्षा साथी'
                : language === 'hinglish'
                  ? 'Aapka Voice Suraksha Saathi'
                  : 'Your Voice Safety Companion'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
              {greeting}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">{subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => voiceService.speak(greeting, language)}
            aria-label="Listen to greeting"
            className="min-w-[52px] min-h-[52px] rounded-2xl bg-[#eef3fd] hover:bg-[#dce7fc] text-[#1d5ce6] flex items-center justify-center shrink-0 transition-colors"
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>

        <Link
          to="/scam-check"
          className="min-h-[58px] w-full rounded-full bg-[#1d5ce6] hover:bg-[#174bc0] text-white font-extrabold text-lg sm:text-xl px-6 py-3.5 shadow-lg shadow-blue-600/20 flex items-center justify-center gap-3 transition-all active:scale-[0.99]"
        >
          <Mic className="w-6 h-6" />
          <span>
            {language === 'hi-IN'
              ? 'बोलकर स्कैम जांचें'
              : language === 'hinglish'
                ? 'Bolkar Scam Check Karein'
                : 'Tap to Check a Scam by Voice'}
          </span>
        </Link>
      </section>

      {/* Three Clean SurakshaSathi Feature Cards: 2 Columns Above + 1 Full-Width Below */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Module A: Is This a Scam? */}
          <Link
            to="/scam-check"
            className="group soft-card rounded-3xl p-5 sm:p-6 border border-slate-100 hover:border-[#1d5ce6]/50 flex flex-col justify-between gap-4 transition-all hover:shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div className="w-14 h-14 rounded-2xl bg-[#eef3fd] text-[#1d5ce6] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <span className="text-xs font-bold bg-[#eef3fd] text-[#1d5ce6] px-3 py-1 rounded-full">
                {language === 'hi-IN' ? 'आवाज़ • फोटो' : 'Voice • OCR'}
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {language === 'hi-IN' ? 'क्या यह स्कैम है?' : 'IS THIS A SCAM?'}
              </h2>
              <p className="text-base text-slate-600">
                {language === 'hi-IN'
                  ? 'संदिग्ध कॉल, WhatsApp मैसेज या स्क्रीनशॉट की जांच करें।'
                  : language === 'hinglish'
                    ? 'Suspicious call, WhatsApp message ya screenshot check karein.'
                    : 'Verify a suspicious call, WhatsApp message, or screenshot.'}
              </p>
            </div>
            <div className="flex items-center justify-between text-sm font-bold text-[#1d5ce6] pt-1">
              <span>{language === 'hi-IN' ? 'जांच शुरू करें' : 'Check Now'}</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </Link>

          {/* Module C: Practise a Scam */}
          <Link
            to="/drill"
            className="group soft-card rounded-3xl p-5 sm:p-6 border border-slate-100 hover:border-emerald-400 flex flex-col justify-between gap-4 transition-all hover:shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <GraduationCap className="w-8 h-8" />
              </div>
              <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                {language === 'hi-IN' ? 'सुरक्षित कॉल ड्रिल' : 'Safe Drill'}
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {language === 'hi-IN' ? 'स्कैम का अभ्यास करें' : 'PRACTISE A SCAM'}
              </h2>
              <p className="text-base text-slate-600">
                {language === 'hi-IN'
                  ? 'नकली KYC, कूरियर और डिजिटल अरेस्ट कॉल को पहचानने का अभ्यास करें।'
                  : language === 'hinglish'
                    ? 'Nakli KYC, courier aur digital arrest call pehchanne ka abhyas karein.'
                    : 'Practise spotting fake KYC, courier, and digital arrest calls.'}
              </p>
            </div>
            <div className="flex items-center justify-between text-sm font-bold text-emerald-700 pt-1">
              <span>{language === 'hi-IN' ? 'अभ्यास शुरू करें' : 'Start Drill'}</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </Link>
        </div>

        {/* Module B: I've Been Scammed (Full-width single column below) */}
        <Link
          to="/emergency"
          className="group soft-card rounded-3xl p-5 sm:p-6 border-2 border-red-200 bg-gradient-to-r from-red-50/70 to-white hover:border-red-400 flex items-center justify-between gap-4 transition-all hover:shadow-lg"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-extrabold text-red-900">
                  {language === 'hi-IN' ? 'मेरे साथ धोखाधड़ी हुई है' : "I'VE BEEN SCAMMED"}
                </h2>
                <span className="text-xs font-extrabold bg-red-600 text-white px-2.5 py-0.5 rounded-full">
                  1930 SOS
                </span>
              </div>
              <p className="text-base sm:text-lg text-red-950/80">
                {language === 'hi-IN'
                  ? 'तुरंत 1930 और आधिकारिक बैंक सहायता पाएं, और शिकायत सारांश बनाएं।'
                  : language === 'hinglish'
                    ? 'Turant 1930 aur bank madad paayein, aur incident summary banayein.'
                    : 'Get immediate 1930 guidance, bank steps, and an incident summary.'}
              </p>
            </div>
          </div>
          <ArrowRight className="w-6 h-6 text-red-600 group-hover:translate-x-1 transition-transform shrink-0" />
        </Link>
      </section>

      {/* Authentic Safety & Privacy Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="soft-card rounded-2xl p-4 border border-slate-100 flex items-center gap-3">
          <LockKeyhole className="w-5 h-5 text-[#1d5ce6] shrink-0" />
          <span className="text-sm font-bold text-slate-800">
            {language === 'hi-IN' ? 'कभी OTP या PIN नहीं पूछता' : 'Never asks for OTP or PIN'}
          </span>
        </div>
        <div className="soft-card rounded-2xl p-4 border border-slate-100 flex items-center gap-3">
          <PhoneCall className="w-5 h-5 text-red-600 shrink-0" />
          <span className="text-sm font-bold text-slate-800">
            {language === 'hi-IN' ? 'केवल 1930 और आधिकारिक बैंक' : 'Official 1930 & Bank Steps'}
          </span>
        </div>
        <div className="soft-card rounded-2xl p-4 border border-slate-100 flex items-center gap-3">
          <Volume2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <span className="text-sm font-bold text-slate-800">
            {language === 'hi-IN' ? 'कोई बातचीत सेव नहीं होती' : 'Zero Conversations Stored'}
          </span>
        </div>
      </section>
    </div>
  );
}
