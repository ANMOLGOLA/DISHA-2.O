import { Mic, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function VoiceOrb() {
  const { setVoiceAgentOpen, voiceStatus, isVoiceAgentOpen } = useAppStore();
  if (isVoiceAgentOpen) return null;

  const isActive = voiceStatus !== 'idle';

  return (
    <button
      type="button"
      onClick={() => setVoiceAgentOpen(true)}
      aria-label="Open Sarathi AI Voice Co-Pilot"
      title="Sarathi AI — Voice Co-Pilot"
      className="group fixed bottom-24 sm:bottom-6 right-4 sm:right-6 z-40 flex items-center gap-2.5 pl-2.5 pr-3.5 py-2 rounded-full border border-saffron-500/45 bg-night-900/90 backdrop-blur-xl shadow-[0_12px_36px_rgba(255,153,51,0.28)] hover:border-saffron-500 hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500"
    >
      <span className="relative flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-saffron-500 via-amber-500 to-chakra-500 text-always-white shadow-inner">
        <span
          className={`absolute inset-0 rounded-full border border-saffron-500/70 ${
            isActive ? 'animate-ping' : 'group-hover:animate-ping'
          }`}
          style={{ animationDuration: '2s' }}
        />
        <Mic className="w-5 h-5 relative z-10" />
      </span>
      <span className="hidden sm:flex flex-col text-left pr-0.5">
        <span className="flex items-center gap-1 text-xs font-display font-bold text-always-white leading-none">
          <span>Sarathi AI</span>
          <Sparkles className="w-3 h-3 text-saffron-500" />
        </span>
        <span className="text-[10px] font-mono text-mist-300 leading-tight mt-0.5">
          {isActive ? voiceStatus.toUpperCase() : '5-Lang Voice'}
        </span>
      </span>
    </button>
  );
}
