import { Sun, Moon } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useAppStore();
  return (
    <button
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`flex items-center justify-center w-9 h-9 rounded-full border border-white/10 transition-colors duration-150
        hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-chakra-500 focus-visible:ring-offset-2
        ${className}`}
    >
      {theme === 'dark' ? (
        <Sun size={16} className="text-saffron-500" />
      ) : (
        <Moon size={16} className="text-chakra-500" />
      )}
    </button>
  );
}
