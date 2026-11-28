import React, { useEffect, useState } from 'react';
import { CloudRain, Mic, Radio, ShieldCheck, Wind, AlertTriangle, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface NERHub {
  id: string;
  name: string;
  state: string;
  highway: string;
  x: number;
  y: number;
  elevation: string;
  rain: string;
  temp: string;
  status: 'low' | 'high' | 'blocked';
  advisory: string;
}

const NER_HUBS: NERHub[] = [
  {
    id: 'gau',
    name: 'Guwahati',
    state: 'Assam',
    highway: 'NH-27',
    x: 205,
    y: 168,
    elevation: '55m',
    rain: '4 mm/h',
    temp: '31°C',
    status: 'low',
    advisory: 'Brahmaputra corridor clear · 60 km/h',
  },
  {
    id: 'shl',
    name: 'Shillong',
    state: 'Meghalaya',
    highway: 'NH-06',
    x: 222,
    y: 215,
    elevation: '1,525m',
    rain: '48 mm/h',
    temp: '15°C',
    status: 'high',
    advisory: 'Cloud wall & wet hairpins · Hold 35 km/h',
  },
  {
    id: 'jow',
    name: 'Jowai',
    state: 'Meghalaya',
    highway: 'NH-06',
    x: 274,
    y: 224,
    elevation: '1,380m',
    rain: '52 mm/h',
    temp: '17°C',
    status: 'blocked',
    advisory: 'Shale slip Km 142 · Northern bypass active',
  },
  {
    id: 'sil',
    name: 'Silchar',
    state: 'Barak Valley',
    highway: 'NH-306',
    x: 312,
    y: 274,
    elevation: '25m',
    rain: '8 mm/h',
    temp: '28°C',
    status: 'low',
    advisory: 'Bypass arrival open · Cold-chain clear',
  },
  {
    id: 'ita',
    name: 'Itanagar',
    state: 'Arunachal',
    highway: 'NH-415',
    x: 348,
    y: 112,
    elevation: '320m',
    rain: '22 mm/h',
    temp: '22°C',
    status: 'high',
    advisory: 'Foothill runoff watch · Caution on curves',
  },
  {
    id: 'imp',
    name: 'Imphal',
    state: 'Manipur',
    highway: 'NH-02',
    x: 416,
    y: 266,
    elevation: '786m',
    rain: '6 mm/h',
    temp: '24°C',
    status: 'low',
    advisory: 'Loktak valley approach nominal',
  },
  {
    id: 'aiz',
    name: 'Aizawl',
    state: 'Mizoram',
    highway: 'NH-306',
    x: 334,
    y: 356,
    elevation: '1,132m',
    rain: '16 mm/h',
    temp: '20°C',
    status: 'low',
    advisory: 'Ridge highway clear · 2 laybys open',
  },
];

const STATUS_COLOR = {
  low: '#2BB673',
  high: '#FFC53D',
  blocked: '#E5383B',
};

export const NERLiveRadar: React.FC = () => {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isLight = theme === 'light';
  const reducedMotion = useReducedMotion();

  const [selectedId, setSelectedId] = useState<string>('jow');
  const [stormActive, setStormActive] = useState<boolean>(true);
  const [autoCycle, setAutoCycle] = useState<boolean>(true);

  useEffect(() => {
    if (reducedMotion || !autoCycle) return;
    const ids = ['gau', 'shl', 'jow', 'sil', 'ita', 'imp', 'aiz'];
    const timer = setInterval(() => {
      setSelectedId((prev) => {
        const nextIdx = (ids.indexOf(prev) + 1) % ids.length;
        return ids[nextIdx];
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [reducedMotion, autoCycle]);

  const activeHub = NER_HUBS.find((h) => h.id === selectedId) ?? NER_HUBS[2];
  const effectiveStatus: 'low' | 'high' | 'blocked' =
    !stormActive && activeHub.id === 'jow' ? 'low' : activeHub.status;

  const handleSelectHub = (id: string) => {
    setAutoCycle(false);
    setSelectedId(id);
  };

  return (
    <div
      className={`relative w-full rounded-[22px] overflow-hidden border shadow-panel select-none transition-colors ${
        isLight
          ? 'bg-white/90 border-ink-900/15 text-ink-900'
          : 'bg-night-900/88 border-white/15 text-always-white'
      }`}
    >
      {/* Top Bar */}
      <div
        className={`flex items-center justify-between gap-2 px-4 py-3 border-b ${
          isLight ? 'border-ink-900/10 bg-paper-50/70' : 'border-white/10 bg-night-950/60'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Radio className="w-3.5 h-3.5 text-saffron-500 animate-pulse shrink-0" />
          <span className="font-mono text-[11px] uppercase tracking-wider font-semibold truncate">
            North-East India · Live Doppler Grid
          </span>
        </div>

        <button
          type="button"
          onClick={() => setStormActive((s) => !s)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-mono font-semibold border transition-colors shrink-0 ${
            stormActive
              ? 'bg-risk-blocked/15 border-risk-blocked/40 text-risk-blocked'
              : 'bg-risk-low/15 border-risk-low/40 text-risk-low'
          }`}
          title="Toggle live monsoon landslide test"
        >
          <Sparkles className="w-3 h-3" />
          <span>{stormActive ? 'Monsoon Active' : 'Clear Sky'}</span>
        </button>
      </div>

      {/* Interactive Stylized North-East India Cartographic Radar SVG */}
      <div className="relative aspect-[16/11] w-full overflow-hidden">
        <svg viewBox="0 0 560 410" className="w-full h-full" role="img" aria-label="Interactive North-East India highway risk radar">
          <defs>
            <radialGradient id="radarSweepGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2F4BC0" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#2F4BC0" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="stormCellGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E5383B" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#FFC53D" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FFC53D" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="nerLandFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isLight ? '#E6DFD1' : '#152554'} stopOpacity="0.92" />
              <stop offset="100%" stopColor={isLight ? '#D8CEBC' : '#0D193D'} stopOpacity="0.96" />
            </linearGradient>
          </defs>

          {/* Subtle Latitude/Longitude Coordinate Grid */}
          <g stroke={isLight ? '#0E1530' : '#B8C2DD'} strokeOpacity={isLight ? '0.06' : '0.07'} strokeWidth="1">
            {[95, 190, 285, 380, 475].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="410" strokeDasharray="3 5" />
            ))}
            {[82, 164, 246, 328].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2="560" y2={y} strokeDasharray="3 5" />
            ))}
          </g>

          {/* North-East India (Eight States) Architectural Silhouette */}
          <g>
            {/* Sikkim Silhouette (West) */}
            <path
              d="M62,126 L78,112 L90,124 L84,148 L66,146 Z"
              fill="url(#nerLandFill)"
              stroke={isLight ? '#2F4BC0' : '#4C6BE0'}
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* Main Seven Sisters Silhouette (Arunachal, Assam, Meghalaya, Nagaland, Manipur, Mizoram, Tripura) */}
            <path
              d="M126,158 L168,142 L222,126 L278,92 L346,66 L416,52 L486,74 L516,118 L484,158 L466,196 L458,244 L444,296 L396,312 L370,358 L342,392 L314,376 L306,316 L264,328 L244,306 L252,272 L286,256 L264,242 L202,240 L166,226 L160,194 L126,182 Z"
              fill="url(#nerLandFill)"
              stroke={isLight ? '#2F4BC0' : '#4C6BE0'}
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />

            {/* Subtle State Watermark Labels */}
            <g
              fontFamily="JetBrains Mono, monospace"
              fontSize="8.5"
              fill={isLight ? '#0E1530' : '#B8C2DD'}
              fillOpacity={isLight ? '0.32' : '0.28'}
              letterSpacing="1.6"
            >
              <text x="366" y="92">ARUNACHAL</text>
              <text x="278" y="152">ASSAM</text>
              <text x="172" y="233">MEGHALAYA</text>
              <text x="418" y="198">NAGALAND</text>
              <text x="394" y="286">MANIPUR</text>
              <text x="322" y="378">MIZORAM</text>
              <text x="242" y="302">TRIPURA</text>
              <text x="54" y="106">SIKKIM</text>
            </g>
          </g>

          {/* Brahmaputra River Ribbon */}
          <path
            d="M472,94 C422,118 364,132 308,150 C258,166 208,168 152,174 L118,186"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity={isLight ? '0.45' : '0.35'}
            strokeWidth="4.5"
            strokeLinecap="round"
          />

          {/* Radar Concentric Range Rings centered on Shillong / Meghalaya */}
          <g stroke="#2F4BC0" strokeOpacity={isLight ? '0.22' : '0.28'} fill="none">
            <circle cx="255" cy="216" r="56" strokeDasharray="3 4" />
            <circle cx="255" cy="216" r="112" strokeDasharray="4 6" />
            <circle cx="255" cy="216" r="168" strokeDasharray="2 7" />
          </g>

          {/* Rotating Doppler Radar Cone */}
          {!reducedMotion && (
            <g className="disha-radar-spin" style={{ transformOrigin: '255px 216px' }}>
              <path
                d="M255,216 L255,48 A168,168 0 0,1 374,97 Z"
                fill="url(#radarSweepGrad)"
              />
              <line x1="255" y1="216" x2="255" y2="48" stroke="#FF9933" strokeOpacity="0.65" strokeWidth="1.2" />
            </g>
          )}

          {/* Active Monsoon Storm Cell over Meghalaya / Jowai */}
          {stormActive && (
            <g className="animate-pulse">
              <circle cx="262" cy="222" r="46" fill="url(#stormCellGrad)" />
              <circle cx="262" cy="222" r="22" fill="none" stroke="#E5383B" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="3 3" />
            </g>
          )}

          {/* Curved North-East National Highway Network */}
          {/* NH-27 / NH-415 Guwahati -> Itanagar */}
          <path
            d="M205,168 Q276,142 348,112"
            fill="none"
            stroke="#2BB673"
            strokeWidth="2.2"
            strokeOpacity="0.7"
          />
          {/* NH-306 Silchar -> Aizawl */}
          <path
            d="M312,274 Q328,314 334,356"
            fill="none"
            stroke="#2BB673"
            strokeWidth="2.2"
            strokeOpacity="0.75"
          />
          {/* NH-37 Silchar -> Imphal */}
          <path
            d="M312,274 Q366,258 416,266"
            fill="none"
            stroke="#2BB673"
            strokeWidth="2.2"
            strokeOpacity="0.75"
          />

          {/* Primary Corridor: Guwahati -> Shillong */}
          <path
            d="M205,168 Q208,194 222,215"
            fill="none"
            stroke="#2BB673"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Shillong -> Jowai -> Silchar (flips Blocked when stormActive) */}
          <path
            d="M222,215 Q248,224 274,224 Q298,242 312,274"
            fill="none"
            stroke={stormActive ? '#E5383B' : '#2BB673'}
            strokeWidth={stormActive ? '3.5' : '3'}
            strokeDasharray={stormActive ? '6 5' : undefined}
            strokeLinecap="round"
          />

          {/* Safe Northern Bypass Curve (lights up when stormActive) */}
          {stormActive && (
            <path
              d="M205,168 Q286,162 320,210 Q328,244 312,274"
              fill="none"
              stroke="#2BB673"
              strokeWidth="3.5"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />
          )}

          {/* Clickable NER City Nodes */}
          {NER_HUBS.map((hub) => {
            const isSelected = hub.id === activeHub.id;
            const hubStatus = !stormActive && hub.id === 'jow' ? 'low' : hub.status;
            const dotColor = STATUS_COLOR[hubStatus];

            return (
              <g
                key={hub.id}
                transform={`translate(${hub.x}, ${hub.y})`}
                onClick={() => handleSelectHub(hub.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${hub.name}, ${hub.state}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleSelectHub(hub.id);
                }}
              >
                {isSelected && (
                  <circle
                    cx="0"
                    cy="0"
                    r="14"
                    fill={dotColor}
                    fillOpacity="0.22"
                    className="animate-ping"
                  />
                )}
                <circle
                  cx="0"
                  cy="0"
                  r={isSelected ? '6.5' : '4.8'}
                  fill={isLight ? '#FFFFFF' : '#070D1F'}
                  stroke={dotColor}
                  strokeWidth={isSelected ? '2.8' : '2'}
                />
                <circle cx="0" cy="0" r="2.2" fill={dotColor} />

                {/* Clean City Label */}
                <text
                  x={hub.id === 'gau' || hub.id === 'shl' ? -10 : 10}
                  y={hub.id === 'jow' ? -9 : 4}
                  textAnchor={hub.id === 'gau' || hub.id === 'shl' ? 'end' : 'start'}
                  fill={isLight ? '#0E1530' : '#FFFFFF'}
                  fontSize={isSelected ? '11.5' : '10'}
                  fontFamily="Bricolage Grotesque, sans-serif"
                  fontWeight={isSelected ? '800' : '600'}
                >
                  {hub.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Subtle interactive hint pill top-left */}
        <div
          className={`absolute bottom-3 left-3 px-2.5 py-1 rounded-pill text-[10px] font-mono backdrop-blur-md border ${
            isLight
              ? 'bg-white/85 border-ink-900/10 text-ink-900/75'
              : 'bg-night-950/75 border-white/10 text-mist-300'
          }`}
        >
          Tap any NER hub to inspect corridor
        </div>
      </div>

      {/* Bottom Live Selected Hub Telemetry Bar */}
      <div
        className={`px-4 py-3.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isLight ? 'border-ink-900/10 bg-paper-50/85' : 'border-white/10 bg-night-950/80'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display font-bold text-sm">{activeHub.name}</span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-chakra-500/15 text-chakra-500 font-semibold">
              {activeHub.highway}
            </span>
            <span
              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold"
              style={{ color: STATUS_COLOR[effectiveStatus] }}
            >
              {effectiveStatus === 'blocked' ? (
                <AlertTriangle className="w-3 h-3" />
              ) : (
                <ShieldCheck className="w-3 h-3" />
              )}
              {effectiveStatus === 'blocked' ? 'Blocked · Bypass +14m' : effectiveStatus === 'high' ? 'Caution' : 'Clear'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-mist-300">
            <span className="inline-flex items-center gap-1">
              <CloudRain className="w-3 h-3 text-chakra-500" />
              {activeHub.rain}
            </span>
            <span className="inline-flex items-center gap-1">
              <Wind className="w-3 h-3 text-saffron-500" />
              {activeHub.temp} · {activeHub.elevation}
            </span>
            <span className="truncate font-sans">{activeHub.advisory}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setVoiceAgentOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-mono font-semibold transition-colors shrink-0"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Sarathi</span>
        </button>
      </div>

      <style>{`
        @keyframes dishaRadarSpin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        .disha-radar-spin {
          animation: dishaRadarSpin 12s linear infinite;
        }
      `}</style>
    </div>
  );
};
