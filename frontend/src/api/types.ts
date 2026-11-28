/**
 * Strict TypeScript types for the DISHA backend API and client contract.
 */

export type RiskLevel = 'Low' | 'High' | 'Blocked';

export interface Place {
  id: string;
  name: string;
  code: string;
  lat: number;
  lon: number;
  elevation_m: number;
}

export interface SegmentReason {
  factor: string;
  weight: number; // 0 to 100
  description: string;
}

export interface Segment {
  seg_id: string;
  name: string;
  risk: RiskLevel;
  probability: number;
  confidence: number; // 0 to 1
  reasons: SegmentReason[];
  override: boolean;
  updated_at: string;
  coordinates: [number, number][]; // [lat, lon] tuples
}

export interface SegmentFeature {
  type: 'Feature';
  geometry: {
    type: 'LineString';
    coordinates: [number, number][]; // [lon, lat] per GeoJSON spec
  };
  properties: Omit<Segment, 'coordinates'>;
}

export interface SegmentsGeoJSON {
  type: 'FeatureCollection';
  features: SegmentFeature[];
}

export type RouteMode = 'fastest' | 'safest' | 'compare';

export interface RouteDetails {
  id: string;
  name: string;
  mode: 'fastest' | 'safest';
  path: [number, number][]; // [lat, lon]
  distance_km: number;
  eta_min: number;
  risk_exposure: number; // 0 to 100
  low_risk_km: number;
  high_risk_km: number;
  blocked_km: number;
  blocked_avoided: boolean;
  summary: string;
}

export interface RouteDelta {
  extra_min: number;
  exposure_reduction_pct: number;
}

export interface RouteResponse {
  mode: RouteMode;
  routes: RouteDetails[];
  delta?: RouteDelta;
}

export interface RouteRequest {
  origin: string;
  destination: string;
  mode: RouteMode;
}

export type SimulateEventType = 'heavy_rain' | 'landslide' | 'clear';

export interface SimulateRequest {
  event: SimulateEventType;
  seg_id?: string;
  center?: [number, number];
  radius_km?: number;
  intensity_mm?: number;
}

export interface SimulateResponse {
  status: string;
  event: SimulateEventType;
  affected_segments: string[];
  message: string;
  timestamp: string;
}

export interface Vehicle {
  id: string;
  name: string;
  cargo: string;
  status: 'On Route' | 'Rerouted' | 'Holding' | 'Delivered';
  current_km: number;
  total_km: number;
  eta_min: number;
  origin: string;
  destination: string;
  at_risk: boolean;
  active_segment_id: string;
}

export interface KPIs {
  reroutes: number;
  risk_exposure_avoided_km: number;
  delay_added_min: number;
  vehicles_at_risk_now: number;
}

export type EventSeverity = 'info' | 'warning' | 'critical' | 'success';

export interface AppEvent {
  id: string;
  type:
    | 'risk_updated'
    | 'segment_blocked'
    | 'segment_cleared'
    | 'vehicle_update'
    | 'reroute'
    | 'alert'
    | 'report_created'
    | 'report_verified'
    | 'simulation_reset'
    | 'mode_changed';
  title: string;
  message: string;
  timestamp: string;
  severity: EventSeverity;
  metadata?: {
    seg_id?: string;
    vehicle_id?: string;
    route_id?: string;
  };
}

export interface FieldReport {
  id: string;
  lat: number;
  lon: number;
  hazard_type: string;
  severity: 0 | 1 | 2 | 3;
  blocks_road: boolean;
  confidence: number;
  status: 'Auto-applied' | 'Pending review' | 'Confirmed' | 'Rejected';
  note?: string;
  reporter: string;
  created_at: string;
}

export interface AgentAskRequest {
  question: string;
  vehicle_id?: string;
}

export interface AgentAskResponse {
  answer: string;
  tool_calls: string[];
  data_freshness: string;
}

export interface ModelMeta {
  model_name: string;
  version: string;
  f1_score: number;
  precision: number;
  recall: number;
  training_data: string;
  latency_ms: number;
  last_trained: string;
  data_sources: string[];
}
