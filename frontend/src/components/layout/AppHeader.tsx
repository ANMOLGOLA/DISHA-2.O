import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mic } from 'lucide-react';
import { TricolourHairline } from '../brand/TricolourHairline';
import { Logo } from '../brand/Logo';
import { Pill } from '../ui/Pill';
import { ThemeToggle } from '../ui/ThemeToggle';
import { useAppStore } from '../../store/useAppStore';

const NAV_ITEMS = [
  { to: '/console', label: 'Console' },
  { to: '/driver', label: 'Driver Mode' },
  { to: '/admin', label: 'Admin Mode' },
  { to: '/fleet', label: 'Fleet & Alerts' },
  { to: '/report', label: 'Field Report' },
  { to: '/about-model', label: 'AI Model' },
];

export const AppHeader: React.FC = () => {
  const { pathname } = useLocation();
  const { connectionStatus, setVoiceAgentOpen, connectWebSocket } = useAppStore();

  useEffect(() => {
    connectWebSocket();
  }, [connectWebSocket]);

  return (
    <div className="sticky top-0 z-40 w-full">
      <TricolourHairline />
      <header className="h-16 bg-night-900/95 border-b border-white/10 px-4 sm:px-6 flex items-center justify-between backdrop-blur-md">
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <Link to="/" aria-label="DISHA Home" className="shrink-0">
            <Logo size="sm" />
          </Link>

          <nav className="hidden lg:flex items-center gap-1 p-1 bg-night-950 rounded-pill border border-white/10 text-xs font-mono">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded-pill whitespace-nowrap transition-colors ${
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

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Pill variant="live" className="hidden xl:inline-flex" />
          <Pill
            variant={connectionStatus === 'connected' ? 'connected' : 'cached'}
            className="hidden sm:inline-flex"
          />
          <button
            type="button"
            onClick={() => setVoiceAgentOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-mono font-semibold transition-colors whitespace-nowrap"
            title="Launch Sarathi Voice Agent"
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sarathi Voice</span>
          </button>
          <ThemeToggle />
        </div>
      </header>

      {/* Compact mobile/tablet tab bar */}
      <nav className="flex lg:hidden items-center gap-1.5 overflow-x-auto px-4 py-2 bg-night-900 border-b border-white/10 text-xs font-mono">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-2.5 py-1 rounded-pill whitespace-nowrap ${
                active
                  ? 'bg-chakra-500 text-always-white font-semibold'
                  : 'text-mist-300'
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
