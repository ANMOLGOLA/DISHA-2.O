import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Video,
  VideoOff,
  Radio,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Gauge,
  Truck,
  Signal,
  Eye,
  Maximize2,
  ExternalLink,
  Camera,
  Cpu,
  Thermometer,
  RefreshCw,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { apiClient } from '../api/client';
import { AdminTruck } from '../api/types';

const VDO_NINJA_ID = 'd9BDbAB';

function buildVdoUrl(streamId: string, muted: boolean): string {
  // Canonical VDO.Ninja auto-play / zero-prompt flags so live dashcam plays immediately on click
  const flags = [
    `view=${encodeURIComponent(streamId)}`,
    'autoplay',
    'autostart',
    'cleanoutput',
    'noheader',
    'transparent=0',
    ...(muted ? ['muted'] : []),
  ];
  return `https://vdo.ninja/?${flags.join('&')}`;
}

const FLEET_TRUCKS: AdminTruck[] = [
  {
    id: 'veh-1',
    reg: 'AS-01-EA-4912',
    driver: 'Ramesh Bora',
    cargo: 'Cold-Chain Insulin & Vaccines',
    corridor: 'NH-06 → NH-306 Bypass',
    status: 'Rerouted',
    speedKmh: 42,
    lat: 25.6812,
    lng: 91.9125,
    dmsStatus: 'Attentive',
    adasStatus: 'Bypass Active',
    cargoTemp: '4.1°C',
    signal: '4G · 92%',
    mdvrChannels: 4,
    vdoStreamId: VDO_NINJA_ID,
  },
  {
    id: 'veh-2',
    reg: 'ML-05-D-8821',
    driver: 'B. Kharkongor',
    cargo: 'PDS Rice & Essential Grains',
    corridor: 'NH-06 Shillong–Jowai',
    status: 'Alert',
    speedKmh: 28,
    lat: 25.4982,
    lng: 92.1142,
    dmsStatus: 'Drowsiness Watch',
    adasStatus: 'Slippery Road',
    cargoTemp: 'Ambient',
    signal: '4G · 78%',
    mdvrChannels: 4,
    vdoStreamId: VDO_NINJA_ID,
  },
  {
    id: 'veh-3',
    reg: 'TR-01-AX-1044',
    driver: 'Subrata Debnath',
    cargo: 'Medical Liquid Oxygen',
    corridor: 'NH-06 Nongpoh Ascent',
    status: 'Holding',
    speedKmh: 0,
    lat: 25.9032,
    lng: 91.8812,
    dmsStatus: 'Clear',
    adasStatus: 'Lane Locked',
    cargoTemp: '-183°C',
    signal: '4G · 96%',
    mdvrChannels: 4,
    vdoStreamId: VDO_NINJA_ID,
  },
  {
    id: 'veh-4',
    reg: 'AS-11-BC-6239',
    driver: 'Dipankar Das',
    cargo: 'Fresh Dairy & Infant Formula',
    corridor: 'NH-306 Barak Valley',
    status: 'Moving',
    speedKmh: 54,
    lat: 24.9412,
    lng: 92.6311,
    dmsStatus: 'Attentive',
    adasStatus: 'Lane Locked',
    cargoTemp: '3.6°C',
    signal: '4G · 88%',
    mdvrChannels: 4,
    vdoStreamId: VDO_NINJA_ID,
  },
  {
    id: 'veh-5',
    reg: 'MZ-01-K-3309',
    driver: 'Lalrinmawia',
    cargo: 'Emergency Trauma Kits',
    corridor: 'NH-306 Silchar–Aizawl',
    status: 'Moving',
    speedKmh: 46,
    lat: 24.5124,
    lng: 92.7521,
    dmsStatus: 'Attentive',
    adasStatus: 'Lane Locked',
    cargoTemp: '18.0°C',
    signal: '4G · 84%',
    mdvrChannels: 4,
    vdoStreamId: VDO_NINJA_ID,
  },
];

const CORRIDOR_LINE: [number, number][] = [
  [26.1445, 91.7362],
  [25.9032, 91.8812],
  [25.5788, 91.8933],
  [25.4452, 92.1978],
  [24.8333, 92.7789],
];

