import React from 'react';
import { Nav } from '../components/landing/Nav';
import { Hero } from '../components/landing/Hero';
import { BeforeAfter } from '../components/landing/BeforeAfter';
import { Footer } from '../components/landing/Footer';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';

export const Landing: React.FC = () => {
  return (
    <div className="min-h-screen pb-16 sm:pb-0 bg-night-950 text-white font-sans selection:bg-chakra-500 selection:text-white scroll-smooth">
      <Nav />

      <main>
        {/* Full-screen 4-image NER slideshow + minimal native-app dock */}
        <Hero />

        {/* Single visual interactive comparison below the fold */}
        <BeforeAfter />
      </main>

      <Footer />

      <VoiceAgentHUD />
      <VoiceOrb />
      <MobileBottomNav />
    </div>
  );
};

export default Landing;
