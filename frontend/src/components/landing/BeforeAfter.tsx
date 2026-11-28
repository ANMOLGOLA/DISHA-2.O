import React, { useState } from 'react';
import { Mountain, CloudRain, EyeOff } from 'lucide-react';

export const BeforeAfter: React.FC = () => {
  const [sliderPos, setSliderPos] = useState(50); // percentage 0 to 100

  return (
    <section id="problem" className="bg-paper-50 text-ink-900 py-16 sm:py-20 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-12">
        {/* Section Header (Text Budget: Headline <= 8 words) */}
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <span className="font-mono text-xs uppercase tracking-widest text-chakra-500 font-bold">
            The Infrastructure Blindspot
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-ink-900 tracking-tight leading-tight">
            Maps show where to go. Not where roads fail.
          </h2>
          <p className="font-sans text-sm text-ink-900/80">
            Drag the slider to compare standard navigation against DISHA predictive intelligence.
          </p>
        </div>

        {/* Interactive Before/After Comparison Container */}
        <div className="relative w-full max-w-3xl mx-auto aspect-[16/9] rounded-panel overflow-hidden border border-ink-900/15 shadow-card select-none bg-white">
          {/* Layer 1: "With DISHA" (Full background layer) */}
          <div className="absolute inset-0 bg-[#0B1533] p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-white">
              <span className="font-mono text-xs px-2.5 py-1 rounded-pill bg-chakra-500/30 text-chakra-400 border border-chakra-500/40">
                With DISHA (Predictive Safe Highway)
              </span>
              <span className="font-mono text-xs text-rose-400 font-semibold">
                ● Alert: Landslide Cut at Jowai
              </span>
            </div>

            {/* SVG Corridor with Risk Highlights */}
            <svg className="w-full h-36" viewBox="0 0 600 120" fill="none">
              {/* Segment 1 Low */}
              <line x1="50" y1="60" x2="220" y2="60" stroke="#2BB673" strokeWidth="4" />
              {/* Segment 2 Blocked */}
              <line
                x1="220"
                y1="60"
                x2="380"
                y2="60"
                stroke="#E5383B"
                strokeWidth="6"
                strokeDasharray="8 5"
              />
              {/* Bypass */}
              <path
                d="M 220 60 Q 300 15 380 60"
                stroke="#2BB673"
                strokeWidth="3.5"
                strokeDasharray="6 4"
              />
              {/* Segment 3 Low */}
              <line x1="380" y1="60" x2="550" y2="60" stroke="#2BB673" strokeWidth="4" />

              {/* Waypoints */}
              <circle cx="50" cy="60" r="5" fill="#070D1F" stroke="#2F4BC0" strokeWidth="2" />
              <text x="35" y="85" fill="#B8C2DD" fontSize="10" fontFamily="sans-serif">
                Guwahati
              </text>

              <circle cx="220" cy="60" r="5" fill="#070D1F" stroke="#2F4BC0" strokeWidth="2" />
              <text x="205" y="85" fill="#B8C2DD" fontSize="10" fontFamily="sans-serif">
                Shillong
              </text>

              {/* Blocked hazard icon */}
              <circle cx="300" cy="60" r="11" fill="#E5383B" />
              <text
                x="300"
                y="64"
                textAnchor="middle"
                fill="#FFF"
                fontSize="11"
                fontWeight="bold"
              >
                ✕
              </text>

              <circle cx="380" cy="60" r="5" fill="#070D1F" stroke="#2F4BC0" strokeWidth="2" />
              <text x="365" y="85" fill="#B8C2DD" fontSize="10" fontFamily="sans-serif">
                Jowai
              </text>

              <circle cx="550" cy="60" r="5" fill="#070D1F" stroke="#2F4BC0" strokeWidth="2" />
              <text x="535" y="85" fill="#B8C2DD" fontSize="10" fontFamily="sans-serif">
                Silchar
              </text>
            </svg>

            <div className="text-right text-xs font-mono text-emerald-400">
              Safe Bypass Activated · Saved 4 Hours Stranded
            </div>
          </div>

          {/* Layer 2: "Today" (Clipped overlay) */}
          <div
            className="absolute inset-0 bg-[#E8EEF5] p-6 flex flex-col justify-between overflow-hidden border-r-2 border-chakra-500 shadow-xl"
            style={{ width: `${sliderPos}%` }}
          >
            <div className="flex items-center justify-between text-ink-900 w-full min-w-[550px]">
              <span className="font-mono text-xs px-2.5 py-1 rounded-pill bg-ink-900/10 text-ink-900 border border-ink-900/20">
                Today (Standard GPS Maps)
              </span>
              <span className="font-mono text-xs text-ink-900/60">
                Shows all clear until trapped
              </span>
            </div>

            {/* Standard GPS all-green blind line */}
            <svg className="w-full h-36 min-w-[550px]" viewBox="0 0 600 120" fill="none">
              <line
                x1="50"
                y1="60"
                x2="550"
                y2="60"
                stroke="#4285F4"
                strokeWidth="5"
                strokeLinecap="round"
              />

              <circle cx="50" cy="60" r="5" fill="#FFF" stroke="#4285F4" strokeWidth="2" />
              <circle cx="220" cy="60" r="5" fill="#FFF" stroke="#4285F4" strokeWidth="2" />
              <circle cx="380" cy="60" r="5" fill="#FFF" stroke="#4285F4" strokeWidth="2" />
              <circle cx="550" cy="60" r="5" fill="#FFF" stroke="#4285F4" strokeWidth="2" />
            </svg>

            <div className="text-left text-xs font-mono text-rose-700 min-w-[550px]">
              No advance landslide or rainfall warning
            </div>
          </div>

          {/* Slider drag control */}
          <input
            type="range"
            min="0"
            max="100"
            value={sliderPos}
            onChange={(e) => setSliderPos(Number(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
            aria-label="Drag comparison slider between standard GPS and DISHA"
          />

          {/* Slider divider indicator line */}
          <div
            className="absolute top-0 bottom-0 w-1 bg-chakra-500 pointer-events-none z-20 flex items-center justify-center"
            style={{ left: `${sliderPos}%` }}
          >
            <div className="w-7 h-7 rounded-full bg-chakra-500 text-white flex items-center justify-center text-xs shadow-md">
              ⇄
            </div>
          </div>
        </div>

        {/* 3 Icon Cards (Card text <= 12 words, title <= 5 words) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div className="bg-white rounded-card p-6 border border-ink-900/10 space-y-2 text-left">
            <div className="w-10 h-10 rounded-full bg-paper-50 flex items-center justify-center text-chakra-500">
              <Mountain className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-ink-900">
              Landslides & floods
            </h3>
            <p className="font-sans text-xs text-ink-900/80 leading-relaxed">
              Monsoon cloudbursts trigger sudden hillside collapse.
            </p>
          </div>

          <div className="bg-white rounded-card p-6 border border-ink-900/10 space-y-2 text-left">
            <div className="w-10 h-10 rounded-full bg-paper-50 flex items-center justify-center text-saffron-600">
              <CloudRain className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-ink-900">
              Weather uncertainty
            </h3>
            <p className="font-sans text-xs text-ink-900/80 leading-relaxed">
              Micro-climate rain blind spots baffle navigation apps.
            </p>
          </div>

          <div className="bg-white rounded-card p-6 border border-ink-900/10 space-y-2 text-left">
            <div className="w-10 h-10 rounded-full bg-paper-50 flex items-center justify-center text-rose-600">
              <EyeOff className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-ink-900">
              No single view
            </h3>
            <p className="font-sans text-xs text-ink-900/80 leading-relaxed">
              Fragmented agencies delay critical emergency responses.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
