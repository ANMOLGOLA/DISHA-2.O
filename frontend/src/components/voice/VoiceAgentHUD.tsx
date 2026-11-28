import { useEffect, useRef, useState } from 'react';
import { X, Mic, Volume2, Globe, Radio, ShieldAlert } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { apiClient } from '../../api/client';

interface VoiceCommand {
  id: string;
  labelEn: string;
  labelHi: string;
  replyEn: string;
  replyHi: string;
  tag: string;
}

const VOICE_COMMANDS: VoiceCommand[] = [
  {
    id: 'route',
    labelEn: 'Is NH-06 to Silchar safe right now?',
    labelHi: 'क्या सिलचर का NH-06 रास्ता सुरक्षित है?',
    replyEn: 'NH-06 is blocked at Jowai Km 142 due to slope mudflow. Switching you to NH-306 Northern Bypass — +14 min, zero landslide exposure.',
    replyHi: 'जोवाई किमी 142 पर भूस्खलन के कारण NH-06 बंद है। आपको NH-306 उत्तरी बाईपास पर मोड़ा जा रहा है — केवल 14 मिनट अतिरिक्त।',
    tag: 'REROUTE ADVISORY',
  },
  {
    id: 'weather',
    labelEn: 'Check rain & visibility ahead',
    labelHi: 'आगे बारिश और कोहरे की स्थिति बताओ',
    replyEn: 'Heavy rain at 48 mm/h over Shillong–Sohra ridge for the next 90 minutes. Visibility 45 m — hold 35 km/h with fog lamps on.',
    replyHi: 'शिलॉन्ग-सोहरा पहाड़ी पर अगले 90 मिनट भारी बारिश (48 मिमी/घंटा) और कोहरा है। कृपया गति 35 किमी/घंटा रखें।',
    tag: 'WEATHER & VISIBILITY',
  },
  {
    id: 'layby',
    labelEn: 'Nearest safe halt & diesel stop',
    labelHi: 'नजदीकी सुरक्षित पड़ाव कहाँ है?',
    replyEn: 'Nongpoh Highway Layby is 11.4 km ahead on stable flat ground. Fuel, hot meals, and medical aid station confirmed open.',
    replyHi: 'नोंगपोह हाईवे पड़ाव 11.4 किमी आगे समतल सुरक्षित भूमि पर है। ईंधन और चिकित्सा सुविधा उपलब्ध है।',
    tag: 'SAFE SHELTER',
  },
  {
    id: 'eta',
    labelEn: 'Update my arrival ETA',
    labelHi: 'पहुंचने का समय बताओ',
    replyEn: 'Revised safe ETA to Silchar Civil Hospital is 4 hours 29 minutes. Dispatcher has been notified automatically.',
    replyHi: 'सिलचर सिविल अस्पताल पहुंचने का सुरक्षित समय 4 घंटे 29 मिनट है। डिस्पैचर को सूचना भेज दी गई है।',
    tag: 'DISPATCH SYNC',
  },
];

const BAR_HEIGHTS = [32, 54, 78, 46, 92, 66, 84, 38, 96, 72, 58, 88, 44, 76, 94, 62, 50, 82, 42, 68];

function WaveformBars({ active, speaking }: { active: boolean; speaking: boolean }) {
  return (
    <div className="flex items-center gap-1.5 h-14" aria-hidden="true">
      {BAR_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className={`w-1.5 rounded-full transition-all duration-300 ${
            speaking ? 'bg-chakra-500' : 'bg-saffron-500'
          }`}
          style={{
            height: active ? `${h}%` : '18%',
            opacity: active ? 0.95 : 0.35,
            animation: active
              ? `sarathiBarPulse ${0.42 + (i % 5) * 0.11}s ease-in-out infinite alternate`
              : 'none',
            animationDelay: `${i * 0.04}s`,
          }}
        />
      ))}
    </div>
  );
}

