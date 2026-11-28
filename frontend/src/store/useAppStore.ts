import { create } from 'zustand';
import {
  Segment,
  Place,
  RouteResponse,
  RouteMode,
  AppEvent,
  SimulateEventType,
} from '../api/types';
import { apiClient, adaptEventItem, getEventsWsUrl } from '../api/client';
import { AppLang } from '../i18n/translations';

export type AppTheme = 'dark' | 'light';

interface AppState {
  theme: AppTheme;
  toggleTheme: () => void;

  lang: AppLang;
  setLang: (lang: AppLang) => void;

  activeTripBanner: boolean;
  setActiveTripBanner: (active: boolean) => void;
  configureTrip: (origin: string, destination: string, mode: RouteMode) => Promise<void>;

  isVoiceAgentOpen: boolean;
  voiceStatus: 'idle' | 'listening' | 'speaking';
  setVoiceAgentOpen: (open: boolean) => void;
  setVoiceStatus: (status: 'idle' | 'listening' | 'speaking') => void;

  places: Place[];
  segments: Segment[];
  selectedSegment: Segment | null;
  isWhyDrawerOpen: boolean;

  originId: string;
  destinationId: string;
  routeMode: RouteMode;
  routeResponse: RouteResponse | null;
  selectedRouteId: string;
  isLoadingRoute: boolean;

  isSimulating: boolean;
  activeSimulationEvent: SimulateEventType | null;

  events: AppEvent[];
  toasts: AppEvent[];
  connectionStatus: 'connected' | 'reconnecting' | 'live' | 'cached';
  isTileError: boolean;

  isPresentationMode: boolean;
  isGuidedDemo: boolean;
  guidedDemoStep: number;
  isChatOpen: boolean;

  fetchInitialData: () => Promise<void>;
  connectWebSocket: () => void;
  disconnectWebSocket: () => void;
  selectSegment: (segment: Segment | null) => void;
  setWhyDrawerOpen: (open: boolean) => void;
  setOriginId: (id: string) => void;
  setDestinationId: (id: string) => void;
  setRouteMode: (mode: RouteMode) => void;
  setSelectedRouteId: (id: string) => void;
  calculateRoute: () => Promise<void>;
  triggerSimulation: (event: SimulateEventType) => Promise<void>;
  resetSimulation: () => Promise<void>;
  addToast: (event: AppEvent) => void;
  removeToast: (id: string) => void;
  setTileError: (error: boolean) => void;
  togglePresentationMode: () => void;
  startGuidedDemo: () => void;
  nextGuidedDemoStep: () => void;
  stopGuidedDemo: () => void;
  setChatOpen: (open: boolean) => void;
}

function getInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem('disha-theme');
  const initial: AppTheme = saved === 'light' ? 'light' : 'dark';
  if (initial === 'light') {
    document.documentElement.classList.add('light-theme');
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.remove('light-theme');
    document.documentElement.classList.add('dark');
  }
  return initial;
}

function getInitialLang(): AppLang {
  if (typeof window === 'undefined') return 'en';
  const saved = window.localStorage.getItem('disha-lang');
  if (saved === 'en' || saved === 'hi' || saved === 'as' || saved === 'bn' || saved === 'ne') {
    return saved;
  }
  return 'en';
}

