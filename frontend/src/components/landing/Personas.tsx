import React from 'react';
import { Truck, UserCheck, ShieldAlert, HeartPulse } from 'lucide-react';

export const Personas: React.FC = () => {
  const personas = [
    {
      title: 'Fleet operators',
      text: 'Zero stranded trucks and preserved supply delivery guarantees.',
      icon: <Truck className="w-5 h-5 text-chakra-500" />,
    },
    {
      title: 'Drivers',
      text: 'Audible hazard alerts before entering hazardous blind mountain turns.',
      icon: <UserCheck className="w-5 h-5 text-saffron-600" />,
    },
    {
      title: 'Disaster authorities',
      text: 'Predictive resource staging before roadblocks isolate entire districts.',
      icon: <ShieldAlert className="w-5 h-5 text-rose-600" />,
    },
    {
      title: 'Essential supply',
      text: 'Lifeline medicine and perishable nutrition reach hospitals on schedule.',
      icon: <HeartPulse className="w-5 h-5 text-emerald-600" />,
    },
  ];

  return (
    <section className="bg-paper-50 text-ink-900 py-16 sm:py-20 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-12">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="font-mono text-xs uppercase tracking-widest text-chakra-500 font-bold">
            Human Impact
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-ink-900 tracking-tight">
            Who DISHA protects across Bharat.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {personas.map((persona) => (
            <div
              key={persona.title}
              className="bg-white rounded-card p-6 border border-ink-900/10 space-y-3 shadow-sm hover:shadow-md transition-shadow text-left"
            >
              <div className="w-10 h-10 rounded-full bg-paper-50 flex items-center justify-center">
                {persona.icon}
              </div>
              <h3 className="font-display font-bold text-base text-ink-900">
                {persona.title}
              </h3>
              <p className="font-sans text-xs text-ink-900/80 leading-relaxed">
                {persona.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
