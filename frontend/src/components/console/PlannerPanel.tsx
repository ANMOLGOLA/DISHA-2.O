import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { RouteCard } from './RouteCard';
import { Skeleton } from '../ui/Skeleton';
import { Navigation2, MapPin, Volume2, ShieldCheck, X } from 'lucide-react';
import { RouteMode } from '../../api/types';
import { TRANSLATIONS } from '../../i18n/translations';
import { speakText } from '../../utils/speech';

export const PlannerPanel: React.FC<{ onCloseMobile?: () => void }> = ({ onCloseMobile }) => {
  const {
    places,
    originId,
    destinationId,
    setOriginId,
    setDestinationId,
    routeMode,
    setRouteMode,
    routeResponse,
    selectedRouteId,
    setSelectedRouteId,
    isLoadingRoute,
    lang,
    theme,
  } = useAppStore();

  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';
  const [speaking, setSpeaking] = useState(false);

  const modes: { id: RouteMode; label: string }[] = [
    { id: 'compare', label: t.compareMode },
    { id: 'safest', label: t.safestMode },
    { id: 'fastest', label: t.fastestMode },
  ];

  const handleReadRoute = () => {
    const activeRoute =
      routeResponse?.routes.find((r) => r.id === selectedRouteId) || routeResponse?.routes[0];
    if (!activeRoute) return;
    const hrs = Math.floor(activeRoute.eta_min / 60);
    const mins = activeRoute.eta_min % 60;
    const msg = `${activeRoute.name}. ${activeRoute.distance_km} km. ${hrs} hours ${mins} minutes. ${activeRoute.summary}`;
    speakText(msg, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  return (
    <aside
      className={`absolute lg:static inset-x-0 top-0 w-full lg:w-[350px] border-b lg:border-b-0 lg:border-r flex flex-col max-h-[72%] lg:max-h-full lg:h-full z-30 lg:z-20 shadow-2xl lg:shadow-panel select-none overflow-y-auto backdrop-blur-xl rounded-b-[22px] lg:rounded-none ${
        isLight ? 'bg-white/97 border-ink-900/15' : 'bg-night-900/96 border-white/12'
      }`}
    >
      {/* Clean Header & Waypoint Pickers */}
      <div className="p-3.5 sm:p-4 border-b border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-sm">{t.consolePlannerTitle}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReadRoute}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill bg-saffron-500/15 hover:bg-saffron-500/25 text-saffron-500 text-xs font-semibold transition-colors"
            >
              <Volume2 className={`w-3.5 h-3.5 ${speaking ? 'animate-pulse' : ''}`} />
              <span>{speaking ? t.speakingNow : t.readRouteAloud}</span>
            </button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden w-8 h-8 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 text-mist-300"
                aria-label="Close planner"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Origin & Destination */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          <div className={`flex items-center gap-2.5 px-3 py-2.5 rounded-card border ${isLight ? 'bg-paper-50 border-ink-900/12' : 'bg-night-950 border-white/10'}`}>
            <Navigation2 className="w-4 h-4 text-risk-low rotate-45 shrink-0" />
            <div className="flex-1 min-w-0">
              <label htmlFor="origin-select" className="text-[10px] font-mono uppercase text-mist-300 block leading-tight">
                {t.fromLabel}
              </label>
              <select
                id="origin-select"
                value={originId}
                onChange={(e) => setOriginId(e.target.value)}
                className="w-full bg-transparent text-xs font-bold focus:outline-none cursor-pointer"
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id} className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={`flex items-center gap-2.5 px-3 py-2.5 rounded-card border ${isLight ? 'bg-paper-50 border-ink-900/12' : 'bg-night-950 border-white/10'}`}>
            <MapPin className="w-4 h-4 text-saffron-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <label htmlFor="dest-select" className="text-[10px] font-mono uppercase text-mist-300 block leading-tight">
                {t.toLabel}
              </label>
              <select
                id="dest-select"
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="w-full bg-transparent text-xs font-bold focus:outline-none cursor-pointer"
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id} className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Clean 3-Mode Pill Switch */}
        <div className={`grid grid-cols-3 gap-1 p-1 rounded-pill border ${isLight ? 'bg-paper-50 border-ink-900/12' : 'bg-night-950 border-white/10'}`}>
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setRouteMode(m.id)}
              className={`py-1.5 rounded-pill text-xs font-semibold transition-all ${
                routeMode === m.id
                  ? 'bg-chakra-500 text-always-white shadow-card'
                  : 'text-mist-300 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Route Cards */}
      <div className="p-4 space-y-3 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between text-xs font-mono text-mist-300">
          <span>
            {t.availableRoutes} ({routeResponse?.routes.length || 0})
          </span>
          {routeResponse?.delta && routeResponse.delta.exposure_reduction_pct > 0 && (
            <span className="text-risk-low font-semibold">
              -{routeResponse.delta.exposure_reduction_pct}% Risk
            </span>
          )}
        </div>

        {routeResponse?.route_status && routeResponse.route_status !== 'ok' && (
          <div className="p-3 rounded-card border border-risk-blocked/50 bg-risk-blocked/15 text-xs font-mono text-risk-blocked">
            <strong className="uppercase block mb-0.5">{routeResponse.route_status.replace(/_/g, ' ')}</strong>
            <span>{routeResponse.message || 'No verified alternate route around this blockage.'}</span>
          </div>
        )}

        {isLoadingRoute ? (
          <div className="space-y-3">
            <Skeleton height={100} />
            <Skeleton height={100} />
          </div>
        ) : (
          routeResponse?.routes.map((route) => (
            <RouteCard
              key={route.id}
              route={route}
              isSelected={selectedRouteId === route.id}
              onSelect={() => setSelectedRouteId(route.id)}
              deltaText={
                routeResponse.delta
                  ? `+${routeResponse.delta.extra_min}m · -${routeResponse.delta.exposure_reduction_pct}%`
                  : undefined
              }
            />
          ))
        )}
      </div>

      <div className="px-4 py-2.5 border-t border-white/10 text-[11px] font-mono text-mist-300 flex items-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-risk-low shrink-0" />
        <span className="truncate">NH-6 Directed Risk Graph · Live</span>
      </div>
    </aside>
  );
};
