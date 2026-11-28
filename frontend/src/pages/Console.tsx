import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { TricolourHairline } from '../components/brand/TricolourHairline';
import { Logo } from '../components/brand/Logo';
import { Pill } from '../components/ui/Pill';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { CorridorMap } from '../components/map/CorridorMap';
import { PlannerPanel } from '../components/console/PlannerPanel';
import { WhyDrawer } from '../components/console/WhyDrawer';
import { SimulatorDock } from '../components/console/SimulatorDock';
import { Toasts } from '../components/console/Toasts';
import { DispatcherChat } from '../components/console/DispatcherChat';
import { Play, X, ChevronRight, HelpCircle } from 'lucide-react';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';

export const Console: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    fetchInitialData,
    connectWebSocket,
    disconnectWebSocket,
    connectionStatus,
    isPresentationMode,
    togglePresentationMode,
    isGuidedDemo,
    guidedDemoStep,
    startGuidedDemo,
    nextGuidedDemoStep,
    stopGuidedDemo,
    triggerSimulation,
    resetSimulation,
    selectedSegment,
    setWhyDrawerOpen,
    isWhyDrawerOpen,
  } = useAppStore();

  useEffect(() => {
    fetchInitialData();
    connectWebSocket();
    return () => disconnectWebSocket();
  }, [fetchInitialData, connectWebSocket, disconnectWebSocket]);

  // Check query param ?demo=true
  useEffect(() => {
    if (searchParams.get('demo') === 'true') {
      startGuidedDemo();
    }
  }, [searchParams, startGuidedDemo]);

  // Presentation mode keyboard shortcut ('P') & Escape for Guided Demo
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePresentationMode();
      } else if (e.key === 'Escape' && isGuidedDemo) {
        e.preventDefault();
        stopGuidedDemo();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [togglePresentationMode, isGuidedDemo, stopGuidedDemo]);

  // Guided demo scripted flow steps
  const demoSteps = [
    {
      step: 1,
      title: 'Active Corridor Telemetry',
      desc: 'Inspecting live North-East highway segments between Guwahati, Shillong, Jowai, and Silchar.',
      action: () => resetSimulation(),
    },
    {
      step: 2,
      title: 'Cloudburst Detected',
      desc: 'Triggering heavy rain front over Jowai plateau (48mm/h precipitation rate).',
      action: () => triggerSimulation('heavy_rain'),
    },
    {
      step: 3,
      title: 'Slope Displacement & Blockage',
      desc: 'Saturated shale triggers mudflow at Km 142. Segment #NH06-JOW-14 marked Blocked.',
      action: () => triggerSimulation('landslide'),
    },
    {
      step: 4,
      title: 'Autonomous Bypass Flip',
      desc: 'Route compare prioritizes Safest Northern Bypass (+14 min ETA, -62% risk exposure).',
      action: () => {},
    },
    {
      step: 5,
      title: 'Dispatched Driver Warning',
      desc: 'Automated audible Telegram dispatch sent to Truck #AS-01-EA-4912 carrying insulin.',
      action: () => {},
    },
    {
      step: 6,
      title: 'Corridor Reset',
      desc: 'Highway maintenance clears obstruction; corridor returns to nominal baseline.',
      action: () => resetSimulation(),
    },
  ];

  const currentDemo = demoSteps[guidedDemoStep - 1] || demoSteps[0];

  const handleStepClick = () => {
    currentDemo.action();
    nextGuidedDemoStep();
  };

  return (
    <div
      className={`h-screen w-screen bg-night-950 text-white font-sans flex flex-col overflow-hidden ${
        isPresentationMode ? 'text-lg' : ''
      }`}
    >
      <TricolourHairline />

      {/* Persistent Top Navigation Bar */}
      <header className="h-16 bg-night-900/95 border-b border-white/10 px-4 sm:px-6 flex items-center justify-between shrink-0 z-30 select-none backdrop-blur-md">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link to="/" aria-label="Back to landing">
            <Logo size="sm" />
          </Link>

          {/* Navigation Tabs (Console / Fleet / Report) */}
          <nav className="hidden md:flex items-center gap-1 p-1 bg-night-950 rounded-pill border border-white/10 text-xs font-mono">
            <Link
              to="/console"
              className="px-3.5 py-1.5 rounded-pill bg-chakra-500 text-white font-semibold shadow-card"
            >
              Console
            </Link>
            <Link
              to="/fleet"
              className="px-3.5 py-1.5 rounded-pill text-mist-300 hover:text-white"
            >
              Fleet & Alerts
            </Link>
            <Link
              to="/report"
              className="px-3.5 py-1.5 rounded-pill text-mist-300 hover:text-white"
            >
              Field Report
            </Link>
            <Link
              to="/driver"
              className="px-3.5 py-1.5 rounded-pill text-mist-300 hover:text-white"
            >
              Driver Mode
            </Link>
            <Link
              to="/admin"
              className="px-3.5 py-1.5 rounded-pill text-mist-300 hover:text-white"
            >
              Admin Mode
            </Link>
          </nav>
        </div>

        {/* Telemetry Status Indicators */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Pill variant="live" className="hidden sm:inline-flex" />
          <Pill variant={connectionStatus === 'connected' ? 'connected' : 'cached'} />
          <Badge simulated={true} className="hidden xs:inline-flex" />

          {/* Why Drawer Trigger */}
          {selectedSegment && (
            <button
              type="button"
              onClick={() => setWhyDrawerOpen(!isWhyDrawerOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill bg-night-950 hover:bg-night-800 text-xs font-mono text-mist-300 border border-white/10"
              title="Inspect Why this risk?"
            >
              <HelpCircle className="w-3.5 h-3.5 text-saffron-500" />
              <span className="hidden sm:inline">Why Risk?</span>
            </button>
          )}

          {/* Guided Demo Button */}
          {!isGuidedDemo && (
            <Button
              size="sm"
              variant="outline"
              onClick={startGuidedDemo}
              icon={<Play className="w-3.5 h-3.5 mr-1 text-saffron-500 fill-saffron-500" />}
              className="text-xs px-3"
            >
              <span className="hidden sm:inline">Guided demo</span>
              <span className="sm:hidden">Demo</span>
            </Button>
          )}

          {/* Presentation Mode Toggle Chip */}
          <button
            type="button"
            onClick={togglePresentationMode}
            className={`px-2 py-1 rounded-card text-[11px] font-mono border hidden lg:inline-block ${
              isPresentationMode
                ? 'bg-chakra-500 text-white border-chakra-400'
                : 'bg-night-950 text-mist-300 border-white/10'
            }`}
            title="Toggle Presentation Mode (Key: P)"
          >
            P: Present
          </button>

          <ThemeToggle />
        </div>
      </header>

      {/* Main Console Workspace: Fixed Height Filling Below Header */}
      <main className="h-[calc(100vh-4rem)] relative flex flex-col lg:flex-row overflow-hidden">
        {/* Left Route Planner Glass Panel */}
        <div className="w-full lg:w-[360px] h-64 lg:h-full shrink-0 z-20 overflow-y-auto">
          <PlannerPanel />
        </div>

        {/* Center Map Canvas */}
        <div className="flex-1 relative w-full h-full min-h-[350px] z-10">
          <CorridorMap />
        </div>

        {/* Right "Why this risk?" Drawer */}
        <WhyDrawer />

        {/* Center Bottom Simulator Dock */}
        <SimulatorDock />

        {/* Top-Right Notification Toasts */}
        <Toasts />

        {/* Bottom-Right AI Dispatcher Chat */}
        <DispatcherChat />
      </main>

      {/* Guided Demo Mode Overlay Banner (1/6) */}
      {isGuidedDemo && (
        <div className="fixed inset-x-0 bottom-0 z-50 p-4 bg-night-950/95 border-t-2 border-saffron-500 shadow-2xl backdrop-blur-xl flex flex-col sm:flex-row items-center justify-between gap-4 animate-slideInUp select-none">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-pill bg-saffron-500 text-night-950 font-mono font-bold text-xs">
              Demo Step {guidedDemoStep}/6
            </span>
            <div>
              <h4 className="font-display font-bold text-sm text-white">
                {currentDemo.title}
              </h4>
              <p className="font-sans text-xs text-mist-300">
                {currentDemo.desc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="primary"
              onClick={handleStepClick}
              icon={<ChevronRight className="w-4 h-4 ml-1" />}
            >
              {guidedDemoStep === 6 ? 'Finish & Reset' : 'Next Step'}
            </Button>
            <button
              type="button"
              onClick={stopGuidedDemo}
              className="text-xs font-mono text-mist-300 hover:text-white flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit (Esc)</span>
            </button>
          </div>
        </div>
      )}

      <VoiceAgentHUD />
      <VoiceOrb />
    </div>
  );
};

export default Console;
