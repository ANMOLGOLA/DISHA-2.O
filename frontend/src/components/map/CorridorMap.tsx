import React, { useEffect, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAppStore } from '../../store/useAppStore';
import { ContourBackground } from './ContourBackground';
import { getRiskMeta } from '../../utils/risk';
import { Segment, Place } from '../../api/types';

// Custom SVG Town Marker Icon Generator
function createTownIcon(place: Place, isSelected: boolean) {
  const html = `
    <div style="display:flex; align-items:center; transform: translate(-50%, -50%); cursor:pointer;">
      <div style="
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background-color: #070D1F;
        border: 2.5px solid ${isSelected ? '#FF9933' : '#2F4BC0'};
        box-shadow: 0 0 10px rgba(47, 75, 192, 0.6);
        display:flex;
        align-items:center;
        justify-content:center;
      ">
        <div style="width: 4px; height: 4px; border-radius: 50%; background-color: #FF9933;"></div>
      </div>
      <div style="
        margin-left: 6px;
        background: rgba(7, 13, 31, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 4px;
        padding: 2px 6px;
        font-family: 'Bricolage Grotesque', sans-serif;
        font-weight: 700;
        font-size: 11px;
        color: #FFFFFF;
        white-space: nowrap;
        backdrop-filter: blur(4px);
      ">
        ${place.name}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-town-icon',
    iconSize: [20, 20],
  });
}

// Controller component to resize & handle tile errors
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
    map.on('tileerror', () => {
      setTileError(true);
    });
  }, [map, setTileError]);

  return null;
};

export const CorridorMap: React.FC = () => {
  const {
    segments,
    places,
    selectedSegment,
    selectSegment,
    isWhyDrawerOpen,
    isTileError,
    routeResponse,
    selectedRouteId,
  } = useAppStore();

  const mapCenter: [number, number] = [25.55, 92.20]; // North-East Meghalaya Corridor center
  const mapZoom = 9;
  const mapRef = useRef<L.Map | null>(null);

  return (
    <div className="relative w-full h-full bg-night-950 overflow-hidden">
      {/* Fallback procedural contour background on tile loss or offline */}
      {isTileError && <ContourBackground />}

      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        className="w-full h-full z-10"
        ref={mapRef}
        preferCanvas={true}
        zoomControl={false}
      >
        <MapController isWhyOpen={isWhyDrawerOpen} />

        {/* Clean OpenStreetMap Tiles with dark inverter filter */}
        {!isTileError && (
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={18}
          />
        )}

        {/* Selected Route Overlays (Fastest vs Safest) */}
        {routeResponse?.routes.map((route) => {
          const isSelected = selectedRouteId === route.id;
          const isFastest = route.mode === 'fastest';

          // Data color rules: Never use saffron for data.
          // Fastest = dashed white
          // Safest = solid chakra-500 light tint / teal
          const routeColor = isFastest ? '#FFFFFF' : '#38BDF8';
          const strokeWidth = isSelected ? 6 : 4;
          const opacity = isSelected ? 0.9 : 0.4;
          const dashArray = isFastest ? '8, 8' : undefined;

          return (
            <Polyline
              key={route.id}
              positions={route.path}
              pathOptions={{
                color: routeColor,
                weight: strokeWidth,
                opacity,
                dashArray,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            >
              <Tooltip sticky>
                <div className="font-mono text-xs p-1">
                  <strong>{route.name}</strong> ({route.mode})
                  <div>ETA: {route.eta_min} min · {route.distance_km} km</div>
                </div>
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Corridor Segments by Triple-Coded Risk */}
        {segments.map((seg: Segment) => {
          const meta = getRiskMeta(seg.risk);
          const isSelected = selectedSegment?.seg_id === seg.seg_id;
          const isBlocked = seg.risk === 'Blocked';

          return (
            <Polyline
              key={seg.seg_id}
              positions={seg.coordinates}
              pathOptions={{
                color: meta.color,
                weight: meta.lineStyle.strokeWidth + (isSelected ? 3 : 0),
                dashArray: meta.lineStyle.dashArray,
                opacity: isSelected ? 1 : 0.85,
                lineCap: 'round',
              }}
              eventHandlers={{
                click: () => selectSegment(seg),
              }}
            >
              <Tooltip sticky>
                <div className="font-mono text-xs p-1 bg-night-950 text-white rounded">
                  <div className="font-bold font-sans text-sm">{seg.name}</div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span style={{ color: meta.textColor }} className="font-bold">
                      {meta.iconSymbol} {meta.label}
                    </span>
                    <span>· {(seg.confidence * 100).toFixed(0)}% Conf</span>
                  </div>
                  {isBlocked && (
                    <div className="text-[10px] text-rose-400 mt-0.5">
                      ✕ Lane blocked by active debris
                    </div>
                  )}
                </div>
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Place Markers */}
        {places.map((place: Place) => (
          <Marker
            key={place.id}
            position={[place.lat, place.lon]}
            icon={createTownIcon(place, false)}
          />
        ))}
      </MapContainer>
    </div>
  );
};
