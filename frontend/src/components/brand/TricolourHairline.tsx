import React from 'react';

interface TricolourHairlineProps {
  className?: string;
}

export const TricolourHairline: React.FC<TricolourHairlineProps> = ({ className = '' }) => {
  return (
    <div
      className={`w-full h-[3px] flex shrink-0 ${className}`}
      role="presentation"
      aria-hidden="true"
    >
      <div className="w-1/3 h-full bg-saffron-500" />
      <div className="w-1/3 h-full bg-white opacity-90" />
      <div className="w-1/3 h-full bg-bharat-green" />
    </div>
  );
};
