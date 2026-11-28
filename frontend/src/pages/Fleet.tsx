import { MOCK_VEHICLES } from '../api/mock';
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
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';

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
  const { theme } = useAppStore();
  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {/* Page Header */}
      <div className={`px-4 sm:px-6 py-6 border-b ${isDark ? 'border-white/10' : 'border-ink-900/10'}`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl">Fleet &amp; Alerts</h1>
            <p className="text-sm text-mist-300 mt-0.5">
              {MOCK_VEHICLES.length} essential supply vehicles tracked across North-East corridors
            </p>
          </div>
          <div className="flex gap-2.5 flex-wrap">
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
                  {s}: {MOCK_VEHICLES.filter((v) => v.status === s).length}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className={`rounded-panel border overflow-x-auto ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}>
          <div className="min-w-[760px]">
            <div className={`grid grid-cols-[1.8fr_1.6fr_1fr_1fr_1.3fr_1.2fr] text-xs font-mono uppercase tracking-wider px-5 py-3 border-b ${isDark ? 'text-mist-300 border-white/10' : 'text-ink-900/60 border-ink-900/10'}`}>
              <span>Vehicle</span>
              <span>Corridor Route</span>
              <span>Status</span>
              <span>Risk Zone</span>
              <span>Progress &amp; ETA</span>
              <span>Cargo</span>
            </div>

            {MOCK_VEHICLES.map((v, i) => {
              const cfg = STATUS_CONFIG[v.status as VehicleStatus] ?? STATUS_CONFIG['On Route'];
              const StatusIcon = cfg.icon;
              const riskLevel: 'Low' | 'High' | 'Blocked' =
                v.status === 'Rerouted' ? 'Blocked' : v.at_risk ? 'High' : 'Low';
              const riskMeta = getRiskMeta(riskLevel);
              const pct = v.total_km > 0 ? Math.round((v.current_km / v.total_km) * 100) : 100;

              return (
                <div
                  key={v.id}
                  className={`grid grid-cols-[1.8fr_1.6fr_1fr_1fr_1.3fr_1.2fr] items-center px-5 py-4 border-b transition-colors ${
                    isDark ? 'border-white/5 hover:bg-night-800/60' : 'border-ink-900/5 hover:bg-paper-50'
                  } ${i === MOCK_VEHICLES.length - 1 ? 'border-b-0' : ''}`}
                >
                  <div>
                    <p className="font-mono font-semibold text-xs">{v.name}</p>
                    <p className="font-mono text-[11px] text-mist-300 mt-0.5">{v.id.toUpperCase()}</p>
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
                      <div className="h-full rounded-full bg-chakra-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="font-mono text-xs text-mist-300 tabular-nums">
                      {v.eta_min > 0 ? `${Math.floor(v.eta_min / 60)}h ${v.eta_min % 60}m` : 'Delivered'}
                    </span>
                  </div>
                  <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-pill w-fit ${isDark ? 'bg-night-800 text-mist-300' : 'bg-paper-50 text-ink-900/80'}`}>
                    <Package size={11} className="shrink-0" />
                    <span className="truncate max-w-[120px]" title={v.cargo}>{v.cargo}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Alerts Feed */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <h2 className="font-display font-bold text-lg mb-4">Live Corridor Dispatches</h2>
        <div className="grid gap-3">
          {(
            [
              { sev: 'Blocked', msg: 'NH-06 blocked at Jowai (Km 142). Cold-chain vehicles rerouted via NH-306.', time: '2 min ago' },
              { sev: 'High', msg: 'Monsoon rainfall alert: Cherrapunji–Shillong segment (48 mm/h). Speed advisory 40 km/h.', time: '11 min ago' },
              { sev: 'Low', msg: 'Guwahati–Nongpoh corridor clear. Model confidence 96%.', time: '18 min ago' },
            ] as const
          ).map((alert, i) => {
            const meta = getRiskMeta(alert.sev);
            return (
              <div
                key={i}
                className={`flex items-start gap-3.5 px-5 py-4 rounded-panel border ${
                  isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'
                }`}
              >
                <div className="mt-0.5">
                  <RiskIcon level={alert.sev} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{alert.msg}</p>
                  <p className="font-mono text-xs text-mist-300 mt-1">{alert.time}</p>
                </div>
                <span
                  className="text-xs font-mono font-semibold uppercase px-2.5 py-1 rounded-pill whitespace-nowrap"
                  style={{ color: meta.color, backgroundColor: `${meta.color}20` }}
                >
                  {meta.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <VoiceAgentHUD />
      <VoiceOrb />
    </div>
  );
}
