import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Video,
  Gauge,
  Truck,
  Signal,
  Eye,
  Cpu,
  RefreshCw,
  Users,
  Phone,
  Search,
  CheckCircle2,
  XCircle,
  FileImage,
  X,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { AdminFleetMapPanel } from '../components/admin/AdminFleetMapPanel';
import { AdminMdvrPanel, MdvrChannel } from '../components/admin/AdminMdvrPanel';
import { useAppStore } from '../store/useAppStore';
import { apiClient, SarathiApiError } from '../api/client';
import { AdminTruck, DriverRecord, UserPublic } from '../api/types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  DEFAULT_DEMO_VDO_ID,
  getTelemetrySourceLabel,
  isRealMdvrStreamConfigured,
  isSimulatedTelemetry,
  mergeBackendFleetVehicles,
  normalizeHeadingDeg,
} from '../utils/fleetPresentation';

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

export default function AdminMode() {
  const { theme, lang, fleetSyncSeq } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<'live' | 'drivers'>('live');
  const [trucks, setTrucks] = useState<AdminTruck[]>([]);
  const [selectedTruckId, setSelectedTruckId] = useState<string>('');
  const [fleetDataSource, setFleetDataSource] = useState<'simulated' | 'cached' | 'live'>('simulated');
  const [fleetIsLive, setFleetIsLive] = useState<boolean>(false);
  const [steppingFleet, setSteppingFleet] = useState<boolean>(false);
  const [focusRequestSeq, setFocusRequestSeq] = useState<number>(0);
  const [fitAllRequestSeq, setFitAllRequestSeq] = useState<number>(0);

  const [liveFeedOpen, setLiveFeedOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);
  const [channel, setChannel] = useState<MdvrChannel>('CH-1 FRONT');
  const [streamKey, setStreamKey] = useState<number>(1);
  const [clock, setClock] = useState<string>('');

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mdvrSectionRef = useRef<HTMLDivElement | null>(null);

  // Registered Drivers & DigiLocker KYC Registry
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [authDrivers, setAuthDrivers] = useState<UserPublic[]>([]);
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);
  const [assignNotice, setAssignNotice] = useState<string | null>(null);
  const [driverSearch, setDriverSearch] = useState<string>('');
  const [inspectPhoto, setInspectPhoto] = useState<{ name: string; dl: string; src: string } | null>(null);

  const loadAll = useCallback(async () => {
    const [fleetSnap, liveFleet, driverList, authDriverList] = await Promise.all([
      apiClient.getFleetSnapshot().catch(() => null),
      apiClient.getAdminFleet().catch(() => null),
      apiClient.listDrivers().catch(() => [] as DriverRecord[]),
      apiClient.listAuthDrivers().catch(() => [] as UserPublic[]),
    ]);

    const merged = mergeBackendFleetVehicles(fleetSnap?.vehicles || [], liveFleet);
    if (fleetSnap) {
      setFleetDataSource(fleetSnap.data_source);
      setFleetIsLive(fleetSnap.is_live);
    }
    setTrucks(merged);
    setSelectedTruckId((prev) => {
      if (prev && merged.some((item) => item.id === prev)) return prev;
      return merged[0]?.id || '';
    });

    setDrivers(driverList);
    setAuthDrivers(authDriverList);
  }, []);

  useEffect(() => {
    void loadAll();
    const poll = setInterval(() => {
      void loadAll();
    }, 8000);
    return () => clearInterval(poll);
  }, [loadAll]);

  // Refresh markers immediately whenever fleet_update / reroute / disruption WebSocket events arrive
  useEffect(() => {
    if (fleetSyncSeq > 0) {
      void loadAll();
    }
  }, [fleetSyncSeq, loadAll]);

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

  const selectedTruck = trucks.find((item) => item.id === selectedTruckId) || trucks[0] || null;
  const simulated = isSimulatedTelemetry(fleetDataSource, fleetIsLive);

  const handleSelectTruck = (truck: AdminTruck, source: 'list' | 'map') => {
    setSelectedTruckId(truck.id);
    setFocusRequestSeq((s) => s + 1);
    if (source === 'map') {
      cardRefs.current[truck.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleOpenMdvr = (truck: AdminTruck) => {
    setSelectedTruckId(truck.id);
    setFocusRequestSeq((s) => s + 1);
    setLiveFeedOpen(true);
    setStreamKey((k) => k + 1);
    mdvrSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleStepFleet = async () => {
    setSteppingFleet(true);
    try {
      await apiClient.stepFleet(3);
      await loadAll();
    } finally {
      setSteppingFleet(false);
    }
  };

  const handleDriverApproval = async (id: string, status: 'approved' | 'flagged') => {
    const updated = await apiClient.updateDriverStatus(id, status);
    if (updated) {
      setDrivers((prev) => prev.map((d) => (d.id === id ? updated : d)));
    }
  };

  const handleAssignVehicle = async (userId: string, vehicleId: string) => {
    setAssigningUserId(userId);
    setAssignNotice(null);
    try {
      const updatedUser = await apiClient.assignDriverVehicle(userId, vehicleId || null);
      setAuthDrivers((prev) => prev.map((u) => (u.id === userId ? updatedUser : u)));
      setAssignNotice(
        updatedUser.assigned_vehicle_id
          ? `Assigned vehicle ${updatedUser.assigned_vehicle_id} to ${updatedUser.full_name}.`
          : `Unassigned vehicle for ${updatedUser.full_name}.`
      );
    } catch (err) {
      setAssignNotice(err instanceof SarathiApiError ? err.message : 'Failed to update vehicle assignment.');
    } finally {
      setAssigningUserId(null);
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

  const vdoUrl = buildVdoUrl(selectedTruck?.vdoStreamId || DEFAULT_DEMO_VDO_ID, muted);

  return (
    <div className={`min-h-screen flex flex-col pb-20 sm:pb-6 ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {/* Clean Executive Header + Tab Switcher */}
      <div className={`px-4 sm:px-6 py-5 border-b ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10'}`}>
        <div className="max-w-[1440px] mx-auto space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-saffron-500/15 text-saffron-500 font-mono text-[11px] font-semibold">
                  <Cpu className="w-3.5 h-3.5" />
                  {t.adminBadge}
                </span>
                <span className="font-mono text-xs text-mist-300 tabular-nums">{clock} IST</span>
                <span
                  className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-pill border ${
                    simulated
                      ? isDark
                        ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                        : 'bg-amber-50 text-amber-900 border-amber-300'
                      : 'bg-risk-low/15 text-risk-low border-risk-low/35'
                  }`}
                >
                  {getTelemetrySourceLabel(fleetDataSource, fleetIsLive)}
                </span>
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl mt-1">
                {t.adminTitle}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className={`px-3.5 py-2 rounded-card border ${isDark ? 'bg-night-950/80 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
                <p className="font-mono text-[10px] uppercase text-mist-300">
                  {simulated ? 'Simulated Fleet' : t.adminLiveGps}
                </p>
                <p className="font-mono text-sm font-bold text-risk-low">{trucks.length} Trucks</p>
              </div>
              <div className={`px-3.5 py-2 rounded-card border ${isDark ? 'bg-night-950/80 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
                <p className="font-mono text-[10px] uppercase text-mist-300">{t.adminDrivers}</p>
                <p className="font-mono text-sm font-bold text-chakra-500">
                  {drivers.length} ({drivers.filter((d) => d.digilocker_status === 'verified').length} DigiLocker)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('drivers')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors"
              >
                <Users className="w-4 h-4" />
                <span>{t.adminTabDrivers}</span>
              </button>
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
              <Truck className="w-4 h-4" />
              <span>Fleet Map &amp; MDVR ({trucks.length})</span>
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

      {/* TAB 1: TRACKED TRUCKS (LEFT) + LARGE FLEET MAP (UPPER-RIGHT) + MDVR PANEL (BELOW MAP) */}
      {activeTab === 'live' && (
        <div className="max-w-[1440px] w-full mx-auto flex-1 grid grid-cols-1 xl:grid-cols-12 gap-5 p-4 sm:p-6">
          {/* Left Column: Tracked Trucks List */}
          <div className="xl:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <Truck className="w-4 h-4 text-saffron-500" />
                  <span>Tracked Trucks ({trucks.length})</span>
                </h2>
                <p className={`text-[11px] font-mono ${isDark ? 'text-mist-300' : 'text-ink-900/65'}`}>
                  {simulated ? 'Simulated backend positions (non-live)' : 'Backend fleet positions'}
                </p>
              </div>
              <button
                type="button"
                disabled={steppingFleet}
                onClick={() => void handleStepFleet()}
                className="px-3 py-1.5 rounded-pill bg-chakra-500 hover:bg-chakra-500/90 disabled:opacity-60 text-always-white font-mono text-xs font-semibold shrink-0"
              >
                {steppingFleet ? 'Stepping…' : 'Step GPS +3'}
              </button>
            </div>

            {trucks.length === 0 ? (
              <div
                className={`p-4 rounded-panel border text-xs font-mono ${
                  isDark ? 'bg-night-900 border-white/10 text-mist-300' : 'bg-white border-ink-900/10 text-ink-900/70'
                }`}
              >
                Waiting for backend fleet vehicle data…
              </div>
            ) : (
              <div className="space-y-3">
                {trucks.map((truck) => {
                  const active = truck.id === selectedTruck?.id;
                  const heading = normalizeHeadingDeg(truck.heading_deg);
                  const realMdvr = isRealMdvrStreamConfigured(
                    truck.vdoStreamId,
                    import.meta.env?.VITE_ENABLE_LIVE_MDVR === 'true'
                  );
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
                      ref={(el) => {
                        cardRefs.current[truck.id] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      aria-pressed={active}
                      aria-label={`Select truck ${truck.reg}, ${truck.status}`}
                      onClick={() => handleSelectTruck(truck, 'list')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectTruck(truck, 'list');
                        }
                      }}
                      className={`p-4 rounded-panel border cursor-pointer transition-all ${
                        active
                          ? 'border-saffron-500 ring-1 ring-saffron-500/40'
                          : isDark
                            ? 'border-white/10 hover:border-white/25'
                            : 'border-ink-900/10 hover:border-ink-900/25'
                      } ${isDark ? 'bg-night-900' : 'bg-white'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-sm">{truck.reg}</span>
                            <span className={`font-mono text-[10px] px-2 py-0.5 rounded-pill font-semibold ${statusColor}`}>
                              {truck.status}
                            </span>
                          </div>
                          <p className={`text-xs mt-1 truncate ${isDark ? 'text-mist-300' : 'text-ink-900/75'}`}>
                            {truck.driver} · {truck.cargo}
                          </p>
                          <p className={`text-[11px] font-mono mt-0.5 truncate ${isDark ? 'text-mist-300/80' : 'text-ink-900/60'}`}>
                            {truck.lat.toFixed(4)}°N, {truck.lng.toFixed(4)}°E · Hdg {Math.round(heading)}°
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenMdvr(truck);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-mono text-xs font-semibold transition-colors shrink-0"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>{realMdvr ? 'Live View' : 'MDVR'}</span>
                        </button>
                      </div>

                      <div
                        className={`mt-3 pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono ${
                          isDark ? 'border-white/10 text-mist-300' : 'border-ink-900/10 text-ink-900/75'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="w-3 h-3 text-chakra-500" />
                          {truck.speedKmh} km/h
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Compass className="w-3 h-3 text-saffron-500" />
                          {Math.round(heading)}°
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
            )}
          </div>

          {/* Right Column: Fleet Map (Upper-Right) + MDVR Panel (Below Map) */}
          <div className="xl:col-span-8 flex flex-col gap-5">
            <AdminFleetMapPanel
              trucks={trucks}
              selectedTruck={selectedTruck}
              focusRequestSeq={focusRequestSeq}
              fitAllRequestSeq={fitAllRequestSeq}
              dataSource={fleetDataSource}
              isLive={fleetIsLive}
              isDark={isDark}
              onSelectTruck={handleSelectTruck}
              onFocusAllTrucks={() => setFitAllRequestSeq((s) => s + 1)}
              onFocusMdvr={handleOpenMdvr}
            />

            <div ref={mdvrSectionRef}>
              <AdminMdvrPanel
                selectedTruck={selectedTruck}
                liveFeedOpen={liveFeedOpen}
                muted={muted}
                channel={channel}
                streamKey={streamKey}
                vdoUrl={vdoUrl}
                isDark={isDark}
                onChangeChannel={setChannel}
                onToggleFeed={(open) => {
                  setLiveFeedOpen(open);
                  if (open) setStreamKey((k) => k + 1);
                }}
                onToggleMute={() => {
                  setMuted((m) => !m);
                  setStreamKey((k) => k + 1);
                }}
                onReconnect={() => setStreamKey((k) => k + 1)}
              />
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
                placeholder="Search by driver name, truck no., license, or company…"
                className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-chakra-500 ${
                  isDark ? 'bg-night-900 border-white/15 text-white' : 'bg-white border-ink-900/15 text-ink-900'
                }`}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAll()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-card border text-xs font-mono ${
                  isDark ? 'bg-night-900 border-white/15 text-mist-300' : 'bg-white border-ink-900/15 text-ink-900'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Driver Portal Accounts & Vehicle Assignment */}
          <div
            className={`rounded-panel border p-5 space-y-4 ${
              isDark ? 'bg-night-900 border-white/12' : 'bg-white border-ink-900/12'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <Truck className="w-4 h-4 text-saffron-500" />
                  <span>Driver Accounts &amp; Vehicle Assignment</span>
                </h2>
                <p className="text-xs text-mist-300 mt-0.5">
                  Assign a fleet vehicle so authenticated drivers can view only their assigned trip telemetry.
                </p>
              </div>
              <span className="font-mono text-xs px-2.5 py-1 rounded-pill bg-chakra-500/15 text-chakra-500 font-semibold">
                {authDrivers.length} Account{authDrivers.length === 1 ? '' : 's'}
              </span>
            </div>

            {assignNotice && (
              <div className="px-3 py-2 rounded-card border border-chakra-500/35 bg-chakra-500/10 text-xs font-mono">
                {assignNotice}
              </div>
            )}

            {authDrivers.length === 0 ? (
              <p className="text-xs text-mist-300 font-mono">
                No driver portal accounts registered yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {authDrivers.map((account) => (
                  <div
                    key={account.id}
                    className={`rounded-card border p-3.5 space-y-2.5 ${
                      isDark ? 'bg-night-950/70 border-white/10' : 'bg-paper-50 border-ink-900/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm truncate">{account.full_name}</p>
                        <p className="font-mono text-[11px] text-mist-300 truncate">{account.email}</p>
                      </div>
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-pill border shrink-0 ${
                          account.assigned_vehicle_id
                            ? 'bg-risk-low/15 text-risk-low border-risk-low/30'
                            : 'bg-risk-high/15 text-risk-high border-risk-high/30'
                        }`}
                      >
                        {account.assigned_vehicle_id || 'Unassigned'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`assign-${account.id}`}
                        className="block font-mono text-[10px] uppercase tracking-wider text-mist-300"
                      >
                        Assigned Vehicle
                      </label>
                      <select
                        id={`assign-${account.id}`}
                        disabled={assigningUserId === account.id}
                        value={account.assigned_vehicle_id || ''}
                        onChange={(e) => handleAssignVehicle(account.id, e.target.value)}
                        className={`w-full px-3 py-2 rounded-card border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-chakra-500 ${
                          isDark
                            ? 'bg-night-900 border-white/15 text-white'
                            : 'bg-white border-ink-900/15 text-ink-900'
                        }`}
                      >
                        <option value="">Unassigned (Pending Admin Assignment)</option>
                        {trucks.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.id} · {v.reg} ({v.corridor})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
                        onClick={() => void handleDriverApproval(d.id, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-card bg-risk-low/15 hover:bg-risk-low/25 text-risk-low text-xs font-semibold"
                        title="Approve driver"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDriverApproval(d.id, 'flagged')}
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
