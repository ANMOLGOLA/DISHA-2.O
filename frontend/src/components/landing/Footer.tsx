import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Github } from 'lucide-react';
import { Button } from '../ui/Button';
import { Logo } from '../brand/Logo';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-night-950 border-t border-white/10 pt-16 pb-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-16">
        {/* Big Final CTA */}
        <div className="bg-gradient-to-b from-night-900 to-night-950 border border-white/15 rounded-panel p-8 sm:p-12 text-center space-y-6 shadow-panel">
          <div className="space-y-2 max-w-xl mx-auto">
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-always-white tracking-tight">
              Test the Corridor Simulator Now
            </h2>
            <p className="font-sans text-xs sm:text-sm text-always-white/75">
              Simulate monsoon rain, trigger a Jowai rockfall, and watch DISHA reroute early.
            </p>
          </div>

          <div className="flex justify-center">
            <Link to="/console">
              <Button
                size="lg"
                variant="primary"
                icon={<ArrowRight className="w-5 h-5 ml-1" />}
              >
                Open live console
              </Button>
            </Link>
          </div>
        </div>

        {/* Footer Base Info */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-6 border-t border-white/10 text-xs font-mono text-mist-300">
          <div className="flex items-center gap-4">
            <Logo size="sm" />
            <span className="hidden sm:inline-block border-l border-white/10 pl-4 text-mist-300/80">
              Team VISTAARX · Voyager Coding Club, KCC ITM
            </span>
          </div>

          <div className="flex items-center gap-6">
            <a
              href="https://github.com/ANMOLGOLA/RIDGE"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-mist-300 hover:text-white transition-colors"
              aria-label="DISHA GitHub Repository"
            >
              <Github className="w-4 h-4" />
              <span>GitHub</span>
            </a>
            <span className="text-[11px] text-mist-300/60">
              Built in India, for Bharat's Northeast
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
