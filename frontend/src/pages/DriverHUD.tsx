import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  Volume2,
  Gauge,
  Clock,
  Fuel,
  CloudRain,
  Sun,
  Cloud,
  AlertTriangle,
  PhoneCall,
  Navigation,
  ShieldCheck,
  Languages,
  MapPin,
  OctagonAlert,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { useAppStore } from '../store/useAppStore';
import { apiClient } from '../api/client';
import { WeatherStop } from '../api/types';

type Lang = 'hi' | 'en';

function formatWeatherCondition(raw: string, lang: Lang): string {
  const key = raw.toLowerCase().replace(/_/g, ' ');
  if (key.includes('heavy') || key.includes('storm') || key.includes('thunder')) {
    return lang === 'hi' ? 'तेज़ बारिश' : 'Heavy Rain';
  }
  if (key.includes('rain') || key.includes('shower') || key.includes('drizzle')) {
    return lang === 'hi' ? 'हल्की बारिश' : 'Light Rain';
  }
  if (key.includes('fog') || key.includes('mist')) {
    return lang === 'hi' ? 'घना कोहरा' : 'Dense Fog';
  }
  if (key.includes('cloud')) {
    return lang === 'hi' ? 'बादल छाए हैं' : 'Cloudy';
  }
  return lang === 'hi' ? 'मौसम साफ़' : 'Clear Sky';
}

const FALLBACK_STOPS: WeatherStop[] = [
  { place: 'Guwahati', elev: '55m', temp: 31, cond: 'clear', rain_mm: 0, wind_kmh: 10, vis: '8 km', status: 'low' },
  { place: 'Nongpoh', elev: '485m', temp: 24, cond: 'light_rain', rain_mm: 6, wind_kmh: 14, vis: '3 km', status: 'low' },
  { place: 'Shillong', elev: '1,525m', temp: 15, cond: 'heavy_rain', rain_mm: 48, wind_kmh: 26, vis: '45 m', status: 'high' },
  { place: 'Silchar', elev: '25m', temp: 28, cond: 'clear', rain_mm: 1, wind_kmh: 8, vis: '10 km', status: 'low' },
];

