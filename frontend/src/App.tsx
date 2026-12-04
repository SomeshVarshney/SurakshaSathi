import { GraduationCap, Home, PhoneCall, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageProvider, useLanguage } from './hooks/useLanguage';
import { EmergencyPage } from './modules/emergency/EmergencyPage';
import { ScamCheckPage } from './modules/scam-detection/ScamCheckPage';
import { ScamDrillPage } from './modules/scam-drill/ScamDrillPage';
import { HomePage } from './pages/HomePage';

function AppShell() {
  const location = useLocation();
  const { language } = useLanguage();

  const navItems = [
    {
      to: '/',
      icon: Home,
      label: language === 'hi-IN' ? 'होम' : 'Home',
    },
    {
      to: '/scam-check',
      icon: ShieldCheck,
      label: language === 'hi-IN' ? 'जांच' : 'Check',
    },
    {
      to: '/emergency',
      icon: ShieldAlert,
      label: language === 'hi-IN' ? '1930 मदद' : '1930 SOS',
    },
    {
      to: '/drill',
      icon: GraduationCap,
      label: language === 'hi-IN' ? 'अभ्यास' : 'Practise',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7fb]">
      {/* Clean White Header matching reference */}
      <header className="bg-white/95 backdrop-blur sticky top-0 z-30 border-b border-slate-100 px-4 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] flex items-center justify-center shadow-sm">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 block leading-none">
                SurakshaSathi
              </span>
              <span className="text-[11px] text-slate-500 font-semibold">
                Ek awaaz, har digital khatre se suraksha
              </span>
            </div>
          </Link>

          <a
            href="tel:1930"
            className="min-h-[44px] inline-flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-extrabold px-4 py-2 rounded-full text-sm sm:text-base transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
            Call 1930
          </a>
        </div>
      </header>

      <main className="flex-1 pb-24">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/scam-check" element={<ScamCheckPage />} />
          <Route path="/emergency" element={<EmergencyPage />} />
          <Route path="/drill" element={<ScamDrillPage />} />
        </Routes>
      </main>

      {/* Clean Bottom Navigation Bar matching reference */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-2 shadow-[0_-4px_20px_rgba(15,23,42,0.05)]"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-2xl text-xs sm:text-sm font-bold transition-colors ${
                  active
                    ? 'text-[#1d5ce6] bg-[#eef3fd]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
