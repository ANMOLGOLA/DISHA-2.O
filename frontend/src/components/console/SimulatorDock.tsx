import React, { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { CloudRain, AlertTriangle, RotateCcw } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';

export const SimulatorDock: React.FC = () => {
  const {
    triggerSimulation,
    resetSimulation,
    isSimulating,
    activeSimulationEvent,
    lang,
    theme,
  } = useAppStore();

  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        triggerSimulation('heavy_rain');
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        triggerSimulation('landslide');
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        triggerSimulation('no_detour');
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        resetSimulation();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerSimulation, resetSimulation]);

  const basePill = isLight
    ? 'bg-paper-50 hover:bg-ink-900/5 text-ink-900 border-ink-900/12'
    : 'bg-night-950/90 hover:bg-night-800 text-always-white border-white/12';

  return (
    <div className="absolute bottom-3 left-3 right-16 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-20 select-none sm:max-w-[96%]">
      <div
        className={`px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-pill border shadow-2xl backdrop-blur-xl flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar ${
          isLight ? 'bg-white/95 border-ink-900/15' : 'bg-night-900/92 border-white/15'
        }`}
      >
        <button
          type="button"
          disabled={isSimulating}
          onClick={() => triggerSimulation('heavy_rain')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-pill text-xs font-bold border transition-all ${
            activeSimulationEvent === 'heavy_rain'
              ? 'bg-risk-high text-ink-900 border-risk-high'
              : basePill
          }`}
        >
          <CloudRain className="w-3.5 h-3.5 text-risk-high shrink-0" />
          <span>{t.simRain}</span>
        </button>

        <button
          type="button"
          disabled={isSimulating}
          onClick={() => triggerSimulation('landslide')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-pill text-xs font-bold border transition-all ${
            activeSimulationEvent === 'landslide'
              ? 'bg-risk-blocked text-always-white border-risk-blocked'
              : basePill
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-risk-blocked shrink-0" />
          <span>{t.simLandslide}</span>
        </button>

        <button
          type="button"
          disabled={isSimulating}
          onClick={() => triggerSimulation('no_detour')}
          className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-pill text-xs font-bold border transition-all ${
            activeSimulationEvent === 'no_detour'
              ? 'bg-risk-blocked text-always-white border-risk-blocked'
              : basePill
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-risk-blocked shrink-0" />
          <span>{t.simSpineCut}</span>
        </button>

        <button
          type="button"
          disabled={isSimulating}
          onClick={() => resetSimulation()}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-pill text-xs font-semibold border transition-all ${basePill}`}
        >
          <RotateCcw className={`w-3.5 h-3.5 shrink-0 ${isSimulating ? 'animate-spin' : ''}`} />
          <span>{t.simReset}</span>
        </button>
      </div>
    </div>
  );
};
