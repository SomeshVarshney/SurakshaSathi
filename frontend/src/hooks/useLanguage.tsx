import React, { createContext, useContext, useState } from 'react';
import { voiceService } from '../services/voiceService';
import { SupportedLanguage } from '../types';

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'hi-IN',
  setLanguage: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLangState] = useState<SupportedLanguage>('hi-IN');

  const setLanguage = (lang: SupportedLanguage) => {
    setLangState(lang);
    voiceService.setLanguage(lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
