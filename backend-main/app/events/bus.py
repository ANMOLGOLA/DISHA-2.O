"""In-process async event bus backed by a 200-event ring buffer, SQLite, and WS /ws/events."""

import asyncio
from collections import deque
import json
import sqlite3
from typing import Any, Deque, Dict, List, Optional, Set
from uuid import uuid4

from fastapi import WebSocket

from app.core.constants import CORRIDOR_ID, DataSource, EventType, SeverityLevel
from app.db.database import get_connection, get_data_mode
from app.schemas.common import utc_now_iso
from app.schemas.events import EventItem, WebSocketFrame


class EventBus:
    """Manages an in-memory event ring buffer, SQLite persistence, and WebSocket subscribers."""

    def __init__(
        self,
        db_path: str,
        history_limit: int = 200,
        ws_replay_limit: int = 20,
    ) -> None:
        self._db_path = db_path
        self._history_limit = history_limit
        self._ws_replay_limit = ws_replay_limit
        self._ring_buffer: Deque[EventItem] = deque(maxlen=history_limit)
        self._connections: Set[WebSocket] = set()
        self._lock = asyncio.Lock()
        self._hydrate_ring_buffer()

    @property
    def connection_count(self) -> int:
        """Return number of currently connected WebSocket clients."""
        return len(self._connections)

    @property
    def ring_buffer_size(self) -> int:
        """Return number of events currently held in the in-memory ring buffer."""
        return len(self._ring_buffer)

    def _row_to_event(self, row: sqlite3.Row) -> EventItem:
        """Map a SQLite event row into the agreed EventItem schema."""
        return EventItem(
            id=row["id"],
            event_type=row["event_type"],
            severity=row["severity"],
            title=row["title"],
            message=row["message"],
            segment_id=row["segment_id"],
            disruption_id=row["disruption_id"],
            data_source=row["data_source"],
            is_live=False,
            acknowledged=bool(row["acknowledged"]),
            metadata=json.loads(row["metadata_json"] or "{}"),
            created_at=row["created_at"],
        )

    def _hydrate_ring_buffer(self) -> None:
        """Load the most recent events from SQLite into the ring buffer in chronological order."""
        try:
            with get_connection(self._db_path) as conn:
                table_exists = conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name='events';"
                ).fetchone()
                if not table_exists:
                    return
                rows = conn.execute(
                    """
                    SELECT id, event_type, severity, title, message, segment_id,
                           disruption_id, data_source, metadata_json, acknowledged, created_at
                    FROM events
                    ORDER BY created_at DESC, rowid DESC
                    LIMIT ?;
                    """,
                    (self._history_limit,),
                ).fetchall()
        except sqlite3.Error:
            return

        self._ring_buffer.clear()
        for row in reversed(rows):
            self._ring_buffer.append(self._row_to_event(row))

    def get_recent_events(self, limit: Optional[int] = None) -> List[EventItem]:
        """Return up to `limit` most recent events from the ring buffer in chronological order."""
        effective_limit = self._ws_replay_limit if limit is None else min(limit, self._history_limit)
        if effective_limit <= 0:
            return []
        return list(self._ring_buffer)[-effective_limit:]

    async def connect(self, websocket: WebSocket) -> None:
        """Accept a WebSocket client and send connection_ack with recent events in chronological order."""
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)

        mode = get_data_mode(self._db_path)
        recent = self.get_recent_events(limit=self._ws_replay_limit)
        ack_frame = WebSocketFrame(
            type="connection_ack",
            corridor_id=CORRIDOR_ID,
            data_source=mode,
            is_live=False,
            payload={
                "data_mode": mode,
                "recent_events": [event.model_dump() for event in recent],
                "message": "Connected to DISHA event stream.",
            },
        )
        await websocket.send_json(ack_frame.model_dump())

    async def disconnect(self, websocket: WebSocket) -> None:
        """Remove a WebSocket client from active subscribers."""
        async with self._lock:
            self._connections.discard(websocket)

    async def publish(
        self,
        *,
        event_type: EventType,
        title: str,
        message: str,
        severity: SeverityLevel = "info",
        segment_id: Optional[str] = None,
        disruption_id: Optional[str] = None,
        data_source: Optional[DataSource] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> EventItem:
        """Persist an event to SQLite, append to the ring buffer, and broadcast over WebSocket."""
        source = data_source or get_data_mode(self._db_path)
        meta = metadata or {}
        event = EventItem(
            id=f"evt-{uuid4().hex[:12]}",
            event_type=event_type,
            severity=severity,
            title=title,
            message=message,
            segment_id=segment_id,
            disruption_id=disruption_id,
            data_source=source,
            is_live=False,
            acknowledged=False,
            metadata=meta,
            created_at=utc_now_iso(),
        )
        self._persist_event(event)
        self._ring_buffer.append(event)
        await self._broadcast(
            WebSocketFrame(
                type=event.event_type,
                corridor_id=CORRIDOR_ID,
                data_source=event.data_source,
                is_live=False,
                payload=event.model_dump(),
                timestamp=event.created_at,
            )
        )
        return event

    def _persist_event(self, event: EventItem) -> None:
        """Write an event record into SQLite."""
        with get_connection(self._db_path) as conn:
            conn.execute(
                """
                INSERT INTO events (
                    id, event_type, severity, title, message,
                    segment_id, disruption_id, data_source,
                    metadata_json, acknowledged, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    event.id,
                    event.event_type,
                    event.severity,
                    event.title,
                    event.message,
                    event.segment_id,
                    event.disruption_id,
                    event.data_source,
                    json.dumps(event.metadata),
                    1 if event.acknowledged else 0,
                    event.created_at,
                ),
            )

    def list_events(
        self,
        limit: Optional[int] = None,
        unread_only: bool = False,
    ) -> List[EventItem]:
        """Fetch recent events ordered newest-first from the ring buffer."""
        effective_limit = min(limit or self._history_limit, self._history_limit)
        items = reversed(self._ring_buffer)
        if unread_only:
            items = (event for event in items if not event.acknowledged)
        result: List[EventItem] = []
        for event in items:
            result.append(event)
            if len(result) >= effective_limit:
                break
        return result

    def count_unread(self) -> int:
        """Return count of unacknowledged events persisted in SQLite."""
        with get_connection(self._db_path) as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM events WHERE acknowledged = 0;"
            ).fetchone()
            return int(row["cnt"]) if row else 0

    async def _broadcast(self, frame: WebSocketFrame) -> None:
        """Send a frame to all connected WebSocket clients, pruning broken sockets."""
        async with self._lock:
            targets = list(self._connections)

        if not targets:
            return

        payload = frame.model_dump()
        stale: List[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)

        if stale:
            async with self._lock:
                for ws in stale:
                    self._connections.discard(ws)
