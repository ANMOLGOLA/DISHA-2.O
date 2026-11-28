from typing import Literal, Optional
from pydantic import BaseModel, Field

RiskLevel = Literal["Low", "High", "Blocked"]
RouteMode = Literal["fastest", "safest", "compare"]
SimulateEventType = Literal["heavy_rain", "landslide", "clear"]
EventSeverity = Literal["info", "warning", "critical", "success"]
EventType = Literal[
    "risk_updated",
    "segment_blocked",
    "segment_cleared",
    "vehicle_update",
    "reroute",
    "alert",
    "report_created",
    "report_verified",
    "simulation_reset",
    "mode_changed",
]


class Place(BaseModel):
    id: str
    name: str
    code: str
    lat: float
    lon: float
    elevation_m: int


class SegmentReason(BaseModel):
    factor: str
    weight: int = Field(ge=0, le=100)
    description: str


class Segment(BaseModel):
    seg_id: str
    name: str
    risk: RiskLevel
    probability: float = Field(ge=0.0, le=1.0)
    confidence: float = Field(ge=0.0, le=1.0)
    reasons: list[SegmentReason]
    override: bool
    updated_at: str
    coordinates: list[tuple[float, float]]


class RouteRequest(BaseModel):
    origin: str = "gau"
    destination: str = "sil"
    mode: RouteMode = "compare"


class RouteDetails(BaseModel):
    id: str
    name: str
    mode: Literal["fastest", "safest"]
    path: list[tuple[float, float]]
    distance_km: float
    eta_min: int
    risk_exposure: int
    low_risk_km: float
    high_risk_km: float
    blocked_km: float
    blocked_avoided: bool
    summary: str


class RouteDelta(BaseModel):
    extra_min: int
    exposure_reduction_pct: int


class RouteResponse(BaseModel):
    mode: RouteMode
    routes: list[RouteDetails]
    delta: Optional[RouteDelta] = None


class SimulateRequest(BaseModel):
    event: SimulateEventType
    seg_id: Optional[str] = "seg-4"
    center: Optional[tuple[float, float]] = None
    radius_km: Optional[float] = None
    intensity_mm: Optional[float] = None


class SimulateResponse(BaseModel):
    status: str
    event: SimulateEventType
    affected_segments: list[str]
    message: str
    timestamp: str


class Vehicle(BaseModel):
    id: str
    name: str
    cargo: str
    status: Literal["On Route", "Rerouted", "Holding", "Delivered"]
    current_km: float
    total_km: float
    eta_min: int
    origin: str
    destination: str
    at_risk: bool
    active_segment_id: str


class AdminTruck(BaseModel):
    id: str
    reg: str
    driver: str
    cargo: str
    corridor: str
    status: Literal["Moving", "Rerouted", "Alert", "Holding"]
    speedKmh: int
    lat: float
    lng: float
    dmsStatus: Literal["Attentive", "Drowsiness Watch", "Clear"]
    adasStatus: Literal["Lane Locked", "Slippery Road", "Bypass Active"]
    cargoTemp: str
    signal: str
    mdvrChannels: int
    vdoStreamId: str


class StreamUpdateRequest(BaseModel):
    vdoStreamId: str


class KPIs(BaseModel):
    reroutes: int
    risk_exposure_avoided_km: float
    delay_added_min: int
    vehicles_at_risk_now: int


class AppEvent(BaseModel):
    id: str
    type: EventType
    title: str
    message: str
    timestamp: str
    severity: EventSeverity
    metadata: Optional[dict[str, str]] = None


class FieldReportCreate(BaseModel):
    lat: float = 25.4452
    lon: float = 92.1978
    hazard_type: str
    severity: Literal[0, 1, 2, 3] = 2
    blocks_road: bool = False
    note: Optional[str] = None
    reporter: str = "Field Driver"
    seg_id: Optional[str] = "seg-4"


class FieldReport(BaseModel):
    id: str
    lat: float
    lon: float
    hazard_type: str
    severity: Literal[0, 1, 2, 3]
    blocks_road: bool
    confidence: float
    status: Literal["Auto-applied", "Pending review", "Confirmed", "Rejected"]
    note: Optional[str] = None
    reporter: str
    created_at: str


class AgentAskRequest(BaseModel):
    question: str
    vehicle_id: Optional[str] = None


class AgentAskResponse(BaseModel):
    answer: str
    tool_calls: list[str]
    data_freshness: str


class VoiceAskRequest(BaseModel):
    prompt: str
    lang: Literal["en", "hi"] = "en"
    vehicle_id: Optional[str] = "veh-1"


class VoiceAskResponse(BaseModel):
    tag: str
    reply: str
    lang: Literal["en", "hi"]
    recommended_speed_kmh: int
    reroute_active: bool
    timestamp: str


class WeatherStop(BaseModel):
    place: str
    elev: str
    temp: int
    cond: str
    rain_mm: float
    wind_kmh: int
    vis: str
    status: Literal["low", "high", "blocked"]
    source: str


class ModelMeta(BaseModel):
    model_name: str
    version: str
    f1_score: float
    precision: float
    recall: float
    training_data: str
    latency_ms: int
    last_trained: str
    data_sources: list[str]
