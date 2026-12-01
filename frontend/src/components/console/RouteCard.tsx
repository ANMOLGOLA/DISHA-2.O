import React from 'react';
import { RouteDetails } from '../../api/types';
import { RiskBar } from '../ui/RiskBar';
import { formatDuration, formatDistance } from '../../utils/format';
import { stripBackendRankSuffix } from '../../utils/routePresentation';
import { ShieldCheck, Route, Truck, AlertOctagon, AlertTriangle, Check } from 'lucide-react';

interface RouteCardProps {
  route: RouteDetails;
  isSelected: boolean;
  hasAnySelection: boolean;
  isRecommended: boolean;
  isVehicleCurrentRoute: boolean;
  isLight: boolean;
  onSelect: () => void;
  displayName?: string;
  roleLabel?: string;
  canSelect?: boolean;
  warningMessage?: string | null;
  isPrimaryMapLine?: boolean;
  comparisonNote?: string;
}

const RISK_PILL_CLASSES: Record<
  RouteDetails['risk_level'],
  { light: string; dark: string; swatch: string; label: string }
> = {
  low: {
    light: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    dark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    swatch: 'bg-emerald-500',
    label: 'low',
  },
  moderate: {
    light: 'bg-amber-100 text-amber-900 border-amber-300',
    dark: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    swatch: 'bg-amber-400',
    label: 'moderate',
  },
  high: {
    light: 'bg-red-100 text-red-900 border-red-300',
    dark: 'bg-red-500/20 text-red-300 border-red-500/40',
    swatch: 'bg-red-500',
    label: 'high',
  },
  blocked: {
    light: 'bg-red-100 text-red-900 border-red-400',
    dark: 'bg-red-500/25 text-red-200 border-red-500/60',
    swatch: 'bg-red-600',
    label: 'Blocked',
  },
};

