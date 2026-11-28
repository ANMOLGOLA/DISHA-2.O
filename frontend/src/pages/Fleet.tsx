import { useEffect, useState, useCallback } from 'react';
import { MOCK_VEHICLES } from '../api/mock';
import { apiClient } from '../api/client';
import { Vehicle, AppEvent } from '../api/types';
import { getRiskMeta } from '../utils/risk';
import {
  Truck,
  AlertTriangle,
  CheckCircle,
  Clock,
  MapPin,
  Package,
  ShieldAlert,
  Check,
  XCircle,
  FastForward,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { TRANSLATIONS } from '../i18n/translations';

const STATUS_CONFIG = {
  'On Route': { label: 'On Route', color: 'text-risk-low', icon: Truck },
  'Holding': { label: 'Holding', color: 'text-risk-high', icon: Clock },
  'Rerouted': { label: 'Rerouted', color: 'text-chakra-500', icon: AlertTriangle },
  'Delivered': { label: 'Delivered', color: 'text-mist-300', icon: CheckCircle },
} as const;

type VehicleStatus = keyof typeof STATUS_CONFIG;

function RiskIcon({ level }: { level: 'Low' | 'High' | 'Blocked' }) {
  if (level === 'Blocked') return <XCircle className="w-4 h-4 text-risk-blocked shrink-0" />;
  if (level === 'High') return <ShieldAlert className="w-4 h-4 text-risk-high shrink-0" />;
  return <Check className="w-4 h-4 text-risk-low shrink-0" />;
}

export default function Fleet() {
  const { theme, lang } = useAppStore();
  const t = TRANSLATIONS[lang];
  const isDark = theme === 'dark';

  const [vehicles, setVehicles] = useState<Vehicle[]>(MOCK_VEHICLES);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [stepping, setStepping] = useState(false);

  const loadFleet = useCallback(async () => {
    const [vList, eList] = await Promise.all([apiClient.getVehicles(), apiClient.getEvents()]);
    if (vList.length > 0) setVehicles(vList);
    setEvents(eList.slice(0, 6));
  }, []);

  useEffect(() => {
    loadFleet();
  }, [loadFleet]);

  const handleStepFleet = async () => {
    setStepping(true);
    await apiClient.stepFleet(5);
    await loadFleet();
    setStepping(false);
  };

  return (
    <div className={`min-h-screen ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {/* Page Header */}
      <div className={`px-4 sm:px-6 py-6 border-b ${isDark ? 'border-white/10' : 'border-ink-900/10'}`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl">{t.fleetTitle}</h1>
            <p className="text-sm text-mist-300 mt-0.5">
              {vehicles.length} · NH-6 {t.liveStatus}
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {(['On Route', 'Rerouted', 'Holding'] as const).map((s) => {
              const Icon = STATUS_CONFIG[s].icon;
              return (
                <span
                  key={s}
                  className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-pill border ${
                    isDark ? 'border-white/10 bg-night-900 text-mist-300' : 'border-ink-900/10 bg-white text-ink-900/80'
                  }`}
                >
                  <Icon size={13} className={STATUS_CONFIG[s].color} />
                  {s}: {vehicles.filter((v) => v.status === s).length}
                </span>
              );
            })}

            <button
              type="button"
              disabled={stepping}
              onClick={handleStepFleet}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-mono font-semibold transition-colors disabled:opacity-50"
            >
              <FastForward size={13} />
              <span>{stepping ? '…' : t.fleetStep}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Native Mobile Vehicle Cards (md:hidden) + Desktop Table (hidden md:block) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {/* Mobile Cards */}
        <div className="grid gap-3 md:hidden">
          {vehicles.map((v) => {
            const cfg = STATUS_CONFIG[v.status as VehicleStatus] ?? STATUS_CONFIG['On Route'];
            const StatusIcon = cfg.icon;
            const riskLevel: 'Low' | 'High' | 'Blocked' =
              v.status === 'Rerouted' ? 'High' : v.at_risk ? 'Blocked' : 'Low';
            const riskMeta = getRiskMeta(riskLevel);
            const pct = v.total_km > 0 ? Math.min(100, Math.round((v.current_km / v.total_km) * 100)) : 100;
            return (
              <div
                key={v.id}
                className={`rounded-[18px] border p-4 space-y-3 ${
                  isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-sm">{v.name}</p>
                    <p className="text-xs text-mist-300 flex items-center gap-1 mt-0.5">
                      <MapPin size={12} className="text-saffron-500 shrink-0" />
                      <span>{v.origin} → {v.destination}</span>
                    </p>
                  </div>
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill text-[11px] font-mono font-bold uppercase shrink-0"
                    style={{ color: riskMeta.color, backgroundColor: `${riskMeta.color}20` }}
                  >
                    <RiskIcon level={riskLevel} />
                    {riskMeta.label}
                  </span>
                </div>

                <div>
                  <div className={`w-full h-2 rounded-full mb-1.5 ${isDark ? 'bg-night-800' : 'bg-ink-900/10'}`}>
                    <div className="h-full rounded-full bg-chakra-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className={`inline-flex items-center gap-1 font-semibold ${cfg.color}`}>
                      <StatusIcon size={13} />
                      {cfg.label}
                    </span>
                    <span className="text-mist-300 tabular-nums">
                      {v.eta_min > 0 ? `${Math.floor(v.eta_min / 60)}h ${v.eta_min % 60}m` : 'Arrived'} · {pct}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className={`hidden md:block rounded-panel border overflow-x-auto ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}>
          <div className="min-w-[760px]">
            <div className={`grid grid-cols-[1.8fr_1.6fr_1fr_1fr_1.3fr_1.2fr] text-xs font-mono uppercase tracking-wider px-5 py-3 border-b ${isDark ? 'text-mist-300 border-white/10' : 'text-ink-900/60 border-ink-900/10'}`}>
              <span>{t.fleetColVehicle}</span>
              <span>{t.fleetColCorridor}</span>
              <span>{t.fleetColStatus}</span>
              <span>{t.fleetColRisk}</span>
              <span>{t.fleetColProgress}</span>
              <span>{t.fleetColCargo}</span>
            </div>

            {vehicles.map((v, i) => {
              const cfg = STATUS_CONFIG[v.status as VehicleStatus] ?? STATUS_CONFIG['On Route'];
              const StatusIcon = cfg.icon;
              const riskLevel: 'Low' | 'High' | 'Blocked' =
                v.status === 'Rerouted' ? 'High' : v.at_risk ? 'Blocked' : 'Low';
              const riskMeta = getRiskMeta(riskLevel);
              const pct = v.total_km > 0 ? Math.min(100, Math.round((v.current_km / v.total_km) * 100)) : 100;

              return (
                <div
                  key={v.id}
                  className={`grid grid-cols-[1.8fr_1.6fr_1fr_1fr_1.3fr_1.2fr] items-center px-5 py-4 border-b transition-colors ${
                    isDark ? 'border-white/5 hover:bg-night-800/60' : 'border-ink-900/5 hover:bg-paper-50'
                  } ${i === vehicles.length - 1 ? 'border-b-0' : ''}`}
                >
                  <div>
                    <p className="font-mono font-semibold text-xs">{v.name}</p>
                    <p className="font-mono text-[11px] text-mist-300 mt-0.5">
                      {v.id} {v.speed_kmh ? `· ${v.speed_kmh} km/h` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-mist-300 pr-2">
                    <MapPin size={12} className="shrink-0 text-saffron-500" />
                    <span className="truncate">{v.origin} → {v.destination}</span>
                  </div>
                  <div className={`flex items-center gap-1.5 text-xs font-semibold ${cfg.color}`}>
                    <StatusIcon size={14} />
                    <span>{cfg.label}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <RiskIcon level={riskLevel} />
                    <span className="text-xs font-mono font-semibold uppercase" style={{ color: riskMeta.color }}>
                      {riskMeta.label}
                    </span>
                  </div>
                  <div className="pr-4">
                    <div className={`w-full h-1.5 rounded-full mb-1 ${isDark ? 'bg-night-800' : 'bg-ink-900/10'}`}>
                      <div className="h-full rounded-full bg-chakra-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="font-mono text-xs text-mist-300 tabular-nums">
                      {v.eta_min > 0 ? `${Math.floor(v.eta_min / 60)}h ${v.eta_min % 60}m` : 'Arrived'}
                    </span>
                  </div>
                  <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-pill w-fit ${isDark ? 'bg-night-800 text-mist-300' : 'bg-paper-50 text-ink-900/80'}`}>
                    <Package size={11} className="shrink-0" />
                    <span className="truncate max-w-[130px]" title={v.assigned_route_id || v.cargo}>
                      {v.assigned_route_id || v.cargo}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Backend Event Feed */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-28 sm:pb-14">
        <h2 className="font-display font-bold text-lg mb-4">Live Corridor Event Feed</h2>
        <div className="grid gap-3">
          {events.map((evt) => {
            const sevLevel: 'Low' | 'High' | 'Blocked' =
              evt.severity === 'critical' ? 'Blocked' : evt.severity === 'warning' ? 'High' : 'Low';
            const meta = getRiskMeta(sevLevel);
            return (
              <div
                key={evt.id}
                className={`flex items-start gap-3.5 px-5 py-4 rounded-panel border ${
                  isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'
                }`}
              >
                <div className="mt-0.5">
                  <RiskIcon level={sevLevel} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{evt.title}</p>
                  <p className="text-xs text-mist-300 mt-0.5">{evt.message}</p>
                  <p className="font-mono text-[11px] text-mist-300/75 mt-1">{evt.timestamp}</p>
                </div>
                <span
                  className="text-xs font-mono font-semibold uppercase px-2.5 py-1 rounded-pill whitespace-nowrap"
                  style={{ color: meta.color, backgroundColor: `${meta.color}20` }}
                >
                  {evt.severity}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <VoiceAgentHUD />
      <VoiceOrb />
      <MobileBottomNav />
    </div>
  );
}
