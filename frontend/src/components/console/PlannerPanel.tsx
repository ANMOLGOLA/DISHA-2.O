import React, { useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { RouteCard } from './RouteCard';
import { Skeleton } from '../ui/Skeleton';
import {
  Navigation2,
  MapPin,
  Volume2,
  ShieldCheck,
  AlertTriangle,
  Truck,
  X,
  Search,
  RefreshCw,
} from 'lucide-react';
import { RouteDetails, RouteMode, Segment } from '../../api/types';
import { TRANSLATIONS } from '../../i18n/translations';
import { speakText } from '../../utils/speech';
import { evaluateRouteSet, stripBackendRankSuffix } from '../../utils/routePresentation';

const RISK_PRIORITY: Record<string, number> = {
  blocked: 0,
  high: 1,
  moderate: 2,
  low: 3,
};

function collectBackendReasons(route: RouteDetails | undefined, segments: Segment[]): string[] {
  if (!route) return [];
  const collected: string[] = [];
  const seen = new Set<string>();

  if (route.segment_ids && route.segment_ids.length > 0 && segments.length > 0) {
    const segMap = new Map(segments.map((s) => [s.seg_id, s]));
    const matched = route.segment_ids
      .map((id) => segMap.get(id))
      .filter((s): s is Segment => Boolean(s))
      .sort((a, b) => {
        const ra = RISK_PRIORITY[a.backend_risk || a.risk.toLowerCase()] ?? 3;
        const rb = RISK_PRIORITY[b.backend_risk || b.risk.toLowerCase()] ?? 3;
        return ra - rb || b.probability - a.probability;
      });

    for (const seg of matched) {
      for (const reason of seg.rawReasons || []) {
        const trimmed = reason.trim();
        if (trimmed && !seen.has(trimmed)) {
          seen.add(trimmed);
          collected.push(trimmed);
        }
        if (collected.length >= 3) break;
      }
      if (collected.length >= 3) break;
    }
  }

  for (const adv of route.advisories || []) {
    const trimmed = adv.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      collected.push(trimmed);
    }
    if (collected.length >= 4) break;
  }

  return collected;
}

