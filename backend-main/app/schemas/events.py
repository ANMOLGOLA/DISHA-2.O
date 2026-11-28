"""Schemas for GET /events and WS /ws/events."""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.core.constants import CORRIDOR_ID, DataSource, EventType, SeverityLevel
from app.schemas.common import utc_now_iso


class EventItem(BaseModel):
    """In-app alert or system event delivered via GET /events and WS /ws/events."""

    id: str
    event_type: EventType
    severity: SeverityLevel = "info"
    title: str
    message: str
    segment_id: Optional[str] = None
    disruption_id: Optional[str] = None
    data_source: DataSource = "simulated"
    is_live: bool = False
    acknowledged: bool = False
    metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: str = Field(default_factory=utc_now_iso)


class EventsResponse(BaseModel):
    """Response shape for GET /events."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    is_live: bool = False
    total: int
    unread_count: int
    events: List[EventItem] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class WebSocketFrame(BaseModel):
    """Envelope sent over WS /ws/events."""

    type: EventType
    corridor_id: str = CORRIDOR_ID
    data_source: DataSource = "simulated"
    is_live: bool = False
    payload: Dict[str, Any] = Field(default_factory=dict)
    timestamp: str = Field(default_factory=utc_now_iso)
