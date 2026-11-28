import React from 'react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      num: '01',
      title: 'Sense',
      text: 'Live satellite rain and slope sensors.',
      icon: (
        <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="14" stroke="#2F4BC0" strokeWidth="1.5" strokeDasharray="3 2" />
          <path d="M8 24 L16 12 L24 24" stroke="#2BB673" strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="8" r="3" fill="#FF9933" />
          <line x1="16" y1="11" x2="16" y2="15" stroke="#FF9933" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      num: '02',
      title: 'Predict',
      text: '72-hour landslide vulnerability score.',
      icon: (
        <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
          <rect x="6" y="6" width="20" height="20" rx="4" stroke="#2F4BC0" strokeWidth="1.5" />
          <path d="M10 20 L15 14 L19 18 L22 10" stroke="#FFC53D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="22" cy="10" r="2" fill="#E5383B" />
        </svg>
      ),
    },
    {
      num: '03',
      title: 'Reroute',
      text: 'Dynamic bypass calculated before blockage.',
      icon: (
        <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
          <path d="M6 16 H14 L20 8 H26" stroke="#2BB673" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 16 L20 24 H26" stroke="#E5383B" strokeWidth="2" strokeDasharray="2 2" strokeLinecap="round" />
          <circle cx="26" cy="8" r="2" fill="#2BB673" />
        </svg>
      ),
    },
    {
      num: '04',
      title: 'Alert',
      text: 'Instant driver telegram and console dispatch.',
      icon: (
        <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
          <path d="M8 12 C12 8, 20 8, 24 12" stroke="#2F4BC0" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M11 15 C14 12, 18 12, 21 15" stroke="#FF9933" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="16" cy="20" r="3" fill="#2BB673" />
          <line x1="16" y1="23" x2="16" y2="28" stroke="#2BB673" strokeWidth="2" />
        </svg>
      ),
    },
  ];

  return (
    <section id="how-it-works" className="py-20 px-4 sm:px-6 bg-night-950 border-b border-white/10">
      <div className="max-w-6xl mx-auto space-y-12 text-center">
        <div className="space-y-2">
          <span className="font-mono text-xs uppercase tracking-widest text-saffron-500 font-semibold">
            Execution Pipeline
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight">
            Sense. Predict. Reroute. Alert.
          </h2>
        </div>

        {/* 4 Connected Animated Steps */}
        <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
          {/* Connector horizontal line on desktop */}
          <div className="hidden lg:block absolute top-1/3 left-16 right-16 h-0.5 bg-gradient-to-r from-chakra-500 via-saffron-500 to-emerald-400 z-0 opacity-40" />

          {steps.map((step) => (
            <div
              key={step.num}
              className="relative z-10 bg-night-900 border border-white/10 rounded-panel p-6 space-y-4 hover:border-chakra-500/50 hover:bg-night-800/80 transition-all duration-200 group text-left"
            >
              <div className="flex items-center justify-between">
                <div className="p-3 rounded-card bg-night-950 border border-white/10 group-hover:border-chakra-500/40 transition-colors">
                  {step.icon}
                </div>
                <span className="font-mono text-xs font-bold text-mist-300">
                  {step.num}
                </span>
              </div>

              <div>
                <h3 className="font-display font-bold text-lg text-white group-hover:text-saffron-500 transition-colors">
                  {step.title}
                </h3>
                <p className="font-sans text-xs text-mist-300 mt-1 leading-relaxed">
                  {step.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
