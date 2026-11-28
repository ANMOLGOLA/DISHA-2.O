"""Schemas for /health, /meta, and /meta/mode."""

from typing import Dict, List

from pydantic import BaseModel, Field

from app.core.constants import CORRIDOR_ID, CORRIDOR_NAME, CORRIDOR_STOPS, DataMode, DataSource
from app.schemas.common import utc_now_iso


class HealthResponse(BaseModel):
    """Response shape for GET /health."""

    status: str = "ok"
    service: str
    version: str
    corridor_id: str = CORRIDOR_ID
    corridor_name: str = CORRIDOR_NAME
    data_mode: DataMode
    is_live: bool = False
    db_ready: bool
    ws_connections: int = 0
    timestamp: str = Field(default_factory=utc_now_iso)


class MetaResponse(BaseModel):
    """Response shape for GET /meta."""

    service: str
    version: str
    phase: int = 1
    corridor_id: str = CORRIDOR_ID
    corridor_name: str = CORRIDOR_NAME
    corridor_stops: List[str] = Field(default_factory=lambda: list(CORRIDOR_STOPS))
    data_mode: DataMode
    data_source: DataSource
    is_live: bool = False
    geometry_note: str = (
        "Any route geometry in simulated or cached mode is placeholder/approximate, not verified survey road data."
    )
    endpoints: List[str]
    excluded_capabilities: List[str]
    capabilities: Dict[str, bool]
    generated_at: str = Field(default_factory=utc_now_iso)


class ModeUpdateRequest(BaseModel):
    """Request shape for POST /meta/mode."""

    mode: DataMode


class ModeUpdateResponse(BaseModel):
    """Response shape for POST /meta/mode."""

    previous_mode: DataMode
    mode: DataMode
    data_source: DataSource
    is_live: bool = False
    updated_at: str = Field(default_factory=utc_now_iso)
