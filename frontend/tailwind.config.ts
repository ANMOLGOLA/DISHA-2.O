import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          950: '#070D1F',
          900: '#0B1533',
          800: '#111E45',
        },
        chakra: {
          500: '#2F4BC0',
          400: '#4664DC',
          600: '#223896',
        },
        saffron: {
          500: '#FF9933',
          600: '#E67E1A',
        },
        'bharat-green': '#138808',
        paper: {
          50: '#F6F1E7',
        },
        ink: {
          900: '#0E1530',
        },
        mist: {
          300: '#B8C2DD',
        },
        risk: {
          low: '#2BB673',
          high: '#FFC53D',
          blocked: '#E5383B',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'sans-serif'],
        sans: ['Manrope', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        devanagari: ['"Noto Sans Devanagari"', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        panel: '20px',
        pill: '9999px',
      },
      boxShadow: {
        panel: '0 8px 32px -4px rgba(7, 13, 31, 0.65)',
        card: '0 4px 20px -2px rgba(7, 13, 31, 0.45)',
      },
      borderColor: {
        subtle: 'rgba(255, 255, 255, 0.12)',
      },
      letterSpacing: {
        tightest: '-0.04em',
        tighter: '-0.02em',
      },
    },
  },
  plugins: [],
};

export default config;
