import { create } from 'zustand';
import {
  Segment,
  Place,
  RouteResponse,
  RouteMode,
  AppEvent,
  SimulateEventType,
} from '../api/types';
import { apiClient } from '../api/client';

export type AppTheme = 'dark' | 'light';

interface AppState {
  // Theme (Dark & Light)
  theme: AppTheme;
  toggleTheme: () => void;

  // Driver Voice Agent (Hands-Free Sarathi)
  isVoiceAgentOpen: boolean;
  voiceStatus: 'idle' | 'listening' | 'speaking';
  setVoiceAgentOpen: (open: boolean) => void;
  setVoiceStatus: (status: 'idle' | 'listening' | 'speaking') => void;

  // Corridors & Places
  places: Place[];
  segments: Segment[];
  selectedSegment: Segment | null;
  isWhyDrawerOpen: boolean;

  // Routing
  originId: string;
  destinationId: string;
  routeMode: RouteMode;
  routeResponse: RouteResponse | null;
  selectedRouteId: string;
  isLoadingRoute: boolean;

  // Simulator & Honesty
  isSimulating: boolean;
  activeSimulationEvent: SimulateEventType | null;

  // Telemetry & Toasts
  events: AppEvent[];
  toasts: AppEvent[];
  connectionStatus: 'connected' | 'reconnecting' | 'live' | 'cached';
  isTileError: boolean;

  // Presentation & Demo Modes
  isPresentationMode: boolean;
  isGuidedDemo: boolean;
  guidedDemoStep: number;

  // Dispatcher Chat
  isChatOpen: boolean;

  // Actions
  fetchInitialData: () => Promise<void>;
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

  isVoiceAgentOpen: false,
  voiceStatus: 'idle',
  setVoiceAgentOpen: (open) => set({ isVoiceAgentOpen: open }),
  setVoiceStatus: (status) => set({ voiceStatus: status }),

  places: [],
  segments: [],
  selectedSegment: null,
  isWhyDrawerOpen: false,

  originId: 'gau',
  destinationId: 'sil',
  routeMode: 'compare',
  routeResponse: null,
  selectedRouteId: 'route-safest',
  isLoadingRoute: false,

  isSimulating: false,
  activeSimulationEvent: 'landslide',

  events: [],
  toasts: [],
  connectionStatus: 'connected',
  isTileError: false,

  isPresentationMode: false,
  isGuidedDemo: false,
  guidedDemoStep: 1,

  isChatOpen: false,

  fetchInitialData: async () => {
    try {
      const [places, segments, events, route] = await Promise.all([
        apiClient.getPlaces(),
        apiClient.getSegments(),
        apiClient.getEvents(),
        apiClient.getRoute({ origin: 'gau', destination: 'sil', mode: 'compare' }),
      ]);

      const jowaiSegment = segments.find((s) => s.seg_id === 'seg-4') || segments[0] || null;

      set({
        places,
        segments,
        events,
        routeResponse: route,
        selectedSegment: jowaiSegment,
      });
    } catch (err) {
      console.error('Failed to load initial console telemetry:', err);
      set({ connectionStatus: 'cached' });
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
        selectedRouteId: routeMode === 'fastest' ? 'route-fastest' : 'route-safest',
      });
    } catch {
      set({ isLoadingRoute: false });
    }
  },

  triggerSimulation: async (event) => {
    set({ isSimulating: true });
    try {
      await apiClient.simulate({ event, seg_id: 'seg-4' });
      const [updatedSegments, events] = await Promise.all([
        apiClient.getSegments(),
        apiClient.getEvents(),
      ]);

      const latestEvent = events[0];
      if (latestEvent) {
        get().addToast(latestEvent);
      }

      const activeSeg = updatedSegments.find((s) => s.seg_id === 'seg-4') || null;

      set({
        isSimulating: false,
        activeSimulationEvent: event === 'clear' ? null : event,
        segments: updatedSegments,
        selectedSegment: activeSeg,
        events,
      });

      get().calculateRoute();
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
      const exists = state.toasts.some((t) => t.id === event.id);
      if (exists) return state;
      const updated = [event, ...state.toasts].slice(0, 3);
      return { toasts: updated };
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
