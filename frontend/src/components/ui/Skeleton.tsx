import React from 'react';

export interface SkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: 'card' | 'panel' | 'pill' | 'none';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  width,
  height,
  rounded = 'card',
}) => {
  const roundedClass = {
    card: 'rounded-card',
    panel: 'rounded-panel',
    pill: 'rounded-pill',
    none: 'rounded-none',
  }[rounded];

  return (
    <div
      className={`animate-pulse bg-night-800/80 border border-white/5 ${roundedClass} ${className}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
      }}
      role="status"
      aria-label="Loading content..."
    />
  );
};
