import { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Mic,
  Square,
  Volume2,
  Loader2,
  AlertTriangle,
  Play,
  RotateCcw,
  Truck,
  Send,
  Trash2,
  Activity,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { apiClient, SarathiApiError } from '../../api/client';
import {
  SarathiAudioFormat,
  SarathiRoutePreference,
  SarathiVoiceIntent,
  SarathiVoiceQueryResponse,
  Vehicle,
} from '../../api/types';

type VoiceStage = 'idle' | 'starting' | 'recording' | 'review' | 'processing' | 'playing';

interface AudioInputOption {
  deviceId: string;
  label: string;
}

interface AudioTrackDiagnostics {
  label: string;
  readyState: string;
  muted: boolean;
  enabled: boolean;
  sampleRate: number | null;
  channelCount: number | null;
}

interface CapturedRecording {
  blob: Blob;
  objectUrl: string;
  durationMs: number;
  chunkCount: number;
  chunkBytesTotal: number;
  mimeType: string;
  audioFormat: SarathiAudioFormat;
  createdAfterOnStop: boolean;
  peakLevel: number;
}

const MAX_RECORDING_SECONDS = 20;
const STARTING_INPUT_TIMEOUT_MS = 8000;
const MIN_AUDIO_BYTES = 256;
const MIN_MULTI_SEC_BYTES = 2048;
const MIN_SIGNAL_PEAK = 0.004;

const INTENT_LABELS: Record<SarathiVoiceIntent, string> = {
  corridor_weather: 'CORRIDOR WEATHER · मौसम',
  road_risk: 'ROAD RISK & DISRUPTIONS · सड़क स्थिति',
  route_options: 'ROUTE OPTIONS · मार्ग विकल्प',
  detour: 'DETOUR AVAILABILITY · वैकल्पिक मार्ग',
  vehicle_trip: 'VEHICLE ROUTE & ETA · वाहन यात्रा',
  unsupported: 'OUT OF SCOPE · समर्थित विषय नहीं',
};

const RECORDER_CANDIDATES: Array<{ mimeType: string; format: SarathiAudioFormat }> = [
  { mimeType: 'audio/webm;codecs=opus', format: 'webm' },
  { mimeType: 'audio/webm', format: 'webm' },
  { mimeType: 'audio/ogg;codecs=opus', format: 'ogg' },
  { mimeType: 'audio/ogg', format: 'ogg' },
  { mimeType: 'audio/mp4', format: 'm4a' },
  { mimeType: 'audio/wav', format: 'wav' },
];

const MIME_BY_FORMAT: Record<string, string> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  webm: 'audio/webm',
  flac: 'audio/flac',
  aac: 'audio/aac',
  m4a: 'audio/mp4',
};

const BAR_HEIGHTS = [32, 54, 78, 46, 92, 66, 84, 38, 96, 72, 58, 88, 44, 76, 94, 62];

function WaveformBars({ active, playing }: { active: boolean; playing: boolean }) {
  return (
    <div className="flex items-center gap-1.5 h-8" aria-hidden="true">
      {BAR_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className={`w-1.5 rounded-full transition-all duration-300 ${
            playing ? 'bg-chakra-500' : 'bg-saffron-500'
          }`}
          style={{
            height: active ? `${h}%` : '20%',
            opacity: active ? 0.95 : 0.3,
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

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return window.btoa(binary);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function pickRecorderConfig(): { mimeType?: string; format: SarathiAudioFormat } {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { format: 'webm' };
  }
  for (const candidate of RECORDER_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { format: 'webm' };
}

function inferAudioFormatFromMime(mimeType: string, fallback: SarathiAudioFormat): SarathiAudioFormat {
  const lower = mimeType.toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('opus')) return 'opus';
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('flac')) return 'flac';
  return fallback;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext || w.webkitAudioContext || null;
}

function readTrackDiagnostics(track: MediaStreamTrack | undefined): AudioTrackDiagnostics | null {
  if (!track) return null;
  const settings = typeof track.getSettings === 'function' ? track.getSettings() : {};
  return {
    label: track.label || 'Unnamed Audio Input',
    readyState: track.readyState,
    muted: Boolean(track.muted),
    enabled: Boolean(track.enabled),
    sampleRate: typeof settings.sampleRate === 'number' ? settings.sampleRate : null,
    channelCount: typeof settings.channelCount === 'number' ? settings.channelCount : null,
  };
}

function formatMicError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'माइक्रोफ़ोन की अनुमति अस्वीकार की गई। कृपया ब्राउज़र सेटिंग्स में माइक की अनुमति दें। (Microphone permission denied.)';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError' || err.name === 'OverconstrainedError') {
      return 'चयनित माइक्रोफ़ोन उपलब्ध नहीं मिला। कृपया दूसरा माइक्रोफ़ोन चुनें। (Selected microphone not found.)';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'माइक्रोफ़ोन किसी अन्य ऐप द्वारा उपयोग में है या पढ़ा नहीं जा सका। (Microphone busy or unreadable.)';
    }
  }
  return 'माइक्रोफ़ोन शुरू नहीं हो सका। कृपया अनुमति और डिवाइस जाँचकर पुनः प्रयास करें।';
}

