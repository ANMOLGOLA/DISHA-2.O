import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Mic,
  Navigation,
  Shield,
  Download,
  UserCheck,
  CloudRain,
  Sun,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { InstallAppModal } from '../pwa/InstallAppModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useAppStore } from '../../store/useAppStore';
import nerHairpinImg from '../../assets/ner-hairpin.jpg';

const WEATHER_STRIP = [
  { label: 'Guwahati', val: '31°C · Clear', icon: Sun, tone: 'text-risk-low' },
  { label: 'Shillong', val: '15°C · 48 mm/h', icon: CloudRain, tone: 'text-risk-high' },
  { label: 'Jowai NH-06', val: 'Live Reroute Ready', icon: AlertTriangle, tone: 'text-risk-blocked' },
];

export const Hero: React.FC = () => {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isLight = theme === 'light';
  const { isInstalled, installApp, showGuideModal, closeGuideModal } = usePWAInstall();

  return (
    <section className="relative min-h-[calc(100vh-4rem)] flex items-center py-12 lg:py-16 px-4 sm:px-6 overflow-hidden">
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
              ? 'linear-gradient(105deg, rgba(246,241,231,0.94) 0%, rgba(246,241,231,0.78) 50%, rgba(246,241,231,0.28) 100%)'
              : 'linear-gradient(105deg, rgba(7,13,31,0.92) 0%, rgba(7,13,31,0.72) 52%, rgba(7,13,31,0.26) 100%)',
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
          {/* Status + PWA Ready Badge */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill border text-xs font-mono backdrop-blur-md ${
                isLight
                  ? 'bg-white/90 border-ink-900/12 text-ink-900'
                  : 'bg-night-950/70 border-white/15 text-always-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-risk-low animate-pulse" />
              <span>NH-06 Corridor Live · North-East India</span>
            </div>
          </div>

          <h1 className="font-display font-extrabold text-4xl sm:text-6xl lg:text-[68px] tracking-tight leading-[1.05]">
            Know the road,{' '}
            <span className="text-saffron-500">before it fails.</span>
          </h1>

          <p
            className={`text-base sm:text-lg max-w-lg leading-relaxed ${
              isLight ? 'text-ink-900/80' : 'text-always-white/85'
            }`}
          >
            Safe hill routing, Sarathi voice co-pilot, DigiLocker driver KYC, and live fleet MDVR tracking in one installable app.
          </p>

          {/* Primary Actions — Clean & Easy to Tap */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/console">
              <Button size="lg" variant="primary" icon={<ArrowRight className="w-5 h-5 ml-1" />}>
                Open Live Map
              </Button>
            </Link>

            <button
              type="button"
              onClick={installApp}
              className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-card border font-semibold text-sm backdrop-blur-md transition-all shadow-sm ${
                isLight
                  ? 'bg-white hover:bg-paper-50 border-ink-900/15 text-ink-900'
                  : 'bg-night-900/85 hover:bg-night-800 border-saffron-500/45 text-always-white'
              }`}
            >
              {isInstalled ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-risk-low" />
                  <span>DISHA Installed</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-saffron-500" />
                  <span>Install Mobile App</span>
                </>
              )}
            </button>
          </div>

          {/* Clear Role Entry Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/driver"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-pill border text-xs font-semibold backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/90 hover:bg-white border-ink-900/12 text-ink-900'
                  : 'bg-night-950/70 hover:bg-night-900 border-white/15 text-always-white'
              }`}
            >
              <Navigation className="w-3.5 h-3.5 text-saffron-500" />
              <span>Driver Mode</span>
            </Link>

            <Link
              to="/register"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-pill border text-xs font-semibold backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/90 hover:bg-white border-chakra-500/30 text-ink-900'
                  : 'bg-chakra-500/20 hover:bg-chakra-500/35 border-chakra-500/45 text-always-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-chakra-500" />
              <span>Driver Register · DigiLocker</span>
            </Link>

            <Link
              to="/admin"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-pill border text-xs font-semibold backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/90 hover:bg-white border-ink-900/12 text-ink-900'
                  : 'bg-night-950/70 hover:bg-night-900 border-white/15 text-always-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-saffron-500" />
              <span>Admin Fleet &amp; MDVR</span>
            </Link>

            <button
              type="button"
              onClick={() => setVoiceAgentOpen(true)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-pill border text-xs font-semibold backdrop-blur-md transition-colors ${
                isLight
                  ? 'bg-white/90 hover:bg-white border-ink-900/12 text-ink-900'
                  : 'bg-night-950/70 hover:bg-night-900 border-white/15 text-always-white'
              }`}
            >
              <Mic className="w-3.5 h-3.5 text-saffron-500" />
              <span>Sarathi Voice</span>
            </button>
          </div>

          {/* Compact Live Weather Ribbon */}
          <div className="flex flex-wrap gap-2.5 pt-2">
            {WEATHER_STRIP.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-card border backdrop-blur-md text-xs font-mono ${
                    isLight
                      ? 'bg-white/90 border-ink-900/10 text-ink-900'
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

      <InstallAppModal open={showGuideModal} onClose={closeGuideModal} isInstalled={isInstalled} />
    </section>
  );
};
