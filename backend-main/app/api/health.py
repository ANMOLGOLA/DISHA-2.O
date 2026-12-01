"""Health and metadata endpoints for DISHA."""

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import require_admin
from app.core.constants import (
    CORRIDOR_ID,
    CORRIDOR_NAME,
    CORRIDOR_STOPS,
    EXCLUDED_CAPABILITIES,
    PLANNED_CORE_ENDPOINTS,
)
from app.db.database import check_db_ready, get_data_mode, set_data_mode
from app.schemas.auth import UserPublic
from app.schemas.meta import (
    HealthResponse,
    MetaResponse,
    ModeUpdateRequest,
    ModeUpdateResponse,
)

router = APIRouter(tags=["health-meta"])


@router.get("/health", response_model=HealthResponse)
async def get_health(request: Request) -> HealthResponse:
    """Return service liveness, SQLite readiness, and active data mode."""
    settings = request.app.state.settings
    event_bus = request.app.state.event_bus
    db_ready = check_db_ready(settings.db_path)
    mode = get_data_mode(settings.db_path, fallback=settings.data_mode) if db_ready else settings.data_mode
    is_live_mode = mode == "live" and settings.live_weather_enabled

    return HealthResponse(
        status="ok" if db_ready else "degraded",
        service=settings.app_name,
        version=settings.app_version,
        corridor_id=CORRIDOR_ID,
        corridor_name=CORRIDOR_NAME,
        data_mode=mode if mode != "live" or settings.live_weather_enabled else "cached",
        is_live=is_live_mode,
        db_ready=db_ready,
        ws_connections=event_bus.connection_count,
    )


@router.get("/meta", response_model=MetaResponse)
async def get_meta(request: Request) -> MetaResponse:
    """Return corridor metadata, supported modes, and implemented/planned contract surface."""
    settings = request.app.state.settings
    mode = get_data_mode(settings.db_path, fallback=settings.data_mode)
    if mode == "live" and not settings.live_weather_enabled:
        mode = "cached"

    return MetaResponse(
        service=settings.app_name,
        version=settings.app_version,
        phase=6,
        corridor_id=CORRIDOR_ID,
        corridor_name=CORRIDOR_NAME,
        corridor_stops=list(CORRIDOR_STOPS),
        data_mode=mode,
        data_source=mode,
        is_live=False,
        endpoints=list(PLANNED_CORE_ENDPOINTS),
        excluded_capabilities=list(EXCLUDED_CAPABILITIES),
        capabilities={
            "health_meta": True,
            "sqlite_persistence": True,
            "websocket_events": True,
            "corridor_segments": True,
            "weather_data": True,
            "live_weather_configured": settings.live_weather_enabled,
            "routing_engine": True,
            "disruption_simulation": True,
            "fleet_telemetry": True,
        },
    )


@router.post("/meta/mode", response_model=ModeUpdateResponse)
async def update_mode(
    payload: ModeUpdateRequest,
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> ModeUpdateResponse:
    """Switch active data mode ('simulated', 'cached', or 'live' if configured) and emit an event."""
    settings = request.app.state.settings
    event_bus = request.app.state.event_bus
    if payload.mode == "live" and not settings.live_weather_enabled:
        raise HTTPException(
            status_code=422,
            detail="Mode 'live' is unavailable because live weather API is not configured.",
        )

    previous_mode = get_data_mode(settings.db_path, fallback=settings.data_mode)
    updated_at = set_data_mode(settings.db_path, payload.mode)
    is_live_mode = payload.mode == "live"

    if payload.mode != previous_mode:
        live_tag = "live weather enabled" if is_live_mode else "non-live"
        await event_bus.publish(
            event_type="mode_changed",
            severity="info",
            title="Data Mode Updated",
            message=f"DISHA data mode switched from '{previous_mode}' to '{payload.mode}' ({live_tag}).",
            data_source=payload.mode,
            metadata={"previous_mode": previous_mode, "new_mode": payload.mode},
        )

    return ModeUpdateResponse(
        previous_mode=previous_mode,
        mode=payload.mode,
        data_source=payload.mode,
        is_live=is_live_mode,
        updated_at=updated_at,
    )