function formatBackendError(err: unknown): string {
  if (err instanceof SarathiApiError) {
    const msg = err.message.toLowerCase();
    if (err.status === 0) {
      return err.message;
    }
    if (msg.includes('credits') || msg.includes('quota')) {
      return 'Sarvam वॉयस क्रेडिट समाप्त हो गए हैं या कोटा सीमा पूरी हो गई है। (Sarvam quota/credits exhausted.)';
    }
    if (msg.includes('unreachable') || msg.includes('timed out')) {
      return 'Sarvam वॉयस सेवा अभी उपलब्ध नहीं है या टाइमआउट हो गई है। कृपया थोड़ी देर बाद प्रयास करें।';
    }
    if (msg.includes('sarvam_api_key') || msg.includes('authentication')) {
      return 'बैकएंड पर Sarvam वॉयस कुंजी कॉन्फ़िगर नहीं है। कृपया सर्वर कॉन्फ़िगरेशन जाँचें।';
    }
    if (err.status === 422) {
      return 'आवाज़ स्पष्ट नहीं थी या ऑडियो मान्य नहीं है। कृपया फिर से बोलें।';
    }
    return err.message;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return 'सारथी उत्तर प्राप्त करने में समस्या आई। कृपया पुनः प्रयास करें।';
}

export function VoiceAgentHUD() {
  const {
    authUser,
    isVoiceAgentOpen,
    setVoiceAgentOpen,
    setVoiceStatus,
    originId,
    destinationId,
    routeMode,
  } = useAppStore();

  const [stage, setStage] = useState<VoiceStage>('idle');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [inputLevelPct, setInputLevelPct] = useState<number>(0);
  const [peakLevelPct, setPeakLevelPct] = useState<number>(0);
  const [audioInputs, setAudioInputs] = useState<AudioInputOption[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [trackDiag, setTrackDiag] = useState<AudioTrackDiagnostics | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [captured, setCaptured] = useState<CapturedRecording | null>(null);
  const [sentFormat, setSentFormat] = useState<SarathiAudioFormat | null>(null);
  const [result, setResult] = useState<SarathiVoiceQueryResponse | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recorderFallbackFormatRef = useRef<SarathiAudioFormat>('webm');
  const startedAtMsRef = useRef<number>(0);
  const signalConfirmedRef = useRef<boolean>(false);
  const peakLevelRef = useRef<number>(0);
  const cancelCaptureRef = useRef<boolean>(false);
  const silentAbortReasonRef = useRef<string | null>(null);
  const recordIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const localAudioElRef = useRef<HTMLAudioElement | null>(null);
  const capturedUrlRef = useRef<string | null>(null);
  const replyAudioRef = useRef<HTMLAudioElement | null>(null);
  const replyAudioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const refreshAudioDevices = useCallback(async (preferredDeviceId?: string) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`,
        }));
      if (!isMountedRef.current) return;
      setAudioInputs(inputs);
      if (preferredDeviceId && inputs.some((d) => d.deviceId === preferredDeviceId)) {
        setSelectedMicId(preferredDeviceId);
      } else {
        setSelectedMicId((prev) =>
          prev && inputs.some((d) => d.deviceId === prev) ? prev : inputs[0]?.deviceId || ''
        );
      }
    } catch {
      // Ignore enumerateDevices failures when permission is not yet granted
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-disconnected source node
      }
      sourceNodeRef.current = null;
    }
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Ignore already-disconnected analyser node
      }
      analyserRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    }
    if (isMountedRef.current) {
      setInputLevelPct(0);
    }
  }, []);

  const stopMicTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        track.onmute = null;
        track.onunmute = null;
        track.onended = null;
        track.stop();
      });
      mediaStreamRef.current = null;
    }
  }, []);

  const clearRecordTimers = useCallback(() => {
    if (recordIntervalRef.current) {
      clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    if (recordTimeoutRef.current) {
      clearTimeout(recordTimeoutRef.current);
      recordTimeoutRef.current = null;
    }
    if (startingTimeoutRef.current) {
      clearTimeout(startingTimeoutRef.current);
      startingTimeoutRef.current = null;
    }
  }, []);

  const stopLocalPlayback = useCallback(() => {
    if (localAudioElRef.current) {
      localAudioElRef.current.pause();
      localAudioElRef.current.currentTime = 0;
    }
  }, []);

  const revokeCapturedUrl = useCallback(() => {
    stopLocalPlayback();
    if (capturedUrlRef.current) {
      URL.revokeObjectURL(capturedUrlRef.current);
      capturedUrlRef.current = null;
    }
  }, [stopLocalPlayback]);

  const stopReplyPlayback = useCallback(() => {
    if (replyAudioRef.current) {
      replyAudioRef.current.onended = null;
      replyAudioRef.current.onerror = null;
      replyAudioRef.current.pause();
      replyAudioRef.current.currentTime = 0;
      replyAudioRef.current = null;
    }
  }, []);

  const revokeReplyAudioUrl = useCallback(() => {
    if (replyAudioUrlRef.current) {
      URL.revokeObjectURL(replyAudioUrlRef.current);
      replyAudioUrlRef.current = null;
    }
  }, []);

  const cleanupAllMedia = useCallback(() => {
    cancelCaptureRef.current = true;
    silentAbortReasonRef.current = null;
    clearRecordTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore already-stopped recorder
      }
    }
    mediaRecorderRef.current = null;
    stopAudioMeter();
    stopMicTracks();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    stopReplyPlayback();
    revokeReplyAudioUrl();
    revokeCapturedUrl();
    if (isMountedRef.current) {
      setCaptured(null);
      setSentFormat(null);
      setTrackDiag(null);
      setPeakLevelPct(0);
      setStage('idle');
      setElapsedSec(0);
      setVoiceStatus('idle');
    }
  }, [
    clearRecordTimers,
    revokeCapturedUrl,
    revokeReplyAudioUrl,
    setVoiceStatus,
    stopAudioMeter,
    stopMicTracks,
    stopReplyPlayback,
  ]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cleanupAllMedia();
    };
  }, [cleanupAllMedia]);

  useEffect(() => {
    if (!isVoiceAgentOpen) {
      cleanupAllMedia();
      return;
    }
    let mounted = true;
    void refreshAudioDevices();
    if (authUser?.role === 'admin') {
      apiClient
        .getVehicles()
        .then((list) => {
          if (mounted && Array.isArray(list)) {
            setVehicles(list);
          }
        })
        .catch(() => {
          // Vehicle dropdown remains optional if fleet endpoint is unavailable
        });
    } else if (authUser?.role === 'driver') {
      apiClient
        .getDriverVehicle()
        .then((res) => {
          if (!mounted) return;
          if (res.assigned && res.vehicle) {
            const v = res.vehicle;
            setVehicles([
              {
                id: v.id,
                name: v.callsign || v.name || v.id,
                cargo: v.cargo || 'Assigned Freight',
                status: 'On Route',
                current_km: 0,
                total_km: 0,
                eta_min: Math.round(v.eta_min ?? 0),
                delay_min: Math.round(v.delay_min ?? 0),
                origin: 'Guwahati',
                destination: 'Silchar',
                at_risk: false,
                active_segment_id: '',
                assigned_route_id: v.route_id ?? undefined,
                speed_kmh: Math.round(v.speed_kmh ?? 0),
              },
            ]);
            setSelectedVehicleId(v.id);
          } else {
            setVehicles([]);
            setSelectedVehicleId('');
          }
        })
        .catch(() => {
          if (!mounted) return;
          setVehicles([]);
          setSelectedVehicleId('');
        });
    } else {
      setVehicles([]);
      setSelectedVehicleId('');
    }

    const handleDeviceChange = () => {
      void refreshAudioDevices();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);

    return () => {
      mounted = false;
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
    };
  }, [isVoiceAgentOpen, authUser?.role, cleanupAllMedia, refreshAudioDevices]);

  const playReplyUrl = useCallback(
    async (url: string) => {
      stopLocalPlayback();
      stopReplyPlayback();
      setPlaybackError(null);
      const audio = new Audio(url);
      replyAudioRef.current = audio;

      audio.onended = () => {
        replyAudioRef.current = null;
        setStage('idle');
        setVoiceStatus('idle');
      };
      audio.onerror = () => {
        replyAudioRef.current = null;
        setStage('idle');
        setVoiceStatus('idle');
        setPlaybackError(
          'उत्तर का ऑडियो चलाने में समस्या आई। कृपया Replay दबाएँ। (Audio playback failed.)'
        );
      };

      setStage('playing');
      setVoiceStatus('speaking');
      try {
        await audio.play();
      } catch {
        replyAudioRef.current = null;
        setStage('idle');
        setVoiceStatus('idle');
        setPlaybackError(
          'ब्राउज़र ने ऑडियो अपने आप चलने से रोका। सुनने के लिए Replay दबाएँ। (Tap Replay to hear reply.)'
        );
      }
    },
    [setVoiceStatus, stopLocalPlayback, stopReplyPlayback]
  );

  const submitCapturedRecording = useCallback(
    async (recording: CapturedRecording) => {
      if (
        recording.blob.size < MIN_AUDIO_BYTES ||
        recording.peakLevel < MIN_SIGNAL_PEAK ||
        (recording.durationMs >= 1500 && recording.blob.size < MIN_MULTI_SEC_BYTES)
      ) {
        setStage('review');
        setVoiceStatus('idle');
        setErrorMsg(
          'रिकॉर्डिंग में कोई स्पष्ट आवाज़ नहीं मिली (silent/near-empty clip)। कृपया सही माइक्रोफ़ोन चुनकर पुनः रिकॉर्ड करें।'
        );
        return;
      }

      stopLocalPlayback();
      stopReplyPlayback();
      setStage('processing');
      setVoiceStatus('processing');
      setErrorMsg(null);
      setPlaybackError(null);
      setResult(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const buffer = await recording.blob.arrayBuffer();
        const audioBase64 = arrayBufferToBase64(buffer);
        const exactFormat = inferAudioFormatFromMime(
          recording.blob.type || recording.mimeType,
          recording.audioFormat
        );
        setSentFormat(exactFormat);

        const preference: SarathiRoutePreference =
          routeMode === 'compare' ? 'balanced' : routeMode;

        const response = await apiClient.querySarathiVoice(
          {
            audio_base64: audioBase64,
            audio_format: exactFormat,
            language_code: 'hi-IN',
            vehicle_id: selectedVehicleId || null,
            origin: originId || 'guwahati',
            destination: destinationId || 'silchar',
            preference,
          },
          controller.signal
        );

        abortControllerRef.current = null;
        setResult(response);

        const mimeType =
          response.audio_mime_type || MIME_BY_FORMAT[response.audio_format] || 'audio/wav';
        revokeReplyAudioUrl();
        const audioBlob = base64ToBlob(response.audio_base64, mimeType);
        const objectUrl = URL.createObjectURL(audioBlob);
        replyAudioUrlRef.current = objectUrl;

        await playReplyUrl(objectUrl);
      } catch (err) {
        abortControllerRef.current = null;
        if (err instanceof DOMException && err.name === 'AbortError') {
          setStage('review');
          setVoiceStatus('idle');
          return;
        }
        setResult(null);
        setStage('review');
        setVoiceStatus('idle');
        setErrorMsg(formatBackendError(err));
      }
    },
    [
      destinationId,
      originId,
      playReplyUrl,
      revokeReplyAudioUrl,
      routeMode,
      selectedVehicleId,
      setVoiceStatus,
      stopLocalPlayback,
      stopReplyPlayback,
    ]
  );

  const stopRecording = useCallback(() => {
    clearRecordTimers();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      if (!signalConfirmedRef.current) {
        silentAbortReasonRef.current =
          'माइक्रोफ़ोन से कोई आवाज़ सिग्नल प्राप्त नहीं हुआ (0% input level)। कृपया ऊपर सही माइक्रोफ़ोन चुनें और फिर बोलें।';
      }
      cancelCaptureRef.current = false;
      recorder.stop();
    } else {
      cancelCaptureRef.current = true;
      stopAudioMeter();
      stopMicTracks();
      setStage('idle');
      setElapsedSec(0);
      setVoiceStatus('idle');
    }
  }, [clearRecordTimers, setVoiceStatus, stopAudioMeter, stopMicTracks]);

  const startRecording = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'यह ब्राउज़र ऑडियो रिकॉर्डिंग सपोर्ट नहीं करता। (Microphone recording is not supported in this browser.)'
      );
      return;
    }

    stopReplyPlayback();
    revokeReplyAudioUrl();
    revokeCapturedUrl();
    setCaptured(null);
    setSentFormat(null);
    setTrackDiag(null);
    setInputLevelPct(0);
    setPeakLevelPct(0);
    setErrorMsg(null);
    setPlaybackError(null);
    setResult(null);
    setElapsedSec(0);
    signalConfirmedRef.current = false;
    peakLevelRef.current = 0;
    cancelCaptureRef.current = false;
    silentAbortReasonRef.current = null;
    setStage('starting');

    const constraints: MediaStreamConstraints = selectedMicId
      ? {
          audio: {
            deviceId: { exact: selectedMicId },
          },
        }
      : { audio: true };

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      setStage('idle');
      setVoiceStatus('idle');
      setErrorMsg(formatMicError(err));
      return;
    }

    if (cancelCaptureRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      setStage('idle');
      setVoiceStatus('idle');
      return;
    }

    const audioTrack = stream.getAudioTracks()[0];
    const activeSettings = audioTrack?.getSettings?.();
    await refreshAudioDevices(activeSettings?.deviceId || selectedMicId);

    const initialDiag = readTrackDiagnostics(audioTrack);
    setTrackDiag(initialDiag);

    if (!audioTrack || audioTrack.readyState !== 'live') {
      stream.getTracks().forEach((track) => track.stop());
      setStage('idle');
      setVoiceStatus('idle');
      setErrorMsg(
        'चयनित माइक्रोफ़ोन ट्रैक लाइव नहीं है (readyState != live)। कृपया दूसरा माइक्रोफ़ोन चुनें।'
      );
      return;
    }

    audioTrack.onmute = () => setTrackDiag(readTrackDiagnostics(audioTrack));
    audioTrack.onunmute = () => setTrackDiag(readTrackDiagnostics(audioTrack));
    audioTrack.onended = () => setTrackDiag(readTrackDiagnostics(audioTrack));

    mediaStreamRef.current = stream;

    // Set up Web Audio input meter before starting capture so we detect live signal.
    const AudioCtx = getAudioContextConstructor();
    if (AudioCtx) {
      try {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        sourceNodeRef.current = source;
        analyserRef.current = analyser;
      } catch {
        stopAudioMeter();
      }
    }

    const { mimeType, format } = pickRecorderConfig();
    recorderFallbackFormatRef.current = format;
    chunksRef.current = [];

    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stopAudioMeter();
        stopMicTracks();
        setStage('idle');
        setVoiceStatus('idle');
        setErrorMsg('ऑडियो रिकॉर्डर शुरू नहीं हो सका। कृपया ब्राउज़र अनुमतियाँ जाँचें।');
        return;
      }
    }

    mediaRecorderRef.current = recorder;

    const activateLiveRecordingUI = () => {
      if (signalConfirmedRef.current || cancelCaptureRef.current) return;
      signalConfirmedRef.current = true;
      if (startingTimeoutRef.current) {
        clearTimeout(startingTimeoutRef.current);
        startingTimeoutRef.current = null;
      }
      startedAtMsRef.current = performance.now();
      setElapsedSec(0);
      setStage('recording');
      setVoiceStatus('listening');

      recordIntervalRef.current = setInterval(() => {
        setElapsedSec((prev) => Math.min(MAX_RECORDING_SECONDS, prev + 1));
      }, 1000);

      recordTimeoutRef.current = setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          cancelCaptureRef.current = false;
          mediaRecorderRef.current.stop();
        }
      }, MAX_RECORDING_SECONDS * 1000);
    };

    const startMeterLoop = () => {
      const analyser = analyserRef.current;
      if (!analyser) {
        // Fallback if Web Audio API is unavailable: activate once track is live
        if (audioTrack.readyState === 'live' && !audioTrack.muted) {
          activateLiveRecordingUI();
        }
        return;
      }
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (!analyserRef.current || cancelCaptureRef.current) return;
        analyserRef.current.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 1) {
          const sample = (data[i] - 128) / 128;
          sumSq += sample * sample;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const pct = Math.min(100, Math.round(rms * 400));
        peakLevelRef.current = Math.max(peakLevelRef.current, rms);
        setInputLevelPct(pct);
        setPeakLevelPct((prev) => Math.max(prev, pct));

        if (
          !signalConfirmedRef.current &&
          audioTrack.readyState === 'live' &&
          !audioTrack.muted &&
          recorder.state === 'recording' &&
          rms >= MIN_SIGNAL_PEAK
        ) {
          activateLiveRecordingUI();
        }

        meterRafRef.current = requestAnimationFrame(tick);
      };
      meterRafRef.current = requestAnimationFrame(tick);
    };

    recorder.onstart = () => {
      if (cancelCaptureRef.current) {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
        return;
      }
      startMeterLoop();
      startingTimeoutRef.current = setTimeout(() => {
        if (!signalConfirmedRef.current && mediaRecorderRef.current?.state === 'recording') {
          silentAbortReasonRef.current =
            'माइक्रोफ़ोन लाइव था लेकिन 8 सेकंड तक कोई ऑडियो इनपुट नहीं मिला (0% input level)। कृपया ड्रॉपडाउन से सही लैपटॉप माइक्रोफ़ोन चुनें।';
          cancelCaptureRef.current = false;
          mediaRecorderRef.current.stop();
        }
      }, STARTING_INPUT_TIMEOUT_MS);
    };

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      clearRecordTimers();
      stopAudioMeter();
      stopMicTracks();
      mediaRecorderRef.current = null;
      chunksRef.current = [];
      setStage('idle');
      setElapsedSec(0);
      setVoiceStatus('idle');
      setErrorMsg('रिकॉर्डिंग के दौरान त्रुटि हुई। कृपया पुनः प्रयास करें।');
    };

    recorder.onstop = () => {
      clearRecordTimers();
      stopAudioMeter();
      stopMicTracks();
      mediaRecorderRef.current = null;
      const durationMs =
        startedAtMsRef.current > 0
          ? Math.max(0, Math.round(performance.now() - startedAtMsRef.current))
          : 0;
      startedAtMsRef.current = 0;
      setElapsedSec(0);

      const collectedChunks = chunksRef.current;
      chunksRef.current = [];
      const peak = peakLevelRef.current;
      const abortMsg = silentAbortReasonRef.current;
      silentAbortReasonRef.current = null;

      if (cancelCaptureRef.current) {
        setStage('idle');
        setVoiceStatus('idle');
        return;
      }

      if (abortMsg) {
        setStage('idle');
        setVoiceStatus('idle');
        setErrorMsg(abortMsg);
        return;
      }

      const chunkBytesTotal = collectedChunks.reduce((sum, c) => sum + c.size, 0);
      const actualMime =
        recorder.mimeType ||
        collectedChunks.find((c) => Boolean(c.type))?.type ||
        mimeType ||
        MIME_BY_FORMAT[recorderFallbackFormatRef.current];
      const actualFormat = inferAudioFormatFromMime(actualMime, recorderFallbackFormatRef.current);
      // Final Blob is created strictly inside onstop after all ondataavailable chunks are collected.
      const finalBlob = new Blob(collectedChunks, { type: actualMime });

      if (
        collectedChunks.length === 0 ||
        finalBlob.size < MIN_AUDIO_BYTES ||
        peak < MIN_SIGNAL_PEAK ||
        (durationMs >= 1500 && finalBlob.size < MIN_MULTI_SEC_BYTES)
      ) {
        setStage('idle');
        setVoiceStatus('idle');
        setErrorMsg(
          `रिकॉर्ड किया गया ऑडियो मौन या बहुत छोटा था (${finalBlob.size.toLocaleString()} bytes, peak ${Math.round(peak * 400)}%)। इसे /voice/query पर नहीं भेजा गया — कृपया ऊपर सही माइक्रोफ़ोन चुनें।`
        );
        return;
      }

      const objectUrl = URL.createObjectURL(finalBlob);
      capturedUrlRef.current = objectUrl;

      setCaptured({
        blob: finalBlob,
        objectUrl,
        durationMs,
        chunkCount: collectedChunks.length,
        chunkBytesTotal,
        mimeType: finalBlob.type || actualMime,
        audioFormat: actualFormat,
        createdAfterOnStop: true,
        peakLevel: peak,
      });
      setStage('review');
      setVoiceStatus('idle');
    };

    try {
      // Start without a timeslice so the browser emits a complete container when stopped.
      recorder.start();
    } catch {
      clearRecordTimers();
      stopAudioMeter();
      stopMicTracks();
      mediaRecorderRef.current = null;
      setStage('idle');
      setVoiceStatus('idle');
      setErrorMsg('रिकॉर्डिंग शुरू नहीं हो सकी। कृपया पुनः प्रयास करें।');
    }
  }, [
    clearRecordTimers,
    refreshAudioDevices,
    revokeCapturedUrl,
    revokeReplyAudioUrl,
    selectedMicId,
    setVoiceStatus,
    stopAudioMeter,
    stopMicTracks,
    stopReplyPlayback,
  ]);

  const handlePrimaryTap = useCallback(() => {
    if (stage === 'idle' || stage === 'review') {
      void startRecording();
    } else if (stage === 'recording') {
      stopRecording();
    } else if (stage === 'playing') {
      stopReplyPlayback();
      setStage('idle');
      setVoiceStatus('idle');
    }
  }, [stage, startRecording, stopRecording, stopReplyPlayback, setVoiceStatus]);

  const handleCancel = useCallback(() => {
    if (stage === 'starting' || stage === 'recording') {
      cancelCaptureRef.current = true;
      clearRecordTimers();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        stopAudioMeter();
        stopMicTracks();
        chunksRef.current = [];
        setStage('idle');
        setElapsedSec(0);
        setVoiceStatus('idle');
      }
      return;
    }

    if (stage === 'processing') {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      setStage(captured ? 'review' : 'idle');
      setVoiceStatus('idle');
      return;
    }

    if (stage === 'playing') {
      stopReplyPlayback();
      setStage('idle');
      setVoiceStatus('idle');
    }
  }, [
    captured,
    clearRecordTimers,
    setVoiceStatus,
    stage,
    stopAudioMeter,
    stopMicTracks,
    stopReplyPlayback,
  ]);

  const handleDiscardCaptured = useCallback(() => {
    revokeCapturedUrl();
    setCaptured(null);
    setSentFormat(null);
    setErrorMsg(null);
    setStage('idle');
    setVoiceStatus('idle');
  }, [revokeCapturedUrl, setVoiceStatus]);

  const handlePlayCaptured = useCallback(() => {
    const el = localAudioElRef.current;
    if (!el) return;
    stopReplyPlayback();
    el.currentTime = 0;
    void el.play().catch(() => {
      setErrorMsg('रिकॉर्ड की गई ऑडियो ब्राउज़र में चल नहीं सकी।');
    });
  }, [stopReplyPlayback]);

  const handleReplay = useCallback(() => {
    if (replyAudioUrlRef.current) {
      void playReplyUrl(replyAudioUrlRef.current);
    }
  }, [playReplyUrl]);

  useEffect(() => {
    if (!isVoiceAgentOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.code === 'Space' && !isFormField && stage !== 'starting' && stage !== 'processing') {
        e.preventDefault();
        handlePrimaryTap();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        setVoiceAgentOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handlePrimaryTap, isVoiceAgentOpen, setVoiceAgentOpen, stage]);

  if (!isVoiceAgentOpen) return null;

  const selectedMicLabel =
    audioInputs.find((d) => d.deviceId === selectedMicId)?.label ||
    trackDiag?.label ||
    'Browser Default (granted on tap)';

  const provenanceBadge = result
    ? result.provenance.is_live
      ? { label: 'LIVE WEATHER', cls: 'bg-risk-low/20 text-risk-low border-risk-low/40' }
      : result.provenance.data_source === 'cached'
        ? { label: 'CACHED · NOT LIVE', cls: 'bg-chakra-500/20 text-always-white border-chakra-500/40' }
        : { label: 'SIMULATED · NOT LIVE', cls: 'bg-saffron-500/20 text-saffron-500 border-saffron-500/40' }
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-start sm:justify-center px-4 pt-20 pb-8 overflow-y-auto"
      style={{ background: 'rgba(7,13,31,0.96)', backdropFilter: 'blur(14px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sarathi Hindi/Hinglish Push-to-Talk Voice Assistant"
    >
      {/* Top Bar */}
      <div className="fixed top-0 left-0 right-0 flex items-center justify-between px-4 sm:px-8 py-3.5 border-b border-white/10 bg-night-950/90 backdrop-blur-md z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-display font-bold text-lg sm:text-xl text-always-white tracking-tight">
            DISHA
          </span>
          <span className="font-devanagari text-saffron-500 text-base sm:text-lg">सारथी</span>
          <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono px-2.5 py-0.5 rounded-pill bg-saffron-500/20 text-always-white border border-saffron-500/40 truncate">
            <Mic className="w-3 h-3 text-saffron-500 shrink-0" />
            <span>HINDI / HINGLISH · PUSH TO TALK</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setVoiceAgentOpen(false)}
          className="w-9 h-9 flex items-center justify-center rounded-full border border-white/15 hover:bg-white/10 text-always-white transition-colors shrink-0"
          aria-label="Close voice assistant"
        >
          <X size={16} />
        </button>
      </div>

      <div className="w-full max-w-lg flex flex-col items-center">
        {/* Compact Microphone & Optional Vehicle Selectors */}
        <div className="w-full mb-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-card border border-white/10 bg-white/5">
            <label
              htmlFor="sarathi-mic-select"
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-always-white/75"
            >
              <Mic className="w-3.5 h-3.5 text-saffron-500" />
              <span>Microphone</span>
            </label>
            <select
              id="sarathi-mic-select"
              value={selectedMicId}
              disabled={stage === 'starting' || stage === 'recording' || stage === 'processing'}
              onChange={(e) => setSelectedMicId(e.target.value)}
              className="max-w-full sm:max-w-[270px] bg-night-900 border border-white/15 rounded-card px-2.5 py-1 text-xs font-mono text-always-white focus:outline-none focus:border-saffron-500 disabled:opacity-50"
            >
              {audioInputs.length === 0 ? (
                <option value="">Browser Default (allow mic to list)</option>
              ) : (
                audioInputs.map((mic) => (
                  <option key={mic.deviceId} value={mic.deviceId}>
                    {mic.label}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-card border border-white/10 bg-white/5">
            <label
              htmlFor="sarathi-vehicle-select"
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-always-white/75"
            >
              <Truck className="w-3.5 h-3.5 text-saffron-500" />
              <span>{authUser?.role === 'driver' ? 'Assigned Vehicle (ETA)' : 'Selected Vehicle (ETA)'}</span>
            </label>
            {authUser?.role === 'driver' ? (
              <span className="text-xs font-mono text-always-white">
                {vehicles[0] ? `${vehicles[0].name} (${vehicles[0].id})` : 'Pending Admin Assignment'}
              </span>
            ) : (
              <select
                id="sarathi-vehicle-select"
                value={selectedVehicleId}
                disabled={stage === 'starting' || stage === 'recording' || stage === 'processing'}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="bg-night-900 border border-white/15 rounded-card px-2.5 py-1 text-xs font-mono text-always-white focus:outline-none focus:border-saffron-500 disabled:opacity-50"
              >
                <option value="">No vehicle selected</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.id})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Central Push-to-Talk Control */}
        <div className="relative flex items-center justify-center mb-4">
          {(stage === 'recording' || stage === 'playing') && (
            <div
              className={`absolute w-36 h-36 rounded-full border animate-ping ${
                stage === 'recording' ? 'border-saffron-500/35' : 'border-chakra-500/35'
              }`}
              style={{ animationDuration: '1.6s' }}
            />
          )}

          <button
            type="button"
            disabled={stage === 'starting' || stage === 'processing'}
            onClick={handlePrimaryTap}
            className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-saffron-500/50 disabled:cursor-wait ${
              stage === 'idle' || stage === 'review'
                ? 'bg-night-800 border-2 border-saffron-500/60 hover:border-saffron-500 hover:scale-105'
                : stage === 'recording'
                  ? 'bg-risk-blocked/25 border-2 border-risk-blocked scale-105'
                  : stage === 'starting' || stage === 'processing'
                    ? 'bg-saffron-500/20 border-2 border-saffron-500/60'
                    : 'bg-chakra-500/25 border-2 border-chakra-500 scale-105'
            }`}
            aria-label={
              stage === 'idle' || stage === 'review'
                ? 'Tap to record in Hindi or Hinglish'
                : stage === 'starting'
                  ? 'Waiting for live microphone audio'
                  : stage === 'recording'
                    ? 'Stop recording'
                    : stage === 'processing'
                      ? 'Processing voice question'
                      : 'Stop audio playback'
            }
          >
            {(stage === 'idle' || stage === 'review') && <Mic size={34} className="text-saffron-500" />}
            {stage === 'recording' && <Square size={28} className="text-risk-blocked fill-risk-blocked" />}
            {(stage === 'starting' || stage === 'processing') && (
              <Loader2 size={32} className="text-saffron-500 animate-spin" />
            )}
            {stage === 'playing' && <Volume2 size={34} className="text-always-white" />}
            <span className="font-mono text-[10px] uppercase tracking-wider text-always-white/85">
              {stage === 'idle' && 'Tap to Speak'}
              {stage === 'review' && 'Record Again'}
              {stage === 'starting' && 'Listening…'}
              {stage === 'recording' && `${elapsedSec}s / ${MAX_RECORDING_SECONDS}s`}
              {stage === 'processing' && 'Processing'}
              {stage === 'playing' && 'Stop Audio'}
            </span>
          </button>
        </div>

        {/* Status Text */}
        <p className="font-mono text-xs text-always-white/80 mb-2.5 text-center">
          {stage === 'idle' && 'माइक दबाकर हिंदी या Hinglish में बोलें (अधिकतम 20 सेकंड)'}
          {stage === 'starting' && 'माइक लाइव है — आवाज़ सिग्नल की जाँच हो रही है, बोलना शुरू करें…'}
          {stage === 'recording' &&
            `रिकॉर्डिंग चालू है (${elapsedSec}/${MAX_RECORDING_SECONDS}s) — पूरा बोलकर Stop दबाएँ`}
          {stage === 'review' && 'नीचे अपनी रिकॉर्डिंग सुनें और जाँचकर /voice/query पर भेजें'}
          {stage === 'processing' && 'सारथी आपकी बात समझकर उत्तर तैयार कर रहा है…'}
          {stage === 'playing' && 'सारथी का हिंदी उत्तर चल रहा है…'}
        </p>

        {/* Live Input-Level Meter + Chosen Track Diagnostics */}
        {(stage === 'starting' || stage === 'recording' || trackDiag) && (
          <div className="w-full mb-3 px-3.5 py-2.5 rounded-panel border border-white/10 bg-white/5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-always-white/80 truncate">
                <Activity className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
                <span className="truncate">{selectedMicLabel}</span>
              </span>
              <span className="text-always-white/70 shrink-0">
                level {inputLevelPct}% · peak {peakLevelPct}%
              </span>
            </div>

            <div
              className="w-full h-2.5 rounded-full bg-night-900 border border-white/10 overflow-hidden"
              role="progressbar"
              aria-label="Live microphone input level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={inputLevelPct}
            >
              <div
                className={`h-full transition-all duration-75 ${
                  inputLevelPct >= 8 ? 'bg-risk-low' : inputLevelPct > 0 ? 'bg-saffron-500' : 'bg-white/15'
                }`}
                style={{ width: `${inputLevelPct}%` }}
              />
            </div>

            {trackDiag && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px] font-mono text-always-white/70">
                <span>state: {trackDiag.readyState}</span>
                <span>muted: {String(trackDiag.muted)}</span>
                <span>enabled: {String(trackDiag.enabled)}</span>
                <span>sampleRate: {trackDiag.sampleRate ?? 'n/a'}</span>
                <span>channels: {trackDiag.channelCount ?? 'n/a'}</span>
                <span className="truncate">track: {trackDiag.label}</span>
              </div>
            )}
          </div>
        )}

        <WaveformBars active={stage === 'recording' || stage === 'playing'} playing={stage === 'playing'} />

        {(stage === 'starting' || stage === 'recording' || stage === 'processing' || stage === 'playing') && (
          <div className="mt-3 flex items-center gap-2.5">
            {stage === 'recording' && (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors"
              >
                <Square size={12} className="fill-current" />
                <span>Stop Recording · रोकें</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill border border-white/20 bg-white/5 hover:bg-white/15 text-always-white text-xs font-mono transition-colors"
            >
              <X size={12} />
              <span>{stage === 'playing' ? 'Stop' : 'Cancel · रद्द करें'}</span>
            </button>
          </div>
        )}

        {/* Diagnostic Recording Preview & Capture Metadata */}
        {captured && (
          <div className="mt-4 w-full px-4 py-3.5 rounded-panel border border-saffron-500/35 bg-white/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-saffron-500">
                RECORDED CLIP DIAGNOSTIC (PRE-SEND)
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-pill border border-white/15 text-always-white/75">
                onstop blob: {captured.createdAfterOnStop ? 'yes' : 'no'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-always-white/85">
              <div className="px-2.5 py-1.5 rounded-card bg-night-900/80 border border-white/10">
                <span className="text-always-white/50 block text-[10px]">DURATION</span>
                <span>{(captured.durationMs / 1000).toFixed(2)} s</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-card bg-night-900/80 border border-white/10">
                <span className="text-always-white/50 block text-[10px]">FINAL BLOB SIZE</span>
                <span>{captured.blob.size.toLocaleString()} bytes</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-card bg-night-900/80 border border-white/10">
                <span className="text-always-white/50 block text-[10px]">BLOB MIME TYPE</span>
                <span className="break-all">{captured.mimeType}</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-card bg-night-900/80 border border-white/10">
                <span className="text-always-white/50 block text-[10px]">AUDIO_FORMAT SENT</span>
                <span>{sentFormat ?? captured.audioFormat}</span>
              </div>
              <div className="col-span-2 px-2.5 py-1.5 rounded-card bg-night-900/80 border border-white/10">
                <span className="text-always-white/50 block text-[10px]">ONDATAAVAILABLE CHUNKS</span>
                <span>
                  {captured.chunkCount} chunk(s) · {captured.chunkBytesTotal.toLocaleString()} bytes
                </span>
              </div>
            </div>

            <audio
              ref={localAudioElRef}
              controls
              src={captured.objectUrl}
              className="w-full h-9"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePlayCaptured}
                disabled={stage === 'starting' || stage === 'recording' || stage === 'processing'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill border border-white/20 bg-white/10 hover:bg-white/20 text-always-white text-xs font-mono transition-colors disabled:opacity-50"
              >
                <Play size={12} />
                <span>Play back my recording</span>
              </button>

              <button
                type="button"
                onClick={() => void submitCapturedRecording(captured)}
                disabled={stage === 'starting' || stage === 'recording' || stage === 'processing'}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Send size={12} />
                <span>Send to Sarathi · भेजें</span>
              </button>

              <button
                type="button"
                onClick={handleDiscardCaptured}
                disabled={stage === 'starting' || stage === 'recording' || stage === 'processing'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill border border-white/15 text-always-white/75 hover:text-always-white hover:bg-white/10 text-xs font-mono transition-colors disabled:opacity-50"
              >
                <Trash2 size={12} />
                <span>Discard</span>
              </button>
            </div>
          </div>
        )}

        {/* User-Facing Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mt-4 w-full px-4 py-3 rounded-panel border border-risk-blocked/50 bg-risk-blocked/15 text-always-white text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-risk-blocked shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {playbackError && (
          <div
            role="alert"
            className="mt-3 w-full px-4 py-2.5 rounded-panel border border-risk-high/50 bg-risk-high/15 text-always-white text-xs flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-risk-high shrink-0 mt-0.5" />
            <span>{playbackError}</span>
          </div>
        )}

        {/* Transcript, Grounded Answer & Provenance */}
        {result && (
          <div className="mt-4 w-full px-4 py-4 rounded-panel border border-white/15 bg-white/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-saffron-500">
                {INTENT_LABELS[result.intent]}
              </span>
              {provenanceBadge && (
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded-pill border ${provenanceBadge.cls}`}
                >
                  {provenanceBadge.label}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-always-white/80">
              <div className="px-2 py-1 rounded bg-night-900/70 border border-white/10">
                <span className="text-always-white/50 block">LANGUAGE</span>
                <span>{result.detected_language || 'unknown'}</span>
              </div>
              <div className="px-2 py-1 rounded bg-night-900/70 border border-white/10">
                <span className="text-always-white/50 block">INTENT</span>
                <span>{result.intent}</span>
              </div>
              <div className="px-2 py-1 rounded bg-night-900/70 border border-white/10">
                <span className="text-always-white/50 block">SUPPORTED</span>
                <span>{String(result.supported)}</span>
              </div>
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-always-white/50">
                आपने पूछा (Transcript)
              </p>
              <p className="font-sans text-xs sm:text-sm text-always-white/90 mt-0.5">
                {result.transcript}
              </p>
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-always-white/50">
                  सारथी उत्तर (Answer)
                </p>
                {stage === 'idle' && (
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill border border-white/15 bg-white/5 hover:bg-white/15 text-[11px] font-mono text-always-white transition-colors"
                  >
                    {playbackError ? <RotateCcw size={11} /> : <Play size={11} />}
                    <span>Replay</span>
                  </button>
                )}
              </div>
              <p className="font-sans text-sm sm:text-base text-always-white leading-relaxed">
                {result.answer_text}
              </p>
            </div>

            <div className="border-t border-white/10 pt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-always-white/55">
              <span>
                {result.provenance.stt_provider} → {result.provenance.tts_provider}
              </span>
              {result.provenance.weather_provider && (
                <span>{result.provenance.weather_provider}</span>
              )}
            </div>
          </div>
        )}

        {/* Supported Scope Hint */}
        <p className="mt-4 text-[11px] text-always-white/55 text-center leading-relaxed">
          समर्थित विषय: NH-6 मौसम, सड़क जोखिम/बाधा, मार्ग विकल्प, वैकल्पिक बाईपास और चयनित वाहन का ETA।
        </p>

        <div className="mt-3 hidden sm:flex gap-5 text-[11px] text-always-white/45 font-mono">
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10">Space</kbd> mic / stop
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10">Esc</kbd> close
          </span>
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
