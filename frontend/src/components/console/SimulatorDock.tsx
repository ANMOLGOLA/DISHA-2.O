import React, { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { CloudRain, AlertTriangle, RotateCcw } from 'lucide-react';
import { Badge } from '../ui/Badge';

export const SimulatorDock: React.FC = () => {
  const {
    triggerSimulation,
    resetSimulation,
    isSimulating,
    activeSimulationEvent,
  } = useAppStore();

  // Keyboard shortcuts (R = Heavy Rain, L = Landslide, X = Reset)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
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

  return (
    <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-20 select-none max-w-[95vw]">
      <div className="px-3 sm:px-5 py-2 sm:py-3 rounded-panel bg-night-900/90 border border-white/20 shadow-2xl backdrop-blur-xl flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
        {/* Persistent Simulated Chip while active */}
        <div className="flex items-center gap-2">
          <Badge simulated={true} />
          {activeSimulationEvent && (
            <span className="hidden md:inline-block font-mono text-[11px] text-amber-300">
              ● Active: {activeSimulationEvent.replace('_', ' ').toUpperCase()}
            </span>
          )}
        </div>

        {/* 3 Big Action Buttons with keyboard shortcuts */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Heavy Rain Button */}
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => triggerSimulation('heavy_rain')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-pill font-mono text-xs font-bold transition-all duration-150 min-h-[40px] sm:min-h-[44px] ${
              activeSimulationEvent === 'heavy_rain'
                ? 'bg-amber-500 text-night-950 shadow-card ring-2 ring-amber-400'
                : 'bg-night-950 hover:bg-night-800 text-white border border-white/10 hover:border-amber-400/50'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <CloudRain className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Heavy Rain</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-mist-300">R</kbd>
          </button>

          {/* Landslide (Verified Detour) Button */}
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => triggerSimulation('landslide')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-pill font-mono text-xs font-bold transition-all duration-150 min-h-[40px] sm:min-h-[44px] ${
              activeSimulationEvent === 'landslide'
                ? 'bg-risk-blocked text-white shadow-card ring-2 ring-red-400'
                : 'bg-night-950 hover:bg-night-800 text-white border border-white/10 hover:border-red-400/50'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Landslide</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-mist-300">L</kbd>
          </button>

          {/* Single-Spine Blockage (No Detour Demo) */}
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => triggerSimulation('no_detour')}
            className={`hidden md:flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-pill font-mono text-xs font-bold transition-all duration-150 min-h-[40px] sm:min-h-[44px] ${
              activeSimulationEvent === 'no_detour'
                ? 'bg-risk-blocked text-white shadow-card ring-2 ring-red-400'
                : 'bg-night-950 hover:bg-night-800 text-white border border-white/10 hover:border-red-400/50'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
            title="Block single-spine NH-6 segment (no_detour_demo)"
          >
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Spine Cut</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-mist-300">S</kbd>
          </button>

          {/* Reset Button */}
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => resetSimulation()}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-pill font-mono text-xs font-bold bg-night-950 hover:bg-night-800 text-mist-300 hover:text-white border border-white/10 hover:border-white/30 transition-all duration-150 min-h-[40px] sm:min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCcw className={`w-4 h-4 shrink-0 ${isSimulating ? 'animate-spin' : ''}`} />
            <span>Reset Demo</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-mist-300">X</kbd>
          </button>
        </div>
      </div>
    </div>
  );
};
