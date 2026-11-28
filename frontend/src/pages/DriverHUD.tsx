import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Thermometer,
  Wind,
  Droplets,
  AlertTriangle,
  Mic,
  ChevronRight,
  Clock,
  CloudRain,
  CloudSun,
  Sun,
  Cloud,
  Gauge,
  Eye,
  Mountain,
  ShieldCheck,
  Navigation,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { apiClient } from '../api/client';
import { WeatherStop } from '../api/types';

const WEATHER_STOPS = [
  { place: 'Guwahati', elev: '55m', temp: 31, cond: 'Partly Cloudy', rain: '4', wind: '12', vis: '8 km', status: 'low' as const, icon: CloudSun },
  { place: 'Nongpoh', elev: '485m', temp: 24, cond: 'Light Showers', rain: '14', wind: '16', vis: '3.2 km', status: 'low' as const, icon: Cloud },
  { place: 'Shillong', elev: '1,525m', temp: 15, cond: 'Heavy Monsoon Rain', rain: '48', wind: '28', vis: '45 m', status: 'high' as const, icon: CloudRain },
  { place: 'Jowai Bypass', elev: '1,380m', temp: 18, cond: 'Slope Slip · Detour', rain: '32', wind: '22', vis: '120 m', status: 'blocked' as const, icon: AlertTriangle },
  { place: 'Silchar', elev: '25m', temp: 28, cond: 'Clear Valley', rain: '2', wind: '8', vis: '10 km', status: 'low' as const, icon: Sun },
];

const ROAD_METRICS = [
  { label: 'Recommended Speed', value: '38 km/h', note: 'Wet tarmac on Khasi hairpins', icon: Gauge, tone: 'text-risk-high' },
  { label: 'Forward Visibility', value: '45 m', note: 'Dense mist near Umiam–Shillong', icon: Eye, tone: 'text-risk-high' },
  { label: 'Slope Saturation', value: '82%', note: 'Rerouting around Jowai Km 142', icon: Mountain, tone: 'text-risk-blocked' },
  { label: 'Nearest Safe Halt', value: '11.4 km', note: 'Nongpoh Layby · Fuel & Medical', icon: ShieldCheck, tone: 'text-risk-low' },
];

const ALERTS = [
  { sev: 'blocked', msg: 'NH-06 blocked at Km 142 — Auto-rerouted via NH-306 Northern Bypass', time: '2 min ago' },
  { sev: 'high', msg: 'Heavy rain wall over Shillong ridge (48 mm/h). Hold 35–40 km/h.', time: '9 min ago' },
  { sev: 'low', msg: 'Guwahati–Nongpoh ascent clear with nominal culvert drainage.', time: '18 min ago' },
];

const SEV_COLORS: Record<string, string> = {
  blocked: '#E5383B',
  high: '#FFC53D',
  low: '#2BB673',
};

