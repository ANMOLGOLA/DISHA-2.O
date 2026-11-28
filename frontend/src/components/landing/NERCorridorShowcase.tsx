import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CloudRain,
  Compass,
  Mic,
  Mountain,
  Navigation,
  ShieldCheck,
  Waves,
  Wind,
  ArrowRight,
  Radio,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

interface CorridorCard {
  id: string;
  highway: string;
  title: string;
  region: string;
  elevation: string;
  weather: string;
  hazard: string;
  riskTone: 'low' | 'high' | 'blocked';
  advisory: string;
  artType: 'meghalaya' | 'brahmaputra' | 'cherrapunji' | 'barak';
}

const NER_CORRIDORS: CorridorCard[] = [
  {
    id: 'nh06',
    highway: 'NH-06',
    title: 'Shillong – Jowai – Ratacherra',
    region: 'Meghalaya Plateau · East Jaintia Hills',
    elevation: '1,525 m',
    weather: '15°C · 48 mm/h Rain',
    hazard: 'Shale Slope Slip · Km 142',
    riskTone: 'blocked',
    advisory: 'Reroute trucks early via NH-306 Northern Bypass',
    artType: 'meghalaya',
  },
  {
    id: 'nh27',
    highway: 'NH-27',
    title: 'Guwahati – Nagaon – Kaziranga',
    region: 'Brahmaputra Valley · Assam',
    elevation: '55 m',
    weather: '31°C · Gusts 18 km/h',
    hazard: 'Riverbank Drainage Nominal',
    riskTone: 'low',
    advisory: 'Corridor clear · Optimal 60 km/h cruise window',
    artType: 'brahmaputra',
  },
  {
    id: 'nh206',
    highway: 'NH-206',
    title: 'Sohra (Cherrapunji) – Dawki',
    region: 'East Khasi Escarpment · Meghalaya',
    elevation: '1,484 m',
    weather: '14°C · Dense Cloud Wall',
    hazard: 'Visibility < 45m · Wet Hairpins',
    riskTone: 'high',
    advisory: 'Voice advisory: Hold 35 km/h & fog lamps active',
    artType: 'cherrapunji',
  },
  {
    id: 'nh306',
    highway: 'NH-306',
    title: 'Silchar – Vairengte – Aizawl',
    region: 'Barak Valley to Mizoram Hills',
    elevation: '25 m → 1,132 m',
    weather: '26°C · Scattered Showers',
    hazard: 'Safe Cold-Chain Detour Open',
    riskTone: 'low',
    advisory: '2 layby rest stops open · Fuel & medical shelter verified',
    artType: 'barak',
  },
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Pre-Trip Terrain & Weather Check',
    desc: 'Elevation rainfall, fog visibility, and slope saturation scored before ignition.',
    icon: CloudRain,
  },
  {
    step: '02',
    title: 'Live Corridor & Surface Advisory',
    desc: 'Segment-by-segment traction, culvert flood risk, and safe speed guidance.',
    icon: Compass,
  },
  {
    step: '03',
    title: 'Hands-Free Sarathi Voice Co-Pilot',
    desc: 'Speak in Hindi or English while driving — zero screen distraction on hairpins.',
    icon: Mic,
  },
  {
    step: '04',
    title: 'Early Bypass & Safe Arrival',
    desc: 'Automatic detour before queues form, with verified laybys and hospital depots.',
    icon: ShieldCheck,
  },
];

