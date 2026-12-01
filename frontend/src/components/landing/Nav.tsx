import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight, Download, CheckCircle2, Lock } from 'lucide-react';
import { TricolourHairline } from '../brand/TricolourHairline';
import { Logo } from '../brand/Logo';
import { Button } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { InstallAppModal } from '../pwa/InstallAppModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useAppStore } from '../../store/useAppStore';
import { TRANSLATIONS } from '../../i18n/translations';

interface HeaderNavItem {
  to: string;
  label: string;
  locked?: boolean;
  lockReason?: string;
}

export const Nav: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, lang, authUser, logout } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';
  const { isInstalled, installApp, showGuideModal, closeGuideModal } = usePWAInstall();

  const portalLinks: HeaderNavItem[] =
    authUser?.role === 'admin'
      ? [
          {
            to: '/driver',
            label: t.navDriver,
            locked: true,
            lockReason: 'Locked while in Admin Mode',
          },
          { to: '/admin', label: t.navAdmin },
          { to: '/fleet', label: t.navFleet },
          { to: '/console', label: t.navMap },
        ]
      : authUser?.role === 'driver'
        ? [
            { to: '/driver', label: t.navDriver },
            { to: '/driver/kyc', label: t.navRegister },
            { to: '/login?role=admin', label: t.navAdmin },
            { to: '/console', label: t.navMap },
          ]
        : [
            { to: '/login?role=driver', label: t.navDriver },
            { to: '/login?role=admin', label: t.navAdmin },
            { to: '/register', label: 'Register' },
            { to: '/about-model', label: 'Risk Model' },
          ];

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-night-950/90 backdrop-blur-md border-b border-white/10">
        <TricolourHairline />
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center shrink-0" aria-label="DISHA Home">
            <Logo size="sm" />
          </Link>

          <div className="hidden lg:flex items-center gap-6 text-sm font-medium text-mist-300">
            {portalLinks.map((item) =>
              item.locked ? (
                <span
                  key={item.to}
                  aria-disabled="true"
                  title={item.lockReason}
                  className="inline-flex items-center gap-1.5 text-mist-300/45 cursor-not-allowed select-none"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </span>
              ) : (
                <Link key={item.to} to={item.to} className="hover:text-saffron-500 transition-colors">
                  {item.label}
                </Link>
              )
            )}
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

            {authUser && (
              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-2 rounded-pill border border-white/15 text-xs font-semibold text-mist-300 hover:text-white transition-colors"
              >
                Logout ({authUser.role})
              </button>
            )}

            <Link to={authUser ? (authUser.role === 'admin' ? '/admin' : '/driver') : '/login'}>
              <Button size="sm" variant="primary" icon={<ArrowRight className="w-4 h-4 ml-1" />}>
                {authUser ? 'Open Portal' : 'Sign In'}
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
            {portalLinks.map((item) =>
              item.locked ? (
                <div
                  key={item.to}
                  aria-disabled="true"
                  title={item.lockReason}
                  className="flex items-center justify-between px-4 py-3 rounded-card bg-night-950/40 border border-white/5 text-sm font-medium text-mist-300/45 cursor-not-allowed select-none"
                >
                  <span>{item.label}</span>
                  <Lock className="w-4 h-4" />
                </div>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-4 py-3 rounded-card bg-night-950/60 border border-white/10 text-sm font-medium"
                >
                  {item.label}
                </Link>
              )
            )}
            {authUser && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void logout();
                }}
                className="w-full text-left px-4 py-3 rounded-card bg-night-950/60 border border-white/10 text-sm font-medium text-risk-blocked"
              >
                Logout ({authUser.role})
              </button>
            )}
          </div>
        )}
      </div>

      <InstallAppModal open={showGuideModal} onClose={closeGuideModal} isInstalled={isInstalled} />
    </>
  );
};
