"""Pydantic v2 API contract schemas for DISHA."""

from app.schemas.common import LatLng
from app.schemas.corridor import (
    GeoJsonLineStringGeometry,
    PlaceItem,
    PlacesResponse,
    SegmentDetail,
    SegmentFeatureProperties,
    SegmentGeoJsonFeature,
    SegmentsResponse,
    SegmentWeather,
)
from app.schemas.events import EventItem, EventsResponse, WebSocketFrame
from app.schemas.fleet import (
    FleetResponse,
    FleetStepRequest,
    FleetStepResponse,
    FleetVehicle,
)
from app.schemas.meta import (
    HealthResponse,
    MetaResponse,
    ModeUpdateRequest,
    ModeUpdateResponse,
)
from app.schemas.routing import RouteOption, RouteRequest, RouteResponse
from app.schemas.simulation import (
    SimulateRequest,
    SimulateResetResponse,
    SimulateResponse,
)

__all__ = [
    "EventItem",
    "EventsResponse",
    "FleetResponse",
    "FleetStepRequest",
    "FleetStepResponse",
    "FleetVehicle",
    "GeoJsonLineStringGeometry",
    "HealthResponse",
    "LatLng",
    "MetaResponse",
    "ModeUpdateRequest",
    "ModeUpdateResponse",
    "PlaceItem",
    "PlacesResponse",
    "RouteOption",
    "RouteRequest",
    "RouteResponse",
    "SegmentDetail",
    "SegmentFeatureProperties",
    "SegmentGeoJsonFeature",
    "SegmentsResponse",
    "SegmentWeather",
    "SimulateRequest",
    "SimulateResetResponse",
    "SimulateResponse",
    "WebSocketFrame",
]
