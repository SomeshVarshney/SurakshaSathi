import { GraduationCap, ShieldAlert, ShieldCheck, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import { voiceService } from '../services/voiceService';

export function HomePage() {
  const { language } = useLanguage();

  const greeting =
    language === 'en-IN'
      ? 'Hello! I will help keep you safe from digital scams.'
      : 'Namaste! Main aapki digital suraksha mein madad karunga.';

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-2xl sm:text-3xl font-extrabold text-navy-900 leading-snug">{greeting}</p>
          <p className="text-base text-slate-600 font-medium">
            Ek awaaz, har digital khatre se suraksha.
          </p>
        </div>
        <button
          type="button"
          onClick={() => voiceService.speak(greeting, language)}
          aria-label="Listen to greeting"
          className="min-w-[54px] min-h-[54px] rounded-2xl bg-navy-800 text-white flex items-center justify-center hover:bg-navy-900 shrink-0 shadow"
        >
          <Volume2 className="w-7 h-7" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5">
        <Link
          to="/scam-check"
          className="min-h-[120px] bg-navy-800 hover:bg-navy-900 text-white rounded-2xl p-6 shadow-md flex items-center gap-5 transition-colors"
        >
          <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-10 h-10 text-emerald-300" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {language === 'en-IN' ? 'IS THIS A SCAM?' : 'IS THIS A SCAM?'}
            </h2>
            <p className="text-lg text-navy-100">
              {language === 'en-IN'
                ? 'Does a message or call seem suspicious?'
                : 'Koi message ya call suspicious lag raha hai?'}
            </p>
          </div>
        </Link>

        <Link
          to="/emergency"
          className="min-h-[120px] bg-red-700 hover:bg-red-800 text-white rounded-2xl p-6 shadow-md flex items-center gap-5 transition-colors"
        >
          <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-10 h-10 text-white" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              I'VE BEEN SCAMMED
            </h2>
            <p className="text-lg text-red-100">
              {language === 'en-IN'
                ? 'If you lost money or shared details, tap here immediately.'
                : 'Agar aapke paise chale gaye hain, yahan dabayein.'}
            </p>
          </div>
        </Link>

        <Link
          to="/drill"
          className="min-h-[120px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl p-6 shadow-md flex items-center gap-5 transition-colors"
        >
          <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <GraduationCap className="w-10 h-10 text-white" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              PRACTISE A SCAM
            </h2>
            <p className="text-lg text-emerald-100">
              {language === 'en-IN'
                ? 'Learn to recognize fake calls safely.'
                : 'Scam ko pehchanna seekhein.'}
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
