import React from 'react';
import { useAppStore } from '../../store/useAppStore';
import { ConfidenceRing } from '../ui/ConfidenceRing';
import { Badge } from '../ui/Badge';
import { X, ShieldAlert, Clock, Database, CloudRain, Wind, Thermometer } from 'lucide-react';
import { getRiskMeta } from '../../utils/risk';

export const WhyDrawer: React.FC = () => {
  const { selectedSegment, isWhyDrawerOpen, setWhyDrawerOpen } = useAppStore();

  if (!isWhyDrawerOpen || !selectedSegment) {
    return null;
  }

  const meta = getRiskMeta(selectedSegment.risk);

  return (
    <aside
      className="fixed inset-y-0 right-0 w-full sm:w-[380px] bg-night-900/97 backdrop-blur-xl border-l border-white/15 z-50 shadow-2xl flex flex-col justify-between select-none text-always-white"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      role="dialog"
      aria-label="Why this risk breakdown drawer"
    >
      {/* Drawer Header */}
      <div className="p-5 border-b border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-saffron-500" />
            <h2 className="font-display font-bold text-lg text-white">Why this risk?</h2>
          </div>
          <button
            type="button"
            onClick={() => setWhyDrawerOpen(false)}
            className="p-1 rounded-card text-mist-300 hover:text-white hover:bg-white/10 focus:outline-none"
            aria-label="Close why drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-sans font-extrabold text-base text-white">
              {selectedSegment.name}
            </span>
            <Badge risk={selectedSegment.risk} />
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="font-mono text-xs text-mist-300">
              {selectedSegment.seg_id}
              {selectedSegment.distance_km ? ` · ${selectedSegment.distance_km.toFixed(1)} km` : ''}
            </span>
            {selectedSegment.override && <Badge simulated={true} />}
          </div>
        </div>
      </div>

      {/* Drawer Body */}
      <div className="p-5 space-y-5 flex-1 overflow-y-auto">
        <div className="p-4 rounded-card bg-night-950 border border-white/10 flex items-center justify-around">
          <ConfidenceRing score={selectedSegment.confidence} size={68} strokeWidth={6} label="Confidence" />
          <div className="space-y-1 text-left">
            <span className="font-mono text-[10px] uppercase text-mist-300">Failure Probability</span>
            <div className="font-mono font-bold text-2xl text-white tabular-nums">
              {(selectedSegment.probability * 100).toFixed(0)}%
            </div>
            <span className="text-[11px] text-mist-300">
              {selectedSegment.risk === 'Blocked'
                ? 'Active disruption override'
                : selectedSegment.risk === 'High'
                  ? 'Elevated hazard watch'
                  : 'Safe operational margin'}
            </span>
          </div>
        </div>

        {/* Live Segment Weather from backend-main */}
        {selectedSegment.weather && (
          <div className="p-3.5 rounded-card bg-night-950/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-mist-300">
              <span>SEGMENT WEATHER</span>
              <span className="text-saffron-500">{selectedSegment.weather.condition}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono text-white tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-saffron-500" />
                {selectedSegment.weather.temperature_c}°C
              </span>
              <span className="inline-flex items-center gap-1">
                <CloudRain className="w-3.5 h-3.5 text-chakra-500" />
                {selectedSegment.weather.rain_mm} mm
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-mist-300" />
                {selectedSegment.weather.wind_speed_kmh} km/h
              </span>
            </div>
          </div>
        )}

        {/* Top Physical Reasons */}
        <div className="space-y-3">
          <span className="font-mono text-xs uppercase tracking-wider text-mist-300 font-semibold block">
            Leading Contributing Factors
          </span>

          <div className="space-y-3">
            {selectedSegment.reasons.map((reason, idx) => (
              <div key={`${reason.factor}-${idx}`} className="space-y-1.5 p-3 rounded-card bg-night-950/70 border border-white/5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-white font-semibold">{reason.factor}</span>
                  <span className="text-mist-300 tabular-nums">{reason.weight}%</span>
                </div>
                <div className="w-full h-2 rounded-pill bg-night-900 overflow-hidden border border-white/10">
                  <div
                    style={{ width: `${reason.weight}%`, backgroundColor: meta.color }}
                    className="h-full rounded-pill transition-all duration-300"
                  />
                </div>
                <p className="text-[11px] text-mist-300 leading-tight">{reason.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-white/10 bg-night-950/70 space-y-2 text-xs font-mono text-mist-300">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Updated:</span>
          </span>
          <span className="text-white">{selectedSegment.updated_at}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            <span>Source:</span>
          </span>
          <span className="text-emerald-400">
            {selectedSegment.override ? 'Active Override · NH-6' : 'Cached OSM + Weather'}
          </span>
        </div>
      </div>
    </aside>
  );
};