export const PlannerPanel: React.FC<{ onCloseMobile?: () => void }> = ({ onCloseMobile }) => {
  const {
    places,
    segments,
    originId,
    destinationId,
    setOriginId,
    setDestinationId,
    routeMode,
    setRouteMode,
    calculateRoute,
    routeResponse,
    routeError,
    hasRequestedRoute,
    selectedRouteId,
    setSelectedRouteId,
    isLoadingRoute,
    vehicles,
    selectedVehicleId,
    setSelectedVehicleId,
    lang,
    theme,
  } = useAppStore();

  const t = TRANSLATIONS[lang];
  const isLight = theme === 'light';
  const [speaking, setSpeaking] = useState(false);

  const modes: { id: RouteMode; label: string }[] = [
    { id: 'compare', label: t.compareMode },
    { id: 'safest', label: t.safestMode },
    { id: 'balanced', label: t.prefBalanced },
    { id: 'fastest', label: t.fastestMode },
  ];

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;
  const assignedVehicleRouteId = selectedVehicle?.assigned_route_id || null;

  const routeEvaluation = useMemo(
    () =>
      evaluateRouteSet(routeResponse?.routes || [], {
        preferredRecommendedId: routeResponse?.recommended_route_id,
        assignedVehicleRouteId,
        hasSelectedVehicle: Boolean(selectedVehicle),
        routeMode,
      }),
    [routeResponse, assignedVehicleRouteId, selectedVehicle, routeMode]
  );

  const recommendedRouteId = routeEvaluation.recommendedRouteId;

  const activeRoute =
    routeResponse?.routes.find((r) => r.id === selectedRouteId) ||
    routeResponse?.routes.find((r) => r.id === recommendedRouteId) ||
    routeResponse?.routes[0];

  const summaryReasons = useMemo(
    () => collectBackendReasons(activeRoute, segments),
    [activeRoute, segments]
  );

  const handleSubmitRoute = (e: React.FormEvent) => {
    e.preventDefault();
    void calculateRoute();
  };

  const handleKeyDownSubmit = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void calculateRoute();
    }
  };

  const handleReadRoute = () => {
    if (!activeRoute) return;
    const hrs = Math.floor(activeRoute.eta_min / 60);
    const mins = activeRoute.eta_min % 60;
    const cleanName = stripBackendRankSuffix(activeRoute.name);
    const msg = `${cleanName}. ${activeRoute.distance_km} km. ${hrs} hours ${mins} minutes. Risk ${activeRoute.risk_level}. ${activeRoute.summary}`;
    speakText(msg, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const borderTone = isLight ? 'border-ink-900/12' : 'border-white/12';
  const inputSurface = isLight
    ? 'bg-paper-50 border-ink-900/15 text-ink-900'
    : 'bg-night-950 border-white/12 text-white';
  const mutedText = isLight ? 'text-ink-900/65' : 'text-mist-300';

  const buildComparisonNote = (route: RouteDetails): string | undefined => {
    if (!routeResponse || routeResponse.routes.length < 2) return undefined;
    const baseline =
      routeResponse.routes.find((r) => r.id !== route.id && (r.id === recommendedRouteId || r.recommended)) ||
      routeResponse.routes.find((r) => r.id !== route.id);
    if (!baseline) return undefined;

    const parts: string[] = [];
    const etaDiff = route.eta_min - baseline.eta_min;
    if (etaDiff !== 0) {
      parts.push(`${etaDiff > 0 ? '+' : ''}${etaDiff}m`);
    }
    const distDiff = Math.round((route.distance_km - baseline.distance_km) * 10) / 10;
    if (distDiff !== 0) {
      parts.push(`${distDiff > 0 ? '+' : ''}${distDiff}km`);
    }
    if (baseline.aggregate_risk_score > 0 && route.aggregate_risk_score < baseline.aggregate_risk_score) {
      const pct = Math.round(
        ((baseline.aggregate_risk_score - route.aggregate_risk_score) / baseline.aggregate_risk_score) * 100
      );
      if (pct > 0) parts.push(`-${pct}% risk`);
    } else if (route.aggregate_risk_score > baseline.aggregate_risk_score && baseline.aggregate_risk_score > 0) {
      const pct = Math.round(
        ((route.aggregate_risk_score - baseline.aggregate_risk_score) / baseline.aggregate_risk_score) * 100
      );
      if (pct > 0) parts.push(`+${pct}% risk`);
    }
    return parts.length > 0 ? parts.join(' · ') : undefined;
  };

  return (
    <aside
      className={`absolute lg:static inset-x-0 top-0 w-full lg:w-[360px] border-b lg:border-b-0 lg:border-r flex flex-col max-h-[75%] lg:max-h-full lg:h-full z-30 lg:z-20 shadow-2xl lg:shadow-panel select-none overflow-y-auto backdrop-blur-xl rounded-b-[22px] lg:rounded-none ${
        isLight ? 'bg-white/97 border-ink-900/15 text-ink-900' : 'bg-night-900/96 border-white/12 text-white'
      }`}
    >
      {/* Header & Route Query Form */}
      <form onSubmit={handleSubmitRoute} className={`p-3.5 sm:p-4 border-b space-y-3 ${borderTone}`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`font-display font-bold text-sm ${isLight ? 'text-ink-900' : 'text-white'}`}>
            {t.consolePlannerTitle}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!activeRoute}
              onClick={handleReadRoute}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                isLight
                  ? 'bg-saffron-500/15 hover:bg-saffron-500/25 text-saffron-600'
                  : 'bg-saffron-500/15 hover:bg-saffron-500/25 text-saffron-500'
              }`}
            >
              <Volume2 className={`w-3.5 h-3.5 ${speaking ? 'animate-pulse' : ''}`} />
              <span>{speaking ? t.speakingNow : t.readRouteAloud}</span>
            </button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className={`lg:hidden w-8 h-8 rounded-full flex items-center justify-center ${
                  isLight ? 'bg-ink-900/10 hover:bg-ink-900/15 text-ink-900' : 'bg-white/10 hover:bg-white/20 text-mist-300'
                }`}
                aria-label="Close planner"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Origin & Destination */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          <div className={`flex items-center gap-2.5 px-3 py-2 rounded-card border ${inputSurface}`}>
            <Navigation2 className="w-4 h-4 text-risk-low rotate-45 shrink-0" />
            <div className="flex-1 min-w-0">
              <label htmlFor="origin-select" className={`text-[10px] font-mono uppercase block leading-tight ${mutedText}`}>
                {t.fromLabel}
              </label>
              <select
                id="origin-select"
                value={originId}
                onChange={(e) => setOriginId(e.target.value)}
                onKeyDown={handleKeyDownSubmit}
                className={`w-full bg-transparent text-xs font-bold focus:outline-none cursor-pointer ${
                  isLight ? 'text-ink-900' : 'text-white'
                }`}
              >
                <option value="" className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}>
                  Select origin
                </option>
                {places.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}
                  >
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={`flex items-center gap-2.5 px-3 py-2 rounded-card border ${inputSurface}`}>
            <MapPin className="w-4 h-4 text-saffron-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <label htmlFor="dest-select" className={`text-[10px] font-mono uppercase block leading-tight ${mutedText}`}>
                {t.toLabel}
              </label>
              <select
                id="dest-select"
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                onKeyDown={handleKeyDownSubmit}
                className={`w-full bg-transparent text-xs font-bold focus:outline-none cursor-pointer ${
                  isLight ? 'text-ink-900' : 'text-white'
                }`}
              >
                <option value="" className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}>
                  Select destination
                </option>
                {places.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}
                  >
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Optional Vehicle Context */}
        {vehicles.length > 0 && (
          <div className={`flex items-center gap-2.5 px-3 py-2 rounded-card border ${inputSurface}`}>
            <Truck className="w-4 h-4 text-chakra-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <label htmlFor="planner-vehicle-select" className={`text-[10px] font-mono uppercase block leading-tight ${mutedText}`}>
                Selected Vehicle
              </label>
              <select
                id="planner-vehicle-select"
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                onKeyDown={handleKeyDownSubmit}
                className={`w-full bg-transparent text-xs font-bold focus:outline-none cursor-pointer ${
                  isLight ? 'text-ink-900' : 'text-white'
                }`}
              >
                <option value="" className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}>
                  None (General Route)
                </option>
                {vehicles.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}
                  >
                    {v.name}{v.assigned_route_id ? ` · ${v.assigned_route_id}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* 4-Mode Preference Switch + Explicit Route Action Button */}
        <div
          className={`grid grid-cols-4 gap-1 p-1 rounded-pill border ${
            isLight ? 'bg-paper-50 border-ink-900/12' : 'bg-night-950 border-white/10'
          }`}
        >
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setRouteMode(m.id)}
              className={`py-1.5 px-1 rounded-pill text-[11px] font-semibold transition-all truncate ${
                routeMode === m.id
                  ? 'bg-chakra-500 text-always-white shadow-card'
                  : isLight
                    ? 'text-ink-900/70 hover:text-ink-900 hover:bg-ink-900/5'
                    : 'text-mist-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={isLoadingRoute || !originId || !destinationId}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-card bg-saffron-500 hover:bg-saffron-600 disabled:opacity-55 disabled:cursor-not-allowed text-always-white text-xs font-semibold transition-colors shadow-sm"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{isLoadingRoute ? 'Analyzing Routes…' : 'Find Route'}</span>
        </button>
      </form>

      {/* Body: Idle Prompt, Loading, Error, Compact Risk Summary, & Route Cards */}
      <div className="p-3.5 sm:p-4 space-y-3 flex-1 overflow-y-auto">
        {!hasRequestedRoute && !isLoadingRoute && !routeError && !routeResponse && (
          <div
            className={`p-3.5 rounded-card border text-xs space-y-1.5 ${
              isLight
                ? 'bg-paper-50 border-ink-900/12 text-ink-900/80'
                : 'bg-night-950/60 border-white/10 text-mist-300'
            }`}
          >
            <p className={`font-semibold ${isLight ? 'text-ink-900' : 'text-white'}`}>
              Select origin and destination
            </p>
            <p className="leading-relaxed">
              Choose <strong>Select origin</strong>, <strong>Select destination</strong>, and preference above, then
              click <strong>Find Route</strong> or press <strong>Enter</strong> to inspect available routes and risk.
            </p>
          </div>
        )}

        {isLoadingRoute && (
          <div className="space-y-3" aria-live="polite">
            <div className={`text-xs font-mono font-semibold ${mutedText}`}>
              Analyzing disruption risk and finding routes…
            </div>
            <Skeleton height={84} />
            <Skeleton height={110} />
          </div>
        )}

        {!isLoadingRoute && routeError && (
          <div
            role="alert"
            className={`p-3.5 rounded-card border text-xs space-y-2 ${
              isLight
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-risk-blocked/15 border-risk-blocked/45 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 font-mono font-bold uppercase">
              <AlertTriangle className="w-4 h-4 shrink-0 text-risk-blocked" />
              <span>Route Request Failed</span>
            </div>
            <p className="font-sans leading-snug">{routeError}</p>
            <button
              type="button"
              onClick={() => void calculateRoute()}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-card border text-[11px] font-semibold ${
                isLight
                  ? 'bg-white border-rose-300 text-rose-900 hover:bg-rose-100'
                  : 'bg-night-950 border-white/15 text-white hover:bg-white/10'
              }`}
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!isLoadingRoute && !routeError && routeResponse && routeResponse.routes.length === 0 && (
          <div
            className={`p-3.5 rounded-card border text-xs space-y-1.5 ${
              isLight
                ? 'bg-red-50 border-red-300 text-red-950'
                : 'bg-risk-blocked/15 border-risk-blocked/45 text-rose-200'
            }`}
          >
            <strong className="font-mono uppercase block">
              {(routeResponse.route_status || 'no_route').replace(/_/g, ' ')}
            </strong>
            <p className="font-sans leading-snug">
              {routeResponse.message || 'No directed route available between the selected origin and destination.'}
            </p>
          </div>
        )}

        {/* Compact Route-Risk Summary BEFORE Route Cards */}
        {!isLoadingRoute && !routeError && activeRoute && (
          <div
            className={`p-3 rounded-card border space-y-2 text-xs ${
              isLight
                ? 'bg-paper-50 border-ink-900/15 text-ink-900'
                : 'bg-night-950/80 border-white/12 text-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${mutedText}`}>
                Route Risk Summary
              </span>
              <span
                className={`font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded-pill border ${
                  activeRoute.risk_level === 'blocked'
                    ? isLight
                      ? 'bg-red-100 text-red-900 border-red-400'
                      : 'bg-red-500/25 text-red-200 border-red-500/60'
                    : activeRoute.risk_level === 'high'
                      ? isLight
                        ? 'bg-red-100 text-red-900 border-red-300'
                        : 'bg-red-500/20 text-red-300 border-red-500/40'
                      : activeRoute.risk_level === 'moderate'
                        ? isLight
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : isLight
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                }`}
              >
                {activeRoute.risk_level === 'blocked' ? 'Blocked' : activeRoute.risk_level} ·{' '}
                {Math.round(activeRoute.aggregate_risk_score * 100)}%
              </span>
            </div>

            {routeEvaluation.summaryWarning && (
              <div
                role="alert"
                className={`flex items-start gap-2 px-2.5 py-2 rounded-card border text-[11px] font-semibold leading-snug ${
                  isLight
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : 'bg-red-500/15 border-red-500/45 text-red-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-500" />
                <span>{routeEvaluation.summaryWarning}</span>
              </div>
            )}

            {activeRoute.risk_level !== 'low' && activeRoute.risk_level !== 'blocked' && (
              <p className={`text-[11px] leading-snug ${mutedText}`}>
                Estimated {activeRoute.risk_level} corridor risk ({Math.round(activeRoute.aggregate_risk_score * 100)}%);
                not a confirmed road closure.
              </p>
            )}

            {summaryReasons.length > 0 ? (
              <ul className="space-y-1 text-[11px] leading-snug list-disc pl-4">
                {summaryReasons.map((reason, idx) => (
                  <li key={`${idx}-${reason}`}>{reason}</li>
                ))}
              </ul>
            ) : (
              <p className={`text-[11px] ${mutedText}`}>{activeRoute.summary}</p>
            )}

            <p className={`text-[10px] font-mono pt-1 border-t ${borderTone} ${mutedText}`}>
              Risk estimate from backend; simulated/cached data where indicated.
            </p>
          </div>
        )}

        {/* Graph / No-Alternate Honest Coverage Notice */}
        {!isLoadingRoute &&
          !routeError &&
          routeResponse &&
          routeResponse.routes.length > 0 &&
          (routeResponse.route_status !== 'ok' ||
            routeResponse.routes.length < 3 ||
            routeResponse.message) && (
            <div
              className={`p-3 rounded-card border text-xs space-y-1 ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
              }`}
            >
              <strong className="font-mono uppercase block text-[10px]">
                {routeResponse.routes.length} Distinct Verified Path
                {routeResponse.routes.length === 1 ? '' : 's'}
                {routeResponse.route_status && routeResponse.route_status !== 'ok'
                  ? ` · ${routeResponse.route_status.replace(/_/g, ' ')}`
                  : ''}
              </strong>
              <span>
                {routeResponse.message ||
                  `The verified corridor graph has ${routeResponse.routes.length} distinct path${
                    routeResponse.routes.length === 1 ? '' : 's'
                  } (fewer than 3 alternatives) for this trip.`}
              </span>
            </div>
          )}

        {/* Route Option Cards */}
        {!isLoadingRoute && !routeError && routeResponse && routeResponse.routes.length > 0 && (
          <>
            <div className={`flex items-center justify-between text-xs font-mono ${mutedText}`}>
              <span>
                {t.availableRoutes} ({routeResponse.routes.length})
              </span>
              {selectedRouteId && routeEvaluation.byId[selectedRouteId]?.canSelect ? (
                <button
                  type="button"
                  onClick={() => setSelectedRouteId('')}
                  className="text-[11px] font-semibold text-chakra-500 hover:underline"
                >
                  Show all routes
                </button>
              ) : selectedVehicle ? (
                <span className="truncate max-w-[160px]" title={selectedVehicle.name}>
                  {selectedVehicle.name}
                </span>
              ) : null}
            </div>

            <div className="space-y-2.5">
              {routeResponse.routes.map((route) => {
                const meta = routeEvaluation.byId[route.id];
                const isPrimaryMapLine = route.id === routeEvaluation.primaryMapRouteId;
                return (
                  <RouteCard
                    key={route.id}
                    route={route}
                    displayName={meta?.displayName}
                    roleLabel={meta?.roleLabel}
                    canSelect={meta?.canSelect}
                    warningMessage={meta?.warningMessage}
                    isPrimaryMapLine={isPrimaryMapLine}
                    isSelected={Boolean(meta?.canSelect && selectedRouteId === route.id)}
                    hasAnySelection={Boolean(
                      selectedRouteId && routeEvaluation.byId[selectedRouteId]?.canSelect
                    )}
                    isRecommended={Boolean(meta?.isRecommended)}
                    isVehicleCurrentRoute={Boolean(meta?.isVehicleCurrentRoute)}
                    isLight={isLight}
                    onSelect={() => {
                      if (meta?.canSelect) setSelectedRouteId(route.id);
                    }}
                    comparisonNote={buildComparisonNote(route)}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className={`px-4 py-2.5 border-t text-[11px] font-mono flex items-center gap-2 ${borderTone} ${mutedText}`}>
        <ShieldCheck className="w-3.5 h-3.5 text-risk-low shrink-0" />
        <span className="truncate">
          Source: {routeResponse?.data_source || 'simulated'} · {routeResponse?.geometry_source || 'cached_osm'}
          {routeResponse?.is_live ? ' · Live' : ' · Non-live'}
        </span>
      </div>
    </aside>
  );
};
