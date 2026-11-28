import React from 'react';

export type PillVariant =
  | 'live'
  | 'cached'
  | 'simulated'
  | 'connected'
  | 'reconnecting'
  | 'neutral';

export interface PillProps {
  variant?: PillVariant;
  label?: string;
  children?: React.ReactNode;
  className?: string;
}

export const Pill: React.FC<PillProps> = ({
  variant = 'neutral',
  label,
  children,
  className = '',
}) => {
  const configs: Record<PillVariant, { bg: string; border: string; text: string; dot: string; defaultText: string }> = {
    live: {
      bg: 'bg-emerald-950/40',
      border: 'border-emerald-500/30',
      text: 'text-emerald-400',
      dot: 'bg-emerald-400 animate-pulse',
      defaultText: 'Live Mode',
    },
    cached: {
      bg: 'bg-amber-950/40',
      border: 'border-amber-500/30',
      text: 'text-amber-300',
      dot: 'bg-amber-400',
      defaultText: 'Cached Data',
    },
    simulated: {
      bg: 'bg-indigo-950/50',
      border: 'border-indigo-500/40',
      text: 'text-indigo-300',
      dot: 'bg-indigo-400',
      defaultText: 'Simulated',
    },
    connected: {
      bg: 'bg-sky-950/40',
      border: 'border-sky-500/30',
      text: 'text-sky-300',
      dot: 'bg-sky-400',
      defaultText: 'Connected',
    },
    reconnecting: {
      bg: 'bg-rose-950/40',
      border: 'border-rose-500/40',
      text: 'text-rose-300',
      dot: 'bg-rose-400 animate-ping',
      defaultText: 'Reconnecting...',
    },
    neutral: {
      bg: 'bg-night-800/80',
      border: 'border-white/10',
      text: 'text-mist-300',
      dot: 'bg-mist-300',
      defaultText: 'Status',
    },
  };

  const config = configs[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-mono border backdrop-blur-sm ${config.bg} ${config.border} ${config.text} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} aria-hidden="true" />
      <span>{children || label || config.defaultText}</span>
    </span>
  );
};
