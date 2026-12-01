import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Map, Navigation, UserCheck, Shield, LogIn, UserPlus, Truck, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { TRANSLATIONS } from '../../i18n/translations';

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const { theme, lang, authUser } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';

  const tabs =
    authUser?.role === 'admin'
      ? [
          { to: '/', label: t.navHome, icon: Home },
          { to: '/console', label: t.navMap, icon: Map },
          { to: '/admin', label: t.navAdmin, icon: Shield },
          { to: '/fleet', label: t.navFleet, icon: Truck },
          { to: '/report', label: t.navReport, icon: AlertTriangle },
        ]
      : authUser?.role === 'driver'
        ? [
            { to: '/', label: t.navHome, icon: Home },
            { to: '/console', label: t.navMap, icon: Map },
            { to: '/driver', label: t.navDriver, icon: Navigation },
            { to: '/driver/kyc', label: t.navRegister, icon: UserCheck },
            { to: '/report', label: t.navReport, icon: AlertTriangle },
          ]
        : [
            { to: '/', label: t.navHome, icon: Home },
            { to: '/login', label: 'Sign In', icon: LogIn },
            { to: '/register', label: 'Register', icon: UserPlus },
            { to: '/about-model', label: 'Model', icon: Shield },
          ];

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
      <div className={`grid ${tabs.length === 4 ? 'grid-cols-4' : 'grid-cols-5'} h-16`}>
        {tabs.map((tab) => {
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
              <div className={`px-3 py-1 rounded-pill transition-colors ${active ? 'bg-saffron-500/15' : ''}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-medium leading-none truncate max-w-[64px]">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
