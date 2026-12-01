import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Mic,
  Navigation,
  Shield,
  Download,
  UserCheck,
  CheckCircle2,
  MapPin,
  LogIn,
  Truck,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { InstallAppModal } from '../pwa/InstallAppModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useAppStore } from '../../store/useAppStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { TRANSLATIONS } from '../../i18n/translations';

import nerHairpinImg from '../../assets/ner-hairpin.jpg';
import nerViaductImg from '../../assets/ner-viaduct-truck.jpg';
import nerForestTruckImg from '../../assets/ner-forest-truck.jpg';
import nerSunsetFleetImg from '../../assets/ner-sunset-fleet.jpg';

interface HeroSlide {
  src: string;
  label: string;
  positionClass: string;
}

const HERO_SLIDES: HeroSlide[] = [
  { src: nerHairpinImg, label: 'NH-06 · Meghalaya Hairpins', positionClass: 'object-center' },
  { src: nerViaductImg, label: 'Khasi Hills · Viaduct Corridor', positionClass: 'object-center' },
  { src: nerForestTruckImg, label: 'Monsoon Spine · Green Logistics', positionClass: 'object-center' },
  { src: nerSunsetFleetImg, label: 'Seven Sisters · Fleet Network', positionClass: 'object-top scale-[1.18]' },
];

