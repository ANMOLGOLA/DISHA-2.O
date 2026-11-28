import React from 'react';
import { Nav } from '../components/landing/Nav';
import { Hero } from '../components/landing/Hero';
import { VisualShowcase } from '../components/landing/VisualShowcase';
import { BeforeAfter } from '../components/landing/BeforeAfter';
import { Footer } from '../components/landing/Footer';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';

export const Landing: React.FC = () => {
  return (
    <div className="min-h-screen bg-night-950 text-white font-sans selection:bg-chakra-500 selection:text-white scroll-smooth">
      <Nav />

      <main>
        {/* Full-bleed NER mountain highway hero + live corridor animation */}
        <Hero />

        {/* Cinematic viaduct truck showcase + 4 clean workspace cards */}
        <VisualShowcase />

        {/* Interactive Before/After drag comparison */}
        <BeforeAfter />
      </main>

      <Footer />

      <VoiceAgentHUD />
      <VoiceOrb />
    </div>
  );
};

export default Landing;
