import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight, Download, CheckCircle2 } from 'lucide-react';
import { TricolourHairline } from '../brand/TricolourHairline';
import { Logo } from '../brand/Logo';
import { Button } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { InstallAppModal } from '../pwa/InstallAppModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useAppStore } from '../../store/useAppStore';
import { TRANSLATIONS } from '../../i18n/translations';

export const Nav: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, lang } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';
  const { isInstalled, installApp, showGuideModal, closeGuideModal } = usePWAInstall();

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-night-950/90 backdrop-blur-md border-b border-white/10">
        <TricolourHairline />
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center shrink-0" aria-label="DISHA Home">
            <Logo size="sm" />
          </Link>

          <div className="hidden lg:flex items-center gap-6 text-sm font-medium text-mist-300">
            <Link to="/driver" className="hover:text-saffron-500 transition-colors">{t.navDriver}</Link>
            <Link to="/register" className="hover:text-saffron-500 transition-colors">{t.navRegister}</Link>
            <Link to="/admin" className="hover:text-saffron-500 transition-colors">{t.navAdmin}</Link>
            <Link to="/fleet" className="hover:text-saffron-500 transition-colors">{t.navFleet}</Link>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />

            <button
              type="button"
              onClick={installApp}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-pill border text-xs font-semibold transition-colors ${
                isLight
                  ? 'bg-white border-ink-900/15 text-ink-900 hover:border-saffron-500'
                  : 'bg-night-900 border-white/15 text-always-white hover:border-saffron-500'
              }`}
            >
              {isInstalled ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-risk-low" />
                  <span>{t.appInstalled}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-saffron-500" />
                  <span>{t.installApp}</span>
                </>
              )}
            </button>

            <Link to="/console">
              <Button size="sm" variant="primary" icon={<ArrowRight className="w-4 h-4 ml-1" />}>
                {t.openConsole}
              </Button>
            </Link>
          </div>

          <div className="flex sm:hidden items-center gap-1.5">
            <LanguageSwitcher compact />
            <ThemeToggle />
            <button
              type="button"
              onClick={installApp}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-saffron-500 text-always-white text-xs font-semibold"
              aria-label={t.installApp}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="p-2 rounded-card border border-white/15"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>

        {mobileMenuOpen && (
          <div className="sm:hidden px-4 pb-4 pt-2 border-t border-white/10 space-y-2 bg-night-900">
            {[
              { to: '/console', label: t.openConsole },
              { to: '/driver', label: t.navDriver },
              { to: '/register', label: t.navRegister },
              { to: '/admin', label: t.navAdmin },
              { to: '/report', label: t.navReport },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-4 py-3 rounded-card bg-night-950/60 border border-white/10 text-sm font-medium"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      <InstallAppModal open={showGuideModal} onClose={closeGuideModal} isInstalled={isInstalled} />
    </>
  );
};
