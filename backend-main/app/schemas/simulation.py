"""Schemas for POST /simulate and POST /simulate/reset."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field, model_validator

from app.core.constants import (
    CORRIDOR_ID,
    DataSource,
    RiskLevel,
    RoutePreference,
    SeverityLevel,
)
from app.schemas.common import utc_now_iso
from app.schemas.events import EventItem
from app.schemas.routing import RouteOption

DisruptionScenario = Literal["detour_demo", "no_detour_demo"]


class SimulateRequest(BaseModel):
    """Request shape for POST /simulate."""

    scenario: Optional[DisruptionScenario] = Field(
        default=None,
        description=(
            "Deterministic preset: 'detour_demo' (blocks seg-sum-mwr-001 on baseline Shillong Bypass route, "
            "rerouting via verified Shillong City alternate) or 'no_detour_demo' (blocks single-spine "
            "seg-lum-bdp-001 with no detour)."
        ),
    )
    segment_id: Optional[str] = Field(
        default=None,
        description="Target segment ID (optional if 'scenario' is provided).",
    )
    disruption_type: Optional[str] = Field(
        default=None,
        description="Scenario type, e.g. landslide, heavy_rain, fog, roadblock, bridge_repair",
    )
    severity: SeverityLevel = "high"
    duration_min: int = Field(default=90, ge=5, le=1440)
    blocked: Optional[bool] = Field(
        default=None,
        description="Explicit block override flag. Only when true is the segment marked 'blocked'.",
    )
    origin: str = "guwahati"
    destination: str = "silchar"
    preference: RoutePreference = "balanced"
    title: Optional[str] = None

    @model_validator(mode="after")
    def _require_target(self) -> "SimulateRequest":
        if self.scenario is None and not self.segment_id:
            raise ValueError("Either 'scenario' or 'segment_id' must be provided.")
        return self


class SimulateResponse(BaseModel):
    """Response shape for POST /simulate."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    is_live: bool = False
    scenario: Optional[DisruptionScenario] = None
    disruption_id: str
    segment_id: str
    disruption_type: str
    severity: SeverityLevel
    blocked: bool
    segment_risk: RiskLevel
    estimated_risk_score: float = Field(..., ge=0.0, le=1.0)
    eta_delta_min: float
    impacted_segments: List[str] = Field(default_factory=list)
    preference: RoutePreference = "balanced"
    route_status: str = "ok"
    alternate_available: bool = True
    message: Optional[str] = None
    reroute_recommended: bool = False
    previous_route_id: Optional[str] = None
    recommended_route_id: Optional[str] = None
    routes: List[RouteOption] = Field(default_factory=list)
    emitted_events: List[EventItem] = Field(default_factory=list)
    fleet_events: List[EventItem] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class SimulateResetResponse(BaseModel):
    """Response shape for POST /simulate/reset."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    is_live: bool = False
    cleared_disruptions: int
    segments_restored: int
    fleet_restored: int = 0
    emitted_events: List[EventItem] = Field(default_factory=list)
    reset_at: str = Field(default_factory=utc_now_iso)
