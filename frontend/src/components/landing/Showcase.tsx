import React, { useState } from 'react';
import { Map, GitCompare, Smartphone, Bell, CheckCircle } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { RiskBar } from '../ui/RiskBar';

export const Showcase: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'console' | 'compare' | 'report' | 'telegram'>('console');

  return (
    <section id="showcase" className="py-20 px-4 sm:px-6 bg-night-950 border-b border-white/10">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs uppercase tracking-widest text-chakra-400 font-semibold">
            Product In Action
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight">
            Integrated Mission Control Suite
          </h2>
        </div>

        {/* Tab Switcher Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
          {[
            { id: 'console', label: 'Console Map', icon: <Map className="w-4 h-4" /> },
            { id: 'compare', label: 'Route Compare', icon: <GitCompare className="w-4 h-4" /> },
            { id: 'report', label: 'Field Report', icon: <Smartphone className="w-4 h-4" /> },
            { id: 'telegram', label: 'Telegram Alert', icon: <Bell className="w-4 h-4" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-semibold transition-all duration-150 ${
                activeTab === tab.id
                  ? 'bg-chakra-500 text-white shadow-card'
                  : 'bg-night-900 text-mist-300 hover:text-white hover:bg-night-800 border border-white/10'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Device Frame Display Container */}
        <div className="bg-night-900 border border-white/15 rounded-panel p-6 sm:p-8 shadow-panel min-h-[420px] flex flex-col justify-between relative overflow-hidden">
          {/* Tab 1: Console Map */}
          {activeTab === 'console' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-mono text-mist-300">
                  Autonomous corridor monitoring with real-time segment disruption overlays.
                </span>
                <Badge simulated={true} />
              </div>

              {/* Mock Map Canvas UI */}
              <div className="w-full h-72 rounded-card bg-night-950 border border-white/10 relative overflow-hidden flex items-center justify-center">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#2F4BC0_1px,transparent_1px)] [background-size:16px_16px]" />
                <svg className="w-full h-full" viewBox="0 0 600 240" fill="none">
                  {/* Road Network */}
                  <path d="M 60 180 Q 200 80 340 120 T 540 60" stroke="#2BB673" strokeWidth="4" />
                  <line x1="300" y1="110" x2="420" y2="150" stroke="#E5383B" strokeWidth="6" strokeDasharray="8 6" />
                  <path d="M 300 110 Q 360 40 420 150" stroke="#2BB673" strokeWidth="3" strokeDasharray="4 4" />

                  {/* Towns */}
                  <circle cx="60" cy="180" r="5" fill="#FF9933" />
                  <text x="75" y="185" fill="#FFF" fontSize="11" fontFamily="sans-serif">Guwahati</text>
                  <circle cx="300" cy="110" r="5" fill="#FF9933" />
                  <text x="315" y="105" fill="#FFF" fontSize="11" fontFamily="sans-serif">Shillong</text>
                  <circle cx="420" cy="150" r="5" fill="#FF9933" />
                  <text x="435" y="155" fill="#FFF" fontSize="11" fontFamily="sans-serif">Jowai (Blocked)</text>
                  <circle cx="540" cy="60" r="5" fill="#FF9933" />
                  <text x="500" y="50" fill="#FFF" fontSize="11" fontFamily="sans-serif">Silchar</text>
                </svg>

                {/* Floating Dock */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-pill bg-night-900/90 border border-white/10 backdrop-blur-md flex items-center gap-3 text-xs font-mono">
                  <span className="text-emerald-400">● 142 km Active</span>
                  <span className="text-amber-400">● 2 High Risk</span>
                  <span className="text-rose-400 font-bold">✕ 1 Cut</span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Route Compare */}
          {activeTab === 'compare' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-mono text-mist-300">
                  Side-by-side comparison of fastest route against safest bypass.
                </span>
                <Badge simulated={true} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Fastest Route Card */}
                <div className="p-5 rounded-card bg-night-950 border border-rose-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-mist-300 uppercase">Fastest Route (Direct NH-06)</span>
                    <span className="text-xs font-mono text-rose-400 font-bold">High Danger</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono font-bold text-2xl text-white">4h 15m</span>
                    <span className="font-mono text-xs text-mist-300">· 198 km</span>
                  </div>
                  <RiskBar lowKm={110} highKm={50} blockedKm={38} showLabels={true} />
                  <p className="text-xs text-rose-300 font-mono">Blocked at Km 142 due to slope failure.</p>
                </div>

                {/* Safest Route Card */}
                <div className="p-5 rounded-card bg-night-950 border border-emerald-500/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-emerald-400 uppercase font-semibold">Recommended Safest Route</span>
                    <span className="text-xs font-mono text-emerald-400 font-bold">Clear Bypass</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono font-bold text-2xl text-white">4h 29m</span>
                    <span className="font-mono text-xs text-emerald-400 font-semibold">+14 min · -62% risk</span>
                  </div>
                  <RiskBar lowKm={190} highKm={22} blockedKm={0} showLabels={true} />
                  <p className="text-xs text-emerald-400 font-mono">Bypasses Jowai ridge via northern valley.</p>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Field Report Phone */}
          {activeTab === 'report' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-mono text-mist-300">
                  One-tap citizen hazard reporting with on-device computer vision.
                </span>
                <span className="text-xs font-mono text-saffron-500">Mobile-First</span>
              </div>

              <div className="max-w-xs mx-auto p-4 rounded-[28px] bg-night-950 border-2 border-white/20 shadow-2xl space-y-3">
                <div className="w-16 h-1 bg-white/20 rounded-pill mx-auto mb-2" />
                <div className="h-32 rounded-card bg-night-900 border border-white/10 flex flex-col items-center justify-center text-center p-3 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <span className="relative z-10 text-xs font-mono text-emerald-400 font-bold">
                    ✓ Hazard Detected
                  </span>
                  <span className="relative z-10 text-[11px] text-white">Landslide / Mudflow (Level 2)</span>
                  <span className="relative z-10 text-[10px] font-mono text-mist-300 mt-1">
                    25.4300°N, 92.2000°E
                  </span>
                </div>
                <div className="p-3 rounded-card bg-night-900 border border-emerald-500/30 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs text-emerald-300 font-mono">Auto-verified by satellite slope model</span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: Telegram Alert Phone */}
          {activeTab === 'telegram' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-mono text-mist-300">
                  Direct automated alerts to fleet drivers and emergency dispatchers.
                </span>
                <span className="text-xs font-mono text-sky-400">Telegram Bot</span>
              </div>

              <div className="max-w-md mx-auto p-4 rounded-card bg-night-950 border border-sky-500/30 space-y-2 text-left">
                <div className="flex items-center justify-between text-xs font-mono text-sky-400 border-b border-white/10 pb-1">
                  <span>DISHA Highway Bot</span>
                  <span>14:32 IST</span>
                </div>
                <p className="font-sans text-xs text-white leading-relaxed">
                  ⚠️ <strong>ALERT: NH-06 Shillong–Jowai Blocked</strong><br />
                  Truck #AS-01-EA-4912 rerouted via Umroi Bypass.<br />
                  • Additional time: <strong>+14 min</strong><br />
                  • Hazard avoided: <strong>Mudslide at Mile 42</strong><br />
                  • AI Confidence: <strong>94%</strong>
                </p>
                <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-mist-300">
                  <span>Simulated dispatch telemetry</span>
                  <span className="text-emerald-400 font-semibold">Delivered</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
