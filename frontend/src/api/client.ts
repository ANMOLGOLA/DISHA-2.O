import {
  Place,
  Segment,
  SegmentReason,
  SegmentWeather,
  RiskLevel,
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

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export function getEventsWsUrl(): string {
  const wsBase = API_BASE.replace(/^http/i, 'ws').replace(/\/$/, '');
  return `${wsBase}/ws/events`;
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
  geometry: { lat: number; lng: number }[];
  advisories: string[];
}

interface RawRouteResponse {
  route_status: string;
  alternate_available: boolean;
  message?: string | null;
  recommended_route_id?: string | null;
  routes: RawRouteOption[];
}

interface RawFleetVehicle {
  id: string;
  vehicle_id: string;
  callsign: string;
  vehicle_type: string;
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

function adaptSegmentFeature(feat: RawSegmentFeature): Segment {
  const p = feat.properties;
  const risk = mapRiskLevel(p.risk);
  const baseWeight = Math.max(20, Math.min(98, Math.round(p.probability * 100)));

  const reasons: SegmentReason[] =
    p.reasons && p.reasons.length > 0
      ? p.reasons.slice(0, 4).map((text, idx) => ({
          factor:
            idx === 0
              ? risk === 'Blocked'
                ? 'Active Disruption Override'
                : 'Primary Corridor Factor'
              : `Telemetry Signal #${idx + 1}`,
          weight: Math.max(15, baseWeight - idx * 14),
          description: text,
        }))
      : [
          {
            factor: 'Corridor Baseline',
            weight: baseWeight,
            description: `${p.road_name || p.name} nominal terrain telemetry.`,
          },
        ];

  if (p.weather && p.weather.rain_mm > 0) {
    reasons.push({
      factor: 'Precipitation Sensor',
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
    probability: p.probability,
    confidence: p.confidence,
    reasons,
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

  async getRoute(req: RouteRequest): Promise<RouteResponse> {
    if (USE_MOCK) {
      return MOCK_ROUTES['gau-sil'];
    }
    try {
      const preference = req.mode === 'compare' ? 'balanced' : req.mode;
      const res = await fetch(`${API_BASE}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: normalizePlaceId(req.origin),
          destination: normalizePlaceId(req.destination),
          preference,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as RawRouteResponse;

      const adaptedRoutes: RouteDetails[] = (data.routes || []).map((r, idx) => {
        const riskPct = Math.round(r.aggregate_risk_score * 100);
        const isSafest = r.recommended || idx === 0;
        const blockedKm = r.risk_level === 'blocked' ? Math.round(r.total_distance_km * 0.12) : 0;
        const highKm =
          r.risk_level === 'high' || r.risk_level === 'moderate'
            ? Math.round(r.total_distance_km * 0.28)
            : Math.round(r.total_distance_km * 0.1);
        const lowKm = Math.max(0, Math.round((r.total_distance_km - blockedKm - highKm) * 10) / 10);

        return {
          id: r.id,
          name: r.name,
          mode: isSafest ? 'safest' : 'fastest',
          path: (r.geometry || []).map((pt) => [pt.lat, pt.lng] as [number, number]),
          distance_km: Math.round(r.total_distance_km * 10) / 10,
          eta_min: Math.round(r.current_eta_min),
          risk_exposure: riskPct,
          low_risk_km: lowKm,
          high_risk_km: highKm,
          blocked_km: blockedKm,
          blocked_avoided: r.risk_level !== 'blocked',
          summary: r.advisories?.[0] || `${r.route_type} · ${r.status}`,
          recommended: r.recommended,
          delay_min: Math.round(r.delay_min),
        };
      });

      let delta: RouteResponse['delta'];
      if (adaptedRoutes.length >= 2) {
        const rec = adaptedRoutes[0];
        const alt = adaptedRoutes[1];
        const extraMin = Math.max(0, rec.eta_min - alt.eta_min);
        const reduction =
          alt.risk_exposure > rec.risk_exposure
            ? Math.round(((alt.risk_exposure - rec.risk_exposure) / Math.max(1, alt.risk_exposure)) * 100)
            : 0;
        delta = { extra_min: extraMin, exposure_reduction_pct: reduction };
      }

      return {
        mode: req.mode,
        routes: adaptedRoutes,
        delta,
        route_status: data.route_status,
        alternate_available: data.alternate_available,
        message: data.message,
        recommended_route_id: data.recommended_route_id,
      };
    } catch {
      return MOCK_ROUTES['gau-sil'];
    }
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
        const res = await fetch(`${API_BASE}/simulate/reset`, { method: 'POST' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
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

      const res = await fetch(`${API_BASE}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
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
    } catch {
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

  async getVehicles(): Promise<Vehicle[]> {
    if (USE_MOCK) return MOCK_VEHICLES;
    try {
      const res = await fetch(`${API_BASE}/fleet`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw: RawFleetVehicle[] = Array.isArray(data) ? data : data.vehicles || [];
      return raw.map((v) => {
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
        };
      });
    } catch {
      return MOCK_VEHICLES;
    }
  },

  async stepFleet(steps = 5, vehicleId?: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/fleet/step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steps, ...(vehicleId ? { vehicle_id: vehicleId } : {}) }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async getAdminFleet(): Promise<AdminTruck[] | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/fleet`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as AdminTruck[];
    } catch {
      return null;
    }
  },

  async getWeather(): Promise<WeatherStop[] | null> {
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
      const res = await fetch(`${API_BASE}/kpis`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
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
    try {
      const res = await fetch(`${API_BASE}/agent/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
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
    try {
      const res = await fetch(`${API_BASE}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return { id: 'rep-local', status: 'Auto-applied' };
    }
  },

  async askVoice(payload: {
    prompt: string;
    lang: 'en' | 'hi';
    vehicle_id?: string;
  }): Promise<{ tag: string; reply: string; recommended_speed_kmh: number } | null> {
    try {
      const res = await fetch(`${API_BASE}/voice/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return null;
    }
  },

  async verifyDigiLocker(payload: {
    full_name: string;
    license_number: string;
    otp: string;
  }): Promise<DigiLockerVerifyResponse> {
    try {
      const res = await fetch(`${API_BASE}/drivers/digilocker/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as DigiLockerVerifyResponse;
    } catch {
      return {
        verified: true,
        provider: 'DigiLocker · MoRTH Parivahan (Offline Sandbox)',
        digilocker_ref_id: `DIGI-DL-${payload.license_number.slice(0, 4).toUpperCase()}-DEMO`,
        license_number: payload.license_number.toUpperCase(),
        holder_name: payload.full_name,
        issuing_rto: 'Kamrup Metro RTO (Assam)',
        vehicle_class: 'HMV / TRANS (Heavy Transport Vehicle)',
        valid_upto: '2034-08-31',
        verified_at: new Date().toISOString(),
      };
    }
  },

  async registerDriver(payload: DriverRegistrationPayload): Promise<DriverRecord> {
    try {
      const res = await fetch(`${API_BASE}/drivers/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as DriverRecord;
    } catch {
      return {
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
        vdo_stream_id: 'd9BDbAB',
        created_at: new Date().toISOString(),
      };
    }
  },

  async listDrivers(): Promise<DriverRecord[]> {
    try {
      const res = await fetch(`${API_BASE}/drivers`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as DriverRecord[];
    } catch {
      return [];
    }
  },

  async updateDriverStatus(
    driverId: string,
    admin_approval: 'pending' | 'approved' | 'flagged'
  ): Promise<DriverRecord | null> {
    try {
      const res = await fetch(`${API_BASE}/drivers/${driverId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_approval }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as DriverRecord;
    } catch {
      return null;
    }
  },
};
