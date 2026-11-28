"""Schemas for POST /route."""

from typing import List, Optional

from pydantic import BaseModel, Field

from app.core.constants import CORRIDOR_ID, DataSource, GeometrySource, RiskLevel, RoutePreference
from app.schemas.common import LatLng, utc_now_iso


class RouteRequest(BaseModel):
    """Request shape for POST /route."""

    origin: str = Field(..., description="Origin place ID or name (e.g., guwahati)")
    destination: str = Field(..., description="Destination place ID or name (e.g., silchar)")
    preference: RoutePreference = Field(
        default="balanced",
        description="Route optimization preference: 'safest', 'balanced', or 'fastest'.",
    )
    avoid_high_risk: bool = True
    vehicle_type: Optional[str] = "cargo_truck"
    avoid_segments: List[str] = Field(
        default_factory=list,
        description="Optional segment IDs to treat as closed/avoided during route evaluation.",
    )


class RouteOption(BaseModel):
    """Evaluated route option between origin and destination."""

    id: str
    name: str
    route_type: str
    recommended: bool = False
    status: str
    total_distance_km: float
    base_eta_min: float
    current_eta_min: float
    delay_min: float
    aggregate_risk_score: float = Field(..., ge=0.0, le=1.0)
    risk_level: RiskLevel
    segment_ids: List[str] = Field(default_factory=list)
    geometry: List[LatLng] = Field(default_factory=list)
    geometry_source: GeometrySource = "cached_osm"
    advisories: List[str] = Field(default_factory=list)


class RouteResponse(BaseModel):
    """Response shape for POST /route."""

    corridor_id: str = CORRIDOR_ID
    origin: str
    destination: str
    preference: RoutePreference = "balanced"
    data_source: DataSource = "simulated"
    geometry_source: GeometrySource = "cached_osm"
    is_live: bool = False
    route_status: str = "ok"
    alternate_available: bool = True
    message: Optional[str] = None
    recommended_route_id: Optional[str] = None
    routes: List[RouteOption] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)
