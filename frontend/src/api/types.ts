/**
 * Strict TypeScript types for the DISHA frontend <-> backend-main contract.
 */

export type RiskLevel = 'Low' | 'High' | 'Blocked';
export type BackendRiskLevel = 'low' | 'moderate' | 'high' | 'blocked';

export interface Place {
  id: string;
  name: string;
  code: string;
  lat: number;
  lon: number;
  elevation_m: number;
  role?: string;
}

export interface SegmentReason {
  factor: string;
  weight: number; // 0 to 100
  description: string;
}

export interface SegmentWeather {
  condition: string;
  temperature_c: number;
  precipitation_mm: number;
  rain_mm: number;
  wind_speed_kmh: number;
  provider?: string;
  data_source?: string;
}

export interface Segment {
  seg_id: string;
  name: string;
  risk: RiskLevel;
  backend_risk?: BackendRiskLevel;
  probability: number;
  confidence: number; // 0 to 1
  reasons: SegmentReason[];
  rawReasons?: string[];
  override: boolean;
  updated_at: string;
  coordinates: [number, number][]; // [lat, lon] tuples for Leaflet
  distance_km?: number;
  road_name?: string | null;
  road_ref?: string | null;
  advisories?: string[];
  weather?: SegmentWeather | null;
}

export type BackendRoutePreference = 'safest' | 'balanced' | 'fastest';
export type RouteMode = BackendRoutePreference | 'compare';

export interface RouteDetails {
  id: string;
  name: string;
  mode: BackendRoutePreference;
  route_type?: string;
  status?: string;
  path: [number, number][]; // [lat, lon]
  distance_km: number;
  eta_min: number;
  risk_exposure: number; // 0 to 100
  aggregate_risk_score: number; // 0 to 1
  risk_level: BackendRiskLevel;
  segment_ids: string[];
  advisories: string[];
  geometry_source?: string;
  low_risk_km: number;
  moderate_risk_km?: number;
  high_risk_km: number;
  blocked_km: number;
  blocked_avoided: boolean;
  summary: string;
  recommended?: boolean;
  recommended_for?: BackendRoutePreference[];
  delay_min?: number;
}

export interface RouteDelta {
  extra_min: number;
  exposure_reduction_pct: number;
}

export interface RouteResponse {
  mode: RouteMode;
  origin?: string;
  destination?: string;
  routes: RouteDetails[];
  delta?: RouteDelta;
  route_status?: string;
  alternate_available?: boolean;
  message?: string | null;
  recommended_route_id?: string | null;
  data_source?: string;
  geometry_source?: string;
  is_live?: boolean;
  generated_at?: string;
}

export interface RouteRequest {
  origin: string;
  destination: string;
  mode: RouteMode;
}

export type SimulateEventType = 'heavy_rain' | 'landslide' | 'no_detour' | 'clear';

export interface SimulateRequest {
  event: SimulateEventType;
  seg_id?: string;
  origin?: string;
  destination?: string;
}

export interface SimulateResponse {
  status: string;
  event: SimulateEventType;
  affected_segments: string[];
  message: string;
  timestamp: string;
  reroute_recommended?: boolean;
  route_status?: string;
}

export interface Vehicle {
  id: string;
  name: string;
  callsign?: string;
  cargo: string;
  status: 'On Route' | 'Rerouted' | 'Holding' | 'Delivered';
  current_km: number;
  total_km: number;
  eta_min: number;
  delay_min?: number;
  origin: string;
  destination: string;
  at_risk: boolean;
  active_segment_id: string;
  assigned_route_id?: string | null;
  speed_kmh?: number;
  lat?: number;
  lng?: number;
  heading_deg?: number;
  data_source?: 'simulated' | 'cached' | 'live';
  is_live?: boolean;
  updated_at?: string;
}

export interface AdminTruck {
  id: string;
  reg: string;
  callsign?: string;
  driver: string;
  cargo: string;
  corridor: string;
  status: 'Moving' | 'Rerouted' | 'Alert' | 'Holding';
  speedKmh: number;
  lat: number;
  lng: number;
  heading_deg?: number;
  dmsStatus: 'Attentive' | 'Drowsiness Watch' | 'Clear';
  adasStatus: 'Lane Locked' | 'Slippery Road' | 'Bypass Active';
  cargoTemp: string;
  signal: string;
  mdvrChannels: number;
  vdoStreamId: string;
  eta_min?: number;
  delay_min?: number;
  current_segment_id?: string | null;
  assigned_route_id?: string | null;
  origin?: string;
  destination?: string;
  data_source?: 'simulated' | 'cached' | 'live';
  is_live?: boolean;
  updated_at?: string;
}

