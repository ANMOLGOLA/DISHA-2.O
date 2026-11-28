import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Map, Navigation, UserCheck, Shield } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/console', label: 'Map', icon: Map },
  { to: '/driver', label: 'Driver', icon: Navigation },
  { to: '/register', label: 'Register', icon: UserCheck },
  { to: '/admin', label: 'Admin', icon: Shield },
];

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const { theme } = useAppStore();
  const isLight = theme === 'light';

  return (
    <nav
      aria-label="Mobile navigation"
      className={`sm:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl transition-colors ${
        isLight
          ? 'bg-white/95 border-ink-900/12 text-ink-900'
          : 'bg-night-900/95 border-white/12 text-white'
      }`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-5 h-16">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                active
                  ? 'text-saffron-500 font-semibold'
                  : isLight
                    ? 'text-ink-900/60 hover:text-ink-900'
                    : 'text-mist-300 hover:text-white'
              }`}
            >
              <div
                className={`px-3 py-1 rounded-pill transition-colors ${
                  active ? 'bg-saffron-500/15' : ''
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono leading-none">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
