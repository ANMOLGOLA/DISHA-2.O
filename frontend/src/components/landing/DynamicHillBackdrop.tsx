import React from 'react';
import { useAppStore } from '../../store/useAppStore';

/**
 * Procedural North-East India dynamic terrain backdrop:
 * Layered Meghalaya/Khasi hill ridges, Survey-of-India topographic contours,
 * drifting monsoon mist bands, and subtle Brahmaputra horizon sheen.
 * Respects prefers-reduced-motion via CSS media query in globals.css.
 */
export const DynamicHillBackdrop: React.FC = () => {
  const { theme } = useAppStore();
  const isLight = theme === 'light';

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Atmospheric sky gradient */}
      <div
        className="absolute inset-0 transition-colors duration-500"
        style={{
          background: isLight
            ? 'radial-gradient(120% 85% at 75% 15%, rgba(47, 75, 192, 0.08) 0%, rgba(255, 153, 51, 0.07) 42%, #F6F1E7 100%)'
            : 'radial-gradient(110% 80% at 70% 18%, rgba(47, 75, 192, 0.22) 0%, rgba(11, 21, 51, 0.65) 48%, #070D1F 100%)',
        }}
      />

      {/* Animated drifting topographic contour SVG */}
      <svg
        viewBox="0 0 1440 820"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-90"
      >
        <defs>
          <linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={isLight ? '#2F4BC0' : '#1A2D66'}
              stopOpacity={isLight ? '0.16' : '0.45'}
            />
            <stop
              offset="100%"
              stopColor={isLight ? '#F6F1E7' : '#070D1F'}
              stopOpacity="0"
            />
          </linearGradient>
          <linearGradient id="ridgeMid" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={isLight ? '#0E1530' : '#111E45'}
              stopOpacity={isLight ? '0.14' : '0.72'}
            />
            <stop
              offset="100%"
              stopColor={isLight ? '#F6F1E7' : '#070D1F'}
              stopOpacity="0.05"
            />
          </linearGradient>
          <linearGradient id="ridgeNear" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={isLight ? '#D9D0BE' : '#0B1533'}
              stopOpacity={isLight ? '0.35' : '0.92'}
            />
            <stop
              offset="100%"
              stopColor={isLight ? '#F6F1E7' : '#070D1F'}
              stopOpacity="1"
            />
          </linearGradient>
          <linearGradient id="mistBand" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#94A3B8'} stopOpacity="0" />
            <stop offset="50%" stopColor={isLight ? '#FFFFFF' : '#B8C2DD'} stopOpacity={isLight ? '0.55' : '0.12'} />
            <stop offset="100%" stopColor={isLight ? '#FFFFFF' : '#94A3B8'} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Fine Survey-of-India Elevation Contours */}
        <g
          fill="none"
          stroke={isLight ? '#0E1530' : '#B8C2DD'}
          strokeOpacity={isLight ? '0.07' : '0.07'}
          strokeWidth="1"
          className="disha-contour-drift"
        >
          <path d="M-120,210 C180,140 360,260 640,180 C920,100 1160,230 1560,150" />
          <path d="M-120,275 C210,205 400,320 690,235 C980,150 1190,295 1560,215" />
          <path d="M-120,340 C240,265 440,380 730,295 C1010,210 1230,350 1560,275" />
          <path d="M-120,415 C260,340 470,445 770,360 C1050,275 1250,410 1560,345" />
          <path d="M-120,490 C280,415 510,515 810,435 C1090,355 1290,480 1560,420" />
        </g>

        {/* Far Khasi / Jaintia Ridge Silhouette */}
        <path
          d="M0,560 L140,475 L290,510 L460,410 L650,465 L840,375 L1030,445 L1210,360 L1350,425 L1440,395 L1440,820 L0,820 Z"
          fill="url(#ridgeFar)"
          className="disha-ridge-slow"
        />

        {/* Drifting Monsoon Mist Layer 1 */}
        <ellipse
          cx="520"
          cy="515"
          rx="420"
          ry="42"
          fill="url(#mistBand)"
          className="disha-mist-left"
        />

        {/* Mid Meghalaya Escarpment Ridge */}
        <path
          d="M0,625 L190,545 L360,590 L560,495 L740,560 L940,485 L1120,555 L1310,475 L1440,525 L1440,820 L0,820 Z"
          fill="url(#ridgeMid)"
        />

        {/* Drifting Monsoon Mist Layer 2 */}
        <ellipse
          cx="1020"
          cy="595"
          rx="460"
          ry="36"
          fill="url(#mistBand)"
          className="disha-mist-right"
        />

        {/* Foreground Valley Crest */}
        <path
          d="M0,700 Q260,645 520,685 T1040,665 T1440,695 L1440,820 L0,820 Z"
          fill="url(#ridgeNear)"
        />

        {/* Subtle Rainfall Radar Pulses over Cherrapunji / Jowai */}
        <g opacity={isLight ? '0.4' : '0.32'}>
          <circle
            cx="1060"
            cy="265"
            r="60"
            fill="none"
            stroke="#2F4BC0"
            strokeWidth="1"
            strokeDasharray="4 6"
            className="disha-radar-pulse"
          />
          <circle
            cx="1060"
            cy="265"
            r="110"
            fill="none"
            stroke="#2F4BC0"
            strokeWidth="0.75"
            strokeDasharray="3 8"
          />
          <circle cx="1060" cy="265" r="3" fill="#FF9933" />
        </g>

        {/* Delicate Monsoon Rain Streaks on Right Horizon */}
        <g
          stroke={isLight ? '#2F4BC0' : '#93C5FD'}
          strokeOpacity={isLight ? '0.16' : '0.15'}
          strokeWidth="1"
          className="disha-rain-fall"
        >
          {[920, 965, 1015, 1070, 1125, 1185, 1245, 1300, 1365].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1={80 + (idx % 3) * 45}
              x2={x - 14}
              y2={135 + (idx % 3) * 45}
            />
          ))}
        </g>
      </svg>
    </div>
  );
};
