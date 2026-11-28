import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  RotateCcw,
  Sparkles,
  Gauge,
  CloudRain,
  ShieldCheck,
  AlertTriangle,
  Navigation,
  PhoneCall,
  Trash2,
  Waves,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { apiClient } from '../../api/client';
import { AppLang, LANGUAGES, TRANSLATIONS } from '../../i18n/translations';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  startMicLevelMonitor,
  stopSpeaking,
  SpeechRecognitionLike,
} from '../../utils/speech';

interface VoiceAction {
  type: 'navigate' | 'plan_trip' | 'sos';
  label: string;
  target: string;
  origin?: string | null;
  destination?: string | null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'sarathi';
  text: string;
  tag?: string;
  speedKmh?: number;
  rainMm?: number;
  action?: VoiceAction | null;
  time: string;
}

interface QuickChip {
  id: string;
  labels: Record<AppLang, string>;
  queries: Record<AppLang, string>;
}

const QUICK_CHIPS: QuickChip[] = [
  {
    id: 'route',
    labels: {
      en: 'NH-6 Status',
      hi: 'NH-6 स्थिति',
      as: 'NH-6 অৱস্থা',
      bn: 'NH-6 অবস্থা',
      ne: 'NH-6 अवस्था',
    },
    queries: {
      en: 'Is NH-6 from Guwahati to Silchar safe right now?',
      hi: 'क्या गुवाहाटी से सिलचर NH-6 रास्ता सुरक्षित है?',
      as: 'গুৱাহাটীৰ পৰা শিলচৰ NH-6 এতিয়া নিৰাপদ নে?',
      bn: 'গুয়াহাটি থেকে শিলচর NH-6 এখন নিরাপদ কি?',
      ne: 'गुवाहाटी देखि सिलचर NH-6 अहिले सुरक्षित छ?',
    },
  },
  {
    id: 'weather',
    labels: {
      en: 'Rain & Fog',
      hi: 'बारिश व कोहरा',
      as: 'বৰষুণ ও কুঁৱলী',
      bn: 'বৃষ্টি ও কুয়াশা',
      ne: 'वर्षा र कुहिरो',
    },
    queries: {
      en: 'How is the rain and fog ahead on Shillong ridge?',
      hi: 'शिलॉन्ग पहाड़ी पर आगे बारिश और कोहरा कैसा है?',
      as: 'শ্বিলং পাহাৰত বৰষুণ আৰু কুঁৱলী কেনেকুৱা?',
      bn: 'শিলং পাহাড়ে বৃষ্টি ও কুয়াশা কেমন?',
      ne: 'शिलङ पहाडमा वर्षा र कुहिरो कस्तो छ?',
    },
  },
  {
    id: 'trip',
    labels: {
      en: 'Plan Guwahati → Shillong',
      hi: 'गुवाहाटी → शिलॉन्ग रूट',
      as: 'গুৱাহাটী → শ্বিলং পথ',
      bn: 'গুয়াহাটি → শিলং রুট',
      ne: 'गुवाहाटी → शिलङ मार्ग',
    },
    queries: {
      en: 'Plan safest route from Guwahati to Shillong',
      hi: 'गुवाहाटी से शिलॉन्ग सबसे सुरक्षित रूट दिखाओ',
      as: 'গুৱাহাটীৰ পৰা শ্বিলং নিৰাপদ পথ দেখুৱাওক',
      bn: 'গুয়াহাটি থেকে শিলং নিরাপদ রুট দেখাও',
      ne: 'गुवाहाटी देखि शिलङ सुरक्षित मार्ग देखाउनुहोस्',
    },
  },
  {
    id: 'layby',
    labels: {
      en: 'Fuel & Rest Stop',
      hi: 'पेट्रोल व ढाबा',
      as: 'পেট্ৰল ও ধাবা',
      bn: 'পেট্রল ও ধাবা',
      ne: 'पेट्रोल र विश्राम',
    },
    queries: {
      en: 'Where is the nearest diesel fuel and rest layby?',
      hi: 'नजदीकी पेट्रोल पंप और सुरक्षित पड़ाव कहाँ है?',
      as: 'ওচৰৰ পেট্ৰল পাম্প আৰু নিৰাপদ বিৰতি স্থল ক’ত?',
      bn: 'কাছের পেট্রল পাম্প ও নিরাপদ বিশ্রামস্থল কোথায়?',
      ne: 'नजिकको पेट्रोल पम्प र सुरक्षित विश्राम कहाँ छ?',
    },
  },
  {
    id: 'sos',
    labels: {
      en: 'SOS 112 Help',
      hi: 'आपातकाल 112',
      as: 'জৰুৰী ১১২',
      bn: 'জরুরি ১১২',
      ne: 'आपतकाल ११२',
    },
    queries: {
      en: 'I need highway emergency SOS help',
      hi: 'मुझे हाईवे पर इमरजेंसी मदद चाहिए',
      as: 'মোক হাইৱেত জৰুৰীকালীন সহায় লাগে',
      bn: 'আমার হাইওয়েতে জরুরি সাহায্য দরকার',
      ne: 'मलाई हाईवेमा आपतकालीन मद्दत चाहियो',
    },
  },
];

