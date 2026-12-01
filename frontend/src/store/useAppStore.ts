import { create } from 'zustand';
import {
  Segment,
  Place,
  RouteResponse,
  RouteMode,
  AppEvent,
  SimulateEventType,
  Vehicle,
  UserPublic,
  AuthSessionResponse,
} from '../api/types';
import {
  apiClient,
  adaptEventItem,
  getEventsWsUrl,
  AUTH_SESSION_STORAGE_KEY,
  setAuthToken,
  SarathiApiError,
} from '../api/client';
import { AppLang } from '../i18n/translations';

export type AppTheme = 'dark' | 'light';

interface AppState {
  theme: AppTheme;
  toggleTheme: () => void;

  authUser: UserPublic | null;
  authToken: string | null;
  authHydrated: boolean;
  authLoading: boolean;
  authNotice: string | null;
  setAuthSession: (session: AuthSessionResponse) => void;
  setAuthNotice: (notice: string | null) => void;
  hydrateSession: () => Promise<void>;
  logout: () => Promise<void>;
  handleUnauthorized: (message?: string) => void;

  lang: AppLang;
  setLang: (lang: AppLang) => void;

  activeTripBanner: boolean;
  setActiveTripBanner: (active: boolean) => void;
  configureTrip: (origin: string, destination: string, mode: RouteMode) => Promise<void>;

  isVoiceAgentOpen: boolean;
  voiceStatus: 'idle' | 'listening' | 'processing' | 'speaking';
  setVoiceAgentOpen: (open: boolean) => void;
  setVoiceStatus: (status: 'idle' | 'listening' | 'processing' | 'speaking') => void;

  places: Place[];
  segments: Segment[];
  selectedSegment: Segment | null;
  isWhyDrawerOpen: boolean;

  originId: string;
  destinationId: string;
  routeMode: RouteMode;
  routeResponse: RouteResponse | null;
  routeError: string | null;
  hasRequestedRoute: boolean;
  selectedRouteId: string;
  isLoadingRoute: boolean;

  vehicles: Vehicle[];
  selectedVehicleId: string;
  setSelectedVehicleId: (id: string) => void;

  isSimulating: boolean;
  activeSimulationEvent: SimulateEventType | null;

  events: AppEvent[];
  fleetSyncSeq: number;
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
  calculateRoute: (options?: { preserveSelection?: boolean }) => Promise<void>;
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

function readStoredSession(): { access_token: string; user: UserPublic } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { access_token?: string; user?: UserPublic };
    if (parsed?.access_token && parsed?.user?.id && parsed?.user?.role) {
      setAuthToken(parsed.access_token);
      return { access_token: parsed.access_token, user: parsed.user };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: { access_token: string; user: UserPublic } | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    setAuthToken(null);
    return;
  }
  window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  setAuthToken(session.access_token);
}

const INITIAL_SESSION = readStoredSession();

let activeWs: WebSocket | null = null;
let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let latestRouteRequestSeq = 0;

