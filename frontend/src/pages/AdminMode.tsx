import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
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
  Users,
  Phone,
  Search,
  CheckCircle2,
  XCircle,
  FileImage,
  UserPlus,
  X,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { apiClient } from '../api/client';
import { AdminTruck, DriverRecord } from '../api/types';
import { TRANSLATIONS } from '../i18n/translations';

const VDO_NINJA_ID = 'i6Qc95P';

function buildVdoUrl(streamId: string, muted: boolean): string {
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

const FALLBACK_TRUCKS: AdminTruck[] = [
  {
    id: 'veh-nh6-01',
    reg: 'AS-01-TR-4401',
    driver: 'Ramesh Bora',
    cargo: 'Cold-Chain Insulin & Vaccines',
    corridor: 'Guwahati â†’ Silchar (NH-6)',
    status: 'Moving',
    speedKmh: 44,
    lat: 25.6812,
    lng: 91.9125,
    dmsStatus: 'Attentive',
    adasStatus: 'Lane Locked',
    cargoTemp: '4.1Â°C',
    signal: '4G Â· 92%',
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
        <div style="width:26px;height:26px;border-radius:999px;background:#070D1F;border:2.5px solid ${ring};box-shadow:0 0 0 ${selected ? '5px rgba(255,153,51,0.35)' : '0'};display:flex;align-items:center;justify-content:center;color:#fff;font-size:9px;font-family:JetBrains Mono,monospace;font-weight:700;">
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
  const { theme, lang } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<'live' | 'drivers'>('live');
  const [trucks, setTrucks] = useState<AdminTruck[]>(FALLBACK_TRUCKS);
  const [selectedTruck, setSelectedTruck] = useState<AdminTruck>(FALLBACK_TRUCKS[0]);
  const [liveFeedOpen, setLiveFeedOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);
  const [channel, setChannel] = useState<'CH-1 FRONT' | 'CH-2 CABIN DMS'>('CH-1 FRONT');
  const [streamKey, setStreamKey] = useState<number>(1);
  const [clock, setClock] = useState<string>('');

  // Registered Drivers & DigiLocker KYC Registry
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [driverSearch, setDriverSearch] = useState<string>('');
  const [inspectPhoto, setInspectPhoto] = useState<{ name: string; dl: string; src: string } | null>(null);

  const loadAll = useCallback(async () => {
    const [liveFleet, driverList] = await Promise.all([
      apiClient.getAdminFleet(),
      apiClient.listDrivers(),
    ]);
    if (liveFleet && liveFleet.length > 0) {
      setTrucks(liveFleet);
      setSelectedTruck((prev) => liveFleet.find((t) => t.id === prev.id) ?? liveFleet[0]);
    }
    setDrivers(driverList);
  }, []);

  useEffect(() => {
    loadAll();
    const poll = setInterval(loadAll, 8000);
    return () => clearInterval(poll);
  }, [loadAll]);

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

  const handleDriverApproval = async (id: string, status: 'approved' | 'flagged') => {
    const updated = await apiClient.updateDriverStatus(id, status);
    if (updated) {
      setDrivers((prev) => prev.map((d) => (d.id === id ? updated : d)));
    }
  };

  const filteredDrivers = drivers.filter((d) => {
    const q = driverSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      d.full_name.toLowerCase().includes(q) ||
      d.truck_number.toLowerCase().includes(q) ||
      d.license_number.toLowerCase().includes(q) ||
      d.company_name.toLowerCase().includes(q) ||
      d.phone.toLowerCase().includes(q)
    );
  });

  const vdoUrl = buildVdoUrl(selectedTruck.vdoStreamId, muted);

  return (
    <div className={`min-h-screen flex flex-col pb-20 sm:pb-6 ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {/* Clean Executive Header + Tab Switcher */}
      <div className={`px-4 sm:px-6 py-5 border-b ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10'}`}>
        <div className="max-w-[1440px] mx-auto space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-saffron-500/15 text-saffron-500 font-mono text-[11px] font-semibold">
                  <Cpu className="w-3.5 h-3.5" />
                  {t.adminBadge}
                </span>
                <span className="font-mono text-xs text-mist-300 tabular-nums">{clock} IST</span>
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl mt-1">
                {t.adminTitle}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className={`px-3.5 py-2 rounded-card border ${isDark ? 'bg-night-950/80 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
                <p className="font-mono text-[10px] uppercase text-mist-300">{t.adminLiveGps}</p>
                <p className="font-mono text-sm font-bold text-risk-low">{trucks.length} Trucks</p>
              </div>
              <div className={`px-3.5 py-2 rounded-card border ${isDark ? 'bg-night-950/80 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
                <p className="font-mono text-[10px] uppercase text-mist-300">{t.adminDrivers}</p>
                <p className="font-mono text-sm font-bold text-chakra-500">
                  {drivers.length} ({drivers.filter((d) => d.digilocker_status === 'verified').length} DigiLocker)
                </p>
              </div>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t.adminAddDriver}</span>
              </Link>
            </div>
          </div>

          {/* Spacious 2-Tab Navigation */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('live')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-card text-sm font-semibold border transition-colors ${
                activeTab === 'live'
                  ? 'bg-chakra-500 border-chakra-500 text-always-white shadow-card'
                  : isDark
                    ? 'bg-night-950 border-white/10 text-mist-300 hover:text-white'
                    : 'bg-paper-50 border-ink-900/10 text-ink-900/75 hover:text-ink-900'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>{t.adminTabLive} ({trucks.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('drivers')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-card text-sm font-semibold border transition-colors ${
                activeTab === 'drivers'
                  ? 'bg-chakra-500 border-chakra-500 text-always-white shadow-card'
                  : isDark
                    ? 'bg-night-950 border-white/10 text-mist-300 hover:text-white'
                    : 'bg-paper-50 border-ink-900/10 text-ink-900/75 hover:text-ink-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{t.adminTabDrivers} ({drivers.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: LIVE GPS & AI MDVR COMMAND */}
      {activeTab === 'live' && (
        <div className="max-w-[1440px] w-full mx-auto flex-1 grid grid-cols-1 xl:grid-cols-12 gap-5 p-4 sm:p-6">
          <div className="xl:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <Truck className="w-4 h-4 text-saffron-500" />
                <span>Tracked Trucks ({trucks.length})</span>
              </h2>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.stepFleet(3);
                  await loadAll();
                }}
                className="px-3 py-1.5 rounded-pill bg-chakra-500 hover:bg-chakra-500/90 text-always-white font-mono text-xs font-semibold"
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
                        <p className="text-xs text-mist-300 mt-1">
                          {truck.driver} Â· {truck.cargo}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenLiveDashcam(truck);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-mono text-xs font-semibold transition-colors shrink-0"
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

          <div className="xl:col-span-8 flex flex-col gap-5">
            {/* AI MDVR Dashcam Monitor */}
            <div className={`rounded-panel border overflow-hidden ${isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/15'}`}>
              <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${liveFeedOpen ? 'bg-risk-blocked animate-pulse' : 'bg-mist-300/40'}`} />
                  <Camera className="w-4 h-4 text-saffron-500" />
                  <span className="font-display font-bold text-sm">
                    AI MDVR Dashcam â€” {selectedTruck.reg} ({selectedTruck.driver})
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
                        {muted ? 'Unmute' : 'Mute'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStreamKey((k) => k + 1)}
                        className="p-1.5 rounded-pill border border-white/15 text-mist-300 hover:text-white"
                        title="Reconnect stream"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={vdoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill border border-white/15 text-mist-300 hover:text-white font-mono text-[11px]"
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
                    <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/70 text-always-white font-mono text-[11px] border border-white/15">
                        <span className="w-2 h-2 rounded-full bg-risk-blocked animate-pulse" />
                        REC Â· {channel} Â· {selectedTruck.reg}
                      </span>
                      <span className="px-2.5 py-1 rounded bg-black/70 text-risk-low font-mono text-[11px] border border-white/15">
                        ADAS: {selectedTruck.adasStatus}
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
                        {selectedTruck.reg} â€” AI MDVR Ready
                      </h3>
                      <p className="text-xs text-always-white/70 font-mono">
                        Driver: {selectedTruck.driver} Â· Stream ID: {selectedTruck.vdoStreamId}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveDashcam(selectedTruck)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm shadow-card"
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
                        <span>Fullscreen Stream</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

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
                  <span>MDVR 4CH Â· {selectedTruck.signal}</span>
                </div>
              </div>
            </div>

            {/* Live GPS Fleet Map */}
            <div className={`rounded-panel border overflow-hidden ${isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/15'}`}>
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                <span className="font-display font-bold text-sm flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-saffron-500" />
                  Live Fleet GPS Map â€” NH-6 Corridor
                </span>
                <span className="font-mono text-[11px] text-mist-300 tabular-nums">
                  {selectedTruck.reg} ({selectedTruck.lat.toFixed(3)}Â°N, {selectedTruck.lng.toFixed(3)}Â°E)
                </span>
              </div>
              <div className="h-[300px] w-full relative">
                <MapContainer center={[25.45, 92.15]} zoom={7} scrollWheelZoom={true} className="w-full h-full z-0">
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
                      eventHandlers={{ click: () => setSelectedTruck(truck) }}
                    >
                      <Popup>
                        <div className="text-xs font-sans space-y-1">
                          <p className="font-bold">{truck.reg}</p>
                          <p>{truck.driver} Â· {truck.speedKmh} km/h</p>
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
      )}

      {/* TAB 2: REGISTERED DRIVERS & DIGILOCKER KYC REGISTRY */}
      {activeTab === 'drivers' && (
        <div className="max-w-[1440px] w-full mx-auto p-4 sm:p-6 space-y-5">
          {/* Search & Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={driverSearch}
                onChange={(e) => setDriverSearch(e.target.value)}
                placeholder="Search by driver name, truck no., license, or companyâ€¦"
                className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-chakra-500 ${
                  isDark ? 'bg-night-900 border-white/15 text-white' : 'bg-white border-ink-900/15 text-ink-900'
                }`}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadAll}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-card border text-xs font-mono ${
                  isDark ? 'bg-night-900 border-white/15 text-mist-300' : 'bg-white border-ink-900/15 text-ink-900'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register Driver</span>
              </Link>
            </div>
          </div>

          {/* Driver Cards Grid (Spacious & Mobile-Friendly) */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredDrivers.map((d) => {
              const verified = d.digilocker_status === 'verified';
              const approvalTone =
                d.admin_approval === 'approved'
                  ? 'bg-risk-low/15 text-risk-low border-risk-low/30'
                  : d.admin_approval === 'flagged'
                    ? 'bg-risk-blocked/15 text-risk-blocked border-risk-blocked/30'
                    : 'bg-risk-high/15 text-risk-high border-risk-high/30';

              return (
                <div
                  key={d.id}
                  className={`rounded-panel border p-5 flex flex-col justify-between gap-4 ${
                    isDark ? 'bg-night-900 border-white/12' : 'bg-white border-ink-900/12'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-lg leading-tight">{d.full_name}</h3>
                        <p className="text-xs text-mist-300 mt-0.5">{d.company_name}</p>
                      </div>
                      <span className={`font-mono text-[10px] uppercase font-bold px-2.5 py-1 rounded-pill border ${approvalTone}`}>
                        {d.admin_approval}
                      </span>
                    </div>

                    <div className={`p-3 rounded-card border space-y-2 text-xs font-mono ${isDark ? 'bg-night-950/70 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-mist-300">TRUCK NO.</span>
                        <span className="font-bold text-saffron-500">{d.truck_number}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-mist-300">CONTACT</span>
                        <a href={`tel:${d.phone}`} className="inline-flex items-center gap-1 text-chakra-500 hover:underline font-semibold">
                          <Phone className="w-3 h-3" />
                          {d.phone}
                        </a>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-mist-300">LICENSE NO.</span>
                        <span>{d.license_number}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-white/10">
                        <span className="text-mist-300">DIGILOCKER</span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${verified ? 'text-risk-low' : 'text-risk-high'}`}>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {verified ? d.digilocker_ref_id || 'Verified' : 'Pending'}
                        </span>
                      </div>
                    </div>

                    {d.digilocker_rto && (
                      <p className="text-[11px] font-mono text-mist-300">RTO: {d.digilocker_rto}</p>
                    )}
                  </div>

                  {/* Admin Controls Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    {d.license_photo ? (
                      <button
                        type="button"
                        onClick={() =>
                          setInspectPhoto({
                            name: d.full_name,
                            dl: d.license_number,
                            src: d.license_photo as string,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card bg-chakra-500/15 text-chakra-500 hover:bg-chakra-500/25 text-xs font-semibold"
                      >
                        <FileImage className="w-3.5 h-3.5" />
                        <span>View DL Photo</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-mono text-mist-300/70">DigiLocker e-DL on file</span>
                    )}

                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDriverApproval(d.id, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-card bg-risk-low/15 hover:bg-risk-low/25 text-risk-low text-xs font-semibold"
                        title="Approve driver"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDriverApproval(d.id, 'flagged')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-card bg-risk-blocked/15 hover:bg-risk-blocked/25 text-risk-blocked text-xs font-semibold"
                        title="Flag driver"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Flag</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* License Photo Lightbox Modal */}
      {inspectPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectPhoto(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-[20px] bg-night-900 border border-white/15 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-always-white">{inspectPhoto.name}</h3>
                <p className="font-mono text-xs text-mist-300">DL: {inspectPhoto.dl}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectPhoto(null)}
                className="p-1.5 rounded-full hover:bg-white/10 text-always-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={inspectPhoto.src}
              alt={`Driving license of ${inspectPhoto.name}`}
              className="w-full max-h-[65vh] object-contain rounded-card border border-white/10"
            />
          </div>
        </div>
      )}

      <VoiceAgentHUD />
      <VoiceOrb />
      <MobileBottomNav />
    </div>
  );
}
