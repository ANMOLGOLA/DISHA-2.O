import {
  Place,
  Segment,
  RouteResponse,
  Vehicle,
  KPIs,
  AppEvent,
  ModelMeta,
  SimulateEventType,
} from './types';

export const MOCK_PLACES: Place[] = [
  { id: 'gau', name: 'Guwahati Terminal', code: 'GAU', lat: 26.1445, lon: 91.7362, elevation_m: 55 },
  { id: 'shl', name: 'Shillong Central Hub', code: 'SHL', lat: 25.5788, lon: 91.8933, elevation_m: 1525 },
  { id: 'jow', name: 'Jowai Junction', code: 'JOW', lat: 25.4452, lon: 92.1978, elevation_m: 1380 },
  { id: 'sil', name: 'Silchar Valley Depot', code: 'SIL', lat: 24.8333, lon: 92.7789, elevation_m: 25 },
];

export const INITIAL_SEGMENTS: Segment[] = [
  {
    seg_id: 'seg-1',
    name: 'NH-06 Guwahati–Nongpoh',
    risk: 'Low',
    probability: 0.12,
    confidence: 0.96,
    reasons: [
      { factor: 'Slope Stability', weight: 85, description: 'Engineered retaining walls intact' },
      { factor: 'Drainage Culverts', weight: 90, description: 'Clear stormwater flow' },
    ],
    override: false,
    updated_at: '2 min ago',
    coordinates: [
      [26.1445, 91.7362],
      [26.02, 91.81],
      [25.9032, 91.8812],
    ],
  },
  {
    seg_id: 'seg-2',
    name: 'NH-06 Nongpoh–Umiam Lake',
    risk: 'Low',
    probability: 0.22,
    confidence: 0.94,
    reasons: [
      { factor: 'Pavement Friction', weight: 80, description: 'High skid resistance recorded' },
      { factor: '24h Rainfall', weight: 35, description: 'Under critical saturation threshold' },
    ],
    override: false,
    updated_at: '4 min ago',
    coordinates: [
      [25.9032, 91.8812],
      [25.75, 91.90],
      [25.6567, 91.8989],
    ],
  },
  {
    seg_id: 'seg-3',
    name: 'NH-06 Shillong Bypass Link',
    risk: 'High',
    probability: 0.68,
    confidence: 0.91,
    reasons: [
      { factor: 'Slope Shear Stress', weight: 78, description: 'Steep hill cut with active seepage' },
      { factor: 'Rainfall Intensity', weight: 65, description: 'Localized convective cloudburst' },
    ],
    override: false,
    updated_at: 'Just now',
    coordinates: [
      [25.6567, 91.8989],
      [25.5788, 91.8933],
      [25.5122, 92.05],
    ],
  },
  {
    seg_id: 'seg-4',
    name: 'NH-06 Shillong–Jowai Ridge',
    risk: 'Blocked',
    probability: 0.94,
    confidence: 0.95,
    reasons: [
      { factor: '72h Accumulated Rain', weight: 92, description: '184mm saturation causes mudflow' },
      { factor: 'Slope Gradient (>38°)', weight: 86, description: 'Unstable shale strata failure' },
      { factor: 'Road Obstruction', weight: 98, description: 'Rock debris blocking both lanes at Km 142' },
    ],
    override: true,
    updated_at: 'Just now',
    coordinates: [
      [25.5122, 92.05],
      [25.48, 92.12],
      [25.4452, 92.1978],
    ],
  },
  {
    seg_id: 'seg-5',
    name: 'NH-06 Jowai–Khliehriat Plateau',
    risk: 'High',
    probability: 0.62,
    confidence: 0.88,
    reasons: [
      { factor: 'Coal Seam Subsidence', weight: 70, description: 'Historical sinkhole vulnerability' },
      { factor: 'Heavy Mist / Fog', weight: 75, description: 'Visibility under 25 meters' },
    ],
    override: false,
    updated_at: '6 min ago',
    coordinates: [
      [25.4452, 92.1978],
      [25.35, 92.35],
      [25.2167, 92.5167],
    ],
  },
  {
    seg_id: 'seg-6',
    name: 'NH-06 Sonapur Tunnel–Silchar',
    risk: 'Low',
    probability: 0.18,
    confidence: 0.92,
    reasons: [
      { factor: 'Tunnel Monitoring', weight: 95, description: 'Automated rockfall canopy operational' },
      { factor: 'Valley Descent', weight: 88, description: 'Gentle gradient into Barak valley' },
    ],
    override: false,
    updated_at: '10 min ago',
    coordinates: [
      [25.2167, 92.5167],
      [25.02, 92.68],
      [24.8333, 92.7789],
    ],
  },
];

