import React from 'react';
import { RouteDetails } from '../../api/types';
import { RiskBar } from '../ui/RiskBar';
import { formatDuration, formatDistance } from '../../utils/format';
import { ShieldCheck, Zap } from 'lucide-react';

interface RouteCardProps {
  route: RouteDetails;
  isSelected: boolean;
  onSelect: () => void;
  deltaText?: string;
}

export const RouteCard: React.FC<RouteCardProps> = ({
  route,
  isSelected,
  onSelect,
  deltaText,
}) => {
  const isSafest = route.mode === 'safest';

  return (
    <div
      onClick={onSelect}
      className={`p-3.5 rounded-card border cursor-pointer transition-all duration-150 select-none ${
        isSelected
          ? isSafest
            ? 'bg-chakra-500/20 border-chakra-400 shadow-panel'
            : 'bg-white/10 border-white/40 shadow-panel'
          : 'bg-night-950/60 border-white/10 hover:border-white/20 hover:bg-night-900/60'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          {isSafest ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          ) : (
            <Zap className="w-4 h-4 text-sky-300" />
          )}
          <span className="font-sans font-bold text-xs text-white">
            {isSafest ? 'Safest Bypass' : 'Direct Highway'}
          </span>
        </div>

        {deltaText && isSafest && (
          <span className="px-2 py-0.5 rounded-card bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono text-[10px] font-semibold">
            {deltaText}
          </span>
        )}
      </div>

      <div className="flex items-baseline justify-between mb-2">
        <div className="flex items-baseline gap-2">
          <span className="font-mono font-bold text-lg text-white tabular-nums">
            {formatDuration(route.eta_min)}
          </span>
          <span className="font-mono text-xs text-mist-300 tabular-nums">
            {formatDistance(route.distance_km)}
          </span>
        </div>
        <span
          className={`font-mono text-xs font-semibold ${
            route.blocked_km > 0 ? 'text-rose-400' : 'text-emerald-400'
          }`}
        >
          {route.blocked_km > 0 ? `✕ ${route.blocked_km}km Blocked` : '✓ 0% Blocked'}
        </span>
      </div>

      {/* Risk Exposure Bar */}
      <RiskBar
        lowKm={route.low_risk_km}
        highKm={route.high_risk_km}
        blockedKm={route.blocked_km}
        className="mt-1"
      />

      <p className="font-sans text-[11px] text-mist-300 mt-2 line-clamp-2 leading-tight">
        {route.summary}
      </p>
    </div>
  );
};
