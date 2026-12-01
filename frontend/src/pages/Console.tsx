import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { TricolourHairline } from '../components/brand/TricolourHairline';
import { Logo } from '../components/brand/Logo';
import { CorridorMap } from '../components/map/CorridorMap';
import { PlannerPanel } from '../components/console/PlannerPanel';
import { WhyDrawer } from '../components/console/WhyDrawer';
import { SimulatorDock } from '../components/console/SimulatorDock';
import { Toasts } from '../components/console/Toasts';
import { DispatcherChat } from '../components/console/DispatcherChat';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { RouteMode } from '../api/types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  HelpCircle,
  Mic,
  PhoneCall,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Lock,
  LogOut,
} from 'lucide-react';

export const Console: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    authUser,
    logout,
    fetchInitialData,
    configureTrip,
    connectWebSocket,
    disconnectWebSocket,
    connectionStatus,
    selectedSegment,
    isWhyDrawerOpen,
    setWhyDrawerOpen,
    setVoiceAgentOpen,
    activeTripBanner,
    lang,
    theme,
  } = useAppStore();

  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';
  const [plannerOpen, setPlannerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const qOrigin = searchParams.get('origin');
    const qDest = searchParams.get('destination');
    const qMode = searchParams.get('mode') as RouteMode | null;

    if (qOrigin && qDest) {
      configureTrip(qOrigin, qDest, qMode || 'safest');
    } else {
      fetchInitialData();
    }
    connectWebSocket();
    return () => disconnectWebSocket();
  }, [searchParams, configureTrip, fetchInitialData, connectWebSocket, disconnectWebSocket]);

  const isConnected = connectionStatus === 'connected';

  return (
    <div className={`h-[100dvh] w-screen flex flex-col overflow-hidden ${isLight ? 'bg-paper-50 text-ink-900' : 'bg-night-950 text-white'}`}>
      <TricolourHairline />

      {/* Minimal, Aesthetic Console Header */}
      <header className="h-14 sm:h-16 py-2 bg-night-900/95 border-b border-white/10 px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-30 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" aria-label="DISHA Home" className="shrink-0">
            <Logo size="sm" />
          </Link>

          <nav className="hidden lg:flex items-center gap-1 p-1 bg-night-950 rounded-pill border border-white/10 text-xs font-medium">
            {[
              { to: '/console', label: t.navMap, active: true, locked: false },
              {
                to: '/driver',
                label: t.navDriver,
                active: false,
                locked: authUser?.role === 'admin',
                lockReason: 'Locked while in Admin Mode',
              },
              {
                to: '/driver/kyc',
                label: t.navRegister,
                active: false,
                locked: authUser?.role === 'admin',
                lockReason: 'Locked while in Admin Mode',
              },
              {
                to: '/admin',
                label: t.navAdmin,
                active: false,
                locked: authUser?.role !== 'admin',
                lockReason: 'Locked while in Driver Mode',
              },
              {
                to: '/fleet',
                label: t.navFleet,
                active: false,
                locked: authUser?.role !== 'admin',
                lockReason: 'Locked while in Driver Mode',
              },
              { to: '/report', label: t.navReport, active: false, locked: false },
            ].map((item) =>
              item.locked ? (
                <span
                  key={item.to}
                  aria-disabled="true"
                  title={item.lockReason}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill whitespace-nowrap text-mist-300/40 cursor-not-allowed select-none"
                >
                  <Lock className="w-3 h-3" />
                  <span>{item.label}</span>
                </span>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded-pill whitespace-nowrap transition-colors ${
                    item.active
                      ? 'bg-chakra-500 text-always-white font-semibold shadow-card'
                      : 'text-mist-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>
        </div>

        {/* Clean Right Controls: Live Dot, Why Risk, SOS, Sarathi Voice, 5-Language, Theme */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill border border-white/10 text-[11px] font-mono text-mist-300">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-risk-low animate-pulse' : 'bg-risk-high'}`} />
            <span>{t.liveStatus}</span>
          </span>

          {selectedSegment && (
            <button
              type="button"
              onClick={() => setWhyDrawerOpen(!isWhyDrawerOpen)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-pill bg-night-950 hover:bg-night-800 text-[11px] sm:text-xs font-medium text-mist-300 border border-white/10 transition-colors"
              title="Inspect Why this risk?"
            >
              <HelpCircle className="w-3.5 h-3.5 text-saffron-500" />
              <span className="hidden xs:inline sm:inline">{t.whyRisk}</span>
            </button>
          )}

          <a
            href="tel:112"
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-risk-blocked/15 border border-risk-blocked/40 text-risk-blocked text-xs font-bold"
            title="Emergency 112"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>112</span>
          </a>

          <button
            type="button"
            onClick={() => setVoiceAgentOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors"
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.sarathi}</span>
          </button>

          {authUser && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill border border-white/15 hover:bg-white/10 text-mist-300 hover:text-white text-xs font-medium transition-colors"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}

          <LanguageSwitcher compact />
          <ThemeToggle />
        </div>
      </header>

      {/* Active Driver Trip Banner (when launched from Driver Portal) */}
      {activeTripBanner && authUser?.role === 'driver' && (
        <div className="px-4 py-2 bg-risk-low/15 border-b border-risk-low/30 flex items-center justify-between text-xs font-medium shrink-0">
          <span className="inline-flex items-center gap-2 text-risk-low font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t.tripActiveBanner}</span>
          </span>
          <Link to="/driver" className="text-saffron-500 hover:underline font-semibold shrink-0 ml-3">
            ← {t.navDriver}
          </Link>
        </div>
      )}

      {/* Main Map-First Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row relative overflow-hidden pb-16 sm:pb-0">
        {/* Clean Collapsible Route Planner (Overlay sheet on mobile, docked sidebar on desktop) */}
        {plannerOpen && <PlannerPanel onCloseMobile={() => setPlannerOpen(false)} />}

        {/* Full-Bleed Map Hero */}
        <main className="flex-1 relative min-h-0 h-full w-full">
          {/* Floating Toggle to Expand/Collapse Planner (Works on BOTH Mobile & Desktop) */}
          <button
            type="button"
            onClick={() => setPlannerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 absolute top-3 left-3 sm:top-4 sm:left-4 z-20 px-3 py-2 rounded-pill bg-night-900/92 hover:bg-night-800 border border-white/15 text-xs font-semibold text-always-white backdrop-blur-md shadow-panel active:scale-95 transition-all"
            title={plannerOpen ? 'Maximize map' : 'Show trip planner'}
          >
            {plannerOpen ? <PanelLeftClose className="w-4 h-4 text-saffron-500" /> : <PanelLeftOpen className="w-4 h-4 text-saffron-500" />}
            <span>{plannerOpen ? 'Map' : t.consolePlannerTitle}</span>
          </button>

          <CorridorMap />
          <Toasts />
          {authUser?.role === 'admin' && <SimulatorDock />}
          <DispatcherChat />
        </main>

        <WhyDrawer />
      </div>

      <VoiceAgentHUD />
      <MobileBottomNav />
    </div>
  );
};

export default Console;
