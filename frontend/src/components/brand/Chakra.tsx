import React from 'react';

interface ChakraProps {
  size?: number;
  className?: string;
  spinning?: boolean;
}

export const Chakra: React.FC<ChakraProps> = ({
  size = 28,
  className = '',
  spinning = false,
}) => {
  const spokes = Array.from({ length: 24 });
  const center = 50;
  const radius = 38;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block ${spinning ? 'animate-spin' : ''} ${className}`}
      style={{ animationDuration: spinning ? '14s' : undefined }}
      aria-label="DISHA 24-spoke navigational radar wheel"
    >
      {/* Outer rim */}
      <circle
        cx={center}
        cy={center}
        r={radius + 4}
        stroke="#2F4BC0"
        strokeWidth="2.5"
        strokeDasharray="4 2"
        opacity="0.8"
      />
      <circle
        cx={center}
        cy={center}
        r={radius}
        stroke="#2F4BC0"
        strokeWidth="3.5"
      />

      {/* 24 spokes */}
      {spokes.map((_, index) => {
        const angle = (index * 360) / 24;
        const rad = (angle * Math.PI) / 180;
        const x = center + radius * Math.cos(rad);
        const y = center + radius * Math.sin(rad);

        return (
          <line
            key={index}
            x1={center}
            y1={center}
            x2={x}
            y2={y}
            stroke="#2F4BC0"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        );
      })}

      {/* Navigational Compass Needle overlay */}
      <polygon
        points="50,14 55,50 45,50"
        fill="#FF9933"
        stroke="#FF9933"
        strokeWidth="1"
      />
      <polygon
        points="50,86 55,50 45,50"
        fill="#138808"
        stroke="#138808"
        strokeWidth="1"
      />

      {/* Center hub */}
      <circle cx={center} cy={center} r="7" fill="#0B1533" stroke="#2F4BC0" strokeWidth="2.5" />
      <circle cx={center} cy={center} r="2.5" fill="#FF9933" />
    </svg>
  );
};