export default function DriverHUD() {
  const { theme, isVoiceAgentOpen, setVoiceAgentOpen } = useAppStore();
  const isDark = theme === 'dark';
  const [now, setNow] = useState(new Date());
  const [liveWeather, setLiveWeather] = useState<WeatherStop[] | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    apiClient.getWeather().then((res) => {
      if (res && res.length > 0) setLiveWeather(res);
    });
    return () => clearInterval(t);
  }, []);

  const displayedWeather = liveWeather
    ? liveWeather.map((w) => ({
        place: w.place,
        elev: w.elev,
        temp: w.temp,
        cond: w.cond,
        rain: String(w.rain_mm),
        wind: String(w.wind_kmh),
        vis: w.vis,
        status: w.status,
        icon:
          w.status === 'blocked'
            ? AlertTriangle
            : w.rain_mm >= 10
              ? CloudRain
              : w.rain_mm > 0.5
                ? Cloud
                : CloudSun,
      }))
    : WEATHER_STOPS;

  const timeStr = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />
      <VoiceAgentHUD />

      {/* Active Safe-Journey Guidance Banner */}
      <div className={`px-4 sm:px-6 py-4 border-b ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}>
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 rounded-card bg-saffron-500/15 border border-saffron-500/40 flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5 text-saffron-500" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-saffron-500 font-semibold">
                  ACTIVE DRIVER CO-PILOT · NH-06 → NH-306
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded-pill bg-risk-low/15 text-risk-low font-semibold">
                  Safe Bypass Locked ✓
                </span>
              </div>
              <h1 className="font-display font-bold text-xl sm:text-2xl mt-0.5">
                Guwahati Terminal → Silchar Civil Hospital
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-left sm:text-right">
              <p className="font-mono text-xs text-mist-300">REVISED SAFE ETA</p>
              <p className="font-mono text-lg font-semibold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-saffron-500" />
                <span>4h 29m</span>
                <span className="text-xs text-mist-300">({timeStr} IST)</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVoiceAgentOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors"
            >
              <Mic className="w-4 h-4" />
              <span>Talk to Sarathi</span>
            </button>
          </div>
        </div>

        {/* Corridor Progress + Elevation Sparkline */}
        <div className="max-w-7xl mx-auto mt-4 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between text-xs font-mono mb-2">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-saffron-500" />
              Km 88 / 242 · Approaching Nongpoh Ascent
            </span>
            <span className="text-mist-300">36% completed · 154 km remaining</span>
          </div>
          <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-night-800' : 'bg-ink-900/10'}`}>
            <div className="h-full w-[36%] rounded-full bg-chakra-500 transition-all" />
          </div>
        </div>
      </div>

      {/* Road & Terrain Conditions Row */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ROAD_METRICS.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.label}
                className={`p-4 rounded-panel border ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10'}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-mist-300">{m.label}</span>
                  <Icon className={`w-4 h-4 ${m.tone}`} />
                </div>
                <p className="font-mono font-bold text-2xl tabular-nums">{m.value}</p>
                <p className="text-xs text-mist-300 mt-1">{m.note}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Journey Body */}
      <div className="max-w-7xl w-full mx-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6">
        {/* Weather & Elevation Corridor Timeline */}
        <div className="lg:col-span-8 space-y-5">
          {/* Procedural Elevation Profile SVG */}
          <div className={`p-5 rounded-panel border ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10'}`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-base">Meghalaya Elevation & Rain Profile</h2>
              <span className="font-mono text-xs text-mist-300">Peak: Shillong 1,525 m</span>
            </div>
            <svg viewBox="0 0 640 110" className="w-full h-24" aria-label="Corridor elevation profile">
              <defs>
                <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2F4BC0" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#2F4BC0" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path
                d="M15,92 L150,70 L320,22 L465,36 L625,94 L625,105 L15,105 Z"
                fill="url(#elevFill)"
              />
              <path
                d="M15,92 L150,70 L320,22 L465,36 L625,94"
                fill="none"
                stroke="#2F4BC0"
                strokeWidth="2.5"
              />
              {/* Highlight blocked slope segment */}
              <line x1="320" y1="22" x2="465" y2="36" stroke="#E5383B" strokeWidth="3.5" strokeDasharray="6 4" />
              <circle cx="150" cy="70" r="5" fill="#FF9933" />
              <circle cx="320" cy="22" r="4" fill="#FFC53D" />
              <circle cx="465" cy="36" r="4.5" fill="#E5383B" />
              <text x="15" y="106" fill="currentColor" opacity="0.6" fontSize="10" fontFamily="JetBrains Mono, monospace">GAU 55m</text>
              <text x="128" y="60" fill="#FF9933" fontSize="10" fontFamily="JetBrains Mono, monospace">YOU</text>
              <text x="295" y="14" fill="currentColor" opacity="0.7" fontSize="10" fontFamily="JetBrains Mono, monospace">SHL 1,525m</text>
              <text x="442" y="25" fill="#E5383B" fontSize="10" fontFamily="JetBrains Mono, monospace">JOWAI ✕</text>
              <text x="572" y="106" fill="currentColor" opacity="0.6" fontSize="10" fontFamily="JetBrains Mono, monospace">SIL 25m</text>
            </svg>
          </div>

          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg">Corridor Weather &amp; Surface Forecast</h2>
            {displayedWeather.map((stop, i) => {
              const Icon = stop.icon;
              return (
                <div
                  key={stop.place}
                  className={`flex flex-wrap sm:flex-nowrap items-center gap-4 px-5 py-4 rounded-panel border transition-all ${
                    i === 1
                      ? 'border-saffron-500/60 bg-saffron-500/5'
                      : isDark
                        ? 'border-white/10 bg-night-900'
                        : 'border-ink-900/10 bg-white'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-card flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${SEV_COLORS[stop.status]}20`, color: SEV_COLORS[stop.status] }}
                  >
                    <Icon size={20} />
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm">{stop.place}</span>
                      <span className="font-mono text-[11px] text-mist-300">{stop.elev}</span>
                      {i === 1 && (
                        <span className="text-[10px] font-mono bg-saffron-500 text-always-white px-2 py-0.5 rounded-pill">
                          NEXT STOP
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-mist-300">{stop.cond}</span>
                  </div>
                  <div className="flex flex-wrap gap-3 sm:gap-4 text-xs font-mono tabular-nums text-mist-300">
                    <span className="inline-flex items-center gap-1">
                      <Thermometer size={12} />
                      {stop.temp}°C
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Droplets size={12} />
                      {stop.rain} mm/h
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Wind size={12} />
                      {stop.wind} km/h
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye size={12} />
                      {stop.vis}
                    </span>
                  </div>
                  {i < WEATHER_STOPS.length - 1 && (
                    <ChevronRight size={14} className="hidden sm:block text-mist-300/40 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Alerts + Sarathi Voice Launch Card */}
        <div className="lg:col-span-4 space-y-5">
          <div className={`p-5 rounded-panel border space-y-3 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10'}`}>
            <h2 className="font-display font-bold text-lg">Live Driver Alerts</h2>
            {ALERTS.map((a, i) => (
              <div
                key={i}
                className={`px-4 py-3 rounded-card border ${isDark ? 'border-white/10 bg-night-950/60' : 'border-ink-900/10 bg-paper-50'}`}
                style={{ borderLeftColor: SEV_COLORS[a.sev], borderLeftWidth: 3 }}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" style={{ color: SEV_COLORS[a.sev] }} />
                  <p className="text-sm leading-snug">{a.msg}</p>
                </div>
                <p className="font-mono text-[11px] text-mist-300 mt-1.5 ml-5">{a.time}</p>
              </div>
            ))}
          </div>

          {/* Sarathi Hands-Free Launch Card */}
          <div className={`p-6 rounded-panel border text-center space-y-3 ${isDark ? 'border-saffron-500/30 bg-night-900' : 'border-saffron-500/35 bg-white'}`}>
            <button
              type="button"
              onClick={() => setVoiceAgentOpen(true)}
              className="w-16 h-16 mx-auto rounded-full bg-saffron-500 hover:bg-saffron-600 text-always-white flex items-center justify-center shadow-card transition-transform hover:scale-105"
              aria-label="Open Sarathi Voice Agent"
            >
              <Mic size={26} />
            </button>
            <h3 className="font-display font-bold text-lg">
              Sarathi Voice Agent <span className="font-devanagari text-saffron-500">सारथी</span>
            </h3>
            <p className="text-xs text-mist-300 leading-relaxed">
              Ask about rainfall, road surface grip, bypass ETA, or nearest safe layby in English or Hindi — eyes stay on the mountain road.
            </p>
            <button
              type="button"
              onClick={() => setVoiceAgentOpen(true)}
              className="w-full py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors"
            >
              Launch Hands-Free Voice UI
            </button>
            <Link
              to="/console"
              className="block text-xs font-mono text-chakra-500 hover:underline pt-1"
            >
              Switch to Full Corridor Map →
            </Link>
          </div>
        </div>
      </div>

      {!isVoiceAgentOpen && <VoiceOrb />}
      <MobileBottomNav />
    </div>
  );
}
