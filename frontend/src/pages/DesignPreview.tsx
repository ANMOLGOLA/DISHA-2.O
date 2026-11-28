import React from 'react';
import { TricolourHairline } from '../components/brand/TricolourHairline';
import { Logo } from '../components/brand/Logo';
import { Chakra } from '../components/brand/Chakra';
import { Button } from '../components/ui/Button';
import { Pill } from '../components/ui/Pill';
import { Badge } from '../components/ui/Badge';
import { ConfidenceRing } from '../components/ui/ConfidenceRing';
import { RiskBar } from '../components/ui/RiskBar';
import { Skeleton } from '../components/ui/Skeleton';
import { generateContourPaths } from '../utils/contour';

export const DesignPreview: React.FC = () => {
  const contourPaths = generateContourPaths(1200, 400, 6);

  return (
    <div className="min-h-screen bg-night-950 text-white font-sans selection:bg-chakra-500 selection:text-white">
      <TricolourHairline />

      {/* Top Header */}
      <header className="border-b border-white/10 bg-night-900/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo size="md" showSubline={true} />
          <div className="flex items-center gap-2 sm:gap-3">
            <Pill variant="live" className="hidden sm:inline-flex" />
            <Pill variant="connected" />
            <Badge simulated={true} className="hidden xs:inline-flex" />
            <Button size="sm" variant="outline" className="text-xs px-3">
              Control Room
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
        {/* Title & Introduction */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              Design System & Token Foundation
            </h1>
            <span className="px-2.5 py-0.5 rounded-pill bg-chakra-500/20 text-chakra-400 font-mono text-xs border border-chakra-500/30">
              Phase 1 Deliverable
            </span>
          </div>
          <p className="text-mist-300 max-w-2xl text-xs sm:text-sm leading-relaxed">
            Calm, authoritative national infrastructure mission control room. Triple-coded risk
            telemetry, offline-first @fontsource typography, and strict token discipline.
          </p>
        </div>

        {/* 1. Color Tokens Palette */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">1. Core Palette Tokens</h2>
            <span className="text-xs font-mono text-mist-300">Section 2 Spec</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {[
              { name: 'night-950', hex: '#070D1F', label: 'Console Base', darkText: false },
              { name: 'night-900', hex: '#0B1533', label: 'Panels & Glass', darkText: false },
              { name: 'night-800', hex: '#111E45', label: 'Raised Cards', darkText: false },
              { name: 'chakra-500', hex: '#2F4BC0', label: 'Secondary Accent', darkText: false },
              { name: 'saffron-500', hex: '#FF9933', label: 'CTA & Brand ONLY', darkText: true },
              { name: 'bharat-green', hex: '#138808', label: 'Hairline Accent', darkText: false },
              { name: 'paper-50', hex: '#F6F1E7', label: 'Paper Background', darkText: true },
              { name: 'ink-900', hex: '#0E1530', label: 'Text on Paper', darkText: false },
              { name: 'mist-300', hex: '#B8C2DD', label: 'Telemetry Secondary', darkText: true },
              { name: 'risk-low', hex: '#2BB673', label: 'Low Risk (✓)', darkText: true },
              { name: 'risk-high', hex: '#FFC53D', label: 'High Risk (!)', darkText: true },
              { name: 'risk-blocked', hex: '#E5383B', label: 'Blocked (✕ Hatch)', darkText: false },
            ].map((token) => (
              <div
                key={token.name}
                className="rounded-card border border-white/10 p-3 space-y-2.5 bg-night-900/50"
              >
                <div
                  className="w-full h-12 sm:h-14 rounded-md shadow-inner flex items-center justify-center font-mono text-xs font-bold"
                  style={{ backgroundColor: token.hex, color: token.darkText ? '#070D1F' : '#FFFFFF' }}
                >
                  {token.hex}
                </div>
                <div>
                  <div className="font-mono text-xs font-semibold text-white">{token.name}</div>
                  <div className="text-[11px] text-mist-300">{token.label}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Typography Hierarchy */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">2. Typography System</h2>
            <span className="text-xs font-mono text-mist-300">Offline via @fontsource</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-night-900 border border-white/10 rounded-panel p-5 sm:p-6 space-y-4">
              <div>
                <span className="text-xs font-mono uppercase text-mist-300">Display / Headlines</span>
                <p className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-1">
                  Bricolage Grotesque 800
                </p>
                <p className="font-display font-bold text-lg sm:text-xl tracking-tight text-mist-300">
                  Know where the road will fail, before it does.
                </p>
              </div>

              <div className="pt-4 border-t border-white/10">
                <span className="text-xs font-mono uppercase text-mist-300">UI / Body Text</span>
                <p className="font-sans font-medium text-sm sm:text-base text-white mt-1">
                  Manrope 500 — Real-time disruption alerts and high-accuracy slope monitoring for
                  North-East transport corridors.
                </p>
              </div>
            </div>

            <div className="bg-night-900 border border-white/10 rounded-panel p-5 sm:p-6 space-y-4">
              <div>
                <span className="text-xs font-mono uppercase text-mist-300">Data / Tabular Numerals</span>
                <p className="font-mono font-medium text-xl sm:text-2xl text-saffron-500 tabular-nums mt-1">
                  JetBrains Mono: 16,207 km · +14 min · -62%
                </p>
                <p className="font-mono text-xs text-mist-300 mt-1">
                  26.1400°N, 91.7400°E (Guwahati Terminal)
                </p>
              </div>

              <div className="pt-4 border-t border-white/10">
                <span className="text-xs font-mono uppercase text-mist-300">Devanagari National Accent</span>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="font-devanagari font-semibold text-2xl sm:text-3xl text-saffron-500">
                    दिशा
                  </span>
                  <span className="font-sans text-xs sm:text-sm text-mist-300">
                    (Disruption Intelligence & Safe Highway Advisor)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Brand Marks & Chakra Radars */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">3. Brand Mark & Ashoka Compass</h2>
            <span className="text-xs font-mono text-mist-300">24-Spoke Radar Compass Needle</span>
          </div>

          <div className="bg-night-900 border border-white/10 rounded-panel p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="space-y-2">
              <span className="text-xs font-mono text-mist-300">Header Size (32px)</span>
              <div>
                <Logo size="md" showSubline={true} />
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-xs font-mono text-mist-300">Large Hero Size (44px)</span>
              <div>
                <Logo size="lg" showSubline={true} />
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-xs font-mono text-mist-300">Radar Sweep Animation (14s)</span>
              <div className="flex items-center gap-3">
                <Chakra size={40} spinning={true} />
                <span className="text-xs font-mono text-chakra-400">Continuous Sweep Active</span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. UI Primitives: Buttons & Pills */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">4. UI Buttons & Status Pills</h2>
            <span className="text-xs font-mono text-mist-300">Accessible 44px touch targets</span>
          </div>

          <div className="bg-night-900 border border-white/10 rounded-panel p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Open Live Console</Button>
              <Button variant="secondary">Compare Safest Route</Button>
              <Button variant="outline">Reset Simulator</Button>
              <Button variant="ghost">About Model</Button>
              <Button variant="danger">Blocked Highway</Button>
              <Button variant="primary" loading={true}>
                Rerouting
              </Button>
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
              <Pill variant="live" />
              <Pill variant="cached" />
              <Pill variant="simulated" />
              <Pill variant="connected" />
              <Pill variant="reconnecting" />
              <Pill variant="neutral" label="NH-06 Shillong Bypass" />
            </div>
          </div>
        </section>

        {/* 5. Triple-Coded Risk Telemetry */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">
              5. Triple-Coded Risk Telemetry (A11y Standard)
            </h2>
            <span className="text-xs font-mono text-mist-300">Never color-only</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-night-900 border border-risk-low/30 rounded-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base sm:text-lg text-white">Low Risk Corridor</span>
                <Badge risk="Low" />
              </div>
              <p className="text-xs text-mist-300">Solid 3px green line with ✓ checkmark icon symbol.</p>
              <RiskBar lowKm={120} highKm={0} blockedKm={0} showLabels={true} />
            </div>

            <div className="bg-night-900 border border-risk-high/30 rounded-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base sm:text-lg text-white">High Risk Alert</span>
                <Badge risk="High" />
              </div>
              <p className="text-xs text-mist-300">Thicker 5px amber line with ! warning symbol.</p>
              <RiskBar lowKm={80} highKm={45} blockedKm={0} showLabels={true} />
            </div>

            <div className="bg-night-900 border border-risk-blocked/40 rounded-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base sm:text-lg text-white">Blocked Passage</span>
                <Badge risk="Blocked" />
              </div>
              <p className="text-xs text-mist-300">
                Diagonal hatch dash pattern with ✕ cross icon and pulsing ring.
              </p>
              <RiskBar lowKm={60} highKm={30} blockedKm={22} showLabels={true} />
            </div>
          </div>
        </section>

        {/* 6. Confidence Rings & Skeletons */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">6. Confidence Rings & Skeletons</h2>
            <span className="text-xs font-mono text-mist-300">Explainable AI & Zero-Blank Loading</span>
          </div>

          <div className="bg-night-900 border border-white/10 rounded-panel p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="flex items-center justify-around">
              <ConfidenceRing score={94} label="Rain Model" />
              <ConfidenceRing score={68} label="Slope Sensor" />
              <ConfidenceRing score={32} label="Historical" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-mono text-mist-300">Simulated Loading State Skeletons</span>
              <Skeleton height={20} width="60%" />
              <Skeleton height={14} width="90%" />
              <Skeleton height={14} width="40%" />
            </div>
          </div>
        </section>

        {/* 7. Procedural Topographic Contours Texture */}
        <section className="space-y-4">
          <div className="border-b border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight">
              7. Signature Procedural Topographic Contours
            </h2>
            <span className="text-xs font-mono text-mist-300">Hill Texture Fallback</span>
          </div>

          <div className="bg-night-900 border border-white/10 rounded-panel p-5 sm:p-6 relative overflow-hidden h-44 sm:h-48 flex items-center justify-center">
            <svg
              className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
              viewBox="0 0 1200 400"
              fill="none"
              preserveAspectRatio="none"
            >
              {contourPaths.map((d, index) => (
                <path
                  key={index}
                  d={d}
                  stroke="#2F4BC0"
                  strokeWidth="1.5"
                  strokeDasharray={index % 2 === 0 ? '4 3' : undefined}
                />
              ))}
            </svg>
            <div className="relative z-10 text-center space-y-1">
              <span className="text-xs font-mono uppercase tracking-widest text-chakra-400">
                Meghalaya Plateau Elevation Model
              </span>
              <p className="font-display font-bold text-base sm:text-lg text-white">
                Used behind Hero & Map Canvas on Tile-Loss
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