export const Hero: React.FC = () => {
  const navigate = useNavigate();
  const { theme, authUser, setVoiceAgentOpen, lang } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';
  const reducedMotion = useReducedMotion();
  const { isInstalled, installApp, showGuideModal, closeGuideModal } = usePWAInstall();

  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  return (
    <section className="relative min-h-[calc(100svh-4rem)] flex flex-col justify-between pt-10 pb-8 sm:py-14 px-4 sm:px-6 overflow-hidden">
      {/* 4-Image Crossfade Cinematic NER Slideshow Background */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        {HERO_SLIDES.map((slide, idx) => {
          const active = idx === slideIdx;
          return (
            <img
              key={slide.label}
              src={slide.src}
              alt=""
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ease-out will-change-[opacity,transform] ${slide.positionClass
                } ${active ? 'opacity-100 disha-ken-burns' : 'opacity-0'}`}
            />
          );
        })}

        {/* Editorial Scrim — crisp contrast in both Dark & Light modes */}
        <div
          className="absolute inset-0 transition-all duration-500"
          style={{
            background: isLight
              ? 'linear-gradient(115deg, rgba(246,241,231,0.92) 0%, rgba(246,241,231,0.72) 48%, rgba(246,241,231,0.28) 100%)'
              : 'linear-gradient(115deg, rgba(7,13,31,0.88) 0%, rgba(7,13,31,0.62) 52%, rgba(7,13,31,0.26) 100%)',
          }}
        />
        {/* Clean bottom fade so the App Dock & next section blend seamlessly */}
        <div
          className="absolute inset-x-0 bottom-0 h-56"
          style={{
            background: isLight
              ? 'linear-gradient(to top, #F6F1E7 12%, rgba(246,241,231,0.72) 55%, transparent 100%)'
              : 'linear-gradient(to top, #070D1F 14%, rgba(7,13,31,0.76) 58%, transparent 100%)',
          }}
        />
      </div>

      {/* Main Minimal Hero Copy */}
      <div className="max-w-7xl mx-auto w-full relative z-10 flex-1 flex items-center py-6 sm:py-10">
        <div className="max-w-xl space-y-5">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-pill border text-[11px] font-mono backdrop-blur-md ${isLight
                ? 'bg-white/90 border-ink-900/12 text-ink-900'
                : 'bg-night-950/65 border-white/15 text-always-white'
              }`}
          >
            <span className="w-2 h-2 rounded-full bg-risk-low animate-pulse" />
            <span>{t.heroBadge}</span>
          </div>

          <h1 className="font-display font-extrabold text-4xl sm:text-6xl lg:text-[66px] tracking-tight leading-[1.04]">
            {t.heroTitle1}{' '}
            <span className="text-saffron-500">{t.heroTitleAccent}</span>
          </h1>

          <p
            className={`text-sm sm:text-lg max-w-md leading-relaxed ${isLight ? 'text-ink-900/80' : 'text-always-white/85'
              }`}
          >
            {t.heroSub}
          </p>

          {/* Just 2 Clean Primary CTAs */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
            <Link to="/console" className="w-full sm:w-auto">
              <Button size="lg" variant="primary" className="w-full sm:w-auto justify-center" icon={<ArrowRight className="w-5 h-5 ml-1" />}>
                {t.heroOpenMap}
              </Button>
            </Link>

            <button
              type="button"
              onClick={installApp}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-card border font-semibold text-sm backdrop-blur-md transition-all active:scale-[0.98] ${isLight
                  ? 'bg-white/95 hover:bg-white border-ink-900/15 text-ink-900 shadow-sm'
                  : 'bg-night-900/75 hover:bg-night-800 border-white/20 text-always-white'
                }`}
            >
              {isInstalled ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-risk-low" />
                  <span>{t.appInstalled}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-saffron-500" />
                  <span>{t.installApp}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Native-PWA Quick Launcher Dock + Minimal Slideshow Indicator */}
      <div className="max-w-7xl mx-auto w-full relative z-10 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono ${isLight ? 'text-ink-900/70' : 'text-always-white/75'
              }`}
          >
            <MapPin className="w-3.5 h-3.5 text-saffron-500" />
            <span>{HERO_SLIDES[slideIdx].label}</span>
          </span>

          {/* Minimal Slideshow Progress Pills */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Background scenery slides">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                role="tab"
                aria-selected={idx === slideIdx}
                aria-label={s.label}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${idx === slideIdx
                    ? 'w-7 bg-saffron-500'
                    : isLight
                      ? 'w-2 bg-ink-900/25 hover:bg-ink-900/45'
                      : 'w-2 bg-white/35 hover:bg-white/60'
                  }`}
              />
            ))}
          </div>
        </div>

        {/* 4-Tile App Dock — Instant 1-Tap Access on Mobile & Desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          {(authUser?.role === 'admin'
            ? [
                { to: '/admin', title: t.navAdmin, sub: t.tileAdminSub, icon: Shield },
                { to: '/fleet', title: t.navFleet, sub: 'Fleet & step simulation', icon: Truck },
                { to: '/console', title: t.navMap, sub: t.heroOpenMap, icon: Navigation },
              ]
            : authUser?.role === 'driver'
              ? [
                  { to: '/driver', title: t.navDriver, sub: t.tileDriverSub, icon: Navigation },
                  { to: '/driver/kyc', title: t.navRegister, sub: t.tileKycSub, icon: UserCheck },
                  { to: '/console', title: t.navMap, sub: t.heroOpenMap, icon: Truck },
                ]
              : [
                  { to: '/login?role=driver', title: t.navDriver, sub: t.tileDriverSub, icon: Navigation },
                  { to: '/login?role=admin', title: t.navAdmin, sub: t.tileAdminSub, icon: Shield },
                  { to: '/register', title: 'Register Account', sub: 'Driver or Admin invite', icon: LogIn },
                ]
          ).map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.to}
                to={tile.to}
                className={`group p-3.5 sm:p-4 rounded-[16px] border backdrop-blur-xl transition-all flex items-center gap-3 ${isLight
                    ? 'bg-white/90 hover:bg-white border-ink-900/12 text-ink-900 shadow-sm'
                    : 'bg-night-900/80 hover:bg-night-800/90 border-white/15 text-always-white'
                  }`}
              >
                <div className="w-10 h-10 rounded-card bg-saffron-500/15 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-saffron-500" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm leading-tight truncate">{tile.title}</p>
                  <p className="text-[11px] text-mist-300 truncate mt-0.5">{tile.sub}</p>
                </div>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => {
              if (!authUser) {
                navigate('/login');
                return;
              }
              setVoiceAgentOpen(true);
            }}
            className={`group p-3.5 sm:p-4 rounded-[16px] border backdrop-blur-xl transition-all flex items-center gap-3 text-left ${isLight
                ? 'bg-white/90 hover:bg-white border-saffron-500/35 text-ink-900 shadow-sm'
                : 'bg-night-900/80 hover:bg-night-800/90 border-saffron-500/35 text-always-white'
              }`}
          >
            <div className="w-10 h-10 rounded-card bg-saffron-500 text-always-white flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm leading-tight truncate">{t.tileVoiceTitle}</p>
              <p className="text-[11px] text-mist-300 truncate mt-0.5">
                {authUser ? t.tileVoiceSub : 'Sign in to use voice'}
              </p>
            </div>
          </button>
        </div>
      </div>

      <InstallAppModal open={showGuideModal} onClose={closeGuideModal} isInstalled={isInstalled} />
    </section>
  );
};
