import React from 'react';
import { Link } from 'react-router-dom';
import { Github, ArrowUpRight } from 'lucide-react';
import { Logo } from '../brand/Logo';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-night-950 border-t border-white/10 py-8 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-mist-300">
        <div className="flex items-center gap-4">
          <Logo size="sm" />
          <span className="hidden sm:inline-block border-l border-white/15 pl-4">
            Built for Bharat&apos;s North-East Corridors
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <Link to="/about-model" className="hover:text-saffron-500 transition-colors inline-flex items-center gap-1">
            <span>AI Model</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link to="/report" className="hover:text-saffron-500 transition-colors">
            Field Report
          </Link>
          <a
            href="https://github.com/ANMOLGOLA/DISHA-2.O"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 hover:text-saffron-500 transition-colors"
            aria-label="DISHA GitHub Repository"
          >
            <Github className="w-4 h-4" />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