function CorridorIllustration({ type, isLight }: { type: CorridorCard['artType']; isLight: boolean }) {
  const strokeMain = isLight ? '#0E1530' : '#E2E8F0';
  const strokeAccent = '#2F4BC0';

  if (type === 'meghalaya') {
    return (
      <svg viewBox="0 0 320 120" className="w-full h-28" aria-hidden="true">
        <defs>
          <linearGradient id="mghGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2F4BC0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2F4BC0" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d="M0,100 L55,58 L110,74 L175,30 L240,68 L320,42 L320,120 L0,120 Z" fill="url(#mghGrad)" />
        <path d="M0,100 L55,58 L110,74 L175,30 L240,68 L320,42" fill="none" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.5" />
        {/* Hairpin NH-06 Ribbon */}
        <path d="M18,104 C70,96 90,78 135,76 C175,74 185,56 230,62 C265,67 288,54 306,48" fill="none" stroke="#E5383B" strokeWidth="2.5" strokeDasharray="6 4" />
        <circle cx="175" cy="64" r="6" fill="#E5383B" fillOpacity="0.25" stroke="#E5383B" strokeWidth="1.5" />
        <text x="14" y="22" fill={strokeMain} fillOpacity="0.55" fontSize="9" fontFamily="JetBrains Mono, monospace">25.44°N · 1,525m ELEV</text>
      </svg>
    );
  }

  if (type === 'brahmaputra') {
    return (
      <svg viewBox="0 0 320 120" className="w-full h-28" aria-hidden="true">
        {/* Braided river channels */}
        <path d="M0,66 Q80,50 160,68 T320,60" fill="none" stroke={strokeAccent} strokeWidth="10" strokeOpacity="0.22" />
        <path d="M0,78 Q90,92 180,74 T320,82" fill="none" stroke={strokeAccent} strokeWidth="6" strokeOpacity="0.18" />
        {/* Saraighat-inspired truss bridge */}
        <line x1="60" y1="54" x2="260" y2="54" stroke="#2BB673" strokeWidth="2.5" />
        <path d="M75,54 L90,38 L105,54 L120,38 L135,54 L150,38 L165,54 L180,38 L195,54 L210,38 L225,54 L240,38 L255,54" fill="none" stroke={strokeMain} strokeOpacity="0.55" strokeWidth="1.2" />
        <line x1="90" y1="38" x2="240" y2="38" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.2" />
        <text x="14" y="22" fill={strokeMain} fillOpacity="0.55" fontSize="9" fontFamily="JetBrains Mono, monospace">BRAHMAPUTRA BASIN · 55m</text>
      </svg>
    );
  }

  if (type === 'cherrapunji') {
    return (
      <svg viewBox="0 0 320 120" className="w-full h-28" aria-hidden="true">
        {/* Steep escarpment & mist bands */}
        <path d="M0,45 L130,45 L185,95 L320,95 L320,120 L0,120 Z" fill="#FFC53D" fillOpacity="0.12" />
        <path d="M0,45 L130,45 L185,95 L320,95" fill="none" stroke="#FFC53D" strokeWidth="2" />
        {/* Monsoon rain bars */}
        {[155, 180, 205, 230, 255, 280].map((x) => (
          <line key={x} x1={x} y1="22" x2={x - 10} y2="52" stroke={strokeAccent} strokeOpacity="0.5" strokeWidth="1.3" />
        ))}
        <ellipse cx="195" cy="76" rx="70" ry="10" fill={strokeMain} fillOpacity="0.12" />
        <text x="14" y="22" fill={strokeMain} fillOpacity="0.55" fontSize="9" fontFamily="JetBrains Mono, monospace">SOHRA ESCARPMENT · 48mm/h</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 120" className="w-full h-28" aria-hidden="true">
      {/* Dual hills framing Barak Valley bypass */}
      <path d="M0,70 Q70,40 130,86 T320,56 L320,120 L0,120 Z" fill="#2BB673" fillOpacity="0.12" />
      <path d="M16,96 C80,82 145,90 200,72 C240,60 278,56 306,46" fill="none" stroke="#2BB673" strokeWidth="2.5" />
      <circle cx="88" cy="86" r="3.5" fill="#2BB673" />
      <circle cx="222" cy="66" r="3.5" fill="#2BB673" />
      <text x="14" y="22" fill={strokeMain} fillOpacity="0.55" fontSize="9" fontFamily="JetBrains Mono, monospace">BARAK BYPASS · CLEAR</text>
    </svg>
  );
}

export const NERCorridorShowcase: React.FC = () => {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isLight = theme === 'light';
  const [activeId, setActiveId] = useState<string>('nh06');
  const active = NER_CORRIDORS.find((c) => c.id === activeId) ?? NER_CORRIDORS[0];

  const toneBadge = (tone: CorridorCard['riskTone']) => {
    if (tone === 'blocked') return { text: 'Blocked · ✕', color: '#E5383B', bg: 'rgba(229,56,59,0.14)' };
    if (tone === 'high') return { text: 'High Caution · !', color: '#D97706', bg: 'rgba(255,197,61,0.18)' };
    return { text: 'Clear · ✓', color: '#2BB673', bg: 'rgba(43,182,115,0.15)' };
  };

  return (
    <section
      id="ner-corridors"
      className={`py-20 px-4 sm:px-6 border-t transition-colors ${
        isLight ? 'bg-paper-50 text-ink-900 border-ink-900/10' : 'bg-night-900/50 text-white border-white/10'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-16">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill border border-chakra-500/30 bg-chakra-500/10 text-xs font-mono text-chakra-500">
              <Mountain className="w-3.5 h-3.5" />
              <span>BUILT FOR INDIA&apos;S NORTH-EAST TERRAIN</span>
            </div>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight leading-[1.12]">
              Not just a path — the complete{' '}
              <span className="text-saffron-500">driver journey.</span>
            </h2>
            <p className={`text-base leading-relaxed ${isLight ? 'text-ink-900/75' : 'text-mist-300'}`}>
              Weather walls, shale slopes, braided rivers, and hands-free guidance unified for every highway corridor across the Seven Sisters.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setVoiceAgentOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors shadow-card"
            >
              <Mic className="w-4 h-4" />
              <span>Try Sarathi Voice Co-Pilot</span>
            </button>
            <Link
              to="/driver"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-card border text-sm font-semibold transition-colors ${
                isLight
                  ? 'border-ink-900/15 bg-white text-ink-900 hover:bg-ink-900/5'
                  : 'border-white/15 bg-night-800 text-white hover:bg-night-800/80'
              }`}
            >
              <Navigation className="w-4 h-4 text-saffron-500" />
              <span>Open Driver HUD</span>
            </Link>
          </div>
        </div>

        {/* Authentic NER Corridor Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {NER_CORRIDORS.map((corridor) => {
            const badge = toneBadge(corridor.riskTone);
            const selected = corridor.id === active.id;

            return (
              <button
                type="button"
                key={corridor.id}
                onClick={() => setActiveId(corridor.id)}
                className={`text-left rounded-panel border p-5 transition-all flex flex-col justify-between ${
                  selected
                    ? 'border-chakra-500 ring-1 ring-chakra-500/40 shadow-panel'
                    : isLight
                      ? 'border-ink-900/10 bg-white hover:border-ink-900/25'
                      : 'border-white/10 bg-night-900 hover:border-white/25'
                } ${isLight ? 'bg-white' : 'bg-night-900'}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-chakra-500/15 text-chakra-500">
                      {corridor.highway}
                    </span>
                    <span
                      className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-pill"
                      style={{ color: badge.color, backgroundColor: badge.bg }}
                    >
                      {badge.text}
                    </span>
                  </div>

                  <div
                    className={`rounded-card overflow-hidden border mb-4 ${
                      isLight ? 'bg-paper-50 border-ink-900/10' : 'bg-night-950/70 border-white/10'
                    }`}
                  >
                    <CorridorIllustration type={corridor.artType} isLight={isLight} />
                  </div>

                  <h3 className="font-display font-bold text-base leading-snug">{corridor.title}</h3>
                  <p className={`text-xs mt-1 ${isLight ? 'text-ink-900/60' : 'text-mist-300'}`}>
                    {corridor.region}
                  </p>
                </div>

                <div
                  className={`mt-4 pt-3 border-t space-y-1.5 text-xs font-mono ${
                    isLight ? 'border-ink-900/10 text-ink-900/80' : 'border-white/10 text-mist-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 text-chakra-500" />
                      {corridor.weather}
                    </span>
                    <span>{corridor.elevation}</span>
                  </div>
                  <p className="font-sans text-xs pt-1 opacity-90">{corridor.advisory}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Corridor Deep Telemetry Strip */}
        <div
          className={`rounded-panel border p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isLight ? 'bg-white border-ink-900/10' : 'bg-night-950/80 border-white/10'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-card bg-chakra-500/15 flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5 text-chakra-500" />
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-saffron-500 font-semibold">
                {active.highway} Live Driver Briefing · {active.hazard}
              </p>
              <p className="font-display font-bold text-lg mt-0.5">
                {active.title} — {active.advisory}
              </p>
            </div>
          </div>

          <Link
            to="/console"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-saffron-500 hover:text-saffron-600 shrink-0"
          >
            <span>Inspect on live map</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* 4-Step Driver Journey Companion Strip */}
        <div className="space-y-6">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-chakra-500">
            <Waves className="w-4 h-4" />
            <span>END-TO-END JOURNEY COMPANION</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {JOURNEY_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className={`rounded-panel border p-5 space-y-3 ${
                    isLight ? 'bg-white border-ink-900/10' : 'bg-night-900/90 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-card bg-saffron-500/15 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-saffron-500" />
                    </div>
                    <span className="font-mono text-xs opacity-50">{item.step}</span>
                  </div>
                  <h3 className="font-display font-bold text-base leading-snug">{item.title}</h3>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-ink-900/70' : 'text-mist-300'}`}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