export const RouteCard: React.FC<RouteCardProps> = ({
  route,
  isSelected,
  hasAnySelection,
  isRecommended,
  isVehicleCurrentRoute,
  isLight,
  onSelect,
  displayName,
  roleLabel,
  canSelect,
  warningMessage,
  isPrimaryMapLine,
  comparisonNote,
}) => {
  const riskStyle = RISK_PILL_CLASSES[route.risk_level];
  const pillStyle = riskStyle[isLight ? 'light' : 'dark'];

  const effectiveCanSelect = canSelect ?? route.risk_level !== 'blocked';
  const effectiveIsRecommended =
    isRecommended && route.risk_level !== 'high' && route.risk_level !== 'blocked';
  const effectiveTitle = displayName ?? stripBackendRankSuffix(route.name);
  const effectiveRoleLabel =
    roleLabel ??
    (route.risk_level === 'blocked'
      ? 'Blocked Route'
      : effectiveIsRecommended
        ? 'Recommended Route'
        : route.risk_level === 'high'
          ? 'High-Risk Option'
          : 'Alternate Route');
  const effectiveWarning =
    warningMessage !== undefined
      ? warningMessage
      : route.risk_level === 'blocked'
        ? 'Blocked route — unavailable for selection.'
        : null;
  const effectivePrimaryLine = isPrimaryMapLine ?? effectiveIsRecommended;

  const containerClass = isSelected && effectiveCanSelect
    ? isLight
      ? 'bg-chakra-500/10 border-chakra-500 ring-1 ring-chakra-500/35 shadow-sm'
      : 'bg-chakra-500/20 border-chakra-400 shadow-panel'
    : isLight
      ? 'bg-paper-50 border-ink-900/15 hover:border-ink-900/30 hover:bg-white'
      : 'bg-night-950/65 border-white/12 hover:border-white/25 hover:bg-night-900/75';

  const mapLineText = hasAnySelection
    ? isSelected
      ? 'Solid line (Shown)'
      : 'Hidden on map'
    : effectivePrimaryLine
      ? 'Solid line'
      : 'Dashed line';

  const isDashedIndicator = !hasAnySelection && !effectivePrimaryLine;

  const roleBadgeClass = effectiveIsRecommended
    ? isLight
      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
      : 'bg-sky-500/15 text-sky-300 border border-sky-400/35'
    : route.risk_level === 'blocked' || route.risk_level === 'high'
      ? isLight
        ? 'bg-red-100 text-red-900 border border-red-300'
        : 'bg-red-500/15 text-red-200 border border-red-500/35'
      : isLight
        ? 'bg-ink-900/8 text-ink-900/80 border border-ink-900/15'
        : 'bg-white/10 text-mist-300 border border-white/15';

  return (
    <div
      className={`w-full text-left p-3.5 rounded-card border transition-all duration-150 select-none space-y-2 ${containerClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {route.risk_level === 'blocked' ? (
            <AlertOctagon className="w-3.5 h-3.5 text-red-500 shrink-0" />
          ) : route.risk_level === 'high' ? (
            <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
          ) : isVehicleCurrentRoute ? (
            <Truck className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
          ) : effectiveIsRecommended ? (
            <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-chakra-600' : 'text-sky-300'}`} />
          ) : (
            <Route className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-ink-900/70' : 'text-mist-300'}`} />
          )}
          <span className={`font-sans font-bold text-xs truncate ${isLight ? 'text-ink-900' : 'text-white'}`}>
            {effectiveTitle}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-pill border font-mono text-[10px] font-semibold uppercase ${pillStyle}`}
        >
          <span className={`w-2 h-2 rounded-full ${riskStyle.swatch}`} />
          <span>
            {riskStyle.label} · {Math.round(route.aggregate_risk_score * 100)}%
          </span>
        </span>
      </div>

      {/* Distinct Badges: Selected route vs Role vs Current Vehicle Route */}
      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
        {isSelected && effectiveCanSelect && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-pill font-semibold ${
              isLight
                ? 'bg-chakra-500 text-always-white border border-chakra-600'
                : 'bg-chakra-500 text-always-white border border-chakra-400'
            }`}
          >
            <Check className="w-3 h-3" />
            <span>Selected route</span>
          </span>
        )}

        <span className={`px-2 py-0.5 rounded-pill font-semibold ${roleBadgeClass}`}>
          {effectiveRoleLabel}
        </span>

        {isVehicleCurrentRoute && (
          <span
            className={`px-2 py-0.5 rounded-pill font-semibold ${
              isLight
                ? 'bg-saffron-500/15 text-saffron-600 border border-saffron-500/35'
                : 'bg-saffron-500/15 text-saffron-500 border border-saffron-500/35'
            }`}
          >
            Current Vehicle Route
          </span>
        )}

        <span className={`ml-auto inline-flex items-center gap-1 ${isLight ? 'text-ink-900/65' : 'text-mist-300'}`}>
          {(!hasAnySelection || isSelected) && (
            <span
              className={`inline-block w-4 h-0 border-t-2 ${
                isDashedIndicator ? 'border-dashed' : 'border-solid'
              } ${
                route.risk_level === 'low'
                  ? 'border-emerald-500'
                  : route.risk_level === 'moderate'
                    ? 'border-amber-400'
                    : 'border-red-500'
              }`}
            />
          )}
          <span>{mapLineText}</span>
        </span>
      </div>

      {effectiveWarning && (
        <div
          role="note"
          className={`flex items-start gap-1.5 px-2.5 py-2 rounded-card border text-[11px] font-medium leading-snug ${
            route.risk_level === 'blocked'
              ? isLight
                ? 'bg-red-50 border-red-300 text-red-900'
                : 'bg-red-500/15 border-red-500/45 text-red-200'
              : isLight
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-red-500/15 border-red-400/40 text-red-200'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-500" />
          <span>{effectiveWarning}</span>
        </div>
      )}

      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className={`font-mono font-bold text-lg tabular-nums ${isLight ? 'text-ink-900' : 'text-white'}`}>
            {formatDuration(route.eta_min)}
          </span>
          <span className={`font-mono text-xs tabular-nums ${isLight ? 'text-ink-900/70' : 'text-mist-300'}`}>
            {formatDistance(route.distance_km)}
          </span>
        </div>
        {comparisonNote ? (
          <span className={`font-mono text-[11px] font-semibold ${isLight ? 'text-ink-900/80' : 'text-mist-300'}`}>
            {comparisonNote}
          </span>
        ) : route.delay_min && route.delay_min > 0 ? (
          <span className={`font-mono text-[11px] ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>
            +{route.delay_min}m delay
          </span>
        ) : null}
      </div>

      {(route.low_risk_km > 0 || route.high_risk_km > 0 || route.blocked_km > 0) && (
        <RiskBar
          lowKm={route.low_risk_km}
          moderateKm={route.moderate_risk_km}
          highKm={route.high_risk_km}
          blockedKm={route.blocked_km}
        />
      )}

      <p className={`font-sans text-[11px] line-clamp-2 leading-snug ${isLight ? 'text-ink-900/75' : 'text-mist-300'}`}>
        {route.summary}
      </p>

      {effectiveCanSelect && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onSelect}
            aria-pressed={isSelected}
            className={`w-full py-2 px-3 rounded-card text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border ${
              isSelected
                ? isLight
                  ? 'bg-chakra-500 border-chakra-600 text-always-white'
                  : 'bg-chakra-500 border-chakra-400 text-always-white'
                : isLight
                  ? 'bg-white border-ink-900/20 text-ink-900 hover:border-chakra-500 hover:text-chakra-600'
                  : 'bg-night-900 border-white/15 text-always-white hover:border-chakra-400 hover:bg-chakra-500/15'
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Selected route</span>
              </>
            ) : (
              <span>Use this route</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