export const useAppStore = create<AppState>((set, get) => ({
  theme: getInitialTheme(),
  authUser: INITIAL_SESSION?.user ?? null,
  authToken: INITIAL_SESSION?.access_token ?? null,
  authHydrated: !INITIAL_SESSION,
  authLoading: false,
  authNotice: null,
  setAuthSession: (session) => {
    writeStoredSession({ access_token: session.access_token, user: session.user });
    set({
      authUser: session.user,
      authToken: session.access_token,
      authHydrated: true,
      authLoading: false,
      authNotice: null,
    });
  },
  setAuthNotice: (notice) => set({ authNotice: notice }),
  hydrateSession: async () => {
    const stored = readStoredSession();
    if (!stored) {
      writeStoredSession(null);
      set({ authUser: null, authToken: null, authHydrated: true, authLoading: false });
      return;
    }
    set({ authLoading: true });
    try {
      const me = await apiClient.getMe();
      writeStoredSession({ access_token: stored.access_token, user: me });
      set({ authUser: me, authToken: stored.access_token, authHydrated: true, authLoading: false });
    } catch (err) {
      if (err instanceof SarathiApiError && err.status === 401) {
        writeStoredSession(null);
        set({
          authUser: null,
          authToken: null,
          authHydrated: true,
          authLoading: false,
          authNotice: err.message || 'Your session has expired. Please log in again.',
        });
        return;
      }
      set({ authHydrated: true, authLoading: false });
    }
  },
  logout: async () => {
    await apiClient.logout();
    writeStoredSession(null);
    set({
      authUser: null,
      authToken: null,
      authHydrated: true,
      authLoading: false,
      isVoiceAgentOpen: false,
      isChatOpen: false,
      authNotice: 'You have been signed out.',
    });
  },
  handleUnauthorized: (message) => {
    writeStoredSession(null);
    set({
      authUser: null,
      authToken: null,
      authHydrated: true,
      authLoading: false,
      isVoiceAgentOpen: false,
      isChatOpen: false,
      authNotice: message || 'Your session expired or was signed out. Please log in again.',
    });
  },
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

  originId: '',
  destinationId: '',
  routeMode: 'compare',
  routeResponse: null,
  routeError: null,
  hasRequestedRoute: false,
  selectedRouteId: '',
  isLoadingRoute: false,

  vehicles: [],
  selectedVehicleId: '',
  setSelectedVehicleId: (id) => set({ selectedVehicleId: id }),

  isSimulating: false,
  activeSimulationEvent: null,

  events: [],
  fleetSyncSeq: 0,
  toasts: [],
  connectionStatus: 'reconnecting',
  isTileError: false,

  isPresentationMode: false,
  isGuidedDemo: false,
  guidedDemoStep: 1,
  isChatOpen: false,

  fetchInitialData: async () => {
    try {
      const authRole = get().authUser?.role;
      const [places, segments, events, loadedVehicles] = await Promise.all([
        apiClient.getPlaces(),
        apiClient.getSegments(),
        apiClient.getEvents(),
        authRole === 'admin'
          ? apiClient.getVehicles().catch(() => [] as Vehicle[])
          : authRole === 'driver'
            ? apiClient
                .getDriverVehicle()
                .then((res): Vehicle[] =>
                  res.assigned && res.vehicle
                    ? [
                        {
                          id: res.vehicle.id,
                          name: res.vehicle.callsign || res.vehicle.name || res.vehicle.id,
                          cargo: res.vehicle.cargo || 'Assigned Freight',
                          status: 'On Route',
                          current_km: 0,
                          total_km: 0,
                          eta_min: Math.round(res.vehicle.eta_min ?? 0),
                          delay_min: Math.round(res.vehicle.delay_min ?? 0),
                          origin: 'Guwahati',
                          destination: 'Silchar',
                          at_risk: false,
                          active_segment_id: '',
                          assigned_route_id: res.vehicle.route_id ?? undefined,
                          speed_kmh: Math.round(res.vehicle.speed_kmh ?? 0),
                        },
                      ]
                    : []
                )
                .catch(() => [] as Vehicle[])
            : Promise.resolve([] as Vehicle[]),
      ]);

      const defaultSelectedVehicleId =
        authRole === 'driver' && loadedVehicles.length === 1
          ? loadedVehicles[0].id
          : get().selectedVehicleId;

      set({
        places,
        segments,
        events,
        vehicles: loadedVehicles,
        selectedVehicleId: defaultSelectedVehicleId,
        originId: '',
        destinationId: '',
        routeResponse: null,
        routeError: null,
        hasRequestedRoute: false,
        selectedRouteId: '',
        selectedSegment: null,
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
            set((state) => ({ fleetSyncSeq: state.fleetSyncSeq + 1 }));
            if (get().hasRequestedRoute) {
              void get().calculateRoute({ preserveSelection: true });
            }
          } else if (['fleet_update', 'fleet_rerouted', 'fleet_alert'].includes(frame.type)) {
            set((state) => ({ fleetSyncSeq: state.fleetSyncSeq + 1 }));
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
  },

  setDestinationId: (id) => {
    set({ destinationId: id });
  },

  setRouteMode: (mode) => {
    set({ routeMode: mode });
  },

  setSelectedRouteId: (id) => {
    set({ selectedRouteId: id });
  },

  calculateRoute: async (options) => {
    const { originId, destinationId, routeMode, selectedRouteId: previousSelectedId } = get();
    if (!originId || !destinationId) {
      set({
        isLoadingRoute: false,
        routeResponse: null,
        selectedRouteId: '',
        routeError: 'Please select both an origin and a destination.',
      });
      return;
    }

    const preserveSelection = Boolean(options?.preserveSelection);
    const seq = ++latestRouteRequestSeq;
    set({
      isLoadingRoute: true,
      hasRequestedRoute: true,
      routeResponse: null,
      routeError: null,
      selectedRouteId: preserveSelection ? previousSelectedId : '',
    });
    try {
      const [freshSegments, res] = await Promise.all([
        apiClient.getSegments().catch(() => get().segments),
        apiClient.getRoute({
          origin: originId,
          destination: destinationId,
          mode: routeMode,
        }),
      ]);
      const segmentsById = Object.fromEntries(freshSegments.map((s) => [s.seg_id, s]));
      const hydratedRoutes = res.routes.map((route) => {
        if (!route.segment_ids || route.segment_ids.length === 0 || Object.keys(segmentsById).length === 0) {
          return route;
        }
        let lowKm = 0;
        let moderateKm = 0;
        let highKm = 0;
        let blockedKm = 0;
        for (const sid of route.segment_ids) {
          const seg = segmentsById[sid];
          if (!seg) continue;
          const d = seg.distance_km ?? 0;
          const bRisk = seg.backend_risk || (seg.risk === 'Blocked' ? 'blocked' : seg.risk === 'High' ? 'high' : 'low');
          if (bRisk === 'blocked') blockedKm += d;
          else if (bRisk === 'high') highKm += d;
          else if (bRisk === 'moderate') moderateKm += d;
          else lowKm += d;
        }
        return {
          ...route,
          low_risk_km: Math.round(lowKm * 10) / 10,
          moderate_risk_km: Math.round(moderateKm * 10) / 10,
          high_risk_km: Math.round((highKm + moderateKm) * 10) / 10,
          blocked_km: Math.round(blockedKm * 10) / 10,
          blocked_avoided: route.risk_level !== 'blocked' && blockedKm === 0,
        };
      });
      const hydratedRes: RouteResponse = { ...res, routes: hydratedRoutes };

      if (seq !== latestRouteRequestSeq) return;

      const keptSelection =
        preserveSelection &&
        previousSelectedId &&
        hydratedRoutes.some((r) => r.id === previousSelectedId)
          ? previousSelectedId
          : '';

      set({
        segments: freshSegments,
        routeResponse: hydratedRes,
        routeError: null,
        isLoadingRoute: false,
        selectedRouteId: keptSelection,
      });
    } catch (err) {
      if (seq !== latestRouteRequestSeq) return;
      set({
        routeResponse: null,
        routeError:
          err instanceof SarathiApiError ? err.message : 'Unable to evaluate route right now.',
        isLoadingRoute: false,
        selectedRouteId: '',
      });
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

      if (get().hasRequestedRoute) {
        await get().calculateRoute({ preserveSelection: true });
      }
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