export const MOCK_ROUTES: Record<string, RouteResponse> = {
  'gau-sil': {
    mode: 'compare',
    routes: [
      {
        id: 'route-fastest',
        name: 'Direct NH-06 Arterial',
        mode: 'fastest',
        path: [
          [26.1445, 91.7362],
          [25.9032, 91.8812],
          [25.6567, 91.8989],
          [25.5788, 91.8933],
          [25.5122, 92.05],
          [25.4452, 92.1978],
          [25.2167, 92.5167],
          [24.8333, 92.7789],
        ],
        distance_km: 210,
        eta_min: 255, // 4h 15m
        risk_exposure: 78,
        aggregate_risk_score: 0.78,
        risk_level: 'blocked',
        segment_ids: [],
        advisories: ['Direct highway passes through active mudflow at Jowai Ridge.'],
        low_risk_km: 110,
        high_risk_km: 62,
        blocked_km: 38,
        blocked_avoided: false,
        summary: 'Direct highway passes through active mudflow at Jowai Ridge.',
      },
      {
        id: 'route-safest',
        name: 'DISHA Northern Valley Bypass',
        mode: 'safest',
        recommended: true,
        path: [
          [26.1445, 91.7362],
          [25.9032, 91.8812],
          [25.75, 92.05],
          [25.68, 92.25],
          [25.55, 92.40],
          [25.2167, 92.5167],
          [24.8333, 92.7789],
        ],
        distance_km: 228,
        eta_min: 269, // 4h 29m
        risk_exposure: 16,
        aggregate_risk_score: 0.16,
        risk_level: 'low',
        segment_ids: [],
        advisories: ['Completely avoids Jowai cut via reinforced Umroi northern ridge.'],
        low_risk_km: 206,
        high_risk_km: 22,
        blocked_km: 0,
        blocked_avoided: true,
        summary: 'Completely avoids Jowai cut via reinforced Umroi northern ridge.',
      },
    ],
    delta: {
      extra_min: 14,
      exposure_reduction_pct: 62,
    },
  },
};

export const MOCK_VEHICLES: Vehicle[] = [
  {
    id: 'veh-1',
    name: 'Truck #AS-01-EA-4912',
    cargo: 'Cold-Chain Insulin & Vaccines',
    status: 'Rerouted',
    current_km: 142,
    total_km: 228,
    eta_min: 94,
    origin: 'Guwahati',
    destination: 'Silchar Civil Hospital',
    at_risk: false,
    active_segment_id: 'seg-4',
  },
  {
    id: 'veh-2',
    name: 'Carrier #ML-05-D-8821',
    cargo: 'Public Distribution Rice & Wheat',
    status: 'On Route',
    current_km: 88,
    total_km: 210,
    eta_min: 145,
    origin: 'Guwahati',
    destination: 'Jowai Food Depot',
    at_risk: true,
    active_segment_id: 'seg-3',
  },
  {
    id: 'veh-3',
    name: 'Tanker #TR-01-AX-1044',
    cargo: 'Medical Liquid Oxygen (Cryogenic)',
    status: 'Holding',
    current_km: 52,
    total_km: 228,
    eta_min: 210,
    origin: 'Guwahati',
    destination: 'Agartala Medical College',
    at_risk: false,
    active_segment_id: 'seg-2',
  },
  {
    id: 'veh-4',
    name: 'Truck #AS-11-BC-6239',
    cargo: 'Fresh Dairy & Infant Formula',
    status: 'On Route',
    current_km: 185,
    total_km: 228,
    eta_min: 48,
    origin: 'Shillong',
    destination: 'Silchar Market',
    at_risk: false,
    active_segment_id: 'seg-6',
  },
  {
    id: 'veh-5',
    name: 'Van #MZ-01-K-3309',
    cargo: 'Emergency Trauma Supplies',
    status: 'Delivered',
    current_km: 228,
    total_km: 228,
    eta_min: 0,
    origin: 'Guwahati',
    destination: 'Aizawl Emergency Center',
    at_risk: false,
    active_segment_id: 'seg-6',
  },
];