export function VoiceAgentHUD() {
  const { isVoiceAgentOpen, voiceStatus, setVoiceAgentOpen, setVoiceStatus } = useAppStore();
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [activeCmd, setActiveCmd] = useState<VoiceCommand>(VOICE_COMMANDS[0]);
  const [liveReply, setLiveReply] = useState<{ tag: string; reply: string } | null>(null);
  const [transcript, setTranscript] = useState<string>('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isVoiceAgentOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.code === 'Space' && !isInput) {
        e.preventDefault();
        if (voiceStatus === 'idle') {
          setVoiceStatus('listening');
        } else {
          setVoiceStatus('idle');
        }
      }
      if (e.code === 'Escape') {
        setVoiceAgentOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isVoiceAgentOpen, voiceStatus, setVoiceAgentOpen, setVoiceStatus]);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    if (voiceStatus === 'listening') {
      setTranscript(lang === 'en' ? activeCmd.labelEn : activeCmd.labelHi);
      timerRef.current = setTimeout(() => {
        setVoiceStatus('speaking');
      }, 1500);
    } else if (voiceStatus === 'speaking') {
      timerRef.current = setTimeout(() => {
        setVoiceStatus('idle');
      }, 5500);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [voiceStatus, activeCmd, lang, setVoiceStatus]);

  if (!isVoiceAgentOpen) return null;

  const triggerCommand = async (cmd: VoiceCommand) => {
    setActiveCmd(cmd);
    const spoken = lang === 'en' ? cmd.labelEn : cmd.labelHi;
    setTranscript(spoken);
    setVoiceStatus('listening');
    const backendRes = await apiClient.askVoice({ prompt: spoken, lang });
    if (backendRes) {
      setLiveReply({ tag: backendRes.tag, reply: backendRes.reply });
    } else {
      setLiveReply(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-4 py-16 overflow-y-auto"
      style={{ background: 'rgba(7,13,31,0.96)', backdropFilter: 'blur(14px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sarathi Hands-Free Voice Agent"
    >
      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-5 sm:px-8 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-xl text-always-white tracking-tight">DISHA</span>
          <span className="font-devanagari text-saffron-500 text-lg">सारथी</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-pill bg-chakra-500/20 text-always-white border border-chakra-500/40">
            <Radio className="w-3 h-3 text-saffron-500 animate-pulse" />
            HANDS-FREE CO-PILOT · UI PREVIEW
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill border border-white/15 bg-white/5 hover:bg-white/10 text-always-white text-xs font-mono transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-saffron-500" />
            <span>{lang === 'en' ? 'English · हिंदी' : 'हिंदी · English'}</span>
          </button>

          <button
            type="button"
            onClick={() => setVoiceAgentOpen(false)}
            className="w-9 h-9 flex items-center justify-center rounded-full border border-white/15 hover:bg-white/10 text-always-white transition-colors"
            aria-label="Close voice agent"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Central Interactive Orb */}
      <div className="relative flex items-center justify-center mb-7 mt-4">
        {voiceStatus !== 'idle' && (
          <>
            <div
              className="absolute w-48 h-48 rounded-full border border-saffron-500/25 animate-ping"
              style={{ animationDuration: '1.8s' }}
            />
            <div
              className="absolute w-56 h-56 rounded-full border border-chakra-500/20 animate-ping"
              style={{ animationDuration: '2.4s', animationDelay: '0.4s' }}
            />
          </>
        )}

        <button
          type="button"
          onClick={() => setVoiceStatus(voiceStatus === 'idle' ? 'listening' : 'idle')}
          className={`w-32 h-32 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-saffron-500/50 ${
            voiceStatus === 'idle'
              ? 'bg-night-800 border-2 border-saffron-500/50 hover:border-saffron-500'
              : voiceStatus === 'listening'
                ? 'bg-saffron-500/20 border-2 border-saffron-500 scale-105'
                : 'bg-chakra-500/25 border-2 border-chakra-500 scale-105'
          }`}
          aria-label={voiceStatus === 'idle' ? 'Start listening' : 'Stop voice agent'}
        >
          {voiceStatus === 'speaking' ? (
            <Volume2 size={38} className="text-always-white" />
          ) : (
            <Mic size={38} className={`text-saffron-500 ${voiceStatus === 'listening' ? 'animate-pulse' : ''}`} />
          )}
          <span className="font-mono text-[10px] uppercase tracking-widest text-always-white/80">
            {voiceStatus}
          </span>
        </button>
      </div>

      {/* Status Subtitle */}
      <p className="font-mono text-xs text-always-white/75 mb-5 tracking-widest uppercase text-center">
        {voiceStatus === 'idle' && (lang === 'en' ? 'Tap mic, press Space, or choose a driver prompt below' : 'माइक दबाएं या नीचे ड्राइवर कमांड चुनें')}
        {voiceStatus === 'listening' && (lang === 'en' ? `Hearing: "${transcript}"` : `सुन रहा हूँ: "${transcript}"`)}
        {voiceStatus === 'speaking' && (lang === 'en' ? 'Sarathi Driver Guidance Active' : 'सारथी मार्गदर्शक बोल रहा है')}
      </p>

      {/* Deterministic Waveform */}
      <WaveformBars active={voiceStatus !== 'idle'} speaking={voiceStatus === 'speaking'} />

      {/* Spoken Response Card */}
      <div className="mt-6 w-full max-w-xl px-5 py-4 rounded-panel border border-white/15 bg-white/5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-saffron-500">
            <ShieldAlert className="w-3.5 h-3.5" />
            {liveReply?.tag ?? activeCmd.tag}
          </span>
          <span className="font-mono text-[10px] text-always-white/50">
            {liveReply ? 'SARATHI LIVE API' : 'NH-06 · SARATHI v1'}
          </span>
        </div>
        <p className="font-sans text-sm sm:text-base text-always-white leading-relaxed">
          {liveReply?.reply ?? (lang === 'en' ? activeCmd.replyEn : activeCmd.replyHi)}
        </p>
      </div>

      {/* Quick Driver Prompt Chips */}
      <div className="mt-6 w-full max-w-2xl">
        <p className="font-mono text-[11px] uppercase tracking-wider text-always-white/50 mb-2.5 text-center">
          Quick driver voice prompts
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {VOICE_COMMANDS.map((cmd) => {
            const isSelected = cmd.id === activeCmd.id;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => triggerCommand(cmd)}
                className={`text-left px-4 py-3 rounded-card border text-xs sm:text-sm font-sans transition-colors ${
                  isSelected
                    ? 'border-saffron-500 bg-saffron-500/15 text-always-white'
                    : 'border-white/10 bg-white/5 hover:bg-white/10 text-always-white/85'
                }`}
              >
                &ldquo;{lang === 'en' ? cmd.labelEn : cmd.labelHi}&rdquo;
              </button>
            );
          })}
        </div>
      </div>

      {/* Shortcut Hint */}
      <div className="mt-6 flex gap-6 text-xs text-always-white/50 font-mono">
        <span><kbd className="px-1.5 py-0.5 rounded bg-white/10">Space</kbd> toggle mic</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-white/10">Esc</kbd> close</span>
      </div>

      <style>{`
        @keyframes sarathiBarPulse {
          from { transform: scaleY(0.32); }
          to   { transform: scaleY(1); }
        }
      `}</style>
    </div>
  );
}
