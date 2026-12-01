import React from 'react';
import { Link } from 'react-router-dom';
import {
  Map,
  Navigation,
  Mic,
  UserCheck,
  Shield,
  CloudRain,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import nerViaductTruckImg from '../../assets/ner-viaduct-truck.jpg';

const ROLE_CARDS = [
  {
    title: 'Live Corridor Map',
    sub: 'NH-6 risks, detours & simulator',
    to: '/console',
    icon: Map,
  },
  {
    title: 'Driver Co-Pilot',
    sub: 'Weather, safe speed & Sarathi voice',
    to: '/driver',
    icon: Navigation,
  },
  {
    title: 'Driver Registration',
    sub: 'DigiLocker DL KYC & truck setup',
    to: '/register',
    icon: UserCheck,
  },
  {
    title: 'Admin Fleet & MDVR',
    sub: 'Live GPS, dashcam & driver data',
    to: '/admin',
    icon: Shield,
  },
];

export const VisualShowcase: React.FC = () => {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isLight = theme === 'light';

  return (
    <section
      id="driver-journey"
      className={`py-14 sm:py-20 px-4 sm:px-6 transition-colors ${
        isLight ? 'bg-paper-50 text-ink-900' : 'bg-night-950 text-white'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Clean 4-Card Quick Portal Selector (Easy to Understand Immediately) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ROLE_CARDS.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.to}
                to={mod.to}
                className={`group p-5 rounded-[18px] border transition-all flex items-center justify-between gap-4 ${
                  isLight
                    ? 'bg-white border-ink-900/10 hover:border-saffron-500 shadow-sm'
                    : 'bg-night-900 border-white/10 hover:border-saffron-500'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-card bg-saffron-500/15 flex items-center justify-center shrink-0">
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

        {/* Cinematic Viaduct Feature Banner */}
        <div className="relative rounded-[24px] overflow-hidden border border-white/15 shadow-panel min-h-[420px] sm:min-h-[480px] flex items-end">
          <img
            src={nerViaductTruckImg}
            alt="Cargo truck crossing a misty North-East India highway viaduct"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(15deg, rgba(7,13,31,0.92) 0%, rgba(7,13,31,0.45) 50%, rgba(7,13,31,0.12) 100%)',
            }}
          />

          <div className="absolute top-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2.5 z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-night-950/75 border border-white/15 backdrop-blur-md text-xs font-mono text-always-white">
              <ShieldCheck className="w-3.5 h-3.5 text-risk-low" />
              <span>NH-6 Safe Bypass · Verified</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-night-950/75 border border-white/15 backdrop-blur-md text-xs font-mono text-always-white">
              <CloudRain className="w-3.5 h-3.5 text-risk-high" />
              <span>Shillong Ridge · 48 mm/h</span>
            </div>
          </div>

          <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2 max-w-lg">
              <p className="font-mono text-xs uppercase tracking-widest text-saffron-500">
                Hands-Free Driver &amp; Fleet Companion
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
                to="/driver/kyc"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-pill bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md text-always-white font-semibold text-sm transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                <span>Driver DigiLocker KYC</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
