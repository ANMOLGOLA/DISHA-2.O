import { useState } from 'react';
import {
  Camera,
  MapPin,
  AlertTriangle,
  Send,
  ChevronDown,
  Mountain,
  Waves,
  Construction,
  TreePine,
  Car,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { apiClient } from '../api/client';

const HAZARD_TYPES = [
  { id: 'landslide', label: 'Landslide / Debris', icon: Mountain },
  { id: 'flood', label: 'Flood / Waterlogging', icon: Waves },
  { id: 'pothole', label: 'Road Subsidence', icon: Construction },
  { id: 'fallen_tree', label: 'Fallen Tree / Obstruction', icon: TreePine },
  { id: 'accident', label: 'Stalled Heavy Vehicle', icon: Car },
  { id: 'other', label: 'Fog / Low Visibility', icon: ShieldAlert },
];

export default function FieldReport() {
  const { theme } = useAppStore();
  const isDark = theme === 'dark';
  const [selected, setSelected] = useState('landslide');
  const [severity, setSeverity] = useState<'low' | 'high' | 'blocked'>('high');
  const [submitted, setSubmitted] = useState(false);
  const [desc, setDesc] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sevMap = { low: 1, high: 2, blocked: 3 } as const;
    await apiClient.submitFieldReport({
      lat: 25.4452,
      lon: 92.1978,
      hazard_type: selected,
      severity: sevMap[severity],
      blocks_road: severity === 'blocked',
      note: desc || undefined,
      reporter: 'Field Driver',
    });
    setSubmitted(true);
  };

  return (
    <div className={`min-h-screen ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {submitted ? (
        <div className="min-h-[calc(100vh-5rem)] flex flex-col items-center justify-center px-6 text-center">
          <div className="w-16 h-16 rounded-full bg-risk-low/15 flex items-center justify-center mb-5">
            <CheckCircle2 className="w-9 h-9 text-risk-low" />
          </div>
          <h1 className="font-display font-bold text-2xl mb-2">Field Report Verified</h1>
          <p className="text-sm text-mist-300 max-w-sm">
            Corridor segment score updated in DISHA telemetry. Nearby drivers and dispatchers alerted.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="mt-7 px-6 py-3 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors"
          >
            Submit another report
          </button>
        </div>
      ) : (
        <div className="max-w-lg mx-auto px-4 sm:px-6 py-8 pb-20">
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle size={18} className="text-saffron-500" />
              <h1 className="font-display font-bold text-2xl">Field Hazard Report</h1>
            </div>
            <p className="text-sm text-mist-300">
              Mobile-first submission for drivers &amp; highway patrols. Processed within 30 seconds.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <fieldset>
              <legend className="font-mono text-xs uppercase tracking-wider text-mist-300 mb-3">
                Hazard category
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {HAZARD_TYPES.map((h) => {
                  const Icon = h.icon;
                  const active = selected === h.id;
                  return (
                    <button
                      type="button"
                      key={h.id}
                      onClick={() => setSelected(h.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-3 rounded-card border text-left transition-all ${
                        active
                          ? 'border-saffron-500 bg-saffron-500/12'
                          : isDark
                            ? 'border-white/10 bg-night-900 hover:bg-night-800'
                            : 'border-ink-900/10 bg-white hover:bg-paper-50'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-saffron-500' : 'text-chakra-500'}`} />
                      <span className="text-xs font-medium leading-tight">{h.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label className="block font-mono text-xs uppercase tracking-wider text-mist-300 mb-3">
                Passage severity
              </label>
              <div className="flex gap-2">
                {(['low', 'high', 'blocked'] as const).map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSeverity(s)}
                    className={`flex-1 py-2.5 rounded-card border font-semibold text-sm transition-all capitalize ${
                      severity === s
                        ? s === 'low'
                          ? 'border-risk-low bg-risk-low/15 text-risk-low'
                          : s === 'high'
                            ? 'border-risk-high bg-risk-high/15 text-risk-high'
                            : 'border-risk-blocked bg-risk-blocked/15 text-risk-blocked'
                        : isDark
                          ? 'border-white/10 bg-night-900 text-mist-300'
                          : 'border-ink-900/10 bg-white text-ink-900/70'
                    }`}
                  >
                    {s === 'blocked' ? 'Blocked ✕' : s === 'high' ? 'High !' : 'Low ✓'}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex items-center gap-3 px-4 py-3 rounded-card border ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}>
              <MapPin size={16} className="text-chakra-500 shrink-0" />
              <div>
                <p className="font-mono text-xs font-semibold tabular-nums">25.4452° N, 92.1978° E</p>
                <p className="text-xs text-mist-300 mt-0.5">NH-06, Jowai Junction · GPS locked</p>
              </div>
              <ChevronDown size={14} className="ml-auto text-mist-300" />
            </div>

            <div className={`flex flex-col items-center justify-center gap-2 py-7 rounded-panel border-2 border-dashed transition-colors cursor-pointer ${isDark ? 'border-white/15 hover:border-saffron-500/50 bg-night-900/50' : 'border-ink-900/15 hover:border-saffron-500/50 bg-white'}`}>
              <Camera size={22} className="text-saffron-500" />
              <p className="text-sm font-medium">Attach road condition photo</p>
              <p className="font-mono text-xs text-mist-300">Auto-compressed for 2G/3G hill signal</p>
            </div>

            <div>
              <label className="block font-mono text-xs uppercase tracking-wider text-mist-300 mb-2">
                Field notes (optional)
              </label>
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                rows={3}
                placeholder="e.g. Wet shale boulders blocking left lane near Km 142, single-lane clearance only"
                className={`w-full px-4 py-3 rounded-card border text-sm resize-none focus:outline-none focus:ring-2 focus:ring-chakra-500 ${
                  isDark
                    ? 'border-white/10 bg-night-900 text-white placeholder:text-mist-300/50'
                    : 'border-ink-900/10 bg-white text-ink-900 placeholder:text-ink-900/40'
                }`}
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors"
            >
              <Send size={16} />
              Submit Field Report
            </button>
          </form>
        </div>
      )}

      <VoiceAgentHUD />
      <VoiceOrb />
      <MobileBottomNav />
    </div>
  );
}
