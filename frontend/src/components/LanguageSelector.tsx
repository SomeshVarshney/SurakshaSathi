import { useLanguage } from '../hooks/useLanguage';
import { SupportedLanguage } from '../types';

const OPTIONS: Array<{ value: SupportedLanguage; label: string }> = [
  { value: 'hi-IN', label: 'हिन्दी' },
  { value: 'en-IN', label: 'English' },
  { value: 'hinglish', label: 'Hinglish' },
];

export function LanguageSelector() {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      className="w-full grid grid-cols-3 rounded-full bg-[#eaf0fc] p-1.5"
      role="group"
      aria-label="Language selector"
    >
      {OPTIONS.map((opt) => {
        const active = language === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setLanguage(opt.value)}
            className={`min-h-[48px] px-4 py-2 text-base font-bold rounded-full transition-all ${
              active
                ? 'bg-[#1d5ce6] text-white shadow-md'
                : 'text-slate-700 hover:text-[#1d5ce6]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
