"""Phase 1 verification tests: skeleton, config, CORS, SQLite init, health/meta, event bus & WS."""

import asyncio
import sqlite3
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import init_db
from app.events.bus import EventBus
from app.main import create_app
from app.schemas.events import EventItem


def _make_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_disha.db"
    cfg = Settings(
        _env_file=None,
        db_path=str(db_file),
        data_mode="simulated",
        cors_origins=["http://localhost:5173"],
        auth_secret_key="test-phase1-secret-key",
        admin_invite_code="phase1-invite",
    )
    app = create_app(settings=cfg)
    return TestClient(app)


def _auth_as_admin(client: TestClient) -> None:
    reg = client.post(
        "/auth/register/admin",
        json={
            "email": "admin@phase1.test",
            "password": "StrongPassword!123",
            "full_name": "Phase1 Admin",
            "invite_code": "phase1-invite",
        },
    )
    assert reg.status_code == 201
    client.headers["Authorization"] = f"Bearer {reg.json()['access_token']}"


def test_sqlite_initialized_on_startup(tmp_path: Path) -> None:
    db_file = tmp_path / "test_disha.db"
    with _make_client(tmp_path) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ok"
        assert data["db_ready"] is True
        assert data["corridor_id"] == "NH-6"
        assert data["data_mode"] == "simulated"
        assert data["is_live"] is False

    assert db_file.exists()
    conn = sqlite3.connect(str(db_file))
    tables = {
        row[0]
        for row in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table';"
        ).fetchall()
    }
    conn.close()
    assert {
        "app_state",
        "places",
        "segments",
        "disruptions",
        "fleet_vehicles",
        "events",
    }.issubset(tables)


def test_meta_and_cors_headers(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.get(
            "/meta",
            headers={"Origin": "http://localhost:5173"},
        )
        assert resp.status_code == 200
        assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"
        body = resp.json()
        assert body["corridor_stops"] == ["Guwahati", "Shillong", "Jowai", "Silchar"]
        assert body["is_live"] is False
        assert body["data_source"] == "simulated"
        assert "WS /ws/events" in body["endpoints"]
        assert "chatbot" in body["excluded_capabilities"]
        assert "dashcam_integration" in body["excluded_capabilities"]


def test_mode_switch_persists_and_broadcasts_over_ws(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        _auth_as_admin(client)
        with client.websocket_connect("/ws/events") as ws:
            ack = ws.receive_json()
            assert ack["type"] == "connection_ack"
            assert ack["is_live"] is False
            assert ack["payload"]["data_mode"] == "simulated"
            assert ack["payload"]["recent_events"] == []
            assert "recent_events_count" not in ack["payload"]

            ws.send_text("ping")
            pong = ws.receive_json()
            assert pong["type"] == "pong"

            mode_resp = client.post("/meta/mode", json={"mode": "cached"})
            assert mode_resp.status_code == 200
            mode_data = mode_resp.json()
            assert mode_data["previous_mode"] == "simulated"
            assert mode_data["mode"] == "cached"
            assert mode_data["is_live"] is False

            pushed = ws.receive_json()
            assert pushed["type"] == "mode_changed"
            assert pushed["data_source"] == "cached"
            assert pushed["payload"]["metadata"]["new_mode"] == "cached"

        events_resp = client.get("/events")
        assert events_resp.status_code == 200
        events_data = events_resp.json()
        assert events_data["total"] >= 1
        assert events_data["events"][0]["event_type"] == "mode_changed"

        health_resp = client.get("/health")
        assert health_resp.json()["data_mode"] == "cached"


def test_event_bus_ring_buffer_200_and_sqlite_persistence(tmp_path: Path) -> None:
    db_file = tmp_path / "ring_test.db"
    init_db(str(db_file), default_mode="simulated")
    bus = EventBus(db_path=str(db_file), history_limit=200, ws_replay_limit=20)

    async def publish_many() -> None:
        for idx in range(1, 211):
            await bus.publish(
                event_type="system",
                severity="info",
                title=f"Event {idx}",
                message=f"Simulated sequence event #{idx}",
                metadata={"seq": idx},
            )

    asyncio.run(publish_many())

    # Ring buffer caps at 200 most recent events in memory
    assert bus.ring_buffer_size == 200
    recent_200 = bus.get_recent_events(limit=200)
    assert len(recent_200) == 200
    assert recent_200[0].title == "Event 11"
    assert recent_200[-1].title == "Event 210"

    # GET /events order (newest first) respects ring buffer
    newest_first = bus.list_events(limit=200)
    assert newest_first[0].title == "Event 210"
    assert newest_first[-1].title == "Event 11"

    # SQLite keeps all 210 persisted rows
    conn = sqlite3.connect(str(db_file))
    total_rows = conn.execute("SELECT COUNT(*) FROM events;").fetchone()[0]
    conn.close()
    assert total_rows == 210

    # Hydrating a fresh EventBus restores the 200 most recent events in chronological order
    rehydrated_bus = EventBus(db_path=str(db_file), history_limit=200, ws_replay_limit=20)
    assert rehydrated_bus.ring_buffer_size == 200
    rehydrated_recent = rehydrated_bus.get_recent_events(limit=200)
    assert rehydrated_recent[0].title == "Event 11"
    assert rehydrated_recent[-1].title == "Event 210"


def test_ws_connect_replays_20_most_recent_events_chronologically(tmp_path: Path) -> None:
    db_file = tmp_path / "ws_replay.db"
    cfg = Settings(db_path=str(db_file), data_mode="simulated")
    app = create_app(settings=cfg)

    with TestClient(app) as client:
        bus = app.state.event_bus

        async def seed_events() -> None:
            for idx in range(1, 26):
                await bus.publish(
                    event_type="system",
                    severity="warning" if idx % 5 == 0 else "info",
                    title=f"Seed {idx}",
                    message=f"Seed message {idx}",
                    metadata={"seq": idx},
                )

        asyncio.run(seed_events())

        with client.websocket_connect("/ws/events") as ws:
            ack = ws.receive_json()
            assert ack["type"] == "connection_ack"
            assert "recent_events_count" not in ack["payload"]

            replayed = ack["payload"]["recent_events"]
            assert isinstance(replayed, list)
            assert len(replayed) == 20

            # Validate against EventItem schema and verify chronological order (Seed 6 .. Seed 25)
            parsed = [EventItem.model_validate(item) for item in replayed]
            assert [item.title for item in parsed] == [f"Seed {i}" for i in range(6, 26)]
            assert all(item.is_live is False for item in parsed)
            assert all(item.data_source == "simulated" for item in parsed)


def test_invalid_mode_rejected(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        _auth_as_admin(client)
        resp = client.post("/meta/mode", json={"mode": "live"})
        assert resp.status_code == 422
