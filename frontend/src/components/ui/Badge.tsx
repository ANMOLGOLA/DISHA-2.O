import React from 'react';
import { RiskLevel, getRiskMeta } from '../../utils/risk';

export interface BadgeProps {
  risk?: RiskLevel;
  simulated?: boolean;
  label?: string;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  risk,
  simulated = false,
  label,
  className = '',
}) => {
  if (simulated) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-card text-[11px] font-mono uppercase tracking-wider font-semibold bg-chakra-500/20 text-chakra-400 border border-chakra-500/40 select-none ${className}`}
        title="Simulated demonstration data"
      >
        <span>◈</span>
        <span>{label || 'Simulated'}</span>
      </span>
    );
  }

  if (risk) {
    const meta = getRiskMeta(risk);
    const isBlocked = risk === 'Blocked';

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-card text-xs font-mono font-medium border select-none ${
          isBlocked ? 'hatch-blocked' : ''
        } ${className}`}
        style={{
          backgroundColor: meta.badgeBg,
          borderColor: meta.badgeBorder,
          color: meta.textColor,
        }}
      >
        <span className="font-bold text-sm leading-none" aria-hidden="true">
          {meta.iconSymbol}
        </span>
        <span>{label || meta.label}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-card text-xs font-mono bg-night-800 text-mist-300 border border-white/10 ${className}`}
    >
      {label}
    </span>
  );
};
