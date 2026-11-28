import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { TricolourHairline } from '../brand/TricolourHairline';
import { Logo } from '../brand/Logo';
import { Button } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';

export const Nav: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="w-full sticky top-0 z-50 bg-night-950/85 backdrop-blur-md border-b border-white/10">
      <TricolourHairline />
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center" aria-label="DISHA Home">
          <Logo size="md" />
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden md:flex items-center gap-8 text-sm font-sans font-medium text-mist-300">
          <a href="#problem" className="hover:text-white transition-colors duration-150">
            Problem
          </a>
          <a href="#how-it-works" className="hover:text-white transition-colors duration-150">
            How it works
          </a>
          <a href="#showcase" className="hover:text-white transition-colors duration-150">
            Product
          </a>
          <a href="#impact" className="hover:text-white transition-colors duration-150">
            Impact
          </a>
        </div>

        {/* Right CTA */}
        <div className="hidden sm:flex items-center gap-2.5">
          <ThemeToggle />
          <Link to="/driver">
            <Button size="sm" variant="outline">Driver Mode</Button>
          </Link>
          <Link to="/admin">
            <Button size="sm" variant="outline">Admin Mode</Button>
          </Link>
          <Link to="/console">
            <Button size="sm" variant="primary" icon={<ArrowRight className="w-4 h-4 ml-1" />}>
              Open live console
            </Button>
          </Link>
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2">
          <Link to="/console" className="sm:hidden">
            <Button size="sm" variant="primary">
              Console
            </Button>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-mist-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-chakra-500 rounded-md"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-white/10 bg-night-900 px-6 py-4 space-y-4">
          <div className="flex flex-col space-y-3 font-sans text-sm text-mist-300">
            <a
              href="#problem"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white py-1"
            >
              Problem
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white py-1"
            >
              How it works
            </a>
            <a
              href="#showcase"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white py-1"
            >
              Product
            </a>
            <a
              href="#impact"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white py-1"
            >
              Impact
            </a>
          </div>
          <div className="pt-2 border-t border-white/10">
            <Link to="/console" onClick={() => setMobileMenuOpen(false)}>
              <Button size="sm" variant="primary" className="w-full">
                Open live console
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
