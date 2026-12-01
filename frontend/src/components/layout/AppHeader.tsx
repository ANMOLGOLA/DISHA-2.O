import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mic, Lock, LogOut, LogIn } from 'lucide-react';
import { TricolourHairline } from '../brand/TricolourHairline';
import { Logo } from '../brand/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { useAppStore } from '../../store/useAppStore';
import { TRANSLATIONS } from '../../i18n/translations';

interface AppNavItem {
  to: string;
  label: string;
  locked?: boolean;
  lockReason?: string;
}

export const AppHeader: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { authUser, logout, connectionStatus, setVoiceAgentOpen, connectWebSocket, lang } = useAppStore();
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    connectWebSocket();
  }, [connectWebSocket]);

  const navItems: AppNavItem[] =
    authUser?.role === 'admin'
      ? [
          { to: '/console', label: t.navMap },
          { to: '/driver', label: t.navDriver, locked: true, lockReason: 'Locked: Admins cannot access Driver Mode' },
          { to: '/driver/kyc', label: t.navRegister, locked: true, lockReason: 'Locked: Admins cannot access Driver KYC' },
          { to: '/admin', label: t.navAdmin },
          { to: '/fleet', label: t.navFleet },
          { to: '/report', label: t.navReport },
        ]
      : authUser?.role === 'driver'
        ? [
            { to: '/console', label: t.navMap },
            { to: '/driver', label: t.navDriver },
            { to: '/driver/kyc', label: t.navRegister },
            { to: '/admin', label: t.navAdmin, locked: true, lockReason: 'Locked: Drivers cannot access Admin Dashboard' },
            { to: '/fleet', label: t.navFleet, locked: true, lockReason: 'Locked: Drivers cannot access Fleet Admin' },
            { to: '/report', label: t.navReport },
          ]
        : [
            { to: '/login?role=driver', label: t.navDriver },
            { to: '/login?role=admin', label: t.navAdmin },
            { to: '/register', label: 'Register' },
          ];

  const isConnected = connectionStatus === 'connected';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="sticky top-0 z-40 w-full">
      <TricolourHairline />
      <header className="h-16 bg-night-900/95 border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-2 backdrop-blur-md">
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <Link to="/" aria-label="DISHA Home" className="shrink-0">
            <Logo size="sm" />
          </Link>

          <nav className="hidden lg:flex items-center gap-1 p-1 bg-night-950 rounded-pill border border-white/10 text-xs font-medium">
            {navItems.map((item) => {
              if (item.locked) {
                return (
                  <span
                    key={item.to}
                    aria-disabled="true"
                    title={item.lockReason}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill whitespace-nowrap text-mist-300/40 cursor-not-allowed select-none"
                  >
                    <Lock className="w-3 h-3" />
                    <span>{item.label}</span>
                  </span>
                );
              }
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3.5 py-1.5 rounded-pill whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-chakra-500 text-always-white font-semibold shadow-card'
                      : 'text-mist-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill border border-white/10 text-[11px] font-mono text-mist-300"
            title="Live backend WebSocket status"
          >
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-risk-low animate-pulse' : 'bg-risk-high'}`} />
            <span>{t.liveStatus}</span>
          </span>

          {authUser ? (
            <>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill border border-white/10 text-[11px] font-mono text-always-white bg-night-950/70">
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${
                    authUser.role === 'admin'
                      ? 'bg-chakra-500/25 text-chakra-500'
                      : 'bg-saffron-500/20 text-saffron-500'
                  }`}
                >
                  {authUser.role}
                </span>
                <span className="max-w-[100px] truncate">{authUser.full_name}</span>
              </span>

              <button
                type="button"
                onClick={() => setVoiceAgentOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors whitespace-nowrap"
                title="Launch Sarathi Voice"
              >
                <Mic className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.sarathi}</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill border border-white/15 hover:bg-white/10 text-mist-300 hover:text-white text-xs font-medium transition-colors whitespace-nowrap"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Link>
          )}

          <LanguageSwitcher compact />
          <ThemeToggle />
        </div>
      </header>

      <nav className="hidden sm:flex lg:hidden items-center gap-1.5 overflow-x-auto px-4 py-2 bg-night-900 border-b border-white/10 text-xs font-medium">
        {navItems.map((item) => {
          if (item.locked) {
            return (
              <span
                key={item.to}
                aria-disabled="true"
                title={item.lockReason}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-pill whitespace-nowrap text-mist-300/40 cursor-not-allowed select-none"
              >
                <Lock className="w-3 h-3" />
                <span>{item.label}</span>
              </span>
            );
          }
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-3 py-1 rounded-pill whitespace-nowrap ${
                active ? 'bg-chakra-500 text-always-white font-semibold' : 'text-mist-300'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