let activeWs: WebSocket | null = null;
let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set, get) => ({
  theme: getInitialTheme(),
  toggleTheme: () => {
    const next: AppTheme = get().theme === 'dark' ? 'light' : 'dark';
    if (typeof document !== 'undefined') {
      if (next === 'light') {
        document.documentElement.classList.add('light-theme');
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.remove('light-theme');
        document.documentElement.classList.add('dark');
      }
      window.localStorage.setItem('disha-theme', next);
    }
    set({ theme: next });
  },

  lang: getInitialLang(),
  setLang: (lang) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('disha-lang', lang);
    }
    set({ lang });
  },

  activeTripBanner: false,
  setActiveTripBanner: (active) => set({ activeTripBanner: active }),

  configureTrip: async (origin, destination, mode) => {
    set({
      originId: origin,
      destinationId: destination,
      routeMode: mode,
      activeTripBanner: true,
    });
    if (get().places.length === 0) {
      await get().fetchInitialData();
      set({ originId: origin, destinationId: destination, routeMode: mode, activeTripBanner: true });
    }
    await get().calculateRoute();
  },

  isVoiceAgentOpen: false,
  voiceStatus: 'idle',
  setVoiceAgentOpen: (open) => set({ isVoiceAgentOpen: open }),
  setVoiceStatus: (status) => set({ voiceStatus: status }),

  places: [],
  segments: [],
  selectedSegment: null,
  isWhyDrawerOpen: false,

  originId: 'guwahati',
  destinationId: 'silchar',
  routeMode: 'compare',
  routeResponse: null,
  selectedRouteId: '',
  isLoadingRoute: false,

  isSimulating: false,
  activeSimulationEvent: null,

  events: [],
  toasts: [],
  connectionStatus: 'reconnecting',
  isTileError: false,

  isPresentationMode: false,
  isGuidedDemo: false,
  guidedDemoStep: 1,
  isChatOpen: false,

  fetchInitialData: async () => {
    try {
      const [places, segments, events] = await Promise.all([
        apiClient.getPlaces(),
        apiClient.getSegments(),
        apiClient.getEvents(),
      ]);

      const defaultOrigin = places.find((p) => p.id === 'guwahati')?.id || places[0]?.id || 'guwahati';
      const defaultDest = places.find((p) => p.id === 'silchar')?.id || places[places.length - 1]?.id || 'silchar';

      const route = await apiClient.getRoute({
        origin: defaultOrigin,
        destination: defaultDest,
        mode: 'compare',
      });

      const interestingSegment =
        segments.find((s) => s.risk === 'Blocked') ||
        segments.find((s) => s.seg_id === 'seg-sum-mwr-001') ||
        segments.find((s) => s.risk === 'High') ||
        segments[0] ||
        null;

      set({
        places,
        segments,
        events,
        originId: defaultOrigin,
        destinationId: defaultDest,
        routeResponse: route,
        selectedRouteId: route.recommended_route_id || route.routes[0]?.id || '',
        selectedSegment: interestingSegment,
        activeSimulationEvent: segments.some((s) => s.risk === 'Blocked') ? 'landslide' : null,
      });
    } catch (err) {
      console.error('Failed to load initial console telemetry:', err);
      set({ connectionStatus: 'cached' });
    }
  },

  connectWebSocket: () => {
    if (typeof window === 'undefined') return;
    const wsUrl = getEventsWsUrl();
    if (!wsUrl) {
      set({ connectionStatus: 'cached' });
      return;
    }
    if (activeWs && (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      const ws = new WebSocket(wsUrl);
      activeWs = ws;

      ws.onopen = () => {
        set({ connectionStatus: 'connected' });
      };

      ws.onmessage = (msg) => {
        try {
          const frame = JSON.parse(msg.data as string);
          if (frame.type === 'connection_ack' && Array.isArray(frame.payload?.recent_events)) {
            const recent = frame.payload.recent_events.map(adaptEventItem).reverse();
            if (recent.length > 0) set({ events: recent });
            return;
          }
          if (frame.type === 'pong') return;

          if (frame.payload && frame.payload.id && frame.payload.title) {
            const adapted = adaptEventItem(frame.payload);
            set((state) => ({ events: [adapted, ...state.events].slice(0, 30) }));
            get().addToast(adapted);
          }

          if (
            ['disruption_triggered', 'disruption_cleared', 'reroute_advisory'].includes(frame.type)
          ) {
            apiClient.getSegments().then((segments) => set({ segments }));
            get().calculateRoute();
          }
        } catch {
          // Ignore malformed non-JSON frame
        }
      };

      ws.onclose = () => {
        activeWs = null;
        set({ connectionStatus: 'reconnecting' });
        if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
        wsReconnectTimer = setTimeout(() => {
          get().connectWebSocket();
        }, 4000);
      };

      ws.onerror = () => {
        set({ connectionStatus: 'cached' });
      };
    } catch {
      set({ connectionStatus: 'cached' });
    }
  },

  disconnectWebSocket: () => {
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    if (activeWs) {
      activeWs.close();
      activeWs = null;
    }
  },

  selectSegment: (segment) => {
    set({ selectedSegment: segment, isWhyDrawerOpen: Boolean(segment) });
  },

  setWhyDrawerOpen: (open) => {
    set({ isWhyDrawerOpen: open });
  },

  setOriginId: (id) => {
    set({ originId: id });
    get().calculateRoute();
  },

  setDestinationId: (id) => {
    set({ destinationId: id });
    get().calculateRoute();
  },

  setRouteMode: (mode) => {
    set({ routeMode: mode });
    get().calculateRoute();
  },

  setSelectedRouteId: (id) => {
    set({ selectedRouteId: id });
  },

  calculateRoute: async () => {
    set({ isLoadingRoute: true });
    try {
      const { originId, destinationId, routeMode } = get();
      const res = await apiClient.getRoute({
        origin: originId,
        destination: destinationId,
        mode: routeMode,
      });
      set({
        routeResponse: res,
        isLoadingRoute: false,
        selectedRouteId: res.recommended_route_id || res.routes[0]?.id || '',
      });
    } catch {
      set({ isLoadingRoute: false });
    }
  },

  triggerSimulation: async (event) => {
    set({ isSimulating: true });
    try {
      const { originId, destinationId } = get();
      const simRes = await apiClient.simulate({
        event,
        origin: originId,
        destination: destinationId,
      });
      const [updatedSegments, events] = await Promise.all([
        apiClient.getSegments(),
        apiClient.getEvents(),
      ]);

      const latestEvent = events[0];
      if (latestEvent) {
        get().addToast(latestEvent);
      }

      const targetId = simRes.affected_segments[0];
      const activeSeg =
        updatedSegments.find((s) => s.seg_id === targetId) ||
        updatedSegments.find((s) => s.risk === 'Blocked') ||
        updatedSegments[0] ||
        null;

      set({
        isSimulating: false,
        activeSimulationEvent: event === 'clear' ? null : event,
        segments: updatedSegments,
        selectedSegment: activeSeg,
        events,
      });

      await get().calculateRoute();
    } catch (err) {
      console.error('Simulation execution failed:', err);
      set({ isSimulating: false });
    }
  },

  resetSimulation: async () => {
    await get().triggerSimulation('clear');
  },

  addToast: (event) => {
    set((state) => {
      if (state.toasts.some((t) => t.id === event.id)) return state;
      return { toasts: [event, ...state.toasts].slice(0, 3) };
    });

    setTimeout(() => {
      get().removeToast(event.id);
    }, 6000);
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  setTileError: (error) => {
    set({ isTileError: error });
  },

  togglePresentationMode: () => {
    set((state) => ({ isPresentationMode: !state.isPresentationMode }));
  },

  startGuidedDemo: () => {
    set({ isGuidedDemo: true, guidedDemoStep: 1 });
  },

  nextGuidedDemoStep: () => {
    const { guidedDemoStep } = get();
    if (guidedDemoStep < 6) {
      set({ guidedDemoStep: guidedDemoStep + 1 });
    } else {
      get().stopGuidedDemo();
    }
  },

  stopGuidedDemo: () => {
    set({ isGuidedDemo: false, guidedDemoStep: 1 });
  },

  setChatOpen: (open) => {
    set({ isChatOpen: open });
  },
}));
