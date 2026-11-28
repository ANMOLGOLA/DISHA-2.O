import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mic, Navigation, Shield, CloudRain, Sun, AlertTriangle } from 'lucide-react';
import { Button } from '../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import nerHairpinImg from '../../assets/ner-hairpin.jpg';

const WEATHER_STRIP = [
  { label: 'Guwahati', val: '31°C · Clear', icon: Sun, tone: 'text-risk-low' },
  { label: 'Shillong', val: '15°C · 48 mm/h', icon: CloudRain, tone: 'text-risk-high' },
  { label: 'Jowai NH-06', val: 'Blocked · Detour', icon: AlertTriangle, tone: 'text-risk-blocked' },
];

export const Hero: React.FC = () => {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isLight = theme === 'light';

  return (
    <section className="relative min-h-[calc(100vh-4rem)] flex items-center py-14 lg:py-20 px-4 sm:px-6 overflow-hidden">
      {/* Full-bleed animated NER mountain highway photograph */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img
          src={nerHairpinImg}
          alt=""
          className="w-full h-full object-cover object-center disha-ken-burns"
        />
        <div
          className="absolute inset-0 transition-all duration-500"
          style={{
            background: isLight
              ? 'linear-gradient(105deg, rgba(246,241,231,0.92) 0%, rgba(246,241,231,0.68) 46%, rgba(246,241,231,0.20) 100%)'
              : 'linear-gradient(105deg, rgba(7,13,31,0.90) 0%, rgba(7,13,31,0.66) 48%, rgba(7,13,31,0.22) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-32"
          style={{
            background: isLight
              ? 'linear-gradient(to top, #F6F1E7 0%, transparent 100%)'
              : 'linear-gradient(to top, #070D1F 0%, transparent 100%)',
          }}
        />
      </div>

      <div className="max-w-7xl mx-auto w-full relative z-10">
        <div className="max-w-2xl space-y-6">
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill border text-xs font-mono backdrop-blur-md ${
              isLight
                ? 'bg-white/85 border-ink-900/10 text-ink-900'
                : 'bg-night-950/65 border-white/15 text-always-white'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-risk-high animate-pulse" />
            <span>NH-06 Live · North-East India</span>
          </div>

          <h1 className="font-display font-extrabold text-5xl sm:text-6xl lg:text-7xl tracking-tight leading-[1.04]">
            Know the road,{' '}
            <span className="text-saffron-500">before it fails.</span>
          </h1>

          <p
            className={`text-base sm:text-lg max-w-lg leading-relaxed ${
              isLight ? 'text-ink-900/80' : 'text-always-white/85'
            }`}
          >
            AI hazard prediction, live fleet MDVR tracking, and Sarathi voice guidance for North-East highways.
          </p>

          {/* Clean primary & role-mode actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/console">
              <Button size="lg" variant="primary" icon={<ArrowRight className="w-5 h-5 ml-1" />}>
                Open live console
              </Button>
            </Link>

            <Link
              to="/driver"
              className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-card border font-semibold text-sm backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/85 hover:bg-white border-ink-900/15 text-ink-900'
                  : 'bg-night-950/65 hover:bg-night-900/85 border-white/20 text-always-white'
              }`}
            >
              <Navigation className="w-4 h-4 text-saffron-500" />
              <span>Driver Mode</span>
            </Link>

            <Link
              to="/admin"
              className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-card border font-semibold text-sm backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/85 hover:bg-white border-chakra-500/35 text-ink-900'
                  : 'bg-chakra-500/25 hover:bg-chakra-500/40 border-chakra-500/50 text-always-white'
              }`}
            >
              <Shield className="w-4 h-4 text-saffron-500" />
              <span>Admin Mode</span>
            </Link>

            <button
              type="button"
              onClick={() => setVoiceAgentOpen(true)}
              className={`inline-flex items-center gap-2 px-4 py-3.5 rounded-card border font-mono text-xs font-semibold backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/80 hover:bg-white border-ink-900/15 text-ink-900'
                  : 'bg-night-950/60 hover:bg-night-900/85 border-white/15 text-always-white'
              }`}
            >
              <Mic className="w-4 h-4 text-saffron-500" />
              <span>Sarathi Voice</span>
            </button>
          </div>

          {/* Compact live weather ribbon */}
          <div className="flex flex-wrap gap-2.5 pt-3">
            {WEATHER_STRIP.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-card border backdrop-blur-md text-xs font-mono ${
                    isLight
                      ? 'bg-white/85 border-ink-900/10 text-ink-900'
                      : 'bg-night-950/70 border-white/15 text-always-white'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${item.tone}`} />
                  <span className="font-semibold">{item.label}</span>
                  <span className="opacity-75">{item.val}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
