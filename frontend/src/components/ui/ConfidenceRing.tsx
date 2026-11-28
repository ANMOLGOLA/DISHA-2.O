import React from 'react';

export interface ConfidenceRingProps {
  score: number; // 0 to 1 or 0 to 100
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
}

export const ConfidenceRing: React.FC<ConfidenceRingProps> = ({
  score,
  size = 56,
  strokeWidth = 5,
  label = 'AI Confidence',
  className = '',
}) => {
  const normalized = score <= 1 ? Math.round(score * 100) : Math.round(score);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (normalized / 100) * circumference;

  const color =
    normalized >= 80
      ? '#2BB673'
      : normalized >= 50
      ? '#FFC53D'
      : '#E5383B';

  return (
    <div className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          className="transform -rotate-90"
          aria-hidden="true"
        >
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255, 255, 255, 0.1)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono text-xs font-bold text-white tabular-nums">
            {normalized}%
          </span>
        </div>
      </div>
      {label && (
        <span className="text-[10px] font-mono uppercase tracking-wider text-mist-300">
          {label}
        </span>
      )}
    </div>
  );
};
