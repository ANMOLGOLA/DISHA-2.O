import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { ConfidenceRing } from '../ui/ConfidenceRing';
import { Badge } from '../ui/Badge';

export const TrustCard: React.FC = () => {
  const breakdown = [
    { factor: '72h Accumulated Rainfall', weight: 88, desc: 'High soil saturation' },
    { factor: 'Slope Gradient (>35°)', weight: 74, desc: 'Critical gravity shear' },
    { factor: 'Past Landslide Frequency', weight: 62, desc: 'Historical re-occurrence zone' },
    { factor: 'Vegetation Cover Index', weight: 45, desc: 'Moderate root retention' },
  ];

  return (
    <section className="py-20 px-4 sm:px-6 bg-night-950 border-b border-white/10">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs uppercase tracking-widest text-emerald-400 font-semibold">
            Explainable AI
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight">
            Every risk score shows why.
          </h2>
          <p className="font-sans text-xs sm:text-sm text-mist-300">
            No black-box decisions. Mission control inspects the physical parameters driving every prediction.
          </p>
        </div>

        {/* Mini Card showing risk breakdown and confidence ring */}
        <div className="bg-night-900 border border-white/15 rounded-panel p-6 sm:p-8 shadow-panel grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Left Column: Horizontal Factors Breakdown */}
          <div className="md:col-span-8 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-mono text-xs text-mist-300">
                Segment #NH06-JOW-14 · Telemetry Factors
              </span>
              <Badge simulated={true} />
            </div>

            <div className="space-y-3">
              {breakdown.map((item) => (
                <div key={item.factor} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-white">{item.factor}</span>
                    <span className="text-mist-300 tabular-nums">{item.weight}%</span>
                  </div>
                  <div className="w-full h-2 rounded-pill bg-night-950 overflow-hidden border border-white/10">
                    <div
                      style={{ width: `${item.weight}%` }}
                      className={`h-full rounded-pill transition-all duration-500 ${
                        item.weight >= 80
                          ? 'bg-risk-high'
                          : item.weight >= 60
                          ? 'bg-chakra-400'
                          : 'bg-risk-low'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: AI Confidence Ring & Honesty Link */}
          <div className="md:col-span-4 flex flex-col items-center justify-center space-y-4 border-t md:border-t-0 md:border-l border-white/10 pt-6 md:pt-0 md:pl-6 text-center">
            <ConfidenceRing score={94} size={72} strokeWidth={6} label="Model Confidence" />

            <div className="space-y-2">
              <p className="text-[11px] font-mono text-mist-300">
                Simulated data is always labelled.
              </p>
              <Link
                to="/about-model"
                className="inline-flex items-center gap-1 font-mono text-xs text-saffron-500 hover:text-saffron-600 transition-colors"
              >
                <span>Read Model Architecture</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
