import {
  Place,
  Segment,
  SegmentReason,
  SegmentWeather,
  RiskLevel,
  BackendRiskLevel,
  BackendRoutePreference,
  RouteRequest,
  RouteResponse,
  RouteDetails,
  SimulateRequest,
  SimulateResponse,
  Vehicle,
  AdminTruck,
  WeatherStop,
  KPIs,
  AppEvent,
  EventSeverity,
  ModelMeta,
  AgentAskRequest,
  AgentAskResponse,
  DigiLockerVerifyResponse,
  DriverRegistrationPayload,
  DriverRecord,
  SarathiVoiceQueryRequest,
  SarathiVoiceQueryResponse,
  UserPublic,
  AuthSessionResponse,
  DriverAccountRegisterPayload,
  AdminAccountRegisterPayload,
  LoginPayload,
  DriverVehicleResponse,
  AuthDriversListResponse,
} from './types';
import {
  MOCK_PLACES,
  INITIAL_SEGMENTS,
  MOCK_ROUTES,
  MOCK_VEHICLES,
  MOCK_KPIS,
  MOCK_EVENTS,
  MOCK_META,
  simulateEvent,
} from './mock';

const CONFIGURED_API = (import.meta.env.VITE_API_URL || '').trim();
const IS_LOCALHOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const API_BASE = CONFIGURED_API || (IS_LOCALHOST ? 'http://localhost:8000' : '');
export const HAS_LIVE_BACKEND = Boolean(API_BASE) && import.meta.env.VITE_USE_MOCK !== 'true';
const USE_MOCK = !HAS_LIVE_BACKEND;

export class SarathiApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'SarathiApiError';
    this.status = status;
  }
}

export const AUTH_SESSION_STORAGE_KEY = 'disha-auth-session-v1';

let authTokenMemory: string | null = null;
let unauthorizedHandler: ((message?: string) => void) | null = null;

export function setAuthToken(token: string | null): void {
  authTokenMemory = token;
}

export function getAuthToken(): string | null {
  if (authTokenMemory) return authTokenMemory;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { access_token?: string };
    authTokenMemory = parsed.access_token || null;
    return authTokenMemory;
  } catch {
    return null;
  }
}

export function setUnauthorizedHandler(handler: ((message?: string) => void) | null): void {
  unauthorizedHandler = handler;
}

async function parseHttpError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown; message?: unknown };
    if (typeof body?.detail === 'string' && body.detail.trim()) {
      return body.detail;
    }
    if (Array.isArray(body?.detail) && body.detail.length > 0) {
      const first = body.detail[0] as { msg?: string };
      if (first?.msg) return first.msg;
    }
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message;
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return fallback;
}

