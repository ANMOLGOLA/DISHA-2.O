import React from 'react';
import { Shield, PackageCheck, Fuel, LineChart } from 'lucide-react';

export const ImpactStrip: React.FC = () => {
  const impacts = [
    { label: 'Safer mobility', icon: <Shield className="w-4 h-4 text-emerald-400" /> },
    { label: 'Fewer failed deliveries', icon: <PackageCheck className="w-4 h-4 text-chakra-400" /> },
    { label: 'Less fuel waste', icon: <Fuel className="w-4 h-4 text-amber-400" /> },
    { label: 'Predictive logistics', icon: <LineChart className="w-4 h-4 text-saffron-500" /> },
  ];

  const roadmap = [
    {
      step: '01',
      title: 'Prototype',
      badge: 'Simulated Hackathon Benchmark',
      active: true,
      desc: 'Synthetic sensor injection and real-time reroute simulator.',
    },
    {
      step: '02',
      title: 'Pilot',
      badge: 'NH-06 Shillong–Silchar',
      active: false,
      desc: 'Deploy on 210 km hill arterial with 20 partner fleet carriers.',
    },
    {
      step: '03',
      title: 'Scale',
      badge: 'Pan North-East Network',
      active: false,
      desc: 'Full coverage across Assam, Meghalaya, Mizoram, and Tripura.',
    },
  ];

  return (
    <section id="impact" className="py-16 sm:py-20 px-4 sm:px-6 bg-night-950 border-b border-white/10">
      <div className="max-w-6xl mx-auto space-y-14">
        {/* 4 Icon Impact Pills */}
        <div className="space-y-4 text-center">
          <span className="font-mono text-xs uppercase tracking-widest text-mist-300">
            Target National Outcomes
          </span>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {impacts.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-2 px-4 py-2.5 rounded-pill bg-night-900 border border-white/10 text-xs font-mono text-white shadow-sm"
              >
                {item.icon}
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 3-Step Prototype -> Pilot -> Scale Roadmap Line */}
        <div className="space-y-6">
          <div className="text-center space-y-1">
            <h3 className="font-display font-bold text-2xl text-white tracking-tight">
              From Hackathon Prototype to National Arterials
            </h3>
            <p className="font-sans text-xs text-mist-300">
              Phased roadmap delivering resilient highway connectivity to the North-East.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            {roadmap.map((phase) => (
              <div
                key={phase.step}
                className={`p-6 rounded-panel border space-y-3 relative text-left ${
                  phase.active
                    ? 'bg-night-900 border-saffron-500/50 shadow-card'
                    : 'bg-night-900/60 border-white/10 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-saffron-500">
                    Phase {phase.step}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-card bg-night-950 border border-white/10 text-mist-300">
                    {phase.badge}
                  </span>
                </div>
                <h4 className="font-display font-bold text-lg text-white">
                  {phase.title}
                </h4>
                <p className="font-sans text-xs text-mist-300 leading-relaxed">
                  {phase.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
