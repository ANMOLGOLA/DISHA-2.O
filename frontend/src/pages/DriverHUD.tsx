import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  MapPin,
  OctagonAlert,
  Share2,
  Check,
  ArrowRight,
  Route,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { useAppStore } from '../store/useAppStore';
import { apiClient, SarathiApiError } from '../api/client';
import { DriverVehicleResponse, Place, RouteMode, WeatherStop } from '../api/types';
import { LANGUAGES, TRANSLATIONS, formatWeatherLocalized } from '../i18n/translations';
import { speakText, stopSpeaking } from '../utils/speech';

const FALLBACK_STOPS: WeatherStop[] = [
  { place: 'Guwahati', elev: '55m', temp: 31, cond: 'clear', rain_mm: 0, wind_kmh: 10, vis: '8 km', status: 'low' },
  { place: 'Nongpoh', elev: '485m', temp: 24, cond: 'light_rain', rain_mm: 6, wind_kmh: 14, vis: '3 km', status: 'low' },
  { place: 'Shillong', elev: '1,525m', temp: 15, cond: 'heavy_rain', rain_mm: 48, wind_kmh: 26, vis: '45 m', status: 'high' },
  { place: 'Silchar', elev: '25m', temp: 28, cond: 'clear', rain_mm: 1, wind_kmh: 8, vis: '10 km', status: 'low' },
];

const FALLBACK_PLACES: Place[] = [
  { id: 'guwahati', name: 'Guwahati', code: 'GAU', lat: 26.1445, lon: 91.7362, elevation_m: 55 },
  { id: 'nongpoh', name: 'Nongpoh', code: 'NGP', lat: 25.9032, lon: 91.8812, elevation_m: 485 },
  { id: 'umiam', name: 'Umiam', code: 'UMI', lat: 25.6548, lon: 91.8842, elevation_m: 1020 },
  { id: 'shillong', name: 'Shillong', code: 'SHL', lat: 25.5788, lon: 91.8933, elevation_m: 1525 },
  { id: 'jowai', name: 'Jowai', code: 'JOW', lat: 25.4452, lon: 92.1978, elevation_m: 1380 },
  { id: 'silchar', name: 'Silchar', code: 'SIL', lat: 24.8333, lon: 92.7789, elevation_m: 25 },
];