export const MOCK_KPIS: KPIs = {
  reroutes: 14,
  risk_exposure_avoided_km: 198,
  delay_added_min: 28,
  vehicles_at_risk_now: 2,
};

export const MOCK_EVENTS: AppEvent[] = [
  {
    id: 'evt-1',
    type: 'segment_blocked',
    title: 'NH-06 Segment Blocked',
    message: 'Shillong–Jowai Ridge blocked at Km 142 by debris fall.',
    timestamp: '14:32 IST',
    severity: 'critical',
    metadata: { seg_id: 'seg-4' },
  },
  {
    id: 'evt-2',
    type: 'reroute',
    title: 'Autonomous Reroute Issued',
    message: 'Truck #AS-01-EA-4912 redirected to Northern Bypass (+14 min).',
    timestamp: '14:33 IST',
    severity: 'warning',
    metadata: { vehicle_id: 'veh-1' },
  },
  {
    id: 'evt-3',
    type: 'alert',
    title: 'Driver Telegram Dispatched',
    message: 'Telegram audio alert confirmed received by Driver R. Marak.',
    timestamp: '14:34 IST',
    severity: 'info',
  },
  {
    id: 'evt-4',
    type: 'risk_updated',
    title: 'Rainfall Exceeded Safe Limit',
    message: 'Jowai weather station recorded 48mm/h precipitation rate.',
    timestamp: '14:28 IST',
    severity: 'warning',
  },
];

export const MOCK_META: ModelMeta = {
  model_name: 'DISHA-Ensemble-XGBoost-Conv1D',
  version: '2.4.0-Bharat',
  f1_score: 0.942,
  precision: 0.938,
  recall: 0.946,
  training_data: '10 years North-East monsoon records + GSI slope database',
  latency_ms: 18,
  last_trained: '2026-10-15',
  data_sources: [
    'IMD Doppler Radar Guwahati',
    'NASA GPM Global Precipitation',
    'Survey of India Digital Elevation Model (10m)',
    'NHIDCL Hill Inclinometer Sensors',
  ],
};

export function simulateEvent(
  event: SimulateEventType,
  segments: Segment[]
): { updatedSegments: Segment[]; newEvent: AppEvent } {
  const updated = segments.map((seg) => {
    if (seg.seg_id === 'seg-4') {
      if (event === 'landslide') {
        return {
          ...seg,
          risk: 'Blocked' as const,
          probability: 0.98,
          confidence: 0.97,
          override: true,
          updated_at: 'Just now (Simulated)',
        };
      }
      if (event === 'heavy_rain') {
        return {
          ...seg,
          risk: 'High' as const,
          probability: 0.84,
          confidence: 0.92,
          override: true,
          updated_at: 'Just now (Simulated)',
        };
      }
      return {
        ...seg,
        risk: 'Low' as const,
        probability: 0.15,
        confidence: 0.94,
        override: false,
        updated_at: 'Just now (Reset)',
      };
    }
    return seg;
  });

  const eventMap: Record<SimulateEventType, AppEvent> = {
    landslide: {
      id: `evt-${Date.now()}`,
      type: 'segment_blocked',
      title: 'Simulated Landslide Injected',
      message: 'Segment #NH06-JOW-14 blocked. Autonomous reroute initiated.',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      severity: 'critical',
      metadata: { seg_id: 'seg-4' },
    },
    no_detour: {
      id: `evt-${Date.now()}`,
      type: 'segment_blocked',
      title: 'Simulated Single-Spine Blockage',
      message: 'Primary corridor spine blocked. No alternate detour available.',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      severity: 'critical',
      metadata: { seg_id: 'seg-7' },
    },
    heavy_rain: {
      id: `evt-${Date.now()}`,
      type: 'risk_updated',
      title: 'Simulated Rain Front Triggered',
      message: 'Precipitation exceeded 60mm/h. Shillong–Jowai raised to High Risk.',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      severity: 'warning',
      metadata: { seg_id: 'seg-4' },
    },
    clear: {
      id: `evt-${Date.now()}`,
      type: 'simulation_reset',
      title: 'Simulation Reset',
      message: 'Highway corridor returned to live baseline monitoring.',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      severity: 'success',
    },
  };

  return {
    updatedSegments: updated,
    newEvent: eventMap[event],
  };
}