function createTruckIcon(reg: string, selected: boolean, status: AdminTruck['status']) {
  const ring =
    status === 'Alert' ? '#E5383B' : status === 'Rerouted' ? '#FF9933' : status === 'Holding' ? '#FFC53D' : '#2BB673';
  return L.divIcon({
    className: 'custom-town-icon',
    html: `
      <div style="display:flex;align-items:center;gap:5px;transform:translate(-14px,-14px);">
        <div style="width:26px;height:26px;border-radius:999px;background:#070D1F;border:2.5px solid ${ring};box-shadow:0 0 0 ${selected ? '5px rgba(255,153,51,0.35)' : '0'};display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-family:JetBrains Mono,monospace;font-weight:700;">
          GPS
        </div>
        <span style="background:rgba(7,13,31,0.92);color:#fff;border:1px solid rgba(255,255,255,0.2);padding:2px 6px;border-radius:6px;font-family:JetBrains Mono,monospace;font-size:10px;white-space:nowrap;">
          ${reg}
        </span>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function AdminMode() {
  const { theme } = useAppStore();
  const isDark = theme === 'dark';

  const [trucks, setTrucks] = useState<AdminTruck[]>(FLEET_TRUCKS);
  const [selectedTruck, setSelectedTruck] = useState<AdminTruck>(FLEET_TRUCKS[0]);
  const [liveFeedOpen, setLiveFeedOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);
  const [channel, setChannel] = useState<'CH-1 FRONT' | 'CH-2 CABIN DMS'>('CH-1 FRONT');
  const [streamKey, setStreamKey] = useState<number>(1);
  const [clock, setClock] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    const syncFleet = async () => {
      const live = await apiClient.getAdminFleet();
      if (mounted && live && live.length > 0) {
        setTrucks(live);
        setSelectedTruck((prev) => live.find((t) => t.id === prev.id) ?? live[0]);
      }
    };
    syncFleet();
    const poll = setInterval(syncFleet, 8000);
    return () => {
      mounted = false;
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    const updateClock = () =>
      setClock(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  const handleOpenLiveDashcam = (truck: AdminTruck) => {
    setSelectedTruck(truck);
    setLiveFeedOpen(true);
    setStreamKey((k) => k + 1);
  };

  const vdoUrl = buildVdoUrl(selectedTruck.vdoStreamId, muted);

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {/* Top Admin Fleet KPI Ribbon */}
      <div className={`px-4 sm:px-6 py-4 border-b ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10'}`}>
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-saffron-500/15 text-saffron-500 font-mono text-[11px] font-semibold">
                <Cpu className="w-3.5 h-3.5" />
                ADMIN FLEET COMMAND · GPS + AI MDVR
              </span>
              <span className="font-mono text-xs text-mist-300 tabular-nums">{clock} IST</span>
            </div>
            <h1 className="font-display font-bold text-2xl mt-1">
              North-East Fleet Telemetry &amp; Live Dashcam Control
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {[
              { label: 'Active Fleet', val: `${trucks.length} / ${trucks.length} GPS`, tone: 'text-risk-low' },
              { label: 'AI MDVR Online', val: `${trucks.length} Cameras`, tone: 'text-chakra-500' },
              {
                label: 'Active Status',
                val: `${trucks.filter((t) => t.status === 'Rerouted').length} Rerouted · ${trucks.filter((t) => t.status === 'Alert').length} Alert`,
                tone: 'text-risk-high',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={`px-3.5 py-2 rounded-card border ${
                  isDark ? 'bg-night-950/80 border-white/10' : 'bg-paper-50 border-ink-900/10'
                }`}
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-mist-300">{kpi.label}</p>
                <p className={`font-mono text-sm font-bold ${kpi.tone}`}>{kpi.val}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="max-w-[1440px] w-full mx-auto flex-1 grid grid-cols-1 xl:grid-cols-12 gap-5 p-4 sm:p-6">
        {/* Left: Live Fleet Roster (4 cols) */}
        <div className="xl:col-span-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Truck className="w-4 h-4 text-saffron-500" />
              <span>Live Tracked Trucks ({trucks.length})</span>
            </h2>
            <button
              type="button"
              onClick={async () => {
                await apiClient.stepFleet(3);
                const live = await apiClient.getAdminFleet();
                if (live && live.length > 0) {
                  setTrucks(live);
                  setSelectedTruck((prev) => live.find((t) => t.id === prev.id) ?? live[0]);
                }
              }}
              className="px-2.5 py-1 rounded-pill bg-chakra-500 hover:bg-chakra-500/90 text-always-white font-mono text-[11px] font-semibold"
            >
              Step GPS +3
            </button>
          </div>

          <div className="space-y-3">
            {trucks.map((truck) => {
              const active = truck.id === selectedTruck.id;
              const statusColor =
                truck.status === 'Alert'
                  ? 'text-risk-blocked bg-risk-blocked/15'
                  : truck.status === 'Rerouted'
                    ? 'text-saffron-500 bg-saffron-500/15'
                    : truck.status === 'Holding'
                      ? 'text-risk-high bg-risk-high/15'
                      : 'text-risk-low bg-risk-low/15';

              return (
                <div
                  key={truck.id}
                  onClick={() => setSelectedTruck(truck)}
                  className={`p-4 rounded-panel border cursor-pointer transition-all ${
                    active
                      ? 'border-saffron-500 ring-1 ring-saffron-500/40'
                      : isDark
                        ? 'border-white/10 hover:border-white/25'
                        : 'border-ink-900/10 hover:border-ink-900/25'
                  } ${isDark ? 'bg-night-900' : 'bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm">{truck.reg}</span>
                        <span className={`font-mono text-[10px] px-2 py-0.5 rounded-pill font-semibold ${statusColor}`}>
                          {truck.status}
                        </span>
                      </div>
                      <p className="text-xs text-mist-300 mt-0.5">
                        {truck.driver} · {truck.cargo}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenLiveDashcam(truck);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-mono text-xs font-semibold transition-colors shrink-0"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Live View</span>
                    </button>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-mist-300">
                    <span className="inline-flex items-center gap-1">
                      <Gauge className="w-3 h-3 text-chakra-500" />
                      {truck.speedKmh} km/h
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3 text-saffron-500" />
                      DMS: {truck.dmsStatus}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Signal className="w-3 h-3 text-risk-low" />
                      {truck.signal}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: AI-Enabled MDVR Live Dashcam + Live GPS Map (8 cols) */}
        <div className="xl:col-span-8 flex flex-col gap-5">
          {/* AI-Enabled MDVR Dashcam Monitor */}
          <div
            className={`rounded-panel border overflow-hidden ${
              isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/15'
            }`}
          >
            {/* Monitor Top Control Bar */}
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    liveFeedOpen ? 'bg-risk-blocked animate-pulse' : 'bg-mist-300/40'
                  }`}
                />
                <Camera className="w-4 h-4 text-saffron-500" />
                <span className="font-display font-bold text-sm">
                  AI MDVR Dashcam — {selectedTruck.reg} ({selectedTruck.driver})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['CH-1 FRONT', 'CH-2 CABIN DMS'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={`px-2.5 py-1 rounded-pill font-mono text-[11px] border transition-colors ${
                      channel === ch
                        ? 'bg-chakra-500 border-chakra-500 text-always-white font-semibold'
                        : 'border-white/15 text-mist-300 hover:text-white'
                    }`}
                  >
                    {ch}
                  </button>
                ))}

                {liveFeedOpen ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMuted((m) => !m);
                        setStreamKey((k) => k + 1);
                      }}
                      className="px-2.5 py-1 rounded-pill font-mono text-[11px] border border-white/15 text-mist-300 hover:text-white"
                    >
                      {muted ? 'Unmute Audio' : 'Mute Audio'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStreamKey((k) => k + 1)}
                      className="p-1.5 rounded-pill border border-white/15 text-mist-300 hover:text-white"
                      title="Reconnect MDVR stream"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={vdoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill border border-white/15 text-mist-300 hover:text-white font-mono text-[11px]"
                      title="Open live feed in full tab"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Popout</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setLiveFeedOpen(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-risk-blocked/15 text-risk-blocked font-mono text-[11px] font-semibold"
                    >
                      <VideoOff className="w-3 h-3" />
                      <span>Stop</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenLiveDashcam(selectedTruck)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white font-mono text-xs font-semibold"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Start Live View</span>
                  </button>
                )}
              </div>
            </div>

            {/* Video Viewport */}
            <div className="relative aspect-[16/9] w-full bg-[#050914] overflow-hidden">
              {liveFeedOpen ? (
                <>
                  <iframe
                    key={`${selectedTruck.id}-${streamKey}-${channel}`}
                    src={vdoUrl}
                    title={`Live AI MDVR Dashcam ${selectedTruck.reg}`}
                    className="w-full h-full border-0"
                    allow="autoplay; camera; microphone; fullscreen; picture-in-picture; display-capture"
                    allowFullScreen
                  />

                  {/* Subtle Non-Blocking AI MDVR HUD Watermark */}
                  <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/70 text-always-white font-mono text-[11px] border border-white/15">
                      <span className="w-2 h-2 rounded-full bg-risk-blocked animate-pulse" />
                      REC · {channel} · {selectedTruck.reg}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-black/70 text-risk-low font-mono text-[11px] border border-white/15">
                      AI ADAS: {selectedTruck.adasStatus}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-black/70 text-saffron-500 font-mono text-[11px] border border-white/15">
                      DMS: {selectedTruck.dmsStatus}
                    </span>
                  </div>

                  <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-always-white">
                    <span className="px-2.5 py-1 rounded bg-black/70 border border-white/15 tabular-nums">
                      GPS {selectedTruck.lat.toFixed(4)}°N, {selectedTruck.lng.toFixed(4)}°E · {selectedTruck.speedKmh} km/h
                    </span>
                    <span className="px-2.5 py-1 rounded bg-black/70 border border-white/15 tabular-nums">
                      {clock} IST · VDO.NINJA LIVE
                    </span>
                  </div>
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-saffron-500/15 border border-saffron-500/40 flex items-center justify-center">
                    <Video className="w-7 h-7 text-saffron-500" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <h3 className="font-display font-bold text-lg text-always-white">
                      {selectedTruck.reg} — AI MDVR Ready
                    </h3>
                    <p className="text-xs text-always-white/70 font-mono">
                      Driver: {selectedTruck.driver} · {selectedTruck.corridor} · Stream ID: {selectedTruck.vdoStreamId}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenLiveDashcam(selectedTruck)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors shadow-card"
                    >
                      <Radio className="w-4 h-4 animate-pulse" />
                      <span>Open Live Dashcam View</span>
                    </button>
                    <a
                      href={vdoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-card border border-white/20 text-always-white/90 hover:bg-white/10 text-xs font-mono"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Direct Fullscreen Stream</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Selected Truck AI Telemetry Footer */}
            <div className="px-4 py-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
                <span className="truncate">{selectedTruck.corridor}</span>
              </div>
              <div className="flex items-center gap-2">
                <Thermometer className="w-3.5 h-3.5 text-chakra-500 shrink-0" />
                <span>Cargo: {selectedTruck.cargoTemp}</span>
              </div>
              <div className="flex items-center gap-2">
                {selectedTruck.status === 'Alert' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-risk-blocked shrink-0" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-risk-low shrink-0" />
                )}
                <span>ADAS: {selectedTruck.adasStatus}</span>
              </div>
              <div className="flex items-center gap-2">
                <Signal className="w-3.5 h-3.5 text-risk-low shrink-0" />
                <span>MDVR {selectedTruck.mdvrChannels}CH · {selectedTruck.signal}</span>
              </div>
            </div>
          </div>

          {/* Live Fleet GPS Map */}
          <div
            className={`rounded-panel border overflow-hidden ${
              isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/15'
            }`}
          >
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="font-display font-bold text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-saffron-500" />
                Live Fleet GPS Tracking — North-East Corridors
              </span>
              <span className="font-mono text-[11px] text-mist-300">
                Selected: {selectedTruck.reg} ({selectedTruck.lat.toFixed(3)}°N, {selectedTruck.lng.toFixed(3)}°E)
              </span>
            </div>
            <div className="h-[320px] w-full relative">
              <MapContainer
                center={[25.45, 92.15]}
                zoom={7}
                scrollWheelZoom={true}
                className="w-full h-full z-0"
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <Polyline positions={CORRIDOR_LINE} pathOptions={{ color: '#2F4BC0', weight: 3, dashArray: '6 6' }} />
                {trucks.map((truck) => (
                  <Marker
                    key={truck.id}
                    position={[truck.lat, truck.lng]}
                    icon={createTruckIcon(truck.reg, truck.id === selectedTruck.id, truck.status)}
                    eventHandlers={{
                      click: () => setSelectedTruck(truck),
                    }}
                  >
                    <Popup>
                      <div className="text-xs font-sans space-y-1">
                        <p className="font-bold">{truck.reg}</p>
                        <p>{truck.driver} · {truck.speedKmh} km/h</p>
                        <button
                          type="button"
                          onClick={() => handleOpenLiveDashcam(truck)}
                          className="mt-1 px-2.5 py-1 rounded bg-[#FF9933] text-white font-semibold text-xs"
                        >
                          Open Live MDVR
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>
        </div>
      </div>

      <VoiceAgentHUD />
      <VoiceOrb />
    </div>
  );
}
