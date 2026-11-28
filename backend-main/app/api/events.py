"""In-app event feed and WebSocket stream endpoints."""

from typing import Optional

from fastapi import APIRouter, Query, Request, WebSocket, WebSocketDisconnect

from app.core.constants import CORRIDOR_ID
from app.db.database import get_data_mode
from app.schemas.events import EventsResponse, WebSocketFrame

router = APIRouter(tags=["events"])


@router.get("/events", response_model=EventsResponse)
async def list_events(
    request: Request,
    limit: Optional[int] = Query(default=50, ge=1, le=200),
    unread_only: bool = Query(default=False),
) -> EventsResponse:
    """Return persisted in-app alert and system events."""
    settings = request.app.state.settings
    event_bus = request.app.state.event_bus
    mode = get_data_mode(settings.db_path, fallback=settings.data_mode)
    events = event_bus.list_events(limit=limit, unread_only=unread_only)
    unread_count = event_bus.count_unread()

    return EventsResponse(
        corridor_id=CORRIDOR_ID,
        data_source=mode,
        is_live=False,
        total=len(events),
        unread_count=unread_count,
        events=events,
    )


@router.websocket("/ws/events")
async def websocket_events(websocket: WebSocket) -> None:
    """Stream real-time DISHA events over WebSocket."""
    event_bus = websocket.app.state.event_bus
    settings = websocket.app.state.settings
    await event_bus.connect(websocket)
    try:
        while True:
            raw_text = await websocket.receive_text()
            if raw_text.strip().lower() == "ping":
                mode = get_data_mode(settings.db_path, fallback=settings.data_mode)
                pong = WebSocketFrame(
                    type="pong",
                    corridor_id=CORRIDOR_ID,
                    data_source=mode,
                    is_live=False,
                    payload={"status": "alive"},
                )
                await websocket.send_json(pong.model_dump())
    except WebSocketDisconnect:
        await event_bus.disconnect(websocket)
    except Exception:
        await event_bus.disconnect(websocket)   
