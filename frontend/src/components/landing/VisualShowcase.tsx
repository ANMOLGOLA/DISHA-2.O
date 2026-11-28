import React from 'react';
import { Link } from 'react-router-dom';
import {
  Map,
  Navigation,
  Mic,
  Truck,
  AlertTriangle,
  CloudRain,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import nerViaductTruckImg from '../../assets/ner-viaduct-truck.jpg';

const QUICK_MODULES = [
  {
    title: 'Live Console',
    sub: 'Risk map & bypass routing',
    to: '/console',
    icon: Map,
  },
  {
    title: 'Driver Mode',
    sub: 'Weather, visibility & voice',
    to: '/driver',
    icon: Navigation,
  },
  {
    title: 'Admin Mode',
    sub: 'GPS fleet & live AI MDVR',
    to: '/admin',
    icon: Truck,
  },
  {
    title: 'Field Report',
    sub: 'Instant mobile hazard logging',
    to: '/report',
    icon: AlertTriangle,
  },
];

export const VisualShowcase: React.FC = () => {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isLight = theme === 'light';

  return (
    <section
      id="driver-journey"
      className={`py-16 sm:py-24 px-4 sm:px-6 transition-colors ${
        isLight ? 'bg-paper-50 text-ink-900' : 'bg-night-950 text-white'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Cinematic Viaduct Feature Card */}
        <div className="relative rounded-[24px] overflow-hidden border border-white/15 shadow-panel min-h-[460px] sm:min-h-[520px] flex items-end">
          <img
            src={nerViaductTruckImg}
            alt="Cargo truck crossing a misty North-East India highway viaduct"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />

          {/* Subtle cinematic bottom & left scrim */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(15deg, rgba(7,13,31,0.92) 0%, rgba(7,13,31,0.48) 48%, rgba(7,13,31,0.12) 100%)',
            }}
          />

          {/* Top Floating HUD Telemetry Chips */}
          <div className="absolute top-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2.5 z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-night-950/75 border border-white/15 backdrop-blur-md text-xs font-mono text-always-white">
              <ShieldCheck className="w-3.5 h-3.5 text-risk-low" />
              <span>NH-306 Safe Bypass · Active</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-night-950/75 border border-white/15 backdrop-blur-md text-xs font-mono text-always-white">
              <CloudRain className="w-3.5 h-3.5 text-risk-high" />
              <span>Shillong Ridge · 48 mm/h · 38 km/h</span>
            </div>
          </div>

          {/* Bottom Minimal Editorial Caption + Sarathi Trigger */}
          <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-lg">
              <p className="font-mono text-xs uppercase tracking-widest text-saffron-500">
                Complete Driver Co-Pilot
              </p>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-always-white leading-[1.1]">
                Built for every turn in the hills.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setVoiceAgentOpen(true)}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors shadow-card"
              >
                <Mic className="w-4 h-4" />
                <span>Launch Sarathi Voice</span>
              </button>

              <Link
                to="/driver"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-pill bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md text-always-white font-semibold text-sm transition-colors"
              >
                <span>Open Driver HUD</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Ultra-Clean 4-Card Workspace Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.to}
                to={mod.to}
                className={`group p-5 rounded-panel border transition-all flex items-center justify-between gap-4 ${
                  isLight
                    ? 'bg-white border-ink-900/10 hover:border-saffron-500/60 shadow-sm'
                    : 'bg-night-900 border-white/10 hover:border-saffron-500/60'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-card bg-saffron-500/15 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-saffron-500" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base truncate">{mod.title}</h3>
                    <p className="text-xs text-mist-300 truncate">{mod.sub}</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-mist-300 group-hover:text-saffron-500 transition-colors shrink-0" />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};