const GREETINGS: Record<AppLang, string> = {
  en: 'Namaste! I am Sarathi, your live NH-6 highway co-pilot. Tap the orb or speak to check road safety, weather, fuel stops, or plan a route.',
  hi: 'नमस्ते! मैं सारथी हूँ — आपका लाइव NH-6 मार्गदर्शक। बोलने के लिए बीच वाला गोला दबाएं या नीचे कोई सवाल पूछें।',
  as: 'নমস্কাৰ! মই সাৰথি — আপোনাৰ লাইভ NH-6 সহায়ক। কথা ক’বলৈ মাজৰ অৰ্বটো টিপক বা তলত সোধক।',
  bn: 'নমস্কার! আমি সারথি — আপনার লাইভ NH-6 সহায়ক। কথা বলতে মাঝের অর্ব চাপুন অথবা নিচে প্রশ্ন করুন।',
  ne: 'नमस्ते! म सारथी हुँ — तपाईंको लाइभ NH-6 सहचालक। बोल्नको लागि बीचको गोला थिच्नुहोस् वा तल सोध्नुहोस्।',
};

const INPUT_PLACEHOLDERS: Record<AppLang, string> = {
  en: 'Speak or type: e.g. "Plan Guwahati to Shillong" or "Rain ahead?"',
  hi: 'बोलें या लिखें: जैसे "गुवाहाटी से शिलॉन्ग रूट" या "आगे बारिश?"',
  as: 'কওক বা লিখক: যেনে "গুৱাহাটীৰ পৰা শ্বিলং পথ" বা "বৰষুণ?"',
  bn: 'বলুন বা লিখুন: যেমন "গুয়াহাটি থেকে শিলং" বা "সামনে বৃষ্টি?"',
  ne: 'बोल्नुहोस् वा लेख्नुहोस्: जस्तै "गुवाहाटी देखि शिलङ" वा "वर्षा?"',
};

