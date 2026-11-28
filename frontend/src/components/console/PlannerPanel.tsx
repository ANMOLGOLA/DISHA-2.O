import React from 'react';
import { useAppStore } from '../../store/useAppStore';
import { RouteCard } from './RouteCard';
import { Skeleton } from '../ui/Skeleton';
import { Navigation2, MapPin } from 'lucide-react';
import { RouteMode } from '../../api/types';

export const PlannerPanel: React.FC = () => {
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
  } = useAppStore();

  const modes: { id: RouteMode; label: string }[] = [
    { id: 'compare', label: 'Compare' },
    { id: 'safest', label: 'Safest' },
    { id: 'fastest', label: 'Fastest' },
  ];

  return (
    <aside className="w-full lg:w-[360px] bg-night-900/85 backdrop-blur-md border-r border-white/10 flex flex-col h-full z-20 shadow-panel select-none overflow-y-auto">
      {/* Header & Waypoints Selectors */}
      <div className="p-4 sm:p-5 border-b border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-mist-300 font-semibold">
            Corridor Route Planner
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-pill bg-chakra-500/20 text-chakra-400 border border-chakra-500/30">
            NH-06 Active
          </span>
        </div>

        {/* Origin / Destination Controls */}
        <div className="space-y-2.5">
          {/* Origin */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-card bg-night-950 border border-white/10">
            <Navigation2 className="w-4 h-4 text-emerald-400 rotate-45 shrink-0" />
            <div className="flex-1">
              <label htmlFor="origin-select" className="text-[10px] font-mono uppercase text-mist-300 block leading-tight">
                Origin Terminal
              </label>
              <select
                id="origin-select"
                value={originId}
                onChange={(e) => setOriginId(e.target.value)}
                className="w-full bg-transparent text-xs font-sans font-semibold text-white focus:outline-none cursor-pointer"
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id} className="bg-night-950 text-white">
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Destination */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-card bg-night-950 border border-white/10">
            <MapPin className="w-4 h-4 text-saffron-500 shrink-0" />
            <div className="flex-1">
              <label htmlFor="dest-select" className="text-[10px] font-mono uppercase text-mist-300 block leading-tight">
                Destination Depot
              </label>
              <select
                id="dest-select"
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="w-full bg-transparent text-xs font-sans font-semibold text-white focus:outline-none cursor-pointer"
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id} className="bg-night-950 text-white">
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Mode Toggle (Fastest | Safest | Compare) */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-night-950 rounded-pill border border-white/10">
          {modes.map((m) => (
            <button
              key={m.id}
              onClick={() => setRouteMode(m.id)}
              className={`py-1.5 rounded-pill text-xs font-mono font-semibold transition-all duration-150 ${
                routeMode === m.id
                  ? 'bg-chakra-500 text-white shadow-card'
                  : 'text-mist-300 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Route Cards Container */}
      <div className="p-4 sm:p-5 space-y-3 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between text-xs font-mono text-mist-300">
          <span>Available Corridors ({routeResponse?.routes.length || 0})</span>
          {routeResponse?.delta && (
            <span className="text-emerald-400 font-semibold">
              -{routeResponse.delta.exposure_reduction_pct}% Risk via Bypass
            </span>
          )}
        </div>

        {routeResponse?.route_status && routeResponse.route_status !== 'ok' && (
          <div className="p-3 rounded-card border border-risk-blocked/50 bg-risk-blocked/15 text-xs font-mono text-rose-200">
            <strong className="uppercase block mb-0.5">{routeResponse.route_status.replace(/_/g, ' ')}</strong>
            <span>{routeResponse.message || 'No verified alternate corridor available around this blockage.'}</span>
          </div>
        )}

        {isLoadingRoute ? (
          <div className="space-y-3">
            <Skeleton height={110} />
            <Skeleton height={110} />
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
                  ? `+${routeResponse.delta.extra_min}m · -${routeResponse.delta.exposure_reduction_pct}% risk`
                  : undefined
              }
            />
          ))
        )}
      </div>

      {/* Safe Corridor Guidance Footer */}
      <div className="p-3.5 border-t border-white/10 bg-night-950/60 text-[11px] font-mono text-mist-300 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>Real-time Terrain Recalculation</span>
        </span>
        <span>IMD Doppler Sync</span>
      </div>
    </aside>
  );
};
