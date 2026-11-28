import { Mic } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function VoiceOrb() {
  const { setVoiceAgentOpen, voiceStatus, isVoiceAgentOpen } = useAppStore();
  if (isVoiceAgentOpen) return null;

  return (
    <button
      onClick={() => setVoiceAgentOpen(true)}
      aria-label="Open Sarathi voice agent"
      className={`hidden sm:flex fixed bottom-20 right-5 z-40 w-13 h-13 p-3.5 rounded-full items-center justify-center shadow-xl
        border-2 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2
        ${voiceStatus !== 'idle'
          ? 'bg-saffron-500 border-saffron-600 scale-110'
          : 'bg-night-800 border-saffron-500/50 hover:border-saffron-500 hover:scale-105'}`}
      title="Sarathi — Voice Agent (Space)"
    >
      <Mic size={22} className={voiceStatus !== 'idle' ? 'text-white' : 'text-saffron-500'} />
      {voiceStatus === 'listening' && (
        <span className="absolute inset-0 rounded-full border-2 border-saffron-500 animate-ping opacity-50" />
      )}
    </button>
  );
}