function buildAuthHeaders(existing?: HeadersInit): Headers {
  const headers = new Headers(existing);
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function authorizedFetch(
  input: string,
  init: RequestInit = {},
  options: { triggerUnauthorizedHandler?: boolean } = {}
): Promise<Response> {
  const res = await fetch(input, {
    ...init,
    headers: buildAuthHeaders(init.headers),
  });
  if (res.status === 401) {
    const detail = await parseHttpError(
      res,
      'Your session is invalid or has expired. Please log in again.'
    );
    if (options.triggerUnauthorizedHandler !== false) {
      unauthorizedHandler?.(detail);
    }
    throw new SarathiApiError(401, detail);
  }
  if (res.status === 403) {
    const detail = await parseHttpError(
      res,
      'Access denied: your account role does not have permission for this action.'
    );
    throw new SarathiApiError(403, detail);
  }
  return res;
}

export function getEventsWsUrl(): string | null {
  if (!HAS_LIVE_BACKEND || !API_BASE) return null;
  const wsBase = API_BASE.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:').replace(/\/$/, '');
  return `${wsBase}/ws/events`;
}

const LOCAL_DRIVERS_KEY = 'disha-registered-drivers-v1';

const SEEDED_LOCAL_DRIVERS: DriverRecord[] = [
  {
    id: 'drv-nh6-01',
    full_name: 'Ramesh Bora',
    phone: '+91 98640 44102',
    truck_number: 'AS-01-TR-4401',
    license_number: 'AS01-20190048211',
    license_photo: null,
    company_name: 'North-East ColdChain Logistics',
    digilocker_status: 'verified',
    digilocker_ref_id: 'DIGI-DL-AS01-98412',
    digilocker_rto: 'Kamrup Metro RTO (Guwahati)',
    admin_approval: 'approved',
    vdo_stream_id: 'i6Qc95P',
    created_at: new Date().toISOString(),
  },
  {
    id: 'drv-nh6-02',
    full_name: 'B. Kharkongor',
    phone: '+91 94361 88219',
    truck_number: 'AS-01-LC-2108',
    license_number: 'ML05-20200019482',
    license_photo: null,
    company_name: 'Meghalaya Hills Freight Co.',
    digilocker_status: 'verified',
    digilocker_ref_id: 'DIGI-DL-ML05-77219',
    digilocker_rto: 'East Khasi Hills DTO (Shillong)',
    admin_approval: 'approved',
    vdo_stream_id: 'i6Qc95P',
    created_at: new Date().toISOString(),
  },
  {
    id: 'drv-nh6-03',
    full_name: 'Subrata Debnath',
    phone: '+91 98621 55304',
    truck_number: 'ML-05-HV-8812',
    license_number: 'TR01-20180071204',
    license_photo: null,
    company_name: 'Barak Valley Cryo Transports',
    digilocker_status: 'verified',
    digilocker_ref_id: 'DIGI-DL-TR01-66402',
    digilocker_rto: 'West Tripura DTO (Agartala)',
    admin_approval: 'approved',
    vdo_stream_id: 'i6Qc95P',
    created_at: new Date().toISOString(),
  },
];

function readLocalDrivers(): DriverRecord[] {
  if (typeof window === 'undefined') return SEEDED_LOCAL_DRIVERS;
  try {
    const raw = window.localStorage.getItem(LOCAL_DRIVERS_KEY);
    if (!raw) {
      window.localStorage.setItem(LOCAL_DRIVERS_KEY, JSON.stringify(SEEDED_LOCAL_DRIVERS));
      return SEEDED_LOCAL_DRIVERS;
    }
    const parsed = JSON.parse(raw) as DriverRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_LOCAL_DRIVERS;
  } catch {
    return SEEDED_LOCAL_DRIVERS;
  }
}

function saveLocalDrivers(list: DriverRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_DRIVERS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

// Offline fallback cache
let activeSegments = [...INITIAL_SEGMENTS];
let activeEvents = [...MOCK_EVENTS];

const PLACE_ALIAS: Record<string, string> = {
  gau: 'guwahati',
  shl: 'shillong',
  jow: 'jowai',
  sil: 'silchar',
};

const PLACE_CODES: Record<string, { code: string; elev: number }> = {
  guwahati: { code: 'GAU', elev: 55 },
  nongpoh: { code: 'NGP', elev: 485 },
  umiam: { code: 'UMI', elev: 1020 },
  sumer: { code: 'SMR', elev: 1180 },
  shillong: { code: 'SHL', elev: 1525 },
  mawryngkneng: { code: 'MWR', elev: 1410 },
  jowai: { code: 'JOW', elev: 1380 },
  ladrymbai: { code: 'LDR', elev: 1240 },
  lumshnong: { code: 'LUM', elev: 890 },
  badarpur: { code: 'BDP', elev: 32 },
  silchar: { code: 'SIL', elev: 25 },
};

function normalizePlaceId(id: string): string {
  return PLACE_ALIAS[id.toLowerCase()] || id.toLowerCase();
}

function mapRiskLevel(raw: string): RiskLevel {
  const r = raw.toLowerCase();
  if (r === 'blocked') return 'Blocked';
  if (r === 'high' || r === 'moderate') return 'High';
  return 'Low';
}

function mapSeverity(raw: string): EventSeverity {
  const s = raw.toLowerCase();
  if (s === 'critical') return 'critical';
  if (s === 'high' || s === 'warning') return 'warning';
  if (s === 'success') return 'success';
  return 'info';
}

function mapEventType(raw: string): AppEvent['type'] {
  switch (raw) {
    case 'disruption_triggered':
      return 'segment_blocked';
    case 'disruption_cleared':
      return 'simulation_reset';
    case 'reroute_advisory':
    case 'fleet_rerouted':
      return 'reroute';
    case 'fleet_update':
      return 'vehicle_update';
    case 'fleet_alert':
      return 'alert';
    case 'mode_changed':
      return 'mode_changed';
    default:
      return 'risk_updated';
  }
}

function formatIsoRelative(iso?: string): string {
  if (!iso) return 'Just now';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  return `${Math.floor(diffSec / 3600)}h ago`;
}

// Raw backend-main response interfaces
interface RawPlaceItem {
  id: string;
  name: string;
  role: string;
  location: { lat: number; lng: number };
}

interface RawSegmentFeature {
  id: string;
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  properties: {
    id: string;
    name: string;
    road_name?: string | null;
    road_ref?: string | null;
    distance_km?: number;
    risk: string;
    probability: number;
    confidence: number;
    reasons: string[];
    override?: Record<string, unknown> | null;
    updated_at: string;
    advisories?: string[];
    weather?: SegmentWeather | null;
  };
}

interface RawRouteOption {
  id: string;
  name: string;
  route_type: string;
  recommended: boolean;
  status: string;
  total_distance_km: number;
  base_eta_min: number;
  current_eta_min: number;
  delay_min: number;
  aggregate_risk_score: number;
  risk_level: string;
  segment_ids?: string[];
  geometry: { lat: number; lng: number }[];
  geometry_source?: string;
  advisories: string[];
}

interface RawRouteResponse {
  origin?: string;
  destination?: string;
  preference?: string;
  data_source?: string;
  geometry_source?: string;
  is_live?: boolean;
  route_status: string;
  alternate_available: boolean;
  message?: string | null;
  recommended_route_id?: string | null;
  routes: RawRouteOption[];
  generated_at?: string;
}

interface RawFleetVehicle {
  id: string;
  vehicle_id: string;
  callsign: string;
  vehicle_type: string;
  position?: { lat: number; lng: number };
  heading_deg?: number;
  speed_kmh: number;
  current_segment_id?: string | null;
  origin: string;
  destination: string;
  assigned_route_id?: string | null;
  remaining_segment_ids: string[];
  status: string;
  reroute_status: string;
  eta_min: number;
  delay_min: number;
  data_source?: 'simulated' | 'cached' | 'live';
  is_live?: boolean;
  updated_at?: string;
}

interface RawEventItem {
  id: string;
  event_type: string;
  severity: string;
  title: string;
  message: string;
  segment_id?: string | null;
  created_at: string;
  metadata?: Record<string, unknown>;
}

function mapBackendRiskLevel(raw: string): BackendRiskLevel {
  const r = raw.toLowerCase();
  if (r === 'blocked' || r === 'high' || r === 'moderate' || r === 'low') {
    return r;
  }
  return 'low';
}

function adaptSegmentFeature(feat: RawSegmentFeature): Segment {
  const p = feat.properties;
  const risk = mapRiskLevel(p.risk);
  const backendRisk = mapBackendRiskLevel(p.risk);
  const baseWeight = Math.max(20, Math.min(98, Math.round(p.probability * 100)));

  const rawReasons = Array.isArray(p.reasons) ? p.reasons : [];
  const reasons: SegmentReason[] =
    rawReasons.length > 0
      ? rawReasons.slice(0, 4).map((text, idx) => ({
          factor:
            idx === 0
              ? risk === 'Blocked'
                ? 'Active Disruption Override'
                : 'Primary Corridor Factor'
              : `Corridor Factor #${idx + 1}`,
          weight: Math.max(15, baseWeight - idx * 14),
          description: text,
        }))
      : [];

  if (p.weather && p.weather.rain_mm > 0) {
    reasons.push({
      factor: 'Weather Observation',
      weight: Math.min(95, Math.max(20, Math.round(p.weather.rain_mm * 2.5))),
      description: `${p.weather.condition} · ${p.weather.rain_mm} mm/h · ${p.weather.temperature_c}°C`,
    });
  }

  // GeoJSON uses [lng, lat]; Leaflet uses [lat, lng]
  const coordinates: [number, number][] = feat.geometry.coordinates.map(([lng, lat]) => [lat, lng]);

  return {
    seg_id: p.id,
    name: p.road_name ? `${p.name} (${p.road_name})` : p.name,
    risk,
    backend_risk: backendRisk,
    probability: p.probability,
    confidence: p.confidence,
    reasons,
    rawReasons,
    override: Boolean(p.override),
    updated_at: formatIsoRelative(p.updated_at),
    coordinates,
    distance_km: p.distance_km,
    road_name: p.road_name,
    road_ref: p.road_ref,
    advisories: p.advisories,
    weather: p.weather,
  };
}

export function adaptEventItem(raw: RawEventItem): AppEvent {
  return {
    id: raw.id,
    type: mapEventType(raw.event_type),
    title: raw.title,
    message: raw.message,
    timestamp: formatIsoRelative(raw.created_at),
    severity: mapSeverity(raw.severity),
    metadata: {
      ...(raw.metadata || {}),
      ...(raw.segment_id ? { seg_id: raw.segment_id } : {}),
    },
  };
}

export const apiClient = {
  async getPlaces(): Promise<Place[]> {
    if (USE_MOCK) return MOCK_PLACES;
    try {
      const res = await fetch(`${API_BASE}/places`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawList: RawPlaceItem[] = Array.isArray(data) ? data : data.places || [];
      return rawList.map((p) => {
        const meta = PLACE_CODES[p.id] || { code: p.id.slice(0, 3).toUpperCase(), elev: 450 };
        return {
          id: p.id,
          name: p.name,
          code: meta.code,
          lat: p.location?.lat ?? 25.57,
          lon: p.location?.lng ?? 91.89,
          elevation_m: meta.elev,
          role: p.role,
        };
      });
    } catch {
      return MOCK_PLACES;
    }
  },

  async getSegments(): Promise<Segment[]> {
    if (USE_MOCK) return activeSegments;
    try {
      const res = await fetch(`${API_BASE}/segments`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data?.type === 'FeatureCollection' && Array.isArray(data.features)) {
        return (data.features as RawSegmentFeature[]).map(adaptSegmentFeature);
      }
      if (Array.isArray(data)) return data as Segment[];
      return activeSegments;
    } catch {
      return activeSegments;
    }
  },

  async getSegment(id: string): Promise<Segment | null> {
    const list = await this.getSegments();
    return list.find((s) => s.seg_id === id) || null;
  },

  async getRoute(req: RouteRequest, segmentsById?: Record<string, Segment>): Promise<RouteResponse> {
    if (USE_MOCK) {
      return MOCK_ROUTES['gau-sil'];
    }

    const requestPreference = async (preference: BackendRoutePreference): Promise<RawRouteResponse> => {
      let res: Response;
      try {
        res = await fetch(`${API_BASE}/route`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: normalizePlaceId(req.origin),
            destination: normalizePlaceId(req.destination),
            preference,
          }),
        });
      } catch {
        throw new SarathiApiError(0, 'Unable to reach the DISHA routing service. Ensure the backend is running.');
      }
      if (!res.ok) {
        throw new SarathiApiError(
          res.status,
          await parseHttpError(res, `Route calculation failed (HTTP ${res.status}).`)
        );
      }
      return (await res.json()) as RawRouteResponse;
    };

    const adaptOption = (
      r: RawRouteOption,
      preference: BackendRoutePreference,
      recommendedFor: BackendRoutePreference[] = []
    ): RouteDetails => {
      const segIds = Array.isArray(r.segment_ids) ? r.segment_ids : [];
      let lowKm = 0;
      let moderateKm = 0;
      let highKm = 0;
      let blockedKm = 0;

      if (segmentsById && segIds.length > 0) {
        for (const sid of segIds) {
          const seg = segmentsById[sid];
          if (!seg) continue;
          const d = seg.distance_km ?? 0;
          const bRisk = seg.backend_risk || (seg.risk === 'Blocked' ? 'blocked' : seg.risk === 'High' ? 'high' : 'low');
          if (bRisk === 'blocked') blockedKm += d;
          else if (bRisk === 'high') highKm += d;
          else if (bRisk === 'moderate') moderateKm += d;
          else lowKm += d;
        }
      }

      const riskLevel = mapBackendRiskLevel(r.risk_level);
      const riskPct = Math.round(r.aggregate_risk_score * 100);
      const advisories = Array.isArray(r.advisories) ? r.advisories : [];

      return {
        id: r.id,
        name: r.name,
        mode: preference,
        route_type: r.route_type,
        status: r.status,
        path: (r.geometry || []).map((pt) => [pt.lat, pt.lng] as [number, number]),
        distance_km: Math.round(r.total_distance_km * 10) / 10,
        eta_min: Math.round(r.current_eta_min),
        risk_exposure: riskPct,
        aggregate_risk_score: r.aggregate_risk_score,
        risk_level: riskLevel,
        segment_ids: segIds,
        advisories,
        geometry_source: r.geometry_source,
        low_risk_km: Math.round(lowKm * 10) / 10,
        moderate_risk_km: Math.round(moderateKm * 10) / 10,
        high_risk_km: Math.round((highKm + moderateKm) * 10) / 10,
        blocked_km: Math.round(blockedKm * 10) / 10,
        blocked_avoided: riskLevel !== 'blocked' && blockedKm === 0,
        summary: advisories[0] || `Risk: ${riskLevel} (${r.aggregate_risk_score.toFixed(2)}) · Status: ${r.status}`,
        recommended: r.recommended,
        recommended_for: recommendedFor,
        delay_min: Math.round(r.delay_min),
      };
    };

    const computeDelta = (routes: RouteDetails[]): RouteResponse['delta'] => {
      if (routes.length < 2) return undefined;
      const primary = routes.find((r) => r.recommended) || routes[0];
      const comparison = routes.find((r) => r.id !== primary.id);
      if (!comparison) return undefined;
      const extraMin = Math.max(0, primary.eta_min - comparison.eta_min);
      const reduction =
        comparison.aggregate_risk_score > primary.aggregate_risk_score
          ? Math.round(
              ((comparison.aggregate_risk_score - primary.aggregate_risk_score) /
                Math.max(0.001, comparison.aggregate_risk_score)) *
                100
            )
          : 0;
      return { extra_min: extraMin, exposure_reduction_pct: reduction };
    };

    const getPathSignature = (r: RawRouteOption): string => {
      if (Array.isArray(r.segment_ids) && r.segment_ids.length > 0) {
        return r.segment_ids.join('|');
      }
      return (r.geometry || []).map((pt) => `${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`).join(';');
    };

    if (req.mode === 'compare') {
      const [balancedRes, safestRes, fastestRes] = await Promise.all([
        requestPreference('balanced'),
        requestPreference('safest'),
        requestPreference('fastest'),
      ]);

      const merged = new Map<string, { raw: RawRouteOption; prefs: BackendRoutePreference[] }>();
      const collect = (res: RawRouteResponse, pref: BackendRoutePreference) => {
        for (const r of res.routes || []) {
          const sig = getPathSignature(r);
          const existing = merged.get(sig);
          if (!existing) {
            merged.set(sig, { raw: r, prefs: r.recommended ? [pref] : [] });
          } else if (r.recommended && !existing.prefs.includes(pref)) {
            existing.prefs.push(pref);
          }
        }
      };
      collect(balancedRes, 'balanced');
      collect(safestRes, 'safest');
      collect(fastestRes, 'fastest');

      const adaptedRoutes = Array.from(merged.values()).map(({ raw, prefs }) =>
        adaptOption(
          raw,
          raw.recommended ? 'balanced' : prefs[0] || 'fastest',
          prefs
        )
      );

      return {
        mode: 'compare',
        origin: balancedRes.origin,
        destination: balancedRes.destination,
        routes: adaptedRoutes,
        delta: computeDelta(adaptedRoutes),
        route_status: balancedRes.route_status,
        alternate_available: adaptedRoutes.length > 1,
        message: balancedRes.message,
        recommended_route_id: balancedRes.recommended_route_id,
        data_source: balancedRes.data_source,
        geometry_source: balancedRes.geometry_source,
        is_live: balancedRes.is_live,
        generated_at: balancedRes.generated_at,
      };
    }

    const pref: BackendRoutePreference = req.mode;
    const data = await requestPreference(pref);
    const seenSigs = new Set<string>();
    const uniqueRawRoutes = (data.routes || []).filter((r) => {
      const sig = getPathSignature(r);
      if (seenSigs.has(sig)) return false;
      seenSigs.add(sig);
      return true;
    });
    const adaptedRoutes = uniqueRawRoutes.map((r) =>
      adaptOption(r, r.recommended ? pref : 'balanced', r.recommended ? [pref] : [])
    );

    return {
      mode: req.mode,
      origin: data.origin,
      destination: data.destination,
      routes: adaptedRoutes,
      delta: computeDelta(adaptedRoutes),
      route_status: data.route_status,
      alternate_available: adaptedRoutes.length > 1 && data.alternate_available,
      message: data.message,
      recommended_route_id: data.recommended_route_id,
      data_source: data.data_source,
      geometry_source: data.geometry_source,
      is_live: data.is_live,
      generated_at: data.generated_at,
    };
  },

  async simulate(req: SimulateRequest): Promise<SimulateResponse> {
    if (USE_MOCK) {
      const mockType = req.event === 'no_detour' ? 'landslide' : req.event;
      const { updatedSegments, newEvent } = simulateEvent(mockType, activeSegments);
      activeSegments = updatedSegments;
      activeEvents = [newEvent, ...activeEvents];
      return {
        status: 'success',
        event: req.event,
        affected_segments: ['seg-4'],
        message: newEvent.message,
        timestamp: new Date().toISOString(),
      };
    }

    try {
      if (req.event === 'clear') {
        const res = await authorizedFetch(`${API_BASE}/simulate/reset`, { method: 'POST' });
        if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
        const data = await res.json();
        return {
          status: 'success',
          event: 'clear',
          affected_segments: [],
          message: `Restored ${data.segments_restored ?? 0} NH-6 segments and ${data.fleet_restored ?? 0} fleet vehicles.`,
          timestamp: data.reset_at || new Date().toISOString(),
        };
      }

      const payload =
        req.event === 'no_detour'
          ? {
              scenario: 'no_detour_demo',
              origin: normalizePlaceId(req.origin || 'guwahati'),
              destination: normalizePlaceId(req.destination || 'silchar'),
            }
          : req.event === 'heavy_rain'
            ? {
                scenario: 'detour_demo',
                disruption_type: 'heavy_rain',
                severity: 'high',
                blocked: false,
                origin: normalizePlaceId(req.origin || 'guwahati'),
                destination: normalizePlaceId(req.destination || 'silchar'),
                title: 'Heavy Monsoon Cloudburst (Shillong Bypass)',
              }
            : {
                scenario: 'detour_demo',
                disruption_type: 'landslide',
                severity: 'critical',
                blocked: true,
                origin: normalizePlaceId(req.origin || 'guwahati'),
                destination: normalizePlaceId(req.destination || 'silchar'),
                title: 'Landslide Blockage on Shillong Bypass',
              };

      const res = await authorizedFetch(`${API_BASE}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      const data = await res.json();
      return {
        status: 'success',
        event: req.event,
        affected_segments: data.impacted_segments || [data.segment_id],
        message: data.message || `Simulation triggered on ${data.segment_id}`,
        timestamp: data.generated_at || new Date().toISOString(),
        reroute_recommended: data.reroute_recommended,
        route_status: data.route_status,
      };
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      const mockType = req.event === 'no_detour' ? 'landslide' : req.event;
      const { updatedSegments, newEvent } = simulateEvent(mockType, activeSegments);
      activeSegments = updatedSegments;
      activeEvents = [newEvent, ...activeEvents];
      return {
        status: 'simulated_fallback',
        event: req.event,
        affected_segments: ['seg-4'],
        message: newEvent.message,
        timestamp: new Date().toISOString(),
      };
    }
  },

  async resetSimulation(): Promise<SimulateResponse> {
    return this.simulate({ event: 'clear' });
  },

  async getFleetSnapshot(): Promise<{
    vehicles: Vehicle[];
    data_source: 'simulated' | 'cached' | 'live';
    is_live: boolean;
  }> {
    if (USE_MOCK) {
      return { vehicles: MOCK_VEHICLES, data_source: 'simulated', is_live: false };
    }
    try {
      const res = await authorizedFetch(`${API_BASE}/fleet`);
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      const data = await res.json();
      const raw: RawFleetVehicle[] = Array.isArray(data) ? data : data.vehicles || [];
      const envelopeSource: 'simulated' | 'cached' | 'live' =
        data?.data_source === 'live' || data?.data_source === 'cached' ? data.data_source : 'simulated';
      const envelopeIsLive = typeof data?.is_live === 'boolean' ? data.is_live : false;

      const vehicles = raw.map((v): Vehicle => {
        const remaining = v.remaining_segment_ids?.length ?? 0;
        const totalSegs = Math.max(remaining + 25, 120);
        const doneSegs = Math.max(0, totalSegs - remaining);
        const mappedStatus: Vehicle['status'] =
          v.reroute_status === 'rerouted' || v.status === 'rerouted'
            ? 'Rerouted'
            : v.status === 'arrived' || v.status === 'delivered'
              ? 'Delivered'
              : v.status === 'blocked' || v.status === 'holding' || v.speed_kmh < 1
                ? 'Holding'
                : 'On Route';

        return {
          id: v.vehicle_id || v.id,
          name: `${v.callsign} (${v.vehicle_type.replace('_', ' ')})`,
          callsign: v.callsign,
          cargo: v.vehicle_type === 'fuel_tanker' ? 'Medical / Cryogenic Tanker' : 'Essential Corridor Freight',
          status: mappedStatus,
          current_km: Math.round(doneSegs * 1.9),
          total_km: Math.round(totalSegs * 1.9),
          eta_min: Math.round(v.eta_min),
          delay_min: Math.round(v.delay_min),
          origin: v.origin.charAt(0).toUpperCase() + v.origin.slice(1),
          destination: v.destination.charAt(0).toUpperCase() + v.destination.slice(1),
          at_risk: v.reroute_status === 'no_alternate_route_available' || v.status === 'blocked' || v.delay_min > 5,
          active_segment_id: v.current_segment_id || 'seg-sum-mwr-001',
          assigned_route_id: v.assigned_route_id,
          speed_kmh: Math.round(v.speed_kmh),
          lat: v.position?.lat,
          lng: v.position?.lng,
          heading_deg: typeof v.heading_deg === 'number' ? v.heading_deg : undefined,
          data_source: v.data_source || envelopeSource,
          is_live: typeof v.is_live === 'boolean' ? v.is_live : envelopeIsLive,
          updated_at: v.updated_at,
        };
      });
      return { vehicles, data_source: envelopeSource, is_live: envelopeIsLive };
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return { vehicles: MOCK_VEHICLES, data_source: 'simulated', is_live: false };
    }
  },

  async getVehicles(): Promise<Vehicle[]> {
    const snap = await this.getFleetSnapshot();
    return snap.vehicles;
  },

  async stepFleet(steps = 5, vehicleId?: string): Promise<boolean> {
    if (USE_MOCK) return false;
    try {
      const res = await authorizedFetch(`${API_BASE}/fleet/step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steps, ...(vehicleId ? { vehicle_id: vehicleId } : {}) }),
      });
      return res.ok;
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return false;
    }
  },

  async getAdminFleet(): Promise<AdminTruck[] | null> {
    if (USE_MOCK) return null;
    try {
      const res = await authorizedFetch(`${API_BASE}/admin/fleet`);
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return (await res.json()) as AdminTruck[];
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return null;
    }
  },

  async getWeather(): Promise<WeatherStop[] | null> {
    if (USE_MOCK) return null;
    try {
      const res = await fetch(`${API_BASE}/weather`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as WeatherStop[];
    } catch {
      return null;
    }
  },

  async getKPIs(): Promise<KPIs> {
    if (USE_MOCK) return MOCK_KPIS;
    try {
      const res = await authorizedFetch(`${API_BASE}/kpis`);
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return await res.json();
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return MOCK_KPIS;
    }
  },

  async getEvents(): Promise<AppEvent[]> {
    if (USE_MOCK) return activeEvents;
    try {
      const res = await fetch(`${API_BASE}/events?limit=30`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw: RawEventItem[] = Array.isArray(data) ? data : data.events || [];
      return raw.map(adaptEventItem);
    } catch {
      return activeEvents;
    }
  },

  async getMeta(): Promise<ModelMeta> {
    if (USE_MOCK) return MOCK_META;
    try {
      const res = await fetch(`${API_BASE}/meta`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        ...MOCK_META,
        model_name: data.service ? `${data.service} (${data.corridor_id || 'NH-6'})` : MOCK_META.model_name,
        version: data.version ? `v${data.version} · Phase ${data.phase ?? 6}` : MOCK_META.version,
      };
    } catch {
      return MOCK_META;
    }
  },

  async askAgent(req: AgentAskRequest): Promise<AgentAskResponse> {
    if (USE_MOCK) {
      return {
        answer: 'DISHA Corridor AI: Direct NH-6 Shillong Bypass faces active monsoon hazard. Prefer the verified Shillong City alternate (+11 min, zero blocked exposure).',
        tool_calls: ['corridor.evaluate_routes(guwahati→silchar)'],
        data_freshness: 'Standalone PWA mode',
      };
    }
    try {
      const res = await authorizedFetch(`${API_BASE}/agent/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return await res.json();
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return {
        answer: 'Offline fallback: Check NH-6 Shillong Bypass status and prefer the verified Shillong City alternate when blocked.',
        tool_calls: ['offline_cache_lookup()'],
        data_freshness: 'Cached offline model',
      };
    }
  },

  async submitFieldReport(payload: {
    lat: number;
    lon: number;
    hazard_type: string;
    severity: 0 | 1 | 2 | 3;
    blocks_road: boolean;
    note?: string;
    reporter?: string;
  }): Promise<{ id: string; status: string }> {
    if (USE_MOCK) return { id: `rep-${Date.now().toString().slice(-5)}`, status: 'Auto-applied' };
    try {
      const res = await authorizedFetch(`${API_BASE}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return await res.json();
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return { id: 'rep-local', status: 'Auto-applied' };
    }
  },

  async askVoice(payload: {
    prompt: string;
    lang: 'en' | 'hi' | 'as' | 'bn' | 'ne';
    vehicle_id?: string;
    history?: Array<{ role: 'user' | 'sarathi'; text: string }>;
  }): Promise<{
    tag: string;
    reply: string;
    recommended_speed_kmh: number;
    reroute_active?: boolean;
    rain_mm?: number;
    eta_min?: number;
    action?: {
      type: 'navigate' | 'plan_trip' | 'sos';
      label: string;
      target: string;
      origin?: string | null;
      destination?: string | null;
    } | null;
  } | null> {
    if (USE_MOCK) return null;
    try {
      const res = await authorizedFetch(`${API_BASE}/voice/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return await res.json();
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return null;
    }
  },

  async querySarathiVoice(
    payload: SarathiVoiceQueryRequest,
    signal?: AbortSignal
  ): Promise<SarathiVoiceQueryResponse> {
    if (!HAS_LIVE_BACKEND || !API_BASE) {
      throw new SarathiApiError(
        0,
        'Backend voice endpoint is unavailable because VITE_USE_MOCK is enabled or API URL is missing.'
      );
    }

    let res: Response;
    try {
      res = await fetch(`${API_BASE}/voice/query`, {
        method: 'POST',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      throw new SarathiApiError(
        0,
        'Could not reach the DISHA backend server. Check that the backend is running.'
      );
    }

    if (!res.ok) {
      const detail = await parseHttpError(res, `Voice request failed (HTTP ${res.status}).`);
      if (res.status === 401) {
        unauthorizedHandler?.(detail);
      }
      throw new SarathiApiError(res.status, detail);
    }

    return (await res.json()) as SarathiVoiceQueryResponse;
  },

  async verifyDigiLocker(payload: {
    full_name: string;
    license_number: string;
    otp: string;
  }): Promise<DigiLockerVerifyResponse> {
    const offlineVerified: DigiLockerVerifyResponse = {
      verified: true,
      provider: 'DigiLocker · MoRTH Parivahan (Sandbox Verified)',
      digilocker_ref_id: `DIGI-DL-${payload.license_number.slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`,
      license_number: payload.license_number.toUpperCase(),
      holder_name: payload.full_name,
      issuing_rto: 'Kamrup Metro RTO (Assam)',
      vehicle_class: 'HMV / TRANS (Heavy Transport Vehicle)',
      valid_upto: '2034-08-31',
      verified_at: new Date().toISOString(),
    };
    if (USE_MOCK) return offlineVerified;
    try {
      const res = await authorizedFetch(`${API_BASE}/drivers/digilocker/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return (await res.json()) as DigiLockerVerifyResponse;
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return offlineVerified;
    }
  },

  async registerDriver(payload: DriverRegistrationPayload): Promise<DriverRecord> {
    const localRecord: DriverRecord = {
      id: `drv-${Date.now().toString().slice(-5)}`,
      full_name: payload.full_name,
      phone: payload.phone,
      truck_number: payload.truck_number.toUpperCase(),
      license_number: payload.license_number.toUpperCase(),
      license_photo: payload.license_photo,
      company_name: payload.company_name,
      digilocker_status: payload.digilocker_verified ? 'verified' : 'pending',
      digilocker_ref_id: payload.digilocker_ref_id,
      digilocker_rto: payload.digilocker_rto,
      admin_approval: payload.digilocker_verified ? 'approved' : 'pending',
      vdo_stream_id: 'i6Qc95P',
      created_at: new Date().toISOString(),
    };

    if (USE_MOCK) {
      saveLocalDrivers([localRecord, ...readLocalDrivers()]);
      return localRecord;
    }

    try {
      const res = await authorizedFetch(`${API_BASE}/drivers/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return (await res.json()) as DriverRecord;
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      saveLocalDrivers([localRecord, ...readLocalDrivers()]);
      return localRecord;
    }
  },

  async listDrivers(): Promise<DriverRecord[]> {
    if (USE_MOCK) return readLocalDrivers();
    try {
      const res = await authorizedFetch(`${API_BASE}/drivers`);
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return (await res.json()) as DriverRecord[];
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      return readLocalDrivers();
    }
  },

  async updateDriverStatus(
    driverId: string,
    admin_approval: 'pending' | 'approved' | 'flagged'
  ): Promise<DriverRecord | null> {
    if (USE_MOCK) {
      const next = readLocalDrivers().map((d) => (d.id === driverId ? { ...d, admin_approval } : d));
      saveLocalDrivers(next);
      return next.find((d) => d.id === driverId) || null;
    }
    try {
      const res = await authorizedFetch(`${API_BASE}/drivers/${driverId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_approval }),
      });
      if (!res.ok) throw new SarathiApiError(res.status, await parseHttpError(res, `HTTP ${res.status}`));
      return (await res.json()) as DriverRecord;
    } catch (err) {
      if (err instanceof SarathiApiError) throw err;
      const next = readLocalDrivers().map((d) => (d.id === driverId ? { ...d, admin_approval } : d));
      saveLocalDrivers(next);
      return next.find((d) => d.id === driverId) || null;
    }
  },

  async registerDriverAccount(payload: DriverAccountRegisterPayload): Promise<AuthSessionResponse> {
    const res = await fetch(`${API_BASE}/auth/register/driver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Registration failed (HTTP ${res.status}).`));
    }
    return (await res.json()) as AuthSessionResponse;
  },

  async registerAdminAccount(payload: AdminAccountRegisterPayload): Promise<AuthSessionResponse> {
    const res = await fetch(`${API_BASE}/auth/register/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Admin registration failed (HTTP ${res.status}).`));
    }
    return (await res.json()) as AuthSessionResponse;
  },

  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    const endpoint =
      payload.expected_role === 'driver'
        ? '/auth/login/driver'
        : payload.expected_role === 'admin'
          ? '/auth/login/admin'
          : '/auth/login';
    const body =
      payload.expected_role === 'driver' || payload.expected_role === 'admin'
        ? { email: payload.email, password: payload.password }
        : payload;
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Login failed (HTTP ${res.status}).`));
    }
    return (await res.json()) as AuthSessionResponse;
  },

  async getMe(): Promise<UserPublic> {
    const res = await authorizedFetch(`${API_BASE}/auth/me`);
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Session check failed (HTTP ${res.status}).`));
    }
    return (await res.json()) as UserPublic;
  },

  async logout(): Promise<void> {
    if (!getAuthToken()) return;
    try {
      await authorizedFetch(
        `${API_BASE}/auth/logout`,
        { method: 'POST' },
        { triggerUnauthorizedHandler: false }
      );
    } catch {
      // Clear local session regardless of network errors
    }
  },

  async getDriverVehicle(): Promise<DriverVehicleResponse> {
    const res = await authorizedFetch(`${API_BASE}/driver/vehicle`);
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Driver vehicle lookup failed (HTTP ${res.status}).`));
    }
    return (await res.json()) as DriverVehicleResponse;
  },

  async listAuthDrivers(): Promise<UserPublic[]> {
    const res = await authorizedFetch(`${API_BASE}/auth/drivers`);
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Driver accounts lookup failed (HTTP ${res.status}).`));
    }
    const data = (await res.json()) as AuthDriversListResponse;
    return data.drivers || [];
  },

  async assignDriverVehicle(userId: string, vehicleId: string | null): Promise<UserPublic> {
    const res = await authorizedFetch(`${API_BASE}/auth/users/${encodeURIComponent(userId)}/vehicle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicle_id: vehicleId }),
    });
    if (!res.ok) {
      throw new SarathiApiError(res.status, await parseHttpError(res, `Vehicle assignment failed (HTTP ${res.status}).`));
    }
    return (await res.json()) as UserPublic;
  },
};
