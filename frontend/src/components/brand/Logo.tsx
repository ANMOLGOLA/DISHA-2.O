import React from 'react';
import { Chakra } from './Chakra';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubline?: boolean;
  spinning?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showSubline = false,
  spinning = false,
  className = '',
}) => {
  const chakraSize = size === 'sm' ? 24 : size === 'lg' ? 44 : 32;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-3xl' : 'text-2xl';
  const devanagariSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <Chakra size={chakraSize} spinning={spinning} />
      <div className="flex flex-col justify-center leading-none">
        <div className="flex items-baseline gap-1.5">
          <span className={`font-display font-extrabold tracking-tight text-white ${textSize}`}>
            DISHA
          </span>
          <span className={`font-devanagari font-semibold text-saffron-500 tracking-normal ${devanagariSize}`}>
            दिशा
          </span>
        </div>
        {showSubline && (
          <span className="text-[10px] uppercase font-mono tracking-widest text-mist-300 mt-0.5">
            Safe Highway Advisor
          </span>
        )}
      </div>
    </div>
  );
};
