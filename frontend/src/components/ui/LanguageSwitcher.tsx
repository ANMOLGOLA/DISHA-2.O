import React from 'react';
import { Globe } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { AppLang, LANGUAGES } from '../../i18n/translations';

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, setLang, theme } = useAppStore();
  const isLight = theme === 'light';

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill border text-xs font-medium ${
        isLight
          ? 'bg-white border-ink-900/15 text-ink-900'
          : 'bg-night-950/80 border-white/15 text-always-white'
      }`}
      title="Change Portal Language (5 Languages)"
    >
      <Globe className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
      <select
        aria-label="Select portal language"
        value={lang}
        onChange={(e) => setLang(e.target.value as AppLang)}
        className="bg-transparent focus:outline-none cursor-pointer font-semibold text-xs pr-0.5"
      >
        {LANGUAGES.map((l) => (
          <option
            key={l.code}
            value={l.code}
            className={isLight ? 'bg-white text-ink-900' : 'bg-night-950 text-white'}
          >
            {compact ? l.short : `${l.native}`}
          </option>
        ))}
      </select>
    </div>
  );
};