export default function DriverHUD() {
  const navigate = useNavigate();
  const { theme, authUser, lang, setLang, setVoiceAgentOpen, configureTrip, addToast } = useAppStore();
  const isDark = theme === 'dark';
  const t = TRANSLATIONS[lang];

  const [speaking, setSpeaking] = useState(false);
  const [stops, setStops] = useState<WeatherStop[]>(FALLBACK_STOPS);
  const [places, setPlaces] = useState<Place[]>(FALLBACK_PLACES);
  const [driverVehicle, setDriverVehicle] = useState<DriverVehicleResponse | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  // Manual Trip Planner state
  const [tripFrom, setTripFrom] = useState('guwahati');
  const [tripTo, setTripTo] = useState('silchar');
  const [tripMode, setTripMode] = useState<RouteMode>('safest');
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [gpsShared, setGpsShared] = useState(false);

  useEffect(() => {
    apiClient.getWeather().then((res) => {
      if (res && res.length > 0) setStops(res.slice(0, 4));
    });
    apiClient.getPlaces().then((res) => {
      if (res && res.length >= 2) {
        setPlaces(res);
        setTripFrom(res.find((p) => p.id === 'guwahati')?.id || res[0].id);
        setTripTo(res.find((p) => p.id === 'silchar')?.id || res[res.length - 1].id);
      }
    });
    apiClient
      .getDriverVehicle()
      .then((res) => {
        setDriverVehicle(res);
        setVehicleError(null);
      })
      .catch((err) => {
        setVehicleError(err instanceof SarathiApiError ? err.message : 'Unable to load assigned vehicle.');
      });
    return () => stopSpeaking();
  }, []);

  const hasBlock = stops.some((s) => s.status === 'blocked');
  const hasRain = stops.some((s) => s.status === 'high' || s.rain_mm >= 10);
  const signalTitle = hasBlock ? t.signalBlocked : hasRain ? t.signalRain : t.signalClear;
  const signalSub = hasBlock ? t.signalBlockedSub : hasRain ? t.signalRainSub : t.signalClearSub;

  const originName = places.find((p) => p.id === tripFrom)?.name || tripFrom;
  const destName = places.find((p) => p.id === tripTo)?.name || tripTo;

  const speakGuidance = useCallback(
    (customText?: string) => {
      const msg =
        customText ||
        `${signalTitle}. ${signalSub} ${t.safeSpeed}: 38 km/h. ${t.nextRest}: 11 km, ${t.nongpohStop}.`;
      speakText(msg, lang, {
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    },
    [signalTitle, signalSub, t.safeSpeed, t.nextRest, t.nongpohStop, lang]
  );

  const handleOpenDisclaimer = () => {
    setShowDisclaimer(true);
    // Speak immediate pre-trip voice suggestion for the chosen trip!
    const briefing = `${t.disclaimerTitle}. ${originName} to ${destName}. ${signalTitle}. ${t.disclaimerCheck2}`;
    speakGuidance(briefing);
  };

  const handleConfirmTrip = async () => {
    setShowDisclaimer(false);
    await configureTrip(tripFrom, tripTo, tripMode);
    addToast({
      id: `trip-${Date.now()}`,
      type: 'reroute',
      title: `${originName} → ${destName}`,
      message: `${signalTitle} · ${t.safeSpeed}: 38 km/h`,
      timestamp: 'Just now',
      severity: hasBlock ? 'critical' : hasRain ? 'warning' : 'success',
    });
    navigate(`/console?origin=${encodeURIComponent(tripFrom)}&destination=${encodeURIComponent(tripTo)}&mode=${tripMode}&trip=1`);
  };

  const handleShareGps = () => {
    const text = `SOS / DISHA Live Driver Location: NH-6 (${originName} -> ${destName}), 25.5788°N, 91.8933°E`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setGpsShared(true);
    setTimeout(() => setGpsShared(false), 3000);
  };

  const signalBg = hasBlock
    ? 'bg-risk-blocked border-risk-blocked'
    : hasRain
      ? 'bg-[#D97706] border-[#F59E0B]'
      : 'bg-risk-low border-risk-low';

  return (
    <div className={`min-h-screen flex flex-col pb-24 sm:pb-12 ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />
      <VoiceAgentHUD />

      <div className="max-w-3xl w-full mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* 5-Language Instant Pill Bar (Always Visible & Thumb-Friendly for Drivers) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs font-semibold text-saffron-500">{t.driverBadge}</p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-0.5">
              {t.driverTitle}
            </h1>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLang(l.code)}
                className={`px-3 py-1.5 rounded-pill text-xs font-bold border transition-all ${
                  lang === l.code
                    ? 'bg-saffron-500 border-saffron-500 text-always-white shadow-sm'
                    : isDark
                      ? 'bg-night-900 border-white/15 text-mist-300 hover:text-white'
                      : 'bg-white border-ink-900/15 text-ink-900/75 hover:text-ink-900'
                }`}
              >
                {l.native}
              </button>
            ))}
          </div>
        </div>

        {/* Assigned Vehicle & Ownership Status */}
        <div
          className={`rounded-[22px] border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/12'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-saffron-500 font-semibold">
                {driverVehicle?.assigned && driverVehicle.vehicle
                  ? `${driverVehicle.vehicle.callsign || driverVehicle.vehicle.id} · ${driverVehicle.vehicle.status || 'ON ROUTE'}`
                  : 'ASSIGNED VEHICLE · PENDING'}
              </span>
              <span
                className={`font-mono text-[10px] px-2 py-0.5 rounded-pill font-semibold ${
                  driverVehicle?.assigned
                    ? 'bg-risk-low/15 text-risk-low'
                    : 'bg-risk-high/15 text-risk-high'
                }`}
              >
                {driverVehicle?.assigned
                  ? `Assigned to ${authUser?.full_name || 'Driver'}`
                  : 'Pending Admin Assignment'}
              </span>
            </div>
            <p className="font-display font-bold text-base truncate">
              {driverVehicle?.assigned && driverVehicle.vehicle
                ? `${driverVehicle.vehicle.route_id || 'Assigned Corridor Trip'} · ${Math.round(driverVehicle.vehicle.speed_kmh ?? 0)} km/h · ETA ${Math.round(driverVehicle.vehicle.eta_min ?? 0)} min`
                : driverVehicle?.message || 'No vehicle is currently assigned to your driver account.'}
            </p>
            {vehicleError && <p className="text-xs text-risk-blocked">{vehicleError}</p>}
          </div>
          <Link
            to="/driver/kyc"
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-card border text-xs font-semibold shrink-0 ${
              isDark ? 'border-white/15 hover:bg-white/10 text-white' : 'border-ink-900/15 hover:bg-ink-900/5 text-ink-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-chakra-500" />
            <span>{t.navRegister}</span>
          </Link>
        </div>

        {/* 1. MANUAL TRIP PLANNER → CONFIGURES LIVE CONSOLE */}
        <div
          className={`rounded-[22px] border p-5 sm:p-6 shadow-panel space-y-4 ${
            isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/12'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <Route className="w-5 h-5 text-saffron-500" />
              <span>{t.planTripTitle}</span>
            </h2>
            <span className="font-mono text-xs text-risk-low font-semibold">NH-6 Live</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1.5 text-mist-300">{t.fromLabel}</label>
              <select
                value={tripFrom}
                onChange={(e) => setTripFrom(e.target.value)}
                className={`w-full px-4 py-3.5 rounded-card border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-saffron-500 ${
                  isDark ? 'bg-night-950 border-white/15 text-white' : 'bg-paper-50 border-ink-900/15 text-ink-900'
                }`}
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id} className={isDark ? 'bg-night-950 text-white' : 'bg-white text-ink-900'}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5 text-mist-300">{t.toLabel}</label>
              <select
                value={tripTo}
                onChange={(e) => setTripTo(e.target.value)}
                className={`w-full px-4 py-3.5 rounded-card border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-saffron-500 ${
                  isDark ? 'bg-night-950 border-white/15 text-white' : 'bg-paper-50 border-ink-900/15 text-ink-900'
                }`}
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id} className={isDark ? 'bg-night-950 text-white' : 'bg-white text-ink-900'}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Simple 3-Way Route Choice */}
          <div>
            <p className="text-xs font-bold mb-2 text-mist-300">{t.routePrefLabel}</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'safest', label: t.prefSafest },
                  { id: 'compare', label: t.prefBalanced },
                  { id: 'fastest', label: t.prefFastest },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTripMode(m.id)}
                  className={`py-2.5 px-2 rounded-card border text-xs sm:text-sm font-bold transition-all ${
                    tripMode === m.id
                      ? 'bg-chakra-500 border-chakra-500 text-always-white shadow-card'
                      : isDark
                        ? 'bg-night-950 border-white/10 text-mist-300'
                        : 'bg-paper-50 border-ink-900/10 text-ink-900/75'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenDisclaimer}
            className="w-full py-4 px-5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-display font-bold text-base flex items-center justify-center gap-2 shadow-card transition-colors"
          >
            <Navigation className="w-5 h-5" />
            <span>{t.startTripBtn}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        {/* 2. TRAFFIC-LIGHT STATUS + VOICE READOUT */}
        <div className={`rounded-[22px] border p-5 text-always-white shadow-panel space-y-4 ${signalBg}`}>
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-black/20 flex items-center justify-center shrink-0">
              {hasBlock ? (
                <OctagonAlert className="w-7 h-7 text-always-white" />
              ) : hasRain ? (
                <CloudRain className="w-7 h-7 text-always-white" />
              ) : (
                <ShieldCheck className="w-7 h-7 text-always-white" />
              )}
            </div>
            <div className="space-y-1 flex-1">
              <h2 className="font-display font-extrabold text-xl leading-snug text-always-white">
                {hasBlock ? t.signalBlocked : hasRain ? t.signalRain : t.signalClear}
              </h2>
              <p className="text-sm text-always-white/90">
                {hasBlock ? t.signalBlockedSub : hasRain ? t.signalRainSub : t.signalClearSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => speakGuidance()}
            className="w-full py-3 px-4 rounded-card bg-black/25 hover:bg-black/35 border border-white/25 text-always-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Volume2 className={`w-5 h-5 ${speaking ? 'animate-pulse' : ''}`} />
            <span>{speaking ? t.speakingNow : t.listenAloud}</span>
          </button>
        </div>

        {/* 3. GIANT SARATHI HANDS-FREE VOICE BUTTON */}
        <button
          type="button"
          onClick={() => setVoiceAgentOpen(true)}
          className="w-full p-5 rounded-[22px] bg-gradient-to-r from-chakra-500 to-[#1E3699] text-always-white shadow-panel flex items-center gap-4 text-left transition-transform active:scale-[0.99]"
        >
          <div className="w-14 h-14 rounded-full bg-saffron-500 flex items-center justify-center shrink-0 shadow-lg">
            <Mic className="w-7 h-7 text-always-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-display font-extrabold text-xl leading-tight text-always-white">
              {t.talkToSarathi}
            </p>
            <p className="text-xs sm:text-sm text-always-white/85 mt-1">{t.talkSub}</p>
          </div>
        </button>

        {/* 4. 3 BIG GLANCEABLE TILES */}
        <div className="grid grid-cols-3 gap-3">
          <div className={`p-4 rounded-[18px] border text-center space-y-1 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10 shadow-sm'}`}>
            <Gauge className="w-6 h-6 text-saffron-500 mx-auto" />
            <p className="font-mono font-extrabold text-2xl sm:text-3xl tabular-nums">38</p>
            <p className="text-xs font-bold leading-tight">{t.safeSpeed}</p>
            <p className="text-[11px] text-mist-300 leading-tight">{t.wetMountain}</p>
          </div>

          <div className={`p-4 rounded-[18px] border text-center space-y-1 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10 shadow-sm'}`}>
            <Clock className="w-6 h-6 text-chakra-500 mx-auto" />
            <p className="font-mono font-extrabold text-2xl sm:text-3xl tabular-nums">4h 29m</p>
            <p className="text-xs font-bold leading-tight">{t.timeLeft}</p>
            <p className="text-[11px] text-mist-300 leading-tight truncate">{destName}</p>
          </div>

          <div className={`p-4 rounded-[18px] border text-center space-y-1 ${isDark ? 'bg-night-900 border-white/10' : 'bg-white border-ink-900/10 shadow-sm'}`}>
            <Fuel className="w-6 h-6 text-risk-low mx-auto" />
            <p className="font-mono font-extrabold text-2xl sm:text-3xl tabular-nums">11 km</p>
            <p className="text-xs font-bold leading-tight">{t.nextRest}</p>
            <p className="text-[11px] text-mist-300 leading-tight">{t.nongpohStop}</p>
          </div>
        </div>

        {/* 5. SIMPLE LIVE WEATHER CARDS */}
        <div className="space-y-2.5">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <MapPin className="w-4 h-4 text-saffron-500" />
            <span>{t.weatherAhead}</span>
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
                  className={`p-3.5 rounded-[16px] border space-y-1.5 ${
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
                    {formatWeatherLocalized(stop.cond, t)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6. SOS & QUICK EMERGENCY HELP PANEL */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <a
            href="tel:112"
            className="p-4 rounded-[16px] bg-risk-blocked text-always-white font-bold text-sm flex items-center justify-center gap-2 shadow-card hover:opacity-95 transition-opacity"
          >
            <PhoneCall className="w-5 h-5 shrink-0" />
            <span>{t.sosPolice}</span>
          </a>

          <a
            href="tel:1033"
            className="p-4 rounded-[16px] bg-risk-blocked/15 hover:bg-risk-blocked/25 border border-risk-blocked/40 text-risk-blocked font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <PhoneCall className="w-5 h-5 shrink-0" />
            <span>{t.sosHighway}</span>
          </a>

          <button
            type="button"
            onClick={handleShareGps}
            className={`p-4 rounded-[16px] border font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
              gpsShared
                ? 'bg-risk-low/15 border-risk-low/50 text-risk-low'
                : isDark
                  ? 'bg-night-900 border-white/15 hover:border-saffron-500'
                  : 'bg-white border-ink-900/15 hover:border-saffron-500 shadow-sm'
            }`}
          >
            {gpsShared ? <Check className="w-5 h-5 shrink-0" /> : <Share2 className="w-5 h-5 text-saffron-500 shrink-0" />}
            <span>{gpsShared ? t.gpsCopied : t.shareGps}</span>
          </button>
        </div>

        <Link
          to="/report"
          className={`w-full p-3.5 rounded-[16px] border font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
            isDark
              ? 'bg-night-900/70 border-white/10 hover:border-saffron-500'
              : 'bg-white border-ink-900/10 hover:border-saffron-500'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-saffron-500" />
          <span>{t.reportHazard}</span>
        </Link>
      </div>

      {/* PRE-TRIP SAFETY DISCLAIMER + VOICE BRIEFING MODAL */}
      {showDisclaimer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.disclaimerTitle}
        >
          <div
            className={`w-full max-w-lg rounded-[24px] border p-6 shadow-2xl space-y-5 ${
              isDark ? 'bg-night-900 border-white/15 text-white' : 'bg-white border-ink-900/15 text-ink-900'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-saffron-500/15 border border-saffron-500/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-saffron-500" />
              </div>
              <div>
                <p className="font-mono text-xs text-saffron-500 font-bold uppercase">
                  {originName} → {destName}
                </p>
                <h3 className="font-display font-extrabold text-xl mt-0.5">{t.disclaimerTitle}</h3>
              </div>
            </div>

            <p className="text-sm text-mist-300">{t.disclaimerBody}</p>

            <div className="space-y-2.5 text-sm">
              {[t.disclaimerCheck1, t.disclaimerCheck2, t.disclaimerCheck3].map((item, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2.5 p-3 rounded-card border ${
                    isDark ? 'bg-night-950/70 border-white/10' : 'bg-paper-50 border-ink-900/10'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-risk-low shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setShowDisclaimer(false);
                }}
                className={`px-5 py-3.5 rounded-card border font-semibold text-sm ${
                  isDark ? 'border-white/15 bg-night-950' : 'border-ink-900/15 bg-paper-50'
                }`}
              >
                {t.disclaimerCancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmTrip}
                className="flex-1 py-3.5 px-5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-bold text-sm flex items-center justify-center gap-2 shadow-card"
              >
                <Navigation className="w-4 h-4" />
                <span>{t.disclaimerConfirm}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <MobileBottomNav />
    </div>
  );
}