function buildOfflineReply(
  query: string,
  lang: AppLang
): {
  tag: string;
  reply: string;
  speedKmh: number;
  rainMm: number;
  action: VoiceAction | null;
} {
  const q = query.toLowerCase();

  if (/(sos|emergency|112|1033|police|help|इमरजेंसी|मदद|জৰুৰী|জরুরি|आपत)/.test(q)) {
    const replies: Record<AppLang, string> = {
      en: 'Dial 112 for National Emergency or 1033 for NHAI Highway Patrol. Tap the emergency button below to place the call right now.',
      hi: 'आपातकाल के लिए 112 या हाईवे मदद 1033 पर कॉल करें। तुरंत कॉल करने के लिए नीचे बटन दबाएं।',
      as: 'জৰুৰীকালীন ১১২ বা হাইৱে সহায় ১০৩৩ ত কল কৰক। তলৰ বুটাম টিপক।',
      bn: 'জরুরি ১১২ বা হাইওয়ে হেল্পলাইন ১০৩৩-এ কল করুন। নিচের বাটন চাপুন।',
      ne: 'आपतकालीन ११२ वा हाईवे मद्दत १०३३ मा कल गर्नुहोस्। तलको बटन थिच्नुहोस्।',
    };
    return {
      tag: 'EMERGENCY SOS',
      reply: replies[lang],
      speedKmh: 0,
      rainMm: 14.2,
      action: { type: 'sos', label: 'Call 112 Emergency', target: 'tel:112' },
    };
  }

  if (/(rain|weather|fog|storm|बारिश|मौसम|कोहरा|বৰষুণ|বৃষ্টি|वर्षा|कुहिरो)/.test(q)) {
    const replies: Record<AppLang, string> = {
      en: 'Monsoon showers and hill mist detected near Umiam–Shillong (14.2 mm/h). Keep fog lamps ON and hold 35 km/h on hairpin bends.',
      hi: 'उमियम–शिलॉन्ग पहाड़ी पर बारिश और कोहरा है (14.2 मिमी/घंटा)। फॉग लाइट जलाएं और मोड़ पर 35 किमी/घंटा रखें।',
      as: 'উমিয়াম–শ্বিলং পাহাৰত বৰষুণ আৰু কুঁৱলী আছে (১৪.২ মিমি/ঘণ্টা)। ফগ লাইট জ্বলাওক আৰু ৩৫ গতিত চলাওক।',
      bn: 'উমিয়াম–শিলং পাহাড়ে বৃষ্টি ও কুয়াশা আছে (১৪.২ মিমি/ঘণ্টা)। ফগ লাইট জ্বালান এবং ৩৫ গতিতে চালান।',
      ne: 'उमियम–शिलङ पहाडमा वर्षा र कुहिरो छ (१४.२ मिमी/घण्टा)। फग लाइट बाल्नुहोस् र ३५ गतिमा चलाउनुहोस्।',
    };
    return { tag: 'LIVE WEATHER', reply: replies[lang], speedKmh: 35, rainMm: 14.2, action: null };
  }

  if (/(stop|halt|diesel|fuel|petrol|dhaba|layby|rest|पड़ाव|पेट्रोल|ढाबा|ধাবা|পেট্ৰল|পেট্রল|विश्राम)/.test(q)) {
    const replies: Record<AppLang, string> = {
      en: 'Nongpoh Highway Layby is 11 km ahead on stable flat ground — diesel pump, hot meals, parking, and first aid are open.',
      hi: 'नोंगपोह हाईवे पड़ाव 11 किमी आगे सुरक्षित समतल जगह पर है। डीज़ल, गरम खाना और दवाई उपलब्ध है।',
      as: 'নংপো হাইৱে বিৰতি স্থল ১১ কিমি আগত আছে। ডিজেল, আহাৰ আৰু চিকিৎসা উপলব্ধ।',
      bn: 'নংপো হাইওয়ে বিশ্রামস্থল ১১ কিমি সামনে। ডিজেল, খাবার ও প্রাথমিক চিকিৎসা খোলা আছে।',
      ne: 'नोंगपोह विश्रामस्थल ११ किमी अगाडि सुरक्षित स्थानमा छ। डिजेल र खाना उपलब्ध छ।',
    };
    return { tag: 'SAFE LAYBY', reply: replies[lang], speedKmh: 40, rainMm: 8.5, action: null };
  }

  if (/(shillong|शिलॉन्ग|শ্বিলং|শিলং|शिलङ)/.test(q)) {
    const replies: Record<AppLang, string> = {
      en: 'Safest route Guwahati → Shillong via NH-6 (99 km, ~2h 45m). Wet tarmac near Umiam — hold 38 km/h. Tap below to open on Live Map.',
      hi: 'गुवाहाटी से शिलॉन्ग का सबसे सुरक्षित मार्ग NH-6 है (99 किमी, ~2 घंटे 45 मिनट)। सुरक्षित गति 38 किमी/घंटा रखें। नीचे लाइव नक्शा खोलें।',
      as: 'গুৱাহাটীৰ পৰা শ্বিলং নিৰাপদ পথ NH-6 (৯৯ কিমি, ~২ ঘণ্টা ৪৫ মিনিট)। গতি ৩৮ কিমি/ঘণ্টা ৰাখক।',
      bn: 'গুয়াহাটি থেকে শিলং নিরাপদ রুট NH-6 (৯৯ কিমি, ~২ ঘণ্টা ৪৫ মিনিট)। গতি ৩৮ কিমি/ঘণ্টা রাখুন।',
      ne: 'गुवाहाटी देखि शिलङ सुरक्षित मार्ग NH-6 (९९ किमी, ~२ घण्टा ४५ मिनेट)। गति ३८ किमी/घण्टा राख्नुहोस्।',
    };
    return {
      tag: 'LIVE ROUTE READY',
      reply: replies[lang],
      speedKmh: 38,
      rainMm: 12.0,
      action: {
        type: 'plan_trip',
        label: 'Open Map: Guwahati → Shillong',
        target: '/console?origin=guwahati&destination=shillong&mode=safest&trip=1',
        origin: 'guwahati',
        destination: 'shillong',
      },
    };
  }

  const replies: Record<AppLang, string> = {
    en: 'NH-6 corridor is live and monitored across 220 hill subsegments. Safest route Guwahati → Silchar is open (~5h 40m). Hold 38–42 km/h on wet bends.',
    hi: 'NH-6 कॉरिडोर लाइव है। गुवाहाटी से सिलचर का सुरक्षित मार्ग खुला है (~5 घंटे 40 मिनट)। गीली सड़क पर गति 38–42 किमी/घंटा रखें।',
    as: 'NH-6 পথ লাইভ আছে। গুৱাহাটীৰ পৰা শিলচৰ নিৰাপদ পথ খোলা আছে (~৫ ঘণ্টা ৪০ মিনিট)। গতি ৩৮–৪২ কিমি/ঘণ্টা ৰাখক।',
    bn: 'NH-6 করিডোর লাইভ আছে। গুয়াহাটি থেকে শিলচর নিরাপদ রুট খোলা আছে (~৫ ঘণ্টা ৪০ মিনিট)। গতি ৩৮–৪২ কিমি/ঘণ্টা রাখুন।',
    ne: 'NH-6 मार्ग लाइभ छ। गुवाहाटी देखि सिलचर सुरक्षित मार्ग खुला छ (~५ घण्टा ४० मिनेट)। गति ३८–४२ किमी/घण्टा राख्नुहोस्।',
  };
  return {
    tag: 'CORRIDOR LIVE',
    reply: replies[lang],
    speedKmh: 40,
    rainMm: 9.4,
    action: { type: 'navigate', label: 'Open Live NH-6 Map', target: '/console' },
  };
}

const RADIAL_BARS = Array.from({ length: 28 }, (_, i) => i);

