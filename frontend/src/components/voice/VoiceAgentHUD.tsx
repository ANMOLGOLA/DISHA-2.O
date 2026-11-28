import { useEffect, useRef, useState, useCallback } from 'react';
import { X, Mic, Volume2, Radio, ShieldAlert, RotateCcw } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { apiClient } from '../../api/client';
import { AppLang, LANGUAGES, TRANSLATIONS } from '../../i18n/translations';
import { createSpeechRecognizer, speakText, stopSpeaking, SpeechRecognitionLike } from '../../utils/speech';

interface QuickPrompt {
  id: string;
  tag: string;
  labels: Record<AppLang, string>;
  replies: Record<AppLang, string>;
}

const QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 'route',
    tag: 'SAFE ROUTE',
    labels: {
      en: 'Is the road to Silchar safe right now?',
      hi: 'क्या सिलचर का रास्ता सुरक्षित है?',
      as: 'শিলচৰৰ ৰাস্তা এতিয়া নিৰাপদ নে?',
      bn: 'শিলচরের রাস্তা এখন নিরাপদ কি?',
      ne: 'सिलचरको सडक अहिले सुरक्षित छ?',
    },
    replies: {
      en: 'NH-6 has monsoon caution ahead. Keep 38 km/h and follow the verified safe Shillong bypass.',
      hi: 'NH-6 पर आगे बारिश और पहाड़ी सतर्कता है। कृपया 38 की स्पीड रखें और सुरक्षित बाईपास रास्ता लें।',
      as: 'NH-6 পথত আগত বৰষুণ আছে। ৩৮ কিমি/ঘণ্টা গতিত লাহে চলাওক আৰু নিৰাপদ বাইপাছ লওক।',
      bn: 'NH-6 রাস্তায় সামনে বৃষ্টি আছে। ৩৮ কিমি/ঘণ্টা গতিতে চালান এবং নিরাপদ বাইপাস নিন।',
      ne: 'NH-6 मा अगाडि वर्षा र सावधानी छ। ३८ किमी/घण्टामा चलाउनुहोस् र सुरक्षित बाइपास लिनुहोस्।',
    },
  },
  {
    id: 'weather',
    tag: 'WEATHER',
    labels: {
      en: 'How is the rain and fog ahead?',
      hi: 'आगे बारिश और कोहरा कैसा है?',
      as: 'আগত বৰষুণ আৰু কুঁৱলী কেনেকুৱা?',
      bn: 'সামনে বৃষ্টি ও কুয়াশা কেমন?',
      ne: 'अगाडि वर्षा र कुहिरो कस्तो छ?',
    },
    replies: {
      en: 'Rain and mist near Shillong hills. Turn on fog lamps and hold 35 km/h on hairpin curves.',
      hi: 'शिलॉन्ग पहाड़ी पर बारिश और कोहरा है। फॉग लाइट जलाएं और मोड़ पर 35 की स्पीड रखें।',
      as: 'শ্বিলং পাহাৰত বৰষুণ আৰু কুঁৱলী আছে। ফগ লাইট জ্বলাওক আৰু ৩৫ গতিত চলাওক।',
      bn: 'শিলং পাহাড়ে বৃষ্টি ও কুয়াশা আছে। ফগ লাইট জ্বালান এবং ৩৫ গতিতে চালান।',
      ne: 'शिलङ पहाडमा वर्षा र कुहिरो छ। फग लाइट बाल्नुहोस् र ३५ को गतिमा चलाउनुहोस्।',
    },
  },
  {
    id: 'layby',
    tag: 'FUEL & REST',
    labels: {
      en: 'Where is the nearest fuel & rest stop?',
      hi: 'नजदीकी पेट्रोल पंप और ढाबा कहाँ है?',
      as: 'ওচৰৰ পেট্ৰল পাম্প আৰু ধাবা ক’ত আছে?',
      bn: 'কাছের পেট্রল পাম্প ও ধাবা কোথায়?',
      ne: 'नजिकको पेट्रोल पम्प र विश्राम कहाँ छ?',
    },
    replies: {
      en: 'Nongpoh Highway Layby is 11 km ahead on flat safe ground with diesel, meals, and first aid.',
      hi: 'नोंगपोह हाईवे पड़ाव 11 किलोमीटर आगे समतल सुरक्षित जगह पर है। डीज़ल, खाना और दवाई उपलब्ध है।',
      as: 'নংপো হাইৱে বিৰতি স্থল ১১ কিমি আগত আছে। ডিজেল, আহাৰ আৰু চিকিৎসা উপলব্ধ।',
      bn: 'নংপো হাইওয়ে বিশ্রামস্থল ১১ কিমি সামনে। ডিজেল, খাবার ও প্রাথমিক চিকিৎসা খোলা আছে।',
      ne: 'नोंगपोह विश्रामस्थल ११ किमी अगाडि सुरक्षित स्थानमा छ। डिजेल र खाना उपलब्ध छ।',
    },
  },
  {
    id: 'sos',
    tag: 'EMERGENCY',
    labels: {
      en: 'How do I call highway emergency help?',
      hi: 'हाईवे पर इमरजेंसी मदद कैसे बुलाऊं?',
      as: 'হাইৱেত জৰুৰীকালীন সহায় কেনেকৈ পাম?',
      bn: 'হাইওয়েতে জরুরি সাহায্য কীভাবে পাব?',
      ne: 'हाईवेमा आपतकालीन मद्दत कसरी बोलाउने?',
    },
    replies: {
      en: 'Dial 112 for Emergency or 1033 for NHAI Highway Patrol. Your live GPS is shared with fleet admin.',
      hi: 'इमरजेंसी के लिए 112 या हाईवे मदद के लिए 1033 डायल करें। आपकी लाइव लोकेशन एडमिन के पास है।',
      as: 'জৰুৰীকালীন ১১২ বা হাইৱে সহায় ১০৩৩ ডায়েল কৰক। আপোনাৰ GPS এডমিনৰ লগত আছে।',
      bn: 'জরুরি ১১২ বা হাইওয়ে সাহায্য ১০৩৩ ডায়াল করুন। আপনার লাইভ GPS অ্যাডমিনের কাছে আছে।',
      ne: 'आपतकालीन ११२ वा हाईवे मद्दत १०३३ डायल गर्नुहोस्। तपाईंको GPS एडमिनसँग छ।',
    },
  },
];