export interface WeatherStop {
  place: string;
  place_id?: string;
  elev: string;
  temp: number;
  cond: string;
  rain_mm: number;
  wind_kmh: number;
  vis: string;
  status: 'low' | 'high' | 'blocked';
  source?: string;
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
  metadata?: Record<string, unknown>;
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
  lang?: string;
  history?: Array<{ role: string; text: string }>;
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

export interface DigiLockerVerifyResponse {
  verified: boolean;
  provider: string;
  digilocker_ref_id: string;
  license_number: string;
  holder_name: string;
  issuing_rto: string;
  vehicle_class: string;
  valid_upto: string;
  verified_at: string;
}

export interface DriverRegistrationPayload {
  full_name: string;
  phone: string;
  truck_number: string;
  license_number: string;
  license_photo?: string | null;
  company_name: string;
  digilocker_verified: boolean;
  digilocker_ref_id?: string | null;
  digilocker_rto?: string | null;
}

export interface DriverRecord {
  id: string;
  full_name: string;
  phone: string;
  truck_number: string;
  license_number: string;
  license_photo?: string | null;
  company_name: string;
  digilocker_status: 'verified' | 'pending';
  digilocker_ref_id?: string | null;
  digilocker_rto?: string | null;
  admin_approval: 'pending' | 'approved' | 'flagged';
  vdo_stream_id: string;
  created_at: string;
}

export type SarathiAudioFormat = 'wav' | 'mp3' | 'ogg' | 'opus' | 'webm' | 'flac' | 'aac' | 'm4a';

export type SarathiVoiceLanguageCode = 'hi-IN' | 'unknown';

export type SarathiRoutePreference = 'safest' | 'balanced' | 'fastest';

export type SarathiVoiceIntent =
  | 'corridor_weather'
  | 'road_risk'
  | 'route_options'
  | 'detour'
  | 'vehicle_trip'
  | 'unsupported';

export interface SarathiVoiceQueryRequest {
  audio_base64: string;
  audio_format: SarathiAudioFormat;
  language_code?: SarathiVoiceLanguageCode;
  vehicle_id?: string | null;
  origin?: string;
  destination?: string;
  preference?: SarathiRoutePreference;
}

export interface SarathiVoiceProvenance {
  corridor_id: string;
  data_source: 'simulated' | 'cached' | 'live';
  is_live: boolean;
  weather_data_source?: 'simulated' | 'cached' | 'live' | null;
  weather_is_live?: boolean | null;
  weather_provider?: string | null;
  geometry_source?: 'simulated_placeholder' | 'cached_approximate' | 'cached_osm' | null;
  stt_provider: string;
  tts_provider: string;
  sources_used: string[];
  generated_at: string;
}

export interface SarathiVoiceQueryResponse {
  transcript: string;
  detected_language?: string | null;
  intent: SarathiVoiceIntent;
  supported: boolean;
  answer_text: string;
  audio_base64: string;
  audio_format: string;
  audio_mime_type: string;
  stt_model: string;
  tts_model: string;
  tts_speaker: string;
  vehicle_id?: string | null;
  provenance: SarathiVoiceProvenance;
}

export type UserRole = 'driver' | 'admin';

export interface UserPublic {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  assigned_vehicle_id: string | null;
  created_at: string;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: 'bearer';
  expires_at: string;
  user: UserPublic;
}

export interface DriverAccountRegisterPayload {
  email: string;
  password: string;
  full_name: string;
}

export interface AdminAccountRegisterPayload {
  email: string;
  password: string;
  full_name: string;
  invite_code: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  expected_role?: UserRole;
}

export interface DriverVehicleResponse {
  assigned: boolean;
  status: 'assigned' | 'pending_assignment';
  vehicle: {
    id: string;
    callsign?: string;
    name?: string;
    vehicle_type?: string;
    route_id?: string | null;
    progress?: number;
    speed_kmh?: number;
    eta_min?: number;
    delay_min?: number;
    status?: string;
    lat?: number;
    lon?: number;
    driver_name?: string;
    cargo?: string;
  } | null;
  message: string | null;
}

export interface AuthDriversListResponse {
  count: number;
  drivers: UserPublic[];
}

