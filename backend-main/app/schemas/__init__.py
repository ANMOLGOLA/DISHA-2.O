"""Pydantic v2 API contract schemas for DISHA."""

from app.schemas.auth import (
    AdminAccountRegisterRequest,
    AuthSessionResponse,
    DriverAccountRegisterRequest,
    DriversListResponse,
    DriverVehicleAssignmentRequest,
    DriverVehicleResponse,
    LoginRequest,
    UserPublic,
)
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
from app.schemas.voice import (
    SarathiVoiceQueryRequest,
    SarathiVoiceQueryResponse,
    VoiceProvenance,
)

__all__ = [
    "AdminAccountRegisterRequest",
    "AuthSessionResponse",
    "DriverAccountRegisterRequest",
    "DriversListResponse",
    "DriverVehicleAssignmentRequest",
    "DriverVehicleResponse",
    "EventItem",
    "EventsResponse",
    "FleetResponse",
    "FleetStepRequest",
    "FleetStepResponse",
    "FleetVehicle",
    "GeoJsonLineStringGeometry",
    "HealthResponse",
    "LatLng",
    "LoginRequest",
    "MetaResponse",
    "ModeUpdateRequest",
    "ModeUpdateResponse",
    "PlaceItem",
    "PlacesResponse",
    "RouteOption",
    "RouteRequest",
    "RouteResponse",
    "SarathiVoiceQueryRequest",
    "SarathiVoiceQueryResponse",
    "SegmentDetail",
    "SegmentFeatureProperties",
    "SegmentGeoJsonFeature",
    "SegmentsResponse",
    "SegmentWeather",
    "SimulateRequest",
    "SimulateResetResponse",
    "SimulateResponse",
    "UserPublic",
    "VoiceProvenance",
    "WebSocketFrame",
]
