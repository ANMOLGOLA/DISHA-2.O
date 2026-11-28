import React from 'react';
import { useAppStore } from '../../store/useAppStore';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';
import { AppEvent } from '../../api/types';

export const Toasts: React.FC = () => {
  const { toasts, removeToast } = useAppStore();

  if (toasts.length === 0) return null;

  const getIcon = (event: AppEvent) => {
    switch (event.severity) {
      case 'critical':
        return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'success':
        return <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-sky-400 shrink-0" />;
    }
  };

  return (
    <div
      className="fixed top-20 right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none select-none"
      role="region"
      aria-label="Disruption alerts notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto p-4 rounded-card bg-night-900/95 border border-white/20 shadow-2xl backdrop-blur-xl flex items-start gap-3 transition-all duration-200 animate-slideInRight"
        >
          {getIcon(toast)}
          <div className="flex-1 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="font-sans font-bold text-xs text-white">
                {toast.title}
              </span>
              <span className="font-mono text-[10px] text-mist-300">
                {toast.timestamp}
              </span>
            </div>
            <p className="font-sans text-xs text-mist-300 leading-snug">
              {toast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            className="p-1 rounded text-mist-300 hover:text-white"
            aria-label="Dismiss toast"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
