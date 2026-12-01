import React from 'react';
import { useAppStore } from '../../store/useAppStore';

export interface RiskBarProps {
  lowKm?: number;
  moderateKm?: number;
  highKm?: number;
  blockedKm?: number;
  showLabels?: boolean;
  className?: string;
}

export const RiskBar: React.FC<RiskBarProps> = ({
  lowKm = 0,
  moderateKm = 0,
  highKm = 0,
  blockedKm = 0,
  showLabels = false,
  className = '',
}) => {
  const isLight = useAppStore((s) => s.theme === 'light');
  const pureHighKm = Math.max(0, highKm - moderateKm);
  const total = Math.max(lowKm + moderateKm + pureHighKm + blockedKm, 0.001);
  const lowPct = (lowKm / total) * 100;
  const modPct = (moderateKm / total) * 100;
  const highPct = (pureHighKm / total) * 100;
  const blockedPct = (blockedKm / total) * 100;

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      <div
        className={`w-full h-2.5 rounded-pill overflow-hidden flex border ${
          isLight ? 'bg-ink-900/10 border-ink-900/15' : 'bg-night-950 border-white/10'
        }`}
        role="progressbar"
        aria-label={`Risk exposure: ${lowKm.toFixed(1)}km low, ${moderateKm.toFixed(1)}km moderate, ${pureHighKm.toFixed(1)}km high, ${blockedKm.toFixed(1)}km blocked`}
        aria-valuenow={Math.round(total)}
      >
        {lowPct > 0 && (
          <div
            style={{ width: `${lowPct}%` }}
            className="h-full bg-risk-low transition-all duration-300"
            title={`Low risk: ${lowKm.toFixed(1)} km`}
          />
        )}
        {modPct > 0 && (
          <div
            style={{ width: `${modPct}%` }}
            className="h-full bg-amber-400 transition-all duration-300"
            title={`Moderate risk: ${moderateKm.toFixed(1)} km`}
          />
        )}
        {highPct > 0 && (
          <div
            style={{ width: `${highPct}%` }}
            className="h-full bg-risk-high transition-all duration-300"
            title={`High risk: ${pureHighKm.toFixed(1)} km`}
          />
        )}
        {blockedPct > 0 && (
          <div
            style={{ width: `${blockedPct}%` }}
            className="h-full bg-risk-blocked hatch-blocked transition-all duration-300"
            title={`Blocked: ${blockedKm.toFixed(1)} km`}
          />
        )}
      </div>

      {showLabels && (
        <div
          className={`flex items-center justify-between text-[11px] font-mono tabular-nums ${
            isLight ? 'text-ink-900/75' : 'text-mist-300'
          }`}
        >
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-risk-low" />
            <span>{lowKm.toFixed(0)} km</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-risk-high" />
            <span>{highKm.toFixed(0)} km</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-risk-blocked" />
            <span>{blockedKm.toFixed(0)} km</span>
          </span>
        </div>
      )}
    </div>
  );
};
