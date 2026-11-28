import React from 'react';

export interface RiskBarProps {
  lowKm?: number;
  highKm?: number;
  blockedKm?: number;
  showLabels?: boolean;
  className?: string;
}

export const RiskBar: React.FC<RiskBarProps> = ({
  lowKm = 0,
  highKm = 0,
  blockedKm = 0,
  showLabels = false,
  className = '',
}) => {
  const total = Math.max(lowKm + highKm + blockedKm, 0.001);
  const lowPct = (lowKm / total) * 100;
  const highPct = (highKm / total) * 100;
  const blockedPct = (blockedKm / total) * 100;

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      <div
        className="w-full h-2.5 rounded-pill overflow-hidden flex bg-night-950 border border-white/10"
        role="progressbar"
        aria-label={`Risk exposure: ${Math.round(lowKm)}km low, ${Math.round(highKm)}km high, ${Math.round(blockedKm)}km blocked`}
        aria-valuenow={Math.round(total)}
      >
        {lowPct > 0 && (
          <div
            style={{ width: `${lowPct}%` }}
            className="h-full bg-risk-low transition-all duration-300"
            title={`Low risk: ${lowKm.toFixed(1)} km`}
          />
        )}
        {highPct > 0 && (
          <div
            style={{ width: `${highPct}%` }}
            className="h-full bg-risk-high transition-all duration-300"
            title={`High risk: ${highKm.toFixed(1)} km`}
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
        <div className="flex items-center justify-between text-[11px] font-mono text-mist-300 tabular-nums">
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
