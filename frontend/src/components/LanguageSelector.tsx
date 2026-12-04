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
      className="inline-flex rounded-xl bg-navy-800 p-1 shadow-sm"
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
            className={`min-h-[48px] px-4 py-2 text-base font-semibold rounded-lg transition-colors ${
              active
                ? 'bg-white text-navy-900 shadow'
                : 'text-white hover:bg-navy-700'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
