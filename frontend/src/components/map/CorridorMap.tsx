import React, { useEffect, useMemo, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Tooltip,
  LayerGroup,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAppStore } from '../../store/useAppStore';
import { ContourBackground } from './ContourBackground';
import { Place } from '../../api/types';
import {
  evaluateRouteSet,
  getRouteRiskColor,
  stripBackendRankSuffix,
} from '../../utils/routePresentation';

function createTownIcon(place: Place, role: 'origin' | 'destination' | 'stop', isLight: boolean) {
  const ring = role === 'origin' ? '#2BB673' : role === 'destination' ? '#FF9933' : '#2F4BC0';
  const size = role === 'stop' ? 12 : 18;
  const labelPrefix = role === 'origin' ? 'FROM · ' : role === 'destination' ? 'TO · ' : '';
  const pillBg = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(7, 13, 31, 0.90)';
  const pillText = isLight ? '#0E1530' : '#FFFFFF';
  const pillBorder =
    role === 'stop'
      ? isLight
        ? 'rgba(14, 21, 48, 0.2)'
        : 'rgba(255, 255, 255, 0.18)'
      : ring;

  const html = `
    <div style="display:flex; align-items:center; transform: translate(-50%, -50%); cursor:pointer;">
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        background-color: #070D1F;
        border: 3px solid ${ring};
        box-shadow: 0 0 10px rgba(47, 75, 192, 0.35);
        display:flex;
        align-items:center;
        justify-content:center;
      ">
        <div style="width: 4px; height: 4px; border-radius: 50%; background-color: ${ring};"></div>
      </div>
      <div style="
        margin-left: 6px;
        background: ${pillBg};
        border: 1px solid ${pillBorder};
        border-radius: 5px;
        padding: 2px 7px;
        font-family: 'Bricolage Grotesque', sans-serif;
        font-weight: 700;
        font-size: 11px;
        color: ${pillText};
        white-space: nowrap;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
      ">
        ${labelPrefix}${place.name}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-town-icon',
    iconSize: [size, size],
  });
}

const MapController: React.FC<{ isWhyOpen: boolean }> = ({ isWhyOpen }) => {
  const map = useMap();
  const setTileError = useAppStore((s) => s.setTileError);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    return () => clearTimeout(timer);
  }, [map, isWhyOpen]);

  useEffect(() => {
    const onTileError = () => setTileError(true);
    map.on('tileerror', onTileError);
    return () => {
      map.off('tileerror', onTileError);
    };
  }, [map, setTileError]);

  return null;
};

const ViewportController: React.FC<{ points: [number, number][]; viewportKey: string }> = ({
  points,
  viewportKey,
}) => {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 11, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 12, animate: true });
    }
  }, [map, points, viewportKey]);

  return null;
};

export const CorridorMap: React.FC = () => {
  const {
    places,
    originId,
    destinationId,
    isWhyDrawerOpen,
    isTileError,
    routeResponse,
    hasRequestedRoute,
    selectedRouteId,
    setSelectedRouteId,
    vehicles,
    selectedVehicleId,
    theme,
  } = useAppStore();

  const isLight = theme === 'light';
  const mapCenter: [number, number] = [25.55, 92.20];
  const mapZoom = 9;
  const mapRef = useRef<L.Map | null>(null);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;
  const assignedVehicleRouteId = selectedVehicle?.assigned_route_id || null;

  const routeEvaluation = useMemo(
    () =>
      evaluateRouteSet(routeResponse?.routes || [], {
        preferredRecommendedId: routeResponse?.recommended_route_id,
        assignedVehicleRouteId,
        hasSelectedVehicle: Boolean(selectedVehicle),
        routeMode: routeResponse?.mode || 'compare',
      }),
    [routeResponse, assignedVehicleRouteId, selectedVehicle]
  );

  const chosenRoute = useMemo(
    () =>
      selectedRouteId &&
      routeResponse &&
      routeEvaluation.byId[selectedRouteId]?.canSelect
        ? routeResponse.routes.find((r) => r.id === selectedRouteId) || null
        : null,
    [routeResponse, selectedRouteId, routeEvaluation]
  );

  const routesToRender = useMemo(() => {
    if (!routeResponse || routeResponse.routes.length === 0) return [];
    if (chosenRoute) return [chosenRoute];
    return [...routeResponse.routes].sort((a, b) => {
      const aPri = a.id === routeEvaluation.primaryMapRouteId ? 1 : 0;
      const bPri = b.id === routeEvaluation.primaryMapRouteId ? 1 : 0;
      return aPri - bPri;
    });
  }, [routeResponse, chosenRoute, routeEvaluation]);

  const viewportKey = useMemo(() => {
    if (!routeResponse || routeResponse.routes.length === 0) {
      return `empty-${routeResponse?.origin || originId}-${routeResponse?.destination || destinationId}-${routeResponse?.route_status || 'idle'}`;
    }
    const ids = routeResponse.routes.map((r) => `${r.id}:${r.path.length}:${r.risk_level}`).join('|');
    return `${routeResponse.origin || originId}->${routeResponse.destination || destinationId}:${routeResponse.mode}:${routeResponse.generated_at || ''}:${ids}`;
  }, [routeResponse, originId, destinationId]);

  const routeRenderKey = `${viewportKey}:sel=${chosenRoute ? chosenRoute.id : 'all'}`;

  const viewportPoints = useMemo<[number, number][]>(() => {
    if (!hasRequestedRoute || !routeResponse) return [];
    if (routeResponse.routes.length > 0) {
      const pts: [number, number][] = [];
      for (const r of routeResponse.routes) {
        for (const p of r.path) {
          pts.push(p);
        }
      }
      if (pts.length > 0) return pts;
    }
    const pts: [number, number][] = [];
    const originPlace = places.find((p) => p.id === (routeResponse.origin || originId));
    const destPlace = places.find((p) => p.id === (routeResponse.destination || destinationId));
    if (originPlace) pts.push([originPlace.lat, originPlace.lon]);
    if (destPlace) pts.push([destPlace.lat, destPlace.lon]);
    return pts;
  }, [hasRequestedRoute, routeResponse, places, originId, destinationId]);

  const activeOriginId = routeResponse ? routeResponse.origin || originId : null;
  const activeDestinationId = routeResponse ? routeResponse.destination || destinationId : null;

  return (
    <div className={`relative w-full h-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-night-950'}`}>
      {isTileError && <ContourBackground />}

      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        className="w-full h-full z-10"
        ref={mapRef}
        preferCanvas={false}
        zoomControl={false}
      >
        <MapController isWhyOpen={isWhyDrawerOpen} />
        <ViewportController points={viewportPoints} viewportKey={viewportKey} />

        {!isTileError && (
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={18}
          />
        )}

        {/* Active Backend Route Geometries: all options before selection; only selected solid route after choosing */}
        {routesToRender.length > 0 && (
          <LayerGroup key={routeRenderKey}>
            {routesToRender.map((route) => {
              if (!route.path || route.path.length === 0) return null;
              const meta = routeEvaluation.byId[route.id];
              const isChosen = Boolean(chosenRoute && chosenRoute.id === route.id);
              const isPrimaryLine =
                routesToRender.length === 1 || route.id === routeEvaluation.primaryMapRouteId;
              const isSolidLine = isChosen || isPrimaryLine;
              const isVehicleCurrentRoute = Boolean(meta?.isVehicleCurrentRoute);

              // Color strictly reflects backend risk_level (green / amber / red); line style reflects role/selection
              const routeColor = getRouteRiskColor(route.risk_level, isLight);
              const casingColor = isLight ? '#FFFFFF' : '#050A18';
              const coreWeight = isChosen ? 4.5 : isPrimaryLine ? 3.5 : 2.75;
              const casingWeight = coreWeight + (isSolidLine ? 2.5 : 1.75);
              const coreOpacity = isSolidLine ? 0.96 : 0.78;
              const casingOpacity = isSolidLine ? (isLight ? 0.92 : 0.85) : isLight ? 0.65 : 0.55;
              const dashArray = isSolidLine ? undefined : '7, 6';

              const roleParts: string[] = [];
              if (isChosen) roleParts.push('Selected Route');
              roleParts.push(meta?.roleLabel || 'Route Option');
              if (isVehicleCurrentRoute) roleParts.push('Current Vehicle Route');

              const riskLabel =
                route.risk_level === 'blocked'
                  ? `Blocked · ${Math.round(route.aggregate_risk_score * 100)}%`
                  : `${route.risk_level} · ${Math.round(route.aggregate_risk_score * 100)}%`;

              return (
                <React.Fragment key={`${routeRenderKey}-${route.id}`}>
                  {/* Contrasting casing/halo beneath route for crisp basemap legibility */}
                  <Polyline
                    positions={route.path}
                    smoothFactor={1.5}
                    interactive={false}
                    pathOptions={{
                      color: casingColor,
                      weight: casingWeight,
                      opacity: casingOpacity,
                      dashArray,
                      lineCap: 'round',
                      lineJoin: 'round',
                    }}
                  />
                  <Polyline
                    positions={route.path}
                    smoothFactor={1.5}
                    pathOptions={{
                      color: routeColor,
                      weight: coreWeight,
                      opacity: coreOpacity,
                      dashArray,
                      lineCap: 'round',
                      lineJoin: 'round',
                    }}
                    eventHandlers={
                      meta?.canSelect
                        ? { click: () => setSelectedRouteId(route.id) }
                        : undefined
                    }
                  >
                    <Tooltip sticky>
                      <div className="font-mono text-xs p-1">
                        <div className="font-bold">
                          {meta?.displayName || stripBackendRankSuffix(route.name)}
                        </div>
                        <div>
                          {roleParts.join(' · ')} ({isSolidLine ? 'Solid' : 'Dashed'})
                        </div>
                        <div>
                          {route.distance_km} km · {route.eta_min} min · Risk: {riskLabel}
                        </div>
                      </div>
                    </Tooltip>
                  </Polyline>
                </React.Fragment>
              );
            })}
          </LayerGroup>
        )}

        {/* Route Endpoint Markers (Rendered only after a route response is returned; hidden on initial basemap) */}
        {routeResponse &&
          places
            .filter((place) => place.id === activeOriginId || place.id === activeDestinationId)
            .map((place: Place) => {
              const role: 'origin' | 'destination' =
                place.id === activeOriginId ? 'origin' : 'destination';
              return (
                <Marker
                  key={`${place.id}-${role}-${isLight ? 'light' : 'dark'}`}
                  position={[place.lat, place.lon]}
                  icon={createTownIcon(place, role, isLight)}
                  zIndexOffset={600}
                />
              );
            })}
      </MapContainer>

      {/* Route Risk & Role Legend (only shown when routes are drawn) */}
      {routeResponse && routeResponse.routes.length > 0 && (
        <div
          className={`hidden sm:flex flex-col gap-1 absolute bottom-4 left-4 z-20 px-3 py-2 rounded-card border text-[11px] font-mono backdrop-blur-md shadow-panel ${
            isLight
              ? 'bg-white/92 border-ink-900/15 text-ink-900'
              : 'bg-night-900/90 border-white/15 text-always-white'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>low</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <span>moderate</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span>high / Blocked</span>
            </span>
            <span className="opacity-40">|</span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-4 border-t-2 border-solid ${isLight ? 'border-ink-900' : 'border-white'}`} />
              <span>
                {chosenRoute
                  ? 'Selected route'
                  : routeEvaluation.hasRecommendedRoute
                    ? 'Recommended'
                    : routeResponse.routes.length === 1
                      ? 'Verified path'
                      : 'Primary option'}
              </span>
            </span>
            {!chosenRoute && routeResponse.routes.length > 1 && (
              <span className="inline-flex items-center gap-1.5">
                <span className={`w-4 border-t-2 border-dashed ${isLight ? 'border-ink-900' : 'border-white'}`} />
                <span>Alternate</span>
              </span>
            )}
          </div>
          <span className={`text-[10px] ${isLight ? 'text-ink-900/70' : 'text-mist-300'}`}>
            Risk estimate from backend; simulated/cached data where indicated.
          </span>
        </div>
      )}
    </div>
  );
};
