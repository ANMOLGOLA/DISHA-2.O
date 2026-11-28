import React from 'react';
import { X, Smartphone, Share, PlusSquare, Download, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  isInstalled: boolean;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ open, onClose, isInstalled }) => {
  const { theme } = useAppStore();
  const isLight = theme === 'light';

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Install DISHA Mobile App"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-[22px] border p-6 shadow-2xl space-y-5 ${
          isLight
            ? 'bg-white border-ink-900/15 text-ink-900'
            : 'bg-night-900 border-white/15 text-always-white'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-card bg-saffron-500/15 border border-saffron-500/35 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-saffron-500" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg leading-tight">Install DISHA App</h3>
              <p className="text-xs text-mist-300 mt-0.5">Full-screen mobile app · Offline ready</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
            aria-label="Close install instructions"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstalled ? (
          <div className="p-4 rounded-card bg-risk-low/15 border border-risk-low/35 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-risk-low shrink-0" />
            <p className="text-sm font-medium">DISHA is already installed on this device.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <div className={`p-3.5 rounded-card border space-y-1.5 ${isLight ? 'bg-paper-50 border-ink-900/10' : 'bg-night-950/70 border-white/10'}`}>
              <p className="font-mono text-xs font-semibold text-saffron-500 uppercase">Android · Chrome / Edge</p>
              <p className="text-xs leading-relaxed flex items-start gap-2">
                <Download className="w-4 h-4 shrink-0 mt-0.5 text-chakra-500" />
                <span>Tap the browser menu (<strong>⋮</strong>) or install icon in the address bar, then select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span>
              </p>
            </div>

            <div className={`p-3.5 rounded-card border space-y-1.5 ${isLight ? 'bg-paper-50 border-ink-900/10' : 'bg-night-950/70 border-white/10'}`}>
              <p className="font-mono text-xs font-semibold text-saffron-500 uppercase">iPhone / iPad · Safari</p>
              <p className="text-xs leading-relaxed flex items-start gap-2">
                <Share className="w-4 h-4 shrink-0 mt-0.5 text-chakra-500" />
                <span>Tap the <strong>Share</strong> button at the bottom of Safari, then tap <strong>Add to Home Screen</strong> <PlusSquare className="inline w-3.5 h-3.5" />.</span>
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
};