export default function DriverHUD() {
  const { theme, setVoiceAgentOpen } = useAppStore();
  const isDark = theme === 'dark';

  const [lang, setLang] = useState<Lang>('hi');
  const [speaking, setSpeaking] = useState(false);
  const [stops, setStops] = useState<WeatherStop[]>(FALLBACK_STOPS);

  useEffect(() => {
    apiClient.getWeather().then((res) => {
      if (res && res.length > 0) {
        setStops(res.slice(0, 4));
      }
    });
  }, []);

  const hasBlock = stops.some((s) => s.status === 'blocked');
  const hasRain = stops.some((s) => s.status === 'high' || s.rain_mm >= 10);

  const speakGuidance = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const text =
      lang === 'hi'
        ? hasBlock
          ? 'ध्यान दें। आगे जोवाई के पास रास्ता बंद है। कृपया सुरक्षित बाईपास रास्ता लें और 38 की स्पीड से धीरे चलें। अगला पेट्रोल पंप और ढाबा 11 किलोमीटर आगे नोंगपोह में है।'
          : 'आगे शिलॉन्ग पहाड़ी पर बारिश और कोहरा है। कृपया 38 की स्पीड से धीरे चलें और हेडलाइट चालू रखें। सिलचर पहुंचने में 4 घंटे 29 मिनट लगेंगे।'
        : hasBlock
          ? 'Attention driver. Road ahead near Jowai is blocked. Follow the safe bypass route and drive slowly at 38 kilometers per hour. Next fuel and rest stop is 11 kilometers ahead at Nongpoh.'
          : 'Rain and mist ahead near Shillong hills. Please drive slowly at 38 kilometers per hour with headlights on. Safe arrival time to Silchar is 4 hours 29 minutes.';

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utter.rate = 0.92;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  }, [lang, hasBlock]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const t = {
    hi: {
      badge: 'ड्राइवर साथी · NH-6',
      routeTitle: 'गुवाहाटी  →  सिलचर',
      routeSub: 'सुरक्षित बाईपास चालू है',
      signalTitle: hasBlock
        ? 'आगे रास्ता बंद है — बाईपास लें'
        : hasRain
          ? 'आगे बारिश है — धीरे चलें'
          : 'रास्ता बिल्कुल साफ़ है',
      signalSub: hasBlock
        ? 'जोवाई के पास पहाड़ी मलबा · सुरक्षित रास्ता सेट है'
        : hasRain
          ? 'शिलॉन्ग पहाड़ी पर बारिश और कोहरा · फॉग लाइट जलाएं'
          : 'गुवाहाटी से सिलचर तक सुरक्षित यात्रा करें',
      listenBtn: speaking ? 'बोल रहा है…' : 'आवाज़ में सुनें',
      speedLabel: 'सही स्पीड',
      speedHint: 'पहाड़ पर धीरे चलें',
      timeLabel: 'पहुंचने का समय',
      timeHint: 'सिलचर तक',
      stopLabel: 'अगला ढाबा / पेट्रोल',
      stopHint: 'नोंगपोह पड़ाव',
      talkTitle: 'बोलकर पूछें — सारथी',
      talkSub: 'टाइप करने की ज़रूरत नहीं · बस दबाएं और बोलें',
      weatherTitle: 'आगे रास्ते का मौसम',
      reportBtn: 'रास्ता खराब / जाम बताएं',
      mapBtn: 'पूरा नक्शा देखें',
      sosBtn: 'इमरजेंसी मदद (112)',
    },
    en: {
      badge: 'DRIVER COMPANION · NH-6',
      routeTitle: 'Guwahati  →  Silchar',
      routeSub: 'Safe bypass route active',
      signalTitle: hasBlock
        ? 'Road Blocked Ahead — Take Bypass'
        : hasRain
          ? 'Rain Ahead — Drive Slowly'
          : 'Road Ahead Is Clear',
      signalSub: hasBlock
        ? 'Landslide near Jowai · Safe alternate is locked in'
        : hasRain
          ? 'Rain & fog on Shillong hills · Keep fog lamps on'
          : 'Safe passage confirmed from Guwahati to Silchar',
      listenBtn: speaking ? 'Speaking…' : 'Listen Aloud',
      speedLabel: 'Safe Speed',
      speedHint: 'Wet mountain road',
      timeLabel: 'Time Left',
      timeHint: 'To Silchar',
      stopLabel: 'Next Fuel & Rest',
      stopHint: 'Nongpoh Layby',
      talkTitle: 'Tap & Speak to Sarathi',
      talkSub: 'No typing needed · Ask in Hindi or English',
      weatherTitle: 'Weather Ahead on Your Road',
      reportBtn: 'Report Road Block',
      mapBtn: 'Open Full Map',
      sosBtn: 'Emergency Help (112)',
    },
  }[lang];

  const signalBg = hasBlock
    ? 'bg-risk-blocked border-risk-blocked'
    : hasRain
      ? 'bg-[#D97706] border-[#F59E0B]'
      : 'bg-risk-low border-risk-low';

  return (
    <div className={`min-h-screen flex flex-col pb-24 sm:pb-10 ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />
      <VoiceAgentHUD />

      <div className="max-w-3xl w-full mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Top Row: Simple Route Title + Big Hindi/English Switch */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold text-saffron-500">{t.badge}</p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-0.5">
              {t.routeTitle}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-pill border font-semibold text-sm shrink-0 shadow-sm transition-colors ${
              isDark
                ? 'bg-night-900 border-white/15 text-white hover:border-saffron-500'
                : 'bg-white border-ink-900/15 text-ink-900 hover:border-saffron-500'
            }`}
          >
            <Languages className="w-4 h-4 text-saffron-500" />
            <span>{lang === 'hi' ? 'English' : 'हिंदी'}</span>
          </button>
        </div>

        {/* 1. ONE GIANT TRAFFIC-LIGHT SIGNAL BANNER + LISTEN ALOUD */}
        <div className={`rounded-[22px] border p-5 sm:p-6 text-always-white shadow-panel space-y-4 ${signalBg}`}>
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-black/20 flex items-center justify-center shrink-0">
              {hasBlock ? (
                <OctagonAlert className="w-8 h-8 text-always-white" />
              ) : hasRain ? (
                <CloudRain className="w-8 h-8 text-always-white" />
              ) : (
                <ShieldCheck className="w-8 h-8 text-always-white" />
              )}
            </div>
            <div className="space-y-1 flex-1">
              <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-snug text-always-white">
                {t.signalTitle}
              </h2>
              <p className="text-sm text-always-white/90 leading-relaxed">{t.signalSub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={speakGuidance}
            className="w-full py-3.5 px-5 rounded-card bg-black/25 hover:bg-black/35 border border-white/25 text-always-white font-bold text-base flex items-center justify-center gap-2.5 transition-colors"
          >
            <Volume2 className={`w-5 h-5 ${speaking ? 'animate-pulse' : ''}`} />
            <span>{t.listenBtn}</span>
          </button>
        </div>

        {/* 2. GIANT ONE-TAP SARATHI VOICE BUTTON (ZERO TYPING) */}
        <button
          type="button"
          onClick={() => setVoiceAgentOpen(true)}
          className="w-full p-5 rounded-[22px] bg-saffron-500 hover:bg-saffron-600 text-always-white shadow-panel flex items-center gap-4 text-left transition-transform active:scale-[0.99]"
        >
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Mic className="w-7 h-7 text-always-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-display font-extrabold text-xl leading-tight text-always-white">
              {t.talkTitle}
            </p>
            <p className="text-xs sm:text-sm text-always-white/90 mt-1">{t.talkSub}</p>
          </div>
        </button>

        {/* 3. JUST 3 HUGE, EASY-TO-READ NUMBER TILES */}
        <div className="grid grid-cols-3 gap-3">
          <div className={`p-4 rounded-[18px] border text-center space-y-1.5 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10 shadow-sm'}`}>
            <Gauge className="w-6 h-6 text-saffron-500 mx-auto" />
            <p className="font-mono font-extrabold text-2xl sm:text-3xl tabular-nums">38</p>
            <p className="text-xs font-bold leading-tight">{t.speedLabel}</p>
            <p className="text-[11px] text-mist-300 leading-tight">{t.speedHint}</p>
          </div>

          <div className={`p-4 rounded-[18px] border text-center space-y-1.5 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10 shadow-sm'}`}>
            <Clock className="w-6 h-6 text-chakra-500 mx-auto" />
            <p className="font-mono font-extrabold text-2xl sm:text-3xl tabular-nums">4h 29m</p>
            <p className="text-xs font-bold leading-tight">{t.timeLabel}</p>
            <p className="text-[11px] text-mist-300 leading-tight">{t.timeHint}</p>
          </div>

          <div className={`p-4 rounded-[18px] border text-center space-y-1.5 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10 shadow-sm'}`}>
            <Fuel className="w-6 h-6 text-risk-low mx-auto" />
            <p className="font-mono font-extrabold text-2xl sm:text-3xl tabular-nums">11 km</p>
            <p className="text-xs font-bold leading-tight">{t.stopLabel}</p>
            <p className="text-[11px] text-mist-300 leading-tight">{t.stopHint}</p>
          </div>
        </div>

        {/* 4. SIMPLE VISUAL WEATHER CARDS (NO JARGON, BIG ICONS) */}
        <div className="space-y-2.5">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <MapPin className="w-4 h-4 text-saffron-500" />
            <span>{t.weatherTitle}</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {stops.map((stop) => {
              const isAlert = stop.status === 'blocked' || stop.status === 'high' || stop.rain_mm >= 10;
              const Icon =
                stop.status === 'blocked'
                  ? AlertTriangle
                  : stop.rain_mm >= 5
                    ? CloudRain
                    : stop.cond.toLowerCase().includes('cloud')
                      ? Cloud
                      : Sun;

              return (
                <div
                  key={stop.place}
                  className={`p-3.5 rounded-[16px] border space-y-2 ${
                    isAlert
                      ? 'border-risk-high/50 bg-risk-high/10'
                      : isDark
                        ? 'bg-night-900 border-white/10'
                        : 'bg-white border-ink-900/10 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm truncate">{stop.place}</span>
                    <Icon className={`w-5 h-5 shrink-0 ${isAlert ? 'text-risk-high' : 'text-risk-low'}`} />
                  </div>
                  <p className="font-mono font-bold text-xl tabular-nums">{stop.temp}°C</p>
                  <p className="text-xs font-medium text-mist-300 leading-tight">
                    {formatWeatherCondition(stop.cond, lang)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. 3 BIG THUMB-FRIENDLY DRIVER ACTION BUTTONS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <Link
            to="/report"
            className={`p-4 rounded-[16px] border font-bold text-sm flex items-center justify-center gap-2.5 transition-colors ${
              isDark
                ? 'bg-night-900 border-white/15 hover:border-saffron-500'
                : 'bg-white border-ink-900/15 hover:border-saffron-500 shadow-sm'
            }`}
          >
            <AlertTriangle className="w-5 h-5 text-saffron-500 shrink-0" />
            <span>{t.reportBtn}</span>
          </Link>

          <Link
            to="/console"
            className={`p-4 rounded-[16px] border font-bold text-sm flex items-center justify-center gap-2.5 transition-colors ${
              isDark
                ? 'bg-night-900 border-white/15 hover:border-chakra-500'
                : 'bg-white border-ink-900/15 hover:border-chakra-500 shadow-sm'
            }`}
          >
            <Navigation className="w-5 h-5 text-chakra-500 shrink-0" />
            <span>{t.mapBtn}</span>
          </Link>

          <a
            href="tel:112"
            className="p-4 rounded-[16px] bg-risk-blocked/15 hover:bg-risk-blocked/25 border border-risk-blocked/40 text-risk-blocked font-bold text-sm flex items-center justify-center gap-2.5 transition-colors"
          >
            <PhoneCall className="w-5 h-5 shrink-0" />
            <span>{t.sosBtn}</span>
          </a>
        </div>
      </div>

      <MobileBottomNav />
    </div>
  );
}
