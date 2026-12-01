import React from 'react';
import {
  AlertTriangle,
  Camera,
  ExternalLink,
  MapPin,
  Maximize2,
  Radio,
  RefreshCw,
  ShieldCheck,
  Signal,
  Thermometer,
  Video,
  VideoOff,
} from 'lucide-react';
import { AdminTruck } from '../../api/types';
import { isRealMdvrStreamConfigured } from '../../utils/fleetPresentation';

export type MdvrChannel = 'CH-1 FRONT' | 'CH-2 CABIN DMS';

export interface AdminMdvrPanelProps {
  selectedTruck: AdminTruck | null;
  liveFeedOpen: boolean;
  muted: boolean;
  channel: MdvrChannel;
  streamKey: number;
  vdoUrl: string;
  isDark: boolean;
  onChangeChannel: (channel: MdvrChannel) => void;
  onToggleFeed: (open: boolean) => void;
  onToggleMute: () => void;
  onReconnect: () => void;
}

export const AdminMdvrPanel: React.FC<AdminMdvrPanelProps> = ({
  selectedTruck,
  liveFeedOpen,
  muted,
  channel,
  streamKey,
  vdoUrl,
  isDark,
  onChangeChannel,
  onToggleFeed,
  onToggleMute,
  onReconnect,
}) => {
  const hasRealStream = isRealMdvrStreamConfigured(
    selectedTruck?.vdoStreamId,
    import.meta.env?.VITE_ENABLE_LIVE_MDVR === 'true'
  );

  if (!selectedTruck) {
    return (
      <section
        aria-label="MDVR Panel"
        className={`rounded-panel border p-6 text-center text-xs font-mono ${
          isDark
            ? 'bg-night-900 border-white/15 text-mist-300'
            : 'bg-white border-ink-900/15 text-ink-900/70'
        }`}
      >
        Select a backend fleet vehicle to inspect its MDVR preview panel.
      </section>
    );
  }

  return (
    <section
      aria-label="MDVR Panel"
      className={`rounded-panel border overflow-hidden ${
        isDark ? 'bg-night-900 border-white/15' : 'bg-white border-ink-900/15 shadow-sm'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'border-white/10' : 'border-ink-900/10'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              hasRealStream && liveFeedOpen
                ? 'bg-risk-blocked animate-pulse'
                : isDark
                  ? 'bg-amber-400/80'
                  : 'bg-amber-500'
            }`}
          />
          <Camera className="w-4 h-4 text-saffron-500 shrink-0" />
          <h2 className="font-display font-bold text-sm">
            AI MDVR Dashcam — {selectedTruck.reg} ({selectedTruck.driver})
          </h2>
          {!hasRealStream && (
            <span
              className={`px-2.5 py-0.5 rounded-pill border font-mono text-[10px] font-semibold uppercase ${
                isDark
                  ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              Demo preview / stream not connected
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['CH-1 FRONT', 'CH-2 CABIN DMS'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => onChangeChannel(ch)}
              className={`px-2.5 py-1 rounded-pill font-mono text-[11px] border transition-colors ${
                channel === ch
                  ? 'bg-chakra-500 border-chakra-500 text-always-white font-semibold'
                  : isDark
                    ? 'border-white/15 text-mist-300 hover:text-white'
                    : 'border-ink-900/15 text-ink-900/75 hover:text-ink-900'
              }`}
            >
              {ch}
            </button>
          ))}

          {liveFeedOpen ? (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                className={`px-2.5 py-1 rounded-pill font-mono text-[11px] border ${
                  isDark
                    ? 'border-white/15 text-mist-300 hover:text-white'
                    : 'border-ink-900/15 text-ink-900/75 hover:text-ink-900'
                }`}
              >
                {muted ? 'Unmute' : 'Mute'}
              </button>
              <button
                type="button"
                onClick={onReconnect}
                className={`p-1.5 rounded-pill border ${
                  isDark
                    ? 'border-white/15 text-mist-300 hover:text-white'
                    : 'border-ink-900/15 text-ink-900/75 hover:text-ink-900'
                }`}
                title="Reload preview"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <a
                href={vdoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-pill border font-mono text-[11px] ${
                  isDark
                    ? 'border-white/15 text-mist-300 hover:text-white'
                    : 'border-ink-900/15 text-ink-900/75 hover:text-ink-900'
                }`}
              >
                <ExternalLink className="w-3 h-3" />
                <span>Popout</span>
              </a>
              <button
                type="button"
                onClick={() => onToggleFeed(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-risk-blocked/15 text-risk-blocked font-mono text-[11px] font-semibold"
              >
                <VideoOff className="w-3 h-3" />
                <span>Stop</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onToggleFeed(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-saffron-500 hover:bg-saffron-600 text-always-white font-mono text-xs font-semibold"
            >
              <Video className="w-3.5 h-3.5" />
              <span>{hasRealStream ? 'Start Live View' : 'Open Demo Preview'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative aspect-[16/9] w-full bg-[#050914] overflow-hidden">
        {liveFeedOpen ? (
          <>
            <iframe
              key={`${selectedTruck.id}-${streamKey}-${channel}`}
              src={vdoUrl}
              title={`${hasRealStream ? 'MDVR Stream' : 'MDVR Demo Preview'} ${selectedTruck.reg}`}
              className="w-full h-full border-0"
              allow="autoplay; camera; microphone; fullscreen; picture-in-picture; display-capture"
              allowFullScreen
            />
            <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/75 text-always-white font-mono text-[11px] border border-white/15">
                <span
                  className={`w-2 h-2 rounded-full ${
                    hasRealStream ? 'bg-risk-blocked animate-pulse' : 'bg-amber-400'
                  }`}
                />
                {hasRealStream
                  ? `LIVE · ${channel} · ${selectedTruck.reg}`
                  : `DEMO PREVIEW · STREAM NOT CONNECTED · ${channel} · ${selectedTruck.reg}`}
              </span>
              <span className="px-2.5 py-1 rounded bg-black/75 text-amber-300 font-mono text-[11px] border border-white/15">
                ADAS: {selectedTruck.adasStatus}
              </span>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-saffron-500/15 border border-saffron-500/40 flex items-center justify-center">
              <Video className="w-7 h-7 text-saffron-500" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h3 className="font-display font-bold text-lg text-always-white">
                {selectedTruck.reg} — {hasRealStream ? 'MDVR Stream Standby' : 'Demo preview / stream not connected'}
              </h3>
              <p className="text-xs text-always-white/75 font-mono">
                Driver: {selectedTruck.driver} · Channel: {channel} · Profile ID: {selectedTruck.vdoStreamId}
              </p>
              {!hasRealStream && (
                <p className="text-[11px] text-amber-300/90 font-sans">
                  No live MDVR camera feed is connected to this vehicle. You can inspect the demo preview embed or switch channels below.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onToggleFeed(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm shadow-card"
              >
                <Radio className="w-4 h-4" />
                <span>{hasRealStream ? 'Open Live Dashcam View' : 'Open Demo Preview'}</span>
              </button>
              <a
                href={vdoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-card border border-white/20 text-always-white/90 hover:bg-white/10 text-xs font-mono"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{hasRealStream ? 'Fullscreen Stream' : 'Open External Preview'}</span>
              </a>
            </div>
          </div>
        )}
      </div>

      <div
        className={`px-4 py-3 border-t grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono ${
          isDark ? 'border-white/10 text-white' : 'border-ink-900/10 text-ink-900'
        }`}
      >
        <div className="flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 text-saffron-500 shrink-0" />
          <span className="truncate">{selectedTruck.corridor}</span>
        </div>
        <div className="flex items-center gap-2">
          <Thermometer className="w-3.5 h-3.5 text-chakra-500 shrink-0" />
          <span>Cargo: {selectedTruck.cargoTemp}</span>
        </div>
        <div className="flex items-center gap-2">
          {selectedTruck.status === 'Alert' ? (
            <AlertTriangle className="w-3.5 h-3.5 text-risk-blocked shrink-0" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-risk-low shrink-0" />
          )}
          <span>ADAS: {selectedTruck.adasStatus}</span>
        </div>
        <div className="flex items-center gap-2">
          <Signal className="w-3.5 h-3.5 text-risk-low shrink-0" />
          <span>
            MDVR {selectedTruck.mdvrChannels}CH · {hasRealStream ? selectedTruck.signal : 'Demo / Not connected'}
          </span>
        </div>
      </div>
    </section>
  );
};
