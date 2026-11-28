import React from 'react';

export const StatStrip: React.FC = () => {
  const stats = [
    {
      value: '16,207 km',
      label: 'NH network to keep open',
    },
    {
      value: '+49%',
      label: 'Growth since 2014',
    },
    {
      value: '177',
      label: 'Highway projects underway',
    },
  ];

  return (
    <section className="border-y border-white/10 bg-night-900/40 backdrop-blur-sm py-8 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 w-full md:w-auto flex-1">
          {stats.map((stat) => (
            <div key={stat.value} className="text-center sm:text-left space-y-1">
              <div className="font-mono font-bold text-3xl lg:text-4xl text-white tabular-nums tracking-tight">
                {stat.value}
              </div>
              <div className="text-xs font-mono text-mist-300 uppercase tracking-wider">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Source attribution line */}
        <div className="text-xs font-mono text-mist-300/70 border-t md:border-t-0 md:border-l border-white/10 pt-3 md:pt-0 md:pl-6 text-center md:text-left shrink-0">
          Source: <span className="text-white font-medium">MDoNER / PIB</span>
        </div>
      </div>
    </section>
  );
};
