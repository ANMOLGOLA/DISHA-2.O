import React from 'react';
import { generateContourPaths } from '../../utils/contour';

interface ContourBackgroundProps {
  className?: string;
}

export const ContourBackground: React.FC<ContourBackgroundProps> = ({ className = '' }) => {
  const paths = generateContourPaths(1200, 800, 10);

  return (
    <div
      className={`absolute inset-0 bg-night-950 overflow-hidden pointer-events-none select-none z-0 ${className}`}
      role="presentation"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(#111E45_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />
      <svg
        className="w-full h-full opacity-35"
        viewBox="0 0 1200 800"
        fill="none"
        preserveAspectRatio="none"
      >
        {paths.map((d, index) => (
          <path
            key={index}
            d={d}
            stroke="#2F4BC0"
            strokeWidth="1.4"
            strokeDasharray={index % 2 === 0 ? '6 4' : undefined}
          />
        ))}
      </svg>
    </div>
  );
};
