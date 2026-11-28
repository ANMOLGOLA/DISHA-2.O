import React, { useEffect, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { generateContourPaths } from '../../utils/contour';
import { Badge } from '../ui/Badge';
import { CloudRain } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const CorridorAnimation: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const { theme } = useAppStore();
  const isLight = theme === 'light';
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const interval = setInterval(() => {
      setSeconds((prev) => (prev + 1) % 14);
    }, 1000);
    return () => clearInterval(interval);
  }, [reducedMotion]);

  // Animation timeline phase (or final frame if reduced motion)
  const isReduced = reducedMotion;
  const isRain = isReduced || (seconds >= 3 && seconds < 10);
  const isBlocked = isReduced || seconds >= 6;
  const isRerouted = isReduced || seconds >= 8;
  const showToast = isReduced || seconds >= 10;

  // Truck progress (0 to 1) along route
  const truckT = isReduced ? 0.8 : (seconds % 7) / 7;
  const truckX = 120 + truckT * 300;
  const truckY = 100 + truckT * 170;

  const contours = generateContourPaths(700, 480, 5);

  return (
    <div className="relative w-full max-w-2xl mx-auto aspect-[7/5] rounded-panel overflow-hidden bg-night-900 border border-white/15 shadow-panel select-none">
      {/* Procedural Topographic Contours Background */}
      <svg
        className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
        viewBox="0 0 700 480"
        fill="none"
      >
        {contours.map((d, i) => (
          <path
            key={i}
            d={d}
            stroke="#2F4BC0"
            strokeWidth="1.2"
            strokeDasharray={i % 2 === 0 ? '4 3' : undefined}
          />
        ))}
      </svg>

      {/* Main SVG Corridor Map */}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 700 480" fill="none">
        <defs>
          <pattern
            id="diagHatch"
            patternUnits="userSpaceOnUse"
            width="8"
            height="8"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="#E5383B" strokeWidth="3" />
          </pattern>
        </defs>

        {/* Alternative Safe Bypass Route (shown in rerouted phase) */}
        {isRerouted && (
          <g className="transition-opacity duration-700 ease-in-out opacity-100">
            <path
              d="M 270 220 Q 380 150 480 230 T 580 390"
              stroke="#2BB673"
              strokeWidth="4"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
            {/* Pulsing bypass beacon */}
            <circle cx="390" cy="180" r="5" fill="#2BB673" className="animate-ping" />
            <circle cx="390" cy="180" r="4" fill="#2BB673" />
            <text
              x="400"
              y="175"
              fill="#2BB673"
              fontSize="10"
              fontFamily="JetBrains Mono"
              fontWeight="600"
            >
              SAFE BYPASS
            </text>
          </g>
        )}

        {/* Primary Segment 1: Guwahati -> Shillong */}
        <line
          x1="120"
          y1="100"
          x2="270"
          y2="220"
          stroke="#2BB673"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Primary Segment 2 (Hazard Target): Shillong -> Jowai */}
        {isBlocked ? (
          <g>
            {/* Red block line with hatch */}
            <line
              x1="270"
              y1="220"
              x2="420"
              y2="270"
              stroke="#E5383B"
              strokeWidth="6"
              strokeDasharray="8 5"
              strokeLinecap="round"
            />
            {/* Blocked Cross Icon Badge */}
            <circle cx="345" cy="245" r="14" fill="#070D1F" stroke="#E5383B" strokeWidth="2" />
            <text
              x="345"
              y="250"
              textAnchor="middle"
              fill="#E5383B"
              fontSize="14"
              fontWeight="bold"
              fontFamily="sans-serif"
            >
              ✕
            </text>
          </g>
        ) : (
          <line
            x1="270"
            y1="220"
            x2="420"
            y2="270"
            stroke={seconds >= 4 ? '#FFC53D' : '#2BB673'}
            strokeWidth={seconds >= 4 ? '5' : '3.5'}
            strokeLinecap="round"
            className="transition-colors duration-500"
          />
        )}

        {/* Primary Segment 3: Jowai -> Silchar */}
        <line
          x1="420"
          y1="270"
          x2="580"
          y2="390"
          stroke={isBlocked ? '#849495' : '#2BB673'}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={isBlocked ? '4 4' : undefined}
        />

        {/* Moving Truck (SVG Marker) */}
        {!isReduced && (
          <g
            transform={`translate(${truckX}, ${truckY})`}
            className="transition-all duration-300"
          >
            <circle cx="0" cy="0" r="10" fill="#0B1533" stroke="#2F4BC0" strokeWidth="2" />
            <rect x="-5" y="-3" width="10" height="6" rx="1.5" fill="#FF9933" />
            <circle cx="-2" cy="3" r="1.5" fill="#FFF" />
            <circle cx="3" cy="3" r="1.5" fill="#FFF" />
          </g>
        )}

        {/* Town Nodes */}
        {[
          { name: 'Guwahati', x: 120, y: 100, code: 'GAU', elevation: '55m' },
          { name: 'Shillong', x: 270, y: 220, code: 'SHL', elevation: '1,525m' },
          { name: 'Jowai', x: 420, y: 270, code: 'JOW', elevation: '1,380m' },
          { name: 'Silchar', x: 580, y: 390, code: 'SIL', elevation: '25m' },
        ].map((town) => (
          <g key={town.name} transform={`translate(${town.x}, ${town.y})`}>
            <circle cx="0" cy="0" r="6" fill="#070D1F" stroke="#2F4BC0" strokeWidth="2.5" />
            <circle cx="0" cy="0" r="2.5" fill="#FF9933" />
            <text
              x="12"
              y="4"
              fill={isLight ? '#0E1530' : '#FFFFFF'}
              fontSize="12"
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight="700"
            >
              {town.name}
            </text>
            <text
              x="12"
              y="16"
              fill={isLight ? '#475569' : '#B8C2DD'}
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {town.elevation}
            </text>
          </g>
        ))}
      </svg>

      {/* Rain Front Overlay Sweeping Across */}
      {isRain && (
        <div
          className="absolute top-1/4 left-1/3 p-2 rounded-card bg-night-950/80 border border-sky-500/30 backdrop-blur-sm flex items-center gap-1.5 text-xs font-mono text-sky-400 animate-pulse pointer-events-none"
        >
          <CloudRain className="w-4 h-4 text-sky-400" />
          <span>Rain front: 48mm/h</span>
        </div>
      )}

      {/* Rerouted Toast Chip (Slides in at bottom-right) */}
      {showToast && (
        <div
          className="absolute bottom-4 right-4 max-w-xs p-3 rounded-card bg-night-950/90 border border-chakra-500/40 shadow-panel backdrop-blur-md transition-all duration-300"
          role="status"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-sans font-bold text-xs text-emerald-400 flex items-center gap-1">
              <span>✓</span> Rerouted Early
            </span>
            <Badge simulated={true} />
          </div>
          <div className="font-mono text-xs text-white">
            <span className="text-amber-400 font-semibold">+14 min</span> ·{' '}
            <span className="text-emerald-400 font-semibold">62% less risk</span>
          </div>
        </div>
      )}

      {/* Top telemetry badge */}
      <div className="absolute top-3 left-4 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
        <span className="font-mono text-[11px] text-mist-300 uppercase tracking-wider">
          NH-06 Autonomous Corridor Telemetry
        </span>
      </div>
    </div>
  );
};
