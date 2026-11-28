import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight, Download, CheckCircle2 } from 'lucide-react';
import { TricolourHairline } from '../brand/TricolourHairline';
import { Logo } from '../brand/Logo';
import { Button } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';
import { InstallAppModal } from '../pwa/InstallAppModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useAppStore } from '../../store/useAppStore';

export const Nav: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme } = useAppStore();
  const isLight = theme === 'light';
  const { isInstalled, installApp, showGuideModal, closeGuideModal } = usePWAInstall();

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-night-950/90 backdrop-blur-md border-b border-white/10">
        <TricolourHairline />
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center shrink-0" aria-label="DISHA Home">
            <Logo size="sm" />
          </Link>

          {/* Clean Plain-English Portal Links */}
          <div className="hidden lg:flex items-center gap-6 text-sm font-medium text-mist-300">
            <Link to="/driver" className="hover:text-saffron-500 transition-colors">Driver Mode</Link>
            <Link to="/register" className="hover:text-saffron-500 transition-colors">Driver KYC</Link>
            <Link to="/admin" className="hover:text-saffron-500 transition-colors">Admin Portal</Link>
            <Link to="/fleet" className="hover:text-saffron-500 transition-colors">Fleet</Link>
          </div>

          {/* Right Actions: Theme + Install PWA App + Live Console */}
          <div className="hidden sm:flex items-center gap-2.5">
            <ThemeToggle />

            <button
              type="button"
              onClick={installApp}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-pill border text-xs font-semibold transition-colors ${
                isLight
                  ? 'bg-white border-ink-900/15 text-ink-900 hover:border-saffron-500'
                  : 'bg-night-900 border-white/15 text-always-white hover:border-saffron-500'
              }`}
            >
              {isInstalled ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-risk-low" />
                  <span>App Installed</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-saffron-500" />
                  <span>Install App</span>
                </>
              )}
            </button>

            <Link to="/console">
              <Button size="sm" variant="primary" icon={<ArrowRight className="w-4 h-4 ml-1" />}>
                Open Console
              </Button>
            </Link>
          </div>

          {/* Mobile Quick Controls */}
          <div className="flex sm:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={installApp}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-saffron-500 text-always-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install</span>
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

        {/* Clean Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="sm:hidden px-4 pb-4 pt-2 border-t border-white/10 space-y-2 bg-night-900">
            {[
              { to: '/console', label: 'Live Corridor Map' },
              { to: '/driver', label: 'Driver Mode & Voice' },
              { to: '/register', label: 'Driver Registration (DigiLocker)' },
              { to: '/admin', label: 'Admin Fleet & Live MDVR' },
              { to: '/report', label: 'Submit Hazard Report' },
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
