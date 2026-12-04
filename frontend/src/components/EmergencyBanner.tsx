import { PhoneCall, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';

export function EmergencyBanner() {
  const { language } = useLanguage();

  const label =
    language === 'hi-IN'
      ? 'Paise gaye? Abhi 1930 par call karein'
      : language === 'hinglish'
        ? 'Paise gaye? Turant 1930 par call karein'
        : 'Lost money? Call 1930 immediately';

  return (
    <div className="bg-red-700 text-white px-4 py-3 shadow-md">
      <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-lg font-bold">
          <ShieldAlert className="w-6 h-6 shrink-0" />
          <span>{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="tel:1930"
            className="min-h-[48px] inline-flex items-center gap-2 bg-white text-red-800 font-extrabold px-4 py-2 rounded-xl text-lg shadow hover:bg-red-50"
          >
            <PhoneCall className="w-5 h-5" />
            Call 1930
          </a>
          <Link
            to="/emergency"
            className="min-h-[48px] inline-flex items-center bg-red-900 text-white font-semibold px-4 py-2 rounded-xl text-base hover:bg-red-950"
          >
            {language === 'en-IN' ? 'Help Now' : 'Madad'}
          </Link>
        </div>
      </div>
    </div>
  );
}
