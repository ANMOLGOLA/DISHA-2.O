"""Schemas for GET /places, GET /segments (GeoJSON FeatureCollection), and GET /segments/{seg_id}."""

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

from app.core.constants import (
    CORRIDOR_ID,
    OSM_ATTRIBUTION,
    DataSource,
    GeometrySource,
    RiskLevel,
)
from app.schemas.common import LatLng, utc_now_iso


class PlaceItem(BaseModel):
    """Key stop or verified junction along the NH-6 corridor."""

    id: str
    name: str
    role: str
    location: LatLng
    corridor_order: int
    data_source: DataSource = "cached"


class PlacesResponse(BaseModel):
    """Response shape for GET /places."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "cached"
    is_live: bool = False
    places: List[PlaceItem] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class GeoJsonLineStringGeometry(BaseModel):
    """RFC 7946 GeoJSON LineString geometry ([lng, lat] coordinates)."""

    type: Literal["LineString"] = "LineString"
    coordinates: List[List[float]] = Field(default_factory=list)


class SegmentWeather(BaseModel):
    """Weather observation attached to a road segment with explicit provenance."""

    condition: str
    temperature_c: float
    precipitation_mm: float = 0.0
    rain_mm: float = 0.0
    wind_speed_kmh: float = 0.0
    wmo_code: Optional[int] = None
    data_source: DataSource = "simulated"
    is_live: bool = False
    provider: str = "DISHA Weather Simulator"
    observed_at: str = Field(default_factory=utc_now_iso)


class SegmentFeatureProperties(BaseModel):
    """Static attributes and simulated risk state for a <=2 km corridor subsegment."""

    id: str
    name: str
    parent_link_id: str
    from_place_id: str
    to_place_id: str
    from_node: str
    to_node: str
    road_name: Optional[str] = None
    road_ref: Optional[str] = None
    distance_km: float
    base_eta_min: float
    current_eta_min: float
    risk: RiskLevel
    probability: float = Field(..., ge=0.0, le=1.0)
    confidence: float = Field(..., ge=0.0, le=1.0)
    reasons: List[str] = Field(default_factory=list)
    override: Optional[Dict[str, Any]] = None
    updated_at: str = Field(default_factory=utc_now_iso)
    status: str
    active_hazards: List[str] = Field(default_factory=list)
    speed_factor: float = 1.0
    advisories: List[str] = Field(default_factory=list)
    weather: Optional[SegmentWeather] = None
    geometry_source: GeometrySource = "cached_osm"
    data_source: DataSource = "simulated"
    is_live: bool = False


class SegmentGeoJsonFeature(BaseModel):
    """GeoJSON Feature for a single road segment."""

    type: Literal["Feature"] = "Feature"
    id: str
    geometry: GeoJsonLineStringGeometry
    properties: SegmentFeatureProperties


class SegmentsResponse(BaseModel):
    """GeoJSON FeatureCollection response shape for GET /segments."""

    type: Literal["FeatureCollection"] = "FeatureCollection"
    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    geometry_source: GeometrySource = "cached_osm"
    is_live: bool = False
    attribution: str = OSM_ATTRIBUTION
    count: int = 0
    features: List[SegmentGeoJsonFeature] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class SegmentDetail(BaseModel):
    """Detailed representation for GET /segments/{seg_id}."""

    id: str
    name: str
    parent_link_id: Optional[str] = None
    from_place_id: str
    to_place_id: str
    from_node: Optional[str] = None
    to_node: Optional[str] = None
    road_name: Optional[str] = None
    road_ref: Optional[str] = None
    distance_km: float
    base_eta_min: float
    current_eta_min: float
    risk: RiskLevel
    probability: float = Field(..., ge=0.0, le=1.0)
    confidence: float = Field(..., ge=0.0, le=1.0)
    reasons: List[str] = Field(default_factory=list)
    override: Optional[Dict[str, Any]] = None
    status: str
    active_hazards: List[str] = Field(default_factory=list)
    geometry: List[LatLng] = Field(default_factory=list)
    geometry_source: GeometrySource = "cached_osm"
    data_source: DataSource = "simulated"
    is_live: bool = False
    speed_factor: float = 1.0
    advisories: List[str] = Field(default_factory=list)
    weather: Optional[SegmentWeather] = None
    updated_at: str = Field(default_factory=utc_now_iso)