const BAR_HEIGHTS = [30, 56, 82, 46, 94, 68, 86, 40, 98, 74, 58, 90, 44, 78, 92, 62, 50, 84, 42, 66];

function WaveformBars({ active, speaking }: { active: boolean; speaking: boolean }) {
  return (
    <div className="flex items-center gap-1.5 h-14" aria-hidden="true">
      {BAR_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className={`w-1.5 rounded-full transition-all duration-300 ${
            speaking ? 'bg-risk-low' : 'bg-saffron-500'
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
  const { isVoiceAgentOpen, voiceStatus, setVoiceAgentOpen, setVoiceStatus, lang, setLang } = useAppStore();
  const t = TRANSLATIONS[lang];

  const [activePrompt, setActivePrompt] = useState<QuickPrompt>(QUICK_PROMPTS[0]);
  const [replyText, setReplyText] = useState<string>(QUICK_PROMPTS[0].replies[lang]);
  const [replyTag, setReplyTag] = useState<string>(QUICK_PROMPTS[0].tag);
  const [transcript, setTranscript] = useState<string>('');
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setReplyText(activePrompt.replies[lang]);
    setReplyTag(activePrompt.tag);
  }, [lang, activePrompt]);

  const stopAllAudio = useCallback(() => {
    stopSpeaking();
    if (recognizerRef.current) {
      try {
        recognizerRef.current.stop();
      } catch {
        // ignore
      }
      recognizerRef.current = null;
    }
    setVoiceStatus('idle');
  }, [setVoiceStatus]);

  useEffect(() => {
    if (!isVoiceAgentOpen) {
      stopAllAudio();
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        stopAllAudio();
        setVoiceAgentOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isVoiceAgentOpen, setVoiceAgentOpen, stopAllAudio]);

  const respondAndSpeak = useCallback(
    async (spokenQuery: string, fallbackReply: string, fallbackTag: string) => {
      setTranscript(spokenQuery);
      setVoiceStatus('speaking');

      // Query live backend /voice/ask (supports en/hi directly; regional languages use localized curated response)
      let finalReply = fallbackReply;
      let finalTag = fallbackTag;
      if (lang === 'en' || lang === 'hi') {
        const res = await apiClient.askVoice({ prompt: spokenQuery, lang });
        if (res) {
          finalReply = res.reply;
          finalTag = res.tag;
        }
      }

      setReplyTag(finalTag);
      setReplyText(finalReply);

      speakText(finalReply, lang, {
        onStart: () => setVoiceStatus('speaking'),
        onEnd: () => setVoiceStatus('idle'),
      });
    },
    [lang, setVoiceStatus]
  );

  const handleMicToggle = () => {
    if (voiceStatus !== 'idle') {
      stopAllAudio();
      return;
    }

    const rec = createSpeechRecognizer(lang);
    if (!rec) {
      // Fallback when browser doesn't expose Web SpeechRecognition
      respondAndSpeak(activePrompt.labels[lang], activePrompt.replies[lang], activePrompt.tag);
      return;
    }

    recognizerRef.current = rec;
    setVoiceStatus('listening');
    setTranscript('');

    rec.onresult = (ev) => {
      const heard = ev.results?.[0]?.[0]?.transcript || activePrompt.labels[lang];
      respondAndSpeak(heard, activePrompt.replies[lang], 'SARATHI LIVE');
    };
    rec.onerror = () => {
      respondAndSpeak(activePrompt.labels[lang], activePrompt.replies[lang], activePrompt.tag);
    };
    rec.onend = () => {
      recognizerRef.current = null;
    };

    try {
      rec.start();
    } catch {
      respondAndSpeak(activePrompt.labels[lang], activePrompt.replies[lang], activePrompt.tag);
    }
  };

  const handleQuickPrompt = (prompt: QuickPrompt) => {
    setActivePrompt(prompt);
    respondAndSpeak(prompt.labels[lang], prompt.replies[lang], prompt.tag);
  };

  if (!isVoiceAgentOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-4 py-16 overflow-y-auto"
      style={{ background: 'rgba(7,13,31,0.97)', backdropFilter: 'blur(16px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sarathi Voice Co-Pilot"
    >
      {/* Top Bar with 5-Language Pills */}
      <div className="absolute top-0 left-0 right-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-8 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Radio className="w-4 h-4 text-saffron-500 animate-pulse" />
          <span className="font-display font-bold text-lg text-always-white">DISHA</span>
          <span className="font-devanagari text-saffron-500 text-base">सारथी</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLang(l.code)}
              className={`px-2.5 py-1 rounded-pill text-xs font-bold transition-colors ${
                lang === l.code
                  ? 'bg-saffron-500 text-always-white'
                  : 'bg-white/10 text-always-white/80 hover:bg-white/20'
              }`}
            >
              {l.native}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              setVoiceAgentOpen(false);
            }}
            className="ml-1 w-9 h-9 flex items-center justify-center rounded-full border border-white/15 hover:bg-white/10 text-always-white"
            aria-label="Close voice assistant"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Central Live Mic Orb */}
      <div className="relative flex items-center justify-center mb-6 mt-6">
        {voiceStatus !== 'idle' && (
          <>
            <div className="absolute w-44 h-44 rounded-full border border-saffron-500/30 animate-ping" style={{ animationDuration: '1.6s' }} />
            <div className="absolute w-56 h-56 rounded-full border border-risk-low/20 animate-ping" style={{ animationDuration: '2.2s' }} />
          </>
        )}

        <button
          type="button"
          onClick={handleMicToggle}
          className={`w-32 h-32 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all duration-300 ${
            voiceStatus === 'idle'
              ? 'bg-night-800 border-2 border-saffron-500/60 hover:border-saffron-500'
              : voiceStatus === 'listening'
                ? 'bg-saffron-500/25 border-2 border-saffron-500 scale-105'
                : 'bg-risk-low/25 border-2 border-risk-low scale-105'
          }`}
          aria-label="Toggle microphone"
        >
          {voiceStatus === 'speaking' ? (
            <Volume2 size={40} className="text-always-white animate-pulse" />
          ) : (
            <Mic size={40} className={`text-saffron-500 ${voiceStatus === 'listening' ? 'animate-pulse' : ''}`} />
          )}
          <span className="font-mono text-[10px] uppercase tracking-widest text-always-white/80">
            {voiceStatus}
          </span>
        </button>
      </div>

      <p className="font-mono text-xs text-always-white/80 mb-4 tracking-wider uppercase text-center">
        {voiceStatus === 'idle' && t.voiceIdleHint}
        {voiceStatus === 'listening' && (transcript ? `"${transcript}"` : t.voiceListening)}
        {voiceStatus === 'speaking' && t.voiceSpeaking}
      </p>

      <WaveformBars active={voiceStatus !== 'idle'} speaking={voiceStatus === 'speaking'} />

      {/* Spoken Answer Card with Replay Button */}
      <div className="mt-5 w-full max-w-xl px-5 py-4 rounded-[18px] border border-white/15 bg-white/5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-saffron-500">
            <ShieldAlert className="w-3.5 h-3.5" />
            {replyTag}
          </span>
          <button
            type="button"
            onClick={() =>
              speakText(replyText, lang, {
                onStart: () => setVoiceStatus('speaking'),
                onEnd: () => setVoiceStatus('idle'),
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-mono text-always-white/80 hover:text-saffron-500"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t.voiceReplay}</span>
          </button>
        </div>
        <p className="text-sm sm:text-base text-always-white leading-relaxed">{replyText}</p>
      </div>

      {/* 4 Big Localized Driver Prompt Buttons */}
      <div className="mt-5 w-full max-w-2xl">
        <p className="font-mono text-[11px] uppercase tracking-wider text-always-white/55 mb-2.5 text-center">
          {t.voiceQuickPrompts}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {QUICK_PROMPTS.map((item) => {
            const selected = item.id === activePrompt.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleQuickPrompt(item)}
                className={`text-left px-4 py-3.5 rounded-card border text-sm font-medium transition-colors ${
                  selected
                    ? 'border-saffron-500 bg-saffron-500/20 text-always-white'
                    : 'border-white/12 bg-white/5 hover:bg-white/10 text-always-white/90'
                }`}
              >
                “{item.labels[lang]}”
              </button>
            );
          })}
        </div>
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
