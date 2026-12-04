import { Shield } from 'lucide-react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { EmergencyBanner } from './components/EmergencyBanner';
import { LanguageSelector } from './components/LanguageSelector';
import { LanguageProvider } from './hooks/useLanguage';
import { EmergencyPage } from './modules/emergency/EmergencyPage';
import { ScamCheckPage } from './modules/scam-detection/ScamCheckPage';
import { ScamDrillPage } from './modules/scam-drill/ScamDrillPage';
import { HomePage } from './pages/HomePage';

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50">
          <EmergencyBanner />

          <header className="bg-navy-900 text-white px-4 py-4 shadow">
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-4">
              <Link to="/" className="flex items-center gap-3">
                <Shield className="w-9 h-9 text-emerald-400" />
                <div>
                  <span className="text-2xl font-extrabold tracking-tight block leading-none">
                    SurakshaSathi
                  </span>
                  <span className="text-xs text-navy-100">
                    Ek awaaz, har digital khatre se suraksha
                  </span>
                </div>
              </Link>
              <LanguageSelector />
            </div>
          </header>

          <main className="flex-1 pb-10">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/scam-check" element={<ScamCheckPage />} />
              <Route path="/emergency" element={<EmergencyPage />} />
              <Route path="/drill" element={<ScamDrillPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
