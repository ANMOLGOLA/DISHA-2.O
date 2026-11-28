import { AppLang, LANGUAGES } from '../i18n/translations';

let cachedVoices: SpeechSynthesisVoice[] = [];
let activeGuardTimer: ReturnType<typeof setTimeout> | null = null;

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) cachedVoices = list;
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function pickBestVoice(voices: SpeechSynthesisVoice[], lang: AppLang, locale: string): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const loc = locale.toLowerCase();
  const short = lang.toLowerCase();

  const score = (v: SpeechSynthesisVoice): number => {
    const vl = v.lang.toLowerCase();
    const vn = v.name.toLowerCase();
    let s = 0;
    if (vl === loc) s += 100;
    else if (vl.startsWith(short)) s += 70;
    else if ((short === 'as' || short === 'ne') && vl.startsWith('hi')) s += 45;
    else if (short === 'as' && vl.startsWith('bn')) s += 55;
    else if (vl === 'en-in') s += 30;
    else if (vl.startsWith('en')) s += 10;

    if (vn.includes('google') || vn.includes('natural') || vn.includes('neural') || vn.includes('swara') || vn.includes('heera')) {
      s += 18;
    }
    return s;
  };

  const sorted = [...voices].sort((a, b) => score(b) - score(a));
  return score(sorted[0]) > 0 ? sorted[0] : null;
}

export function speakText(
  text: string,
  lang: AppLang,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    callbacks?.onEnd?.();
    return;
  }

  stopSpeaking();
  const locale = LANGUAGES.find((l) => l.code === lang)?.speechLocale || 'en-IN';
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = locale;
  utter.rate = 0.96;
  utter.pitch = 1.0;

  const voices = loadVoices();
  const best = pickBestVoice(voices, lang, locale);
  if (best) {
    utter.voice = best;
    // Keep utter.lang aligned with selected voice when falling back so Chrome actually speaks it
    if (!best.lang.toLowerCase().startsWith(lang)) {
      utter.lang = best.lang;
    }
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (activeGuardTimer) {
      clearTimeout(activeGuardTimer);
      activeGuardTimer = null;
    }
    callbacks?.onEnd?.();
  };

  utter.onstart = () => {
    callbacks?.onStart?.();
  };
  utter.onend = finish;
  utter.onerror = finish;

  // Guard against Chrome speechSynthesis silently dropping onend
  const estMs = Math.max(4500, Math.min(24000, text.length * 95));
  activeGuardTimer = setTimeout(finish, estMs);

  try {
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utter);
  } catch {
    finish();
  }
}

export function stopSpeaking(): void {
  if (activeGuardTimer) {
    clearTimeout(activeGuardTimer);
    activeGuardTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    [index: number]: { transcript: string };
  }>;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function createSpeechRecognizer(lang: AppLang): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = LANGUAGES.find((l) => l.code === lang)?.speechLocale || 'en-IN';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  return rec;
}

export async function startMicLevelMonitor(
  onLevel: (level: number) => void
): Promise<() => void> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return () => { };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      stream.getTracks().forEach((t) => t.stop());
      return () => { };
    }
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    src.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    let rafId = 0;
    let stopped = false;

    const tick = () => {
      if (stopped) return;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / data.length / 255;
      onLevel(Math.min(1, avg * 2.4));
      rafId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => { });
      onLevel(0);
    };
  } catch {
    return () => { };
  }
}
