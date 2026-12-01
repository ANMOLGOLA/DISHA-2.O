import React, { useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, Crosshair, Gauge, MapPin, Navigation, Radio } from 'lucide-react';
import { AdminTruck } from '../../api/types';
import {
  buildTruckMarkerHtml,
  getTelemetrySourceLabel,
  isSimulatedTelemetry,
  normalizeHeadingDeg,
} from '../../utils/fleetPresentation';

const CORRIDOR_LINE: [number, number][] = [
  [26.1445, 91.7362],
  [25.9032, 91.8812],
  [25.5788, 91.8933],
  [25.4452, 92.1978],
  [24.8333, 92.7789],
];

interface MapViewportControllerProps {
  trucks: AdminTruck[];
  selectedTruck: AdminTruck | null;
  focusRequestSeq: number;
  fitAllRequestSeq: number;
}

const MapViewportController: React.FC<MapViewportControllerProps> = ({
  trucks,
  selectedTruck,
  focusRequestSeq,
  fitAllRequestSeq,
}) => {
  const map = useMap();
  const fittedInitialRef = useRef(false);
  const lastFocusSeqRef = useRef(0);
  const lastFitAllSeqRef = useRef(0);

  useEffect(() => {
    if (fittedInitialRef.current || trucks.length === 0) return;
    fittedInitialRef.current = true;
    if (trucks.length === 1) {
      map.setView([trucks[0].lat, trucks[0].lng], 10, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(trucks.map((t) => [t.lat, t.lng] as [number, number]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 11, animate: false });
    }
  }, [map, trucks]);

  useEffect(() => {
    if (fitAllRequestSeq === 0 || fitAllRequestSeq === lastFitAllSeqRef.current) return;
    lastFitAllSeqRef.current = fitAllRequestSeq;
    if (trucks.length === 0) return;
    if (trucks.length === 1) {
      map.setView([trucks[0].lat, trucks[0].lng], 10, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(trucks.map((t) => [t.lat, t.lng] as [number, number]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 11, animate: true });
    }
  }, [fitAllRequestSeq, map, trucks]);

  useEffect(() => {
    if (focusRequestSeq === 0 || focusRequestSeq === lastFocusSeqRef.current || !selectedTruck) {
      return;
    }
    lastFocusSeqRef.current = focusRequestSeq;
    map.setView([selectedTruck.lat, selectedTruck.lng], Math.max(map.getZoom(), 10), {
      animate: true,
    });
  }, [focusRequestSeq, map, selectedTruck]);

  return null;
};

function createIsometricTruckIcon(
  truck: AdminTruck,
  selected: boolean,
  isLight: boolean
): L.DivIcon {
  const label = truck.callsign || truck.reg;
  const html = buildTruckMarkerHtml({
    id: truck.id,
    label,
    headingDeg: truck.heading_deg,
    status: truck.status,
    selected,
    isLight,
  });

  return L.divIcon({
    className: 'disha-fleet-truck-marker',
    html,
    iconSize: selected ? [72, 66] : [64, 58],
    iconAnchor: [0, 0],
  });
}

export interface AdminFleetMapPanelProps {
  trucks: AdminTruck[];
  selectedTruck: AdminTruck | null;
  focusRequestSeq: number;
  fitAllRequestSeq: number;
  dataSource: 'simulated' | 'cached' | 'live';
  isLive: boolean;
  isDark: boolean;
  onSelectTruck: (truck: AdminTruck, source: 'map' | 'list') => void;
  onFocusAllTrucks: () => void;
  onFocusMdvr: (truck: AdminTruck) => void;
}

export const AdminFleetMapPanel: React.FC<AdminFleetMapPanelProps> = ({
  trucks,
  selectedTruck,
  focusRequestSeq,
  fitAllRequestSeq,
  dataSource,
  isLive,
  isDark,
  onSelectTruck,
  onFocusAllTrucks,
  onFocusMdvr,
}) => {
  const isLight = !isDark;
  const simulated = isSimulatedTelemetry(dataSource, isLive);
  const sourceLabel = getTelemetrySourceLabel(dataSource, isLive);

  const markerIcons = useMemo(
    () =>
      new Map(
        trucks.map((truck) => [
          truck.id,
          createIsometricTruckIcon(truck, truck.id === selectedTruck?.id, isLight),
        ])
      ),
    [trucks, selectedTruck?.id, isLight]
  );

  const heading = normalizeHeadingDeg(selectedTruck?.heading_deg);

  return (
    <section
      aria-label="Fleet Map Panel"
      className={`rounded-panel border overflow-hidden ${
        isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/15 shadow-sm'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2.5 ${
          isDark ? 'border-white/10' : 'border-ink-900/10'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <MapPin className="w-4 h-4 text-saffron-500 shrink-0" />
          <h2 className="font-display font-bold text-sm sm:text-base">
            Corridor Fleet Map — NH-6
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill border font-mono text-[10px] font-semibold uppercase ${
              simulated
                ? isDark
                  ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-risk-low/15 text-risk-low border-risk-low/35'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span>{sourceLabel}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {trucks.length > 1 && (
            <button
              type="button"
              onClick={onFocusAllTrucks}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-pill border font-mono text-[11px] font-medium transition-colors ${
                isDark
                  ? 'border-white/15 text-mist-300 hover:text-white hover:bg-white/10'
                  : 'border-ink-900/15 text-ink-900/80 hover:bg-ink-900/5'
              }`}
            >
              <Crosshair className="w-3 h-3 text-saffron-500" />
              <span>Fit All ({trucks.length})</span>
            </button>
          )}
          {selectedTruck && (
            <span
              className={`font-mono text-[11px] tabular-nums ${
                isDark ? 'text-mist-300' : 'text-ink-900/75'
              }`}
            >
              {selectedTruck.reg} ({selectedTruck.lat.toFixed(4)}°N, {selectedTruck.lng.toFixed(4)}°E)
            </span>
          )}
        </div>
      </div>

      <div className="h-[360px] sm:h-[430px] w-full relative">
        <MapContainer
          center={selectedTruck ? [selectedTruck.lat, selectedTruck.lng] : [25.45, 92.15]}
          zoom={8}
          scrollWheelZoom={true}
          className="w-full h-full z-0"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewportController
            trucks={trucks}
            selectedTruck={selectedTruck}
            focusRequestSeq={focusRequestSeq}
            fitAllRequestSeq={fitAllRequestSeq}
          />
          <Polyline
            positions={CORRIDOR_LINE}
            pathOptions={{ color: '#2F4BC0', weight: 3, opacity: 0.75, dashArray: '6 6' }}
          />
          {trucks.map((truck) => {
            const isSelected = truck.id === selectedTruck?.id;
            const icon = markerIcons.get(truck.id);
            if (!icon) return null;
            const truckHeading = normalizeHeadingDeg(truck.heading_deg);
            return (
              <Marker
                key={truck.id}
                position={[truck.lat, truck.lng]}
                icon={icon}
                zIndexOffset={isSelected ? 500 : 100}
                title={`${truck.reg} · ${truck.status} · Heading ${Math.round(truckHeading)}°`}
                eventHandlers={{
                  click: () => onSelectTruck(truck, 'map'),
                }}
              >
                <Popup>
                  <div className="text-xs font-sans space-y-1 min-w-[170px]">
                    <p className="font-bold">{truck.reg}</p>
                    <p>
                      {truck.driver} · {truck.speedKmh} km/h · {Math.round(truckHeading)}°
                    </p>
                    <p className="text-[11px] text-slate-600">{truck.corridor}</p>
                    <p className="text-[10px] font-mono text-amber-700">
                      {getTelemetrySourceLabel(truck.data_source, truck.is_live)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onFocusMdvr(truck)}
                      className="mt-1 px-2.5 py-1 rounded bg-[#FF9933] text-white font-semibold text-xs"
                    >
                      Inspect MDVR Panel
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Synchronized Selected Truck Telemetry Strip */}
      {selectedTruck ? (
        <div
          className={`px-4 py-3 border-t grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono ${
            isDark
              ? 'border-white/10 bg-night-950/60 text-mist-300'
              : 'border-ink-900/10 bg-paper-50 text-ink-900/80'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Navigation className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
            <span className="truncate font-semibold">
              {selectedTruck.reg} · {selectedTruck.driver}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Compass className="w-3.5 h-3.5 text-chakra-500 shrink-0" />
            <span>Heading: {Math.round(heading)}°</span>
          </div>
          <div className="flex items-center gap-2">
            <Gauge className="w-3.5 h-3.5 text-risk-low shrink-0" />
            <span>
              {selectedTruck.speedKmh} km/h · {selectedTruck.status}
            </span>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
            <span className="truncate">{selectedTruck.corridor}</span>
          </div>
        </div>
      ) : (
        <div
          className={`px-4 py-3 border-t text-xs font-mono ${
            isDark ? 'border-white/10 text-mist-300' : 'border-ink-900/10 text-ink-900/70'
          }`}
        >
          No vehicles returned from backend fleet endpoint.
        </div>
      )}
    </section>
  );
};
