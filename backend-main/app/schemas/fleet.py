"""Schemas for GET /fleet, GET /fleet/{vehicle_id}, and POST /fleet/step."""

from typing import List, Optional

from pydantic import BaseModel, Field

from app.core.constants import CORRIDOR_ID, DataSource, RoutePreference
from app.schemas.common import LatLng, utc_now_iso
from app.schemas.events import EventItem


class FleetVehicle(BaseModel):
    """Simulated Portal 1 fleet vehicle telemetry and route assignment."""

    id: str
    vehicle_id: str
    company_id: str
    fleet_id: str
    callsign: str
    vehicle_type: str
    position: LatLng
    heading_deg: float = Field(..., ge=0.0, lt=360.0)
    speed_kmh: float = Field(..., ge=0.0)
    current_segment_id: Optional[str] = None
    origin: str
    destination: str
    assigned_route_id: Optional[str] = None
    preference: RoutePreference = "balanced"
    remaining_segment_ids: List[str] = Field(default_factory=list)
    status: str
    reroute_status: str = "ok"
    status_message: Optional[str] = None
    eta_min: float
    delay_min: float = 0.0
    data_source: DataSource = "simulated"
    is_live: bool = False
    updated_at: str = Field(default_factory=utc_now_iso)


class FleetResponse(BaseModel):
    """Response shape for GET /fleet."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    is_live: bool = False
    count: int = 0
    vehicles: List[FleetVehicle] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class FleetStepRequest(BaseModel):
    """Request shape for POST /fleet/step."""

    steps: int = Field(
        default=1,
        ge=1,
        le=50,
        description="Number of subsegments to advance each eligible vehicle deterministically.",
    )
    vehicle_id: Optional[str] = Field(
        default=None,
        description="Optional single vehicle ID to advance; omits to step all active vehicles.",
    )


class FleetStepResponse(BaseModel):
    """Response shape for POST /fleet/step."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    is_live: bool = False
    steps_requested: int
    updated_count: int
    vehicles: List[FleetVehicle] = Field(default_factory=list)
    emitted_events: List[EventItem] = Field(default_factory=list)
    stepped_at: str = Field(default_factory=utc_now_iso)