export function VoiceAgentHUD() {
  const navigate = useNavigate();
  const {
    isVoiceAgentOpen,
    voiceStatus,
    setVoiceAgentOpen,
    setVoiceStatus,
    lang,
    setLang,
    configureTrip,
  } = useAppStore();

  const t = TRANSLATIONS[lang];

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'sarathi',
      text: GREETINGS[lang],
      tag: 'SARATHI READY',
      speedKmh: 40,
      rainMm: 9.4,
      time: 'NOW',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [liveSpeed, setLiveSpeed] = useState(40);
  const [liveRain, setLiveRain] = useState(9.4);
  const [rerouteActive, setRerouteActive] = useState(false);

  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const stopMonitorRef = useRef<(() => void) | null>(null);
  const finalTranscriptRef = useRef<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Sync welcome greeting when user switches language and no custom messages yet
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ ...prev[0], text: GREETINGS[lang] }]
        : prev
    );
  }, [lang]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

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
    if (stopMonitorRef.current) {
      stopMonitorRef.current();
      stopMonitorRef.current = null;
    }
    setMicLevel(0);
    setInterimText('');
    setIsThinking(false);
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

  const detectVoiceLanguageSwitch = (text: string): AppLang | null => {
    const q = text.toLowerCase();
    if (/(switch to hindi|speak hindi|hindi mein|हिन्दी में|हिंदी में)/.test(q)) return 'hi';
    if (/(switch to assamese|speak assamese|অসমীয়া)/.test(q)) return 'as';
    if (/(switch to bengali|speak bengali|bangla|বাংলা)/.test(q)) return 'bn';
    if (/(switch to nepali|speak nepali|नेपाली)/.test(q)) return 'ne';
    if (/(switch to english|speak english)/.test(q)) return 'en';
    return null;
  };

  const askSarathi = useCallback(
    async (rawQuery: string) => {
      const cleaned = rawQuery.trim();
      if (!cleaned) return;

      setMicError(null);
      setInterimText('');
      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleaned,
        time: nowTime,
      };
      setMessages((prev) => [...prev, userMsg]);

      // Allow hands-free voice language switch
      const switchedLang = detectVoiceLanguageSwitch(cleaned);
      const effectiveLang = switchedLang ?? lang;
      if (switchedLang && switchedLang !== lang) {
        setLang(switchedLang);
      }

      const recentHistory = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      setIsThinking(true);
      setVoiceStatus('speaking');

      const liveRes = await apiClient.askVoice({
        prompt: cleaned,
        lang: effectiveLang,
        history: recentHistory,
      });

      const resolved = liveRes
        ? {
            tag: liveRes.tag,
            reply: liveRes.reply,
            speedKmh: liveRes.recommended_speed_kmh,
            rainMm: liveRes.rain_mm ?? 9.4,
            reroute: Boolean(liveRes.reroute_active),
            action: liveRes.action ?? null,
          }
        : {
            ...buildOfflineReply(cleaned, effectiveLang),
            reroute: false,
          };

      setIsThinking(false);
      setLiveSpeed(resolved.speedKmh);
      setLiveRain(resolved.rainMm);
      setRerouteActive(resolved.reroute);

      const botMsg: ChatMessage = {
        id: `s-${Date.now()}`,
        role: 'sarathi',
        text: resolved.reply,
        tag: resolved.tag,
        speedKmh: resolved.speedKmh,
        rainMm: resolved.rainMm,
        action: resolved.action,
        time: nowTime,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (voiceMuted) {
        setVoiceStatus('idle');
      } else {
        speakText(resolved.reply, effectiveLang, {
          onStart: () => setVoiceStatus('speaking'),
          onEnd: () => setVoiceStatus('idle'),
        });
      }
    },
    [lang, messages, setLang, setVoiceStatus, voiceMuted]
  );

  const handleMicToggle = async () => {
    setMicError(null);

    if (voiceStatus === 'listening') {
      // Finish listening and submit whatever interim text was captured
      const captured = finalTranscriptRef.current || interimText;
      stopAllAudio();
      if (captured.trim()) {
        askSarathi(captured);
      }
      return;
    }

    if (voiceStatus === 'speaking') {
      stopAllAudio();
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setMicError('Live mic speech recognition requires Chrome / Edge. You can type or tap any quick chip below.');
      return;
    }

    const rec = createSpeechRecognizer(lang);
    if (!rec) {
      setMicError('Speech engine unavailable in this browser. Type your question below.');
      return;
    }

    stopSpeaking();
    finalTranscriptRef.current = '';
    recognizerRef.current = rec;
    setVoiceStatus('listening');
    setInterimText('');

    // Start live audio amplitude visualizer
    startMicLevelMonitor((lvl) => setMicLevel(lvl)).then((stopFn) => {
      if (recognizerRef.current === rec) {
        stopMonitorRef.current = stopFn;
      } else {
        stopFn();
      }
    });

    rec.onresult = (ev) => {
      let interim = '';
      let finalStr = '';
      for (let i = ev.resultIndex ?? 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        const piece = res[0]?.transcript || '';
        if (res.isFinal) finalStr += piece;
        else interim += piece;
      }
      if (finalStr.trim()) {
        finalTranscriptRef.current = finalStr.trim();
        setInterimText(finalStr.trim());
      } else if (interim.trim()) {
        setInterimText(interim.trim());
      }
    };

    rec.onerror = (ev) => {
      const code = ev?.error || 'unknown';
      stopAllAudio();
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setMicError('Microphone permission blocked. Allow mic access in browser settings or type below.');
      } else if (code === 'no-speech') {
        setMicError('No voice detected. Tap the orb and speak clearly, or use quick chips below.');
      } else if (code !== 'aborted') {
        setMicError(`Mic error (${code}). Tap again or type below.`);
      }
    };

    rec.onend = () => {
      const spoken = finalTranscriptRef.current;
      recognizerRef.current = null;
      if (stopMonitorRef.current) {
        stopMonitorRef.current();
        stopMonitorRef.current = null;
      }
      setMicLevel(0);
      if (spoken.trim()) {
        finalTranscriptRef.current = '';
        askSarathi(spoken);
      } else {
        setVoiceStatus('idle');
      }
    };

    try {
      rec.start();
    } catch {
      stopAllAudio();
      setMicError('Could not start microphone. Try tapping once more or type below.');
    }
  };

  const handleActionClick = (action: VoiceAction) => {
    stopAllAudio();
    if (action.type === 'sos') {
      window.location.href = action.target;
      return;
    }
    if (action.type === 'plan_trip' && action.origin && action.destination) {
      configureTrip(action.origin, action.destination, 'safest');
    }
    setVoiceAgentOpen(false);
    navigate(action.target);
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const q = inputText;
    setInputText('');
    askSarathi(q);
  };

  if (!isVoiceAgentOpen) return null;

  // Dynamic color theme driven by live AI state
  const isListening = voiceStatus === 'listening';
  const isSpeaking = voiceStatus === 'speaking' && !isThinking;
  const orbScale = isListening ? 1 + micLevel * 0.16 : isSpeaking ? 1.05 : 1;

  const glowBg = isListening
    ? 'radial-gradient(circle at 30% 45%, rgba(255,153,51,0.28), transparent 55%), radial-gradient(circle at 75% 25%, rgba(255,197,61,0.16), transparent 50%)'
    : isThinking
      ? 'radial-gradient(circle at 30% 45%, rgba(47,75,192,0.34), transparent 55%), radial-gradient(circle at 75% 65%, rgba(56,189,248,0.18), transparent 50%)'
      : isSpeaking
        ? 'radial-gradient(circle at 30% 45%, rgba(43,182,115,0.28), transparent 55%), radial-gradient(circle at 75% 30%, rgba(255,153,51,0.14), transparent 50%)'
        : 'radial-gradient(circle at 25% 45%, rgba(47,75,192,0.24), transparent 52%), radial-gradient(circle at 78% 72%, rgba(255,153,51,0.16), transparent 50%)';

  return (
    <div
      className="fixed inset-0 h-[100dvh] z-50 flex flex-col bg-[#050A18]/96 backdrop-blur-2xl text-always-white overflow-hidden"
      style={{ backgroundImage: glowBg }}
      role="dialog"
      aria-modal="true"
      aria-label="Sarathi AI Voice Co-Pilot"
    >
      {/* Top Glass Cockpit Bar */}
      <header className="shrink-0 border-b border-white/10 bg-white/[0.03] px-3.5 sm:px-7 py-2.5 sm:py-3.5 space-y-2 sm:space-y-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-saffron-500 to-chakra-500 flex items-center justify-center shadow-lg shrink-0">
              <Sparkles className="w-4 h-4 text-always-white" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="font-display font-extrabold text-sm sm:text-base tracking-tight">SARATHI</span>
                <span className="font-devanagari text-saffron-500 text-xs sm:text-sm font-semibold">सारथी AI</span>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-mist-300 block truncate">
                Gemini · NH-6 Co-Pilot
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Desktop Inline 5-Language Pills */}
            <div className="hidden md:flex items-center gap-1 p-1 rounded-pill bg-white/[0.06] border border-white/10">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`px-2.5 py-1 rounded-pill text-[11px] font-bold transition-all ${
                    lang === l.code
                      ? 'bg-saffron-500 text-always-white shadow-sm'
                      : 'text-always-white/75 hover:text-always-white hover:bg-white/10'
                  }`}
                >
                  {l.native}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!voiceMuted) stopSpeaking();
                setVoiceMuted((m) => !m);
              }}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
                voiceMuted
                  ? 'border-risk-blocked/40 bg-risk-blocked/15 text-risk-blocked'
                  : 'border-white/15 bg-white/5 text-always-white hover:bg-white/15'
              }`}
              title={voiceMuted ? 'Unmute Voice Output' : 'Mute Voice Output'}
              aria-label={voiceMuted ? 'Unmute voice' : 'Mute voice'}
            >
              {voiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                setMessages([
                  {
                    id: 'welcome',
                    role: 'sarathi',
                    text: GREETINGS[lang],
                    tag: 'SARATHI READY',
                    speedKmh: liveSpeed,
                    rainMm: liveRain,
                    time: 'NOW',
                  },
                ]);
              }}
              className="w-9 h-9 rounded-full flex items-center justify-center border border-white/15 bg-white/5 hover:bg-white/15 text-mist-300 hover:text-always-white transition-colors"
              title="Reset conversation"
              aria-label="Reset conversation"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                setVoiceAgentOpen(false);
              }}
              className="w-9 h-9 rounded-full flex items-center justify-center border border-white/15 bg-white/5 hover:bg-risk-blocked/25 hover:border-risk-blocked/50 text-always-white transition-colors"
              aria-label="Close Sarathi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Single-Line Scrollable 5-Language Strip */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLang(l.code)}
              className={`shrink-0 px-3 py-1 rounded-pill text-xs font-bold transition-all ${
                lang === l.code
                  ? 'bg-saffron-500 text-always-white shadow-sm'
                  : 'bg-white/[0.07] text-always-white/75'
              }`}
            >
              {l.native}
            </button>
          ))}
        </div>
      </header>

      {/* Main Responsive Split Cockpit */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto flex flex-col lg:grid lg:grid-cols-12 gap-3 sm:gap-5 p-3 sm:p-5 overflow-hidden">
        {/* MOBILE COMPACT ORB HEADER (< lg): leaves 75%+ screen for live chat & actions */}
        <section className="lg:hidden shrink-0 rounded-[22px] border border-white/12 bg-white/[0.04] px-3.5 py-3 flex items-center gap-3.5">
          <button
            type="button"
            onClick={handleMicToggle}
            style={{ transform: `scale(${orbScale})` }}
            className={`relative shrink-0 w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
              isListening
                ? 'bg-gradient-to-br from-saffron-500 via-amber-500 to-orange-600 shadow-[0_0_32px_rgba(255,153,51,0.7)]'
                : isThinking
                  ? 'bg-gradient-to-br from-chakra-500 via-sky-500 to-indigo-700 shadow-[0_0_28px_rgba(56,189,248,0.6)]'
                  : isSpeaking
                    ? 'bg-gradient-to-br from-risk-low via-emerald-500 to-teal-700 shadow-[0_0_32px_rgba(43,182,115,0.65)]'
                    : 'bg-gradient-to-br from-night-800 via-[#132559] to-[#0B1535] border-2 border-saffron-500/70'
            }`}
            aria-label={isListening ? 'Stop listening' : 'Tap to speak to Sarathi'}
          >
            {(isListening || isSpeaking) && (
              <span className="absolute inset-0 rounded-full border-2 border-always-white/40 animate-ping" style={{ animationDuration: '1.6s' }} />
            )}
            {isSpeaking ? (
              <Waves className="w-7 h-7 text-always-white animate-pulse" />
            ) : (
              <Mic className={`w-7 h-7 ${isListening ? 'text-always-white animate-bounce' : 'text-saffron-500'}`} />
            )}
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isListening
                    ? 'bg-saffron-500 animate-ping'
                    : isThinking
                      ? 'bg-sky-400 animate-pulse'
                      : isSpeaking
                        ? 'bg-risk-low animate-pulse'
                        : 'bg-chakra-500'
                }`}
              />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider truncate">
                {isListening
                  ? t.voiceListening
                  : isThinking
                    ? 'Analyzing NH-6…'
                    : isSpeaking
                      ? t.voiceSpeaking
                      : 'Tap Orb to Speak'}
              </span>
            </div>

            {interimText ? (
              <p className="text-xs font-semibold text-saffron-500 truncate">“{interimText}”</p>
            ) : micError ? (
              <p className="text-[11px] text-risk-high leading-snug line-clamp-2">{micError}</p>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded-pill bg-black/30 border border-white/10 text-saffron-500">
                  {liveSpeed} km/h
                </span>
                <span className="px-2 py-0.5 rounded-pill bg-black/30 border border-white/10 text-sky-300">
                  {liveRain} mm/h
                </span>
                <span className={`px-2 py-0.5 rounded-pill bg-black/30 border border-white/10 font-bold ${rerouteActive ? 'text-risk-high' : 'text-risk-low'}`}>
                  {rerouteActive ? 'BYPASS' : 'CLEAR'}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* DESKTOP LEFT STAGE: Full 28-Bar Living Reactive Sarathi Core Orb (lg+) */}
        <section className="hidden lg:flex lg:col-span-5 flex-col items-center justify-center relative rounded-[28px] border border-white/10 bg-white/[0.03] p-6 overflow-hidden">
          {/* Status Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill border border-white/12 bg-black/30 text-[11px] font-mono uppercase tracking-wider mb-5">
            <span
              className={`w-2 h-2 rounded-full ${
                isListening
                  ? 'bg-saffron-500 animate-ping'
                  : isThinking
                    ? 'bg-sky-400 animate-pulse'
                    : isSpeaking
                      ? 'bg-risk-low animate-pulse'
                      : 'bg-chakra-500'
              }`}
            />
            <span>
              {isListening
                ? t.voiceListening
                : isThinking
                  ? 'Analyzing NH-6…'
                  : isSpeaking
                    ? t.voiceSpeaking
                    : t.voiceTitle}
            </span>
          </div>

          {/* Kinetic Multi-Ring Orb + 28 Radial Reactive Bars */}
          <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
            {/* Radial Soundwave Ring */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {RADIAL_BARS.map((idx) => {
                const deg = (360 / RADIAL_BARS.length) * idx;
                const activeBar = isListening || isSpeaking;
                const dynHeight = isListening
                  ? 12 + Math.round(micLevel * 28 + ((idx * 7) % 12))
                  : isSpeaking
                    ? 14 + ((idx * 11) % 20)
                    : 8;
                return (
                  <span
                    key={idx}
                    className={`absolute w-1 rounded-full origin-bottom transition-all duration-150 ${
                      isSpeaking
                        ? 'bg-risk-low/80'
                        : isThinking
                          ? 'bg-sky-400/75'
                          : isListening
                            ? 'bg-saffron-500/90'
                            : 'bg-white/20'
                    }`}
                    style={{
                      height: `${dynHeight}px`,
                      transform: `rotate(${deg}deg) translateY(-92px)`,
                      animation: activeBar
                        ? `sarathiBarPulse ${0.38 + (idx % 5) * 0.09}s ease-in-out infinite alternate`
                        : 'none',
                    }}
                  />
                );
              })}
            </div>

            {/* Outer Counter-Rotating Orbital Telemetry Rings */}
            <svg
              viewBox="0 0 220 220"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx="110"
                cy="110"
                r="82"
                fill="none"
                stroke={isSpeaking ? '#2BB673' : isThinking ? '#38BDF8' : '#FF9933'}
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="18 10 6 10"
                style={{
                  transformOrigin: '110px 110px',
                  animation: 'sarathiSpinSlow 18s linear infinite',
                }}
              />
              <circle
                cx="110"
                cy="110"
                r="70"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.18"
                strokeWidth="1"
                strokeDasharray="4 8"
                style={{
                  transformOrigin: '110px 110px',
                  animation: 'sarathiSpinReverse 12s linear infinite',
                }}
              />
            </svg>

            {/* Interactive Core Button */}
            <button
              type="button"
              onClick={handleMicToggle}
              style={{ transform: `scale(${orbScale})` }}
              className={`relative z-10 w-32 h-32 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-saffron-500/50 ${
                isListening
                  ? 'bg-gradient-to-br from-saffron-500 via-amber-500 to-orange-600 shadow-[0_0_55px_rgba(255,153,51,0.65)]'
                  : isThinking
                    ? 'bg-gradient-to-br from-chakra-500 via-sky-500 to-indigo-700 shadow-[0_0_50px_rgba(56,189,248,0.55)]'
                    : isSpeaking
                      ? 'bg-gradient-to-br from-risk-low via-emerald-500 to-teal-700 shadow-[0_0_55px_rgba(43,182,115,0.6)]'
                      : 'bg-gradient-to-br from-night-800 via-[#132559] to-[#0B1535] border-2 border-saffron-500/60 hover:border-saffron-500 shadow-[0_0_40px_rgba(47,75,192,0.45)]'
              }`}
              aria-label={isListening ? 'Stop listening' : 'Start speaking to Sarathi'}
            >
              {isSpeaking ? (
                <Waves className="w-10 h-10 text-always-white animate-pulse" />
              ) : isListening ? (
                <Mic className="w-10 h-10 text-always-white animate-bounce" />
              ) : (
                <Mic className="w-10 h-10 text-saffron-500" />
              )}
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-always-white/90">
                {isListening ? 'TAP TO SEND' : isSpeaking ? 'STOP AUDIO' : 'TAP TO SPEAK'}
              </span>
            </button>
          </div>

          {/* Live Interim Speech Transcript */}
          <div className="min-h-[2.4rem] mt-4 text-center px-3">
            {interimText ? (
              <p className="text-sm font-semibold text-saffron-500 animate-pulse">
                “{interimText}”
              </p>
            ) : micError ? (
              <p className="text-xs text-risk-high bg-risk-high/10 border border-risk-high/30 rounded-card px-3 py-1.5 inline-flex items-center gap-1.5">
                <MicOff className="w-3.5 h-3.5 shrink-0" />
                <span>{micError}</span>
              </p>
            ) : (
              <p className="text-xs text-mist-300">{t.voiceIdleHint}</p>
            )}
          </div>

          {/* Live NH-6 Corridor Telemetry Mini-Strip */}
          <div className="w-full grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-white/10">
            <div className="rounded-card bg-black/25 border border-white/10 px-2.5 py-2 text-center">
              <Gauge className="w-3.5 h-3.5 text-saffron-500 mx-auto mb-0.5" />
              <p className="font-mono text-xs font-bold tabular-nums">{liveSpeed} km/h</p>
              <p className="text-[10px] text-mist-300">Safe Speed</p>
            </div>
            <div className="rounded-card bg-black/25 border border-white/10 px-2.5 py-2 text-center">
              <CloudRain className="w-3.5 h-3.5 text-sky-400 mx-auto mb-0.5" />
              <p className="font-mono text-xs font-bold tabular-nums">{liveRain} mm/h</p>
              <p className="text-[10px] text-mist-300">Peak Rain</p>
            </div>
            <div className="rounded-card bg-black/25 border border-white/10 px-2.5 py-2 text-center">
              {rerouteActive ? (
                <AlertTriangle className="w-3.5 h-3.5 text-risk-high mx-auto mb-0.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-risk-low mx-auto mb-0.5" />
              )}
              <p className={`font-mono text-xs font-bold ${rerouteActive ? 'text-risk-high' : 'text-risk-low'}`}>
                {rerouteActive ? 'BYPASS' : 'CLEAR'}
              </p>
              <p className="text-[10px] text-mist-300">NH-6 Status</p>
            </div>
          </div>
        </section>

        {/* RIGHT STAGE: Multi-Turn Conversation + Voice Actions + Input */}
        <section className="flex-1 lg:col-span-7 flex flex-col min-h-0 rounded-[24px] sm:rounded-[28px] border border-white/10 bg-white/[0.03] overflow-hidden">
          {/* Scrollable Chat Transcript */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-[20px] px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-br from-saffron-500 to-orange-600 text-always-white rounded-br-sm shadow-md'
                      : 'bg-white/[0.07] border border-white/12 text-always-white rounded-bl-sm'
                  }`}
                >
                  {m.role === 'sarathi' && m.tag && (
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-saffron-500">
                        <Sparkles className="w-3 h-3" />
                        {m.tag}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speakText(m.text, lang, {
                            onStart: () => setVoiceStatus('speaking'),
                            onEnd: () => setVoiceStatus('idle'),
                          })
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-mono text-mist-300 hover:text-always-white transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{t.voiceReplay}</span>
                      </button>
                    </div>
                  )}

                  <p>{m.text}</p>

                  {/* Executable Voice Command Action CTA */}
                  {m.role === 'sarathi' && m.action && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(m.action!)}
                      className={`mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-card text-xs font-bold transition-all active:scale-95 ${
                        m.action.type === 'sos'
                          ? 'bg-risk-blocked hover:bg-red-600 text-always-white'
                          : 'bg-chakra-500 hover:bg-chakra-600 text-always-white shadow-card'
                      }`}
                    >
                      {m.action.type === 'sos' ? (
                        <PhoneCall className="w-3.5 h-3.5" />
                      ) : (
                        <Navigation className="w-3.5 h-3.5" />
                      )}
                      <span>{m.action.label}</span>
                    </button>
                  )}
                </div>
                <span className="text-[10px] font-mono text-mist-300/70 mt-1 px-1">
                  {m.role === 'user' ? 'You' : 'Sarathi AI'} · {m.time}
                </span>
              </div>
            ))}

            {isThinking && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-card bg-white/[0.06] border border-white/10 w-fit text-xs font-mono text-sky-300">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-saffron-500 animate-bounce" style={{ animationDelay: '0.12s' }} />
                <span className="w-2 h-2 rounded-full bg-risk-low animate-bounce" style={{ animationDelay: '0.24s' }} />
                <span className="ml-1">Syncing live NH-6 telemetry…</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* 1-Tap Quick Driver Chips */}
          <div className="shrink-0 px-4 pt-2.5 pb-2 border-t border-white/10 bg-black/20">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => askSarathi(chip.queries[lang])}
                  className="shrink-0 px-3 py-1.5 rounded-pill border border-white/15 bg-white/[0.06] hover:border-saffron-500/70 hover:bg-saffron-500/15 text-xs font-medium text-always-white transition-all active:scale-95"
                >
                  {chip.labels[lang]}
                </button>
              ))}
            </div>
          </div>

          {/* Sleek Hybrid Voice + Text Input Bar (iOS safe-area & no-zoom 16px) */}
          <form
            onSubmit={handleSubmitText}
            className="shrink-0 flex items-center gap-2 p-2.5 sm:p-3.5 border-t border-white/10 bg-black/40"
            style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom, 0px))' }}
          >
            <button
              type="button"
              onClick={handleMicToggle}
              className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                isListening
                  ? 'bg-saffron-500 text-always-white animate-pulse'
                  : 'bg-white/10 hover:bg-saffron-500/25 text-saffron-500 border border-white/10'
              }`}
              aria-label="Speak"
            >
              <Mic className="w-5 h-5" />
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={INPUT_PLACEHOLDERS[lang]}
              className="flex-1 min-w-0 bg-white/[0.07] border border-white/15 focus:border-saffron-500 rounded-pill px-4 py-2.5 text-base sm:text-sm text-always-white placeholder:text-mist-300/60 focus:outline-none transition-colors"
            />

            <button
              type="submit"
              disabled={!inputText.trim()}
              className="shrink-0 w-11 h-11 rounded-full bg-saffron-500 hover:bg-saffron-600 disabled:opacity-40 text-always-white flex items-center justify-center transition-all active:scale-95"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
