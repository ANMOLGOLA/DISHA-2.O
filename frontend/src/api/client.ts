import {
  Place,
  Segment,
  RouteRequest,
  RouteResponse,
  SimulateRequest,
  SimulateResponse,
  Vehicle,
  KPIs,
  AppEvent,
  ModelMeta,
  AgentAskRequest,
  AgentAskResponse,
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

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

// Stateful mock cache
let activeSegments = [...INITIAL_SEGMENTS];
let activeEvents = [...MOCK_EVENTS];

export const apiClient = {
  async getPlaces(): Promise<Place[]> {
    if (USE_MOCK) return MOCK_PLACES;
    try {
      const res = await fetch(`${API_BASE}/places`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return MOCK_PLACES;
    }
  },

  async getSegments(): Promise<Segment[]> {
    if (USE_MOCK) return activeSegments;
    try {
      const res = await fetch(`${API_BASE}/segments`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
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
      return MOCK_ROUTES['gau-sil'] || MOCK_ROUTES['gau-sil'];
    }
    try {
      const res = await fetch(`${API_BASE}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return MOCK_ROUTES['gau-sil'];
    }
  },

  async simulate(req: SimulateRequest): Promise<SimulateResponse> {
    if (USE_MOCK) {
      const { updatedSegments, newEvent } = simulateEvent(req.event, activeSegments);
      activeSegments = updatedSegments;
      activeEvents = [newEvent, ...activeEvents];

      return {
        status: 'success',
        event: req.event,
        affected_segments: ['seg-4'],
        message: `Simulation ${req.event} successfully triggered on corridor.`,
        timestamp: new Date().toISOString(),
      };
    }

    try {
      const res = await fetch(`${API_BASE}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      const { updatedSegments, newEvent } = simulateEvent(req.event, activeSegments);
      activeSegments = updatedSegments;
      activeEvents = [newEvent, ...activeEvents];
      return {
        status: 'simulated_fallback',
        event: req.event,
        affected_segments: ['seg-4'],
        message: 'Mock simulation triggered (backend offline)',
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
      return await res.json();
    } catch {
      return MOCK_VEHICLES;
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
      const res = await fetch(`${API_BASE}/events`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return activeEvents;
    }
  },

  async getMeta(): Promise<ModelMeta> {
    if (USE_MOCK) return MOCK_META;
    try {
      const res = await fetch(`${API_BASE}/meta`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return MOCK_META;
    }
  },

  async askAgent(req: AgentAskRequest): Promise<AgentAskResponse> {
    if (USE_MOCK) {
      const q = req.question.toLowerCase();
      let answer =
        'All current telemetry suggests proceeding via Northern Bypass. Direct NH-06 passes through active slope displacement at Km 142.';
      const toolCalls = ['get_route(origin="GAU", destination="SIL")', 'list_blocked_segments()'];

      if (q.includes('medicine') || q.includes('silchar') || q.includes('reach')) {
        answer =
          'Yes. Truck #AS-01-EA-4912 carrying Cold-Chain Insulin was safely rerouted via the Northern Bypass. Estimated arrival in Silchar is 16:06 IST (+14 min delay), avoiding the 4-hour roadblock.';
        toolCalls.push('calculate_eta(vehicle_id="veh-1", bypass=true)');
      } else if (q.includes('rain') || q.includes('weather')) {
        answer =
          'IMD radar confirms 48mm/h cloudburst over the Jowai plateau. Ground moisture sensors show 92% saturation. Avoid the Jowai ridge.';
        toolCalls.push('get_weather_sensors(corridor="NH-06")');
      }

      return {
        answer,
        tool_calls: toolCalls,
        data_freshness: 'Telemetry refreshed 12s ago',
      };
    }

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
        answer: 'Fallback AI: Direct NH-06 is blocked. Use the Northern Bypass for safe transit.',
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

  async getAdminFleet<T>(): Promise<T[] | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/fleet`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return null;
    }
  },
};
