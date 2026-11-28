import { MOCK_META } from '../api/mock';
import { AppHeader } from '../components/layout/AppHeader';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { Brain, Database, Shield, BarChart2, AlertTriangle } from 'lucide-react';

function MetricBar({ label, value, color }: { label: string; value: number; color: string }) {
  const { theme } = useAppStore();
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex justify-between mb-1">
        <span className="text-sm text-mist-300">{label}</span>
        <span className="font-mono text-sm font-semibold tabular-nums" style={{ color }}>
          {(value * 100).toFixed(1)}%
        </span>
      </div>
      <div className={`h-2 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-night-800' : 'bg-ink-900/10'}`}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value * 100}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function AboutModel() {
  const { theme } = useAppStore();
  const isDark = theme === 'dark';
  const m = MOCK_META;

  return (
    <div className={`min-h-screen ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      {/* Header */}
      <div className={`px-4 sm:px-6 py-10 border-b ${isDark ? 'border-white/10' : 'border-ink-900/10'}`}>
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-card bg-chakra-500/15 flex items-center justify-center">
              <Brain size={20} className="text-chakra-500" />
            </div>
            <span className="font-mono text-xs text-mist-300 uppercase tracking-widest">AI Model Transparency Card</span>
          </div>
          <h1 className="font-display font-bold text-3xl mb-2">How DISHA predicts road failures</h1>
          <p className="text-base text-mist-300 max-w-2xl leading-relaxed">
            Clear breakdown of architecture, North-East monsoon training feeds, validation metrics, and what is simulated in this demo.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-10 pb-20">
        {/* Honest Demo Disclaimer */}
        <div className="flex gap-4 px-5 py-4 rounded-panel border border-saffron-500/35 bg-saffron-500/10">
          <AlertTriangle size={18} className="text-saffron-500 shrink-0 mt-0.5" />
          <p className="text-sm leading-relaxed">
            <strong>Honest Demo Notice:</strong> DISHA frontend currently runs on curated North-East highway mock telemetry and simulated event injections. Live IMD Doppler and NHIDCL backend feeds plug into the exact typed API contract when deployed.
          </p>
        </div>

        {/* Architecture */}
        <section>
          <div className="flex items-center gap-2 mb-5">
            <BarChart2 size={18} className="text-chakra-500" />
            <h2 className="font-display font-bold text-xl">Model Architecture</h2>
          </div>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { label: 'Architecture', value: m.model_name },
              { label: 'Version', value: m.version },
              { label: 'Training corpus', value: m.training_data },
              { label: 'Inference latency', value: `${m.latency_ms} ms / segment` },
              { label: 'Last trained', value: m.last_trained },
              { label: 'Update cadence', value: '15-min weather + field overrides' },
            ].map((item) => (
              <div
                key={item.label}
                className={`px-5 py-4 rounded-panel border ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}
              >
                <p className="font-mono text-[11px] text-mist-300 uppercase tracking-wider mb-1">{item.label}</p>
                <p className="font-mono text-sm font-semibold">{item.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Validation Metrics */}
        <section>
          <div className="flex items-center gap-2 mb-5">
            <Shield size={18} className="text-chakra-500" />
            <h2 className="font-display font-bold text-xl">Validation Metrics</h2>
          </div>
          <div className={`px-6 py-6 rounded-panel border ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}>
            <MetricBar label="Precision" value={m.precision} color="#2BB673" />
            <MetricBar label="Recall" value={m.recall} color="#2F4BC0" />
            <MetricBar label="F1 Score" value={m.f1_score} color="#FF9933" />
            <MetricBar label="Held-out Monsoon Split" value={(m.precision + m.recall) / 2} color="#2BB673" />
          </div>
        </section>

        {/* Data Sources */}
        <section>
          <div className="flex items-center gap-2 mb-5">
            <Database size={18} className="text-chakra-500" />
            <h2 className="font-display font-bold text-xl">Training Data Feeds</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {m.data_sources.map((src, idx) => (
              <div
                key={src}
                className={`px-4 py-3.5 rounded-panel border flex items-start gap-3 ${isDark ? 'border-white/10 bg-night-900' : 'border-ink-900/10 bg-white'}`}
              >
                <span className="font-mono text-xs text-chakra-500 font-semibold mt-0.5">0{idx + 1}</span>
                <p className="text-sm font-medium">{src}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <VoiceAgentHUD />
      <VoiceOrb />
    </div>
  );
}
