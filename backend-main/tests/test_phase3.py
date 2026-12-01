"""Phase 3 verification tests: weather data provenance, offline cached mode, and live-mode fallback."""

import json
from pathlib import Path

from fastapi.testclient import TestClient
import httpx

from app.core.config import Settings
from app.main import create_app


def _auth_admin(client: TestClient) -> None:
    resp = client.post(
        "/auth/register/admin",
        json={
            "email": "admin@phase3.test",
            "password": "StrongPassword!123",
            "full_name": "Phase3 Admin",
            "invite_code": "phase3-invite",
        },
    )
    if resp.status_code == 409:
        resp = client.post(
            "/auth/login/admin",
            json={"email": "admin@phase3.test", "password": "StrongPassword!123"},
        )
    assert resp.status_code in (200, 201)
    client.headers["Authorization"] = f"Bearer {resp.json()['access_token']}"


def test_simulated_weather_provenance_no_network(tmp_path: Path, monkeypatch) -> None:
    def fail_network(*args, **kwargs):
        raise AssertionError("Simulated mode must not make outbound HTTP requests")

    monkeypatch.setattr(httpx, "get", fail_network)

    cfg = Settings(db_path=str(tmp_path / "sim.db"), data_mode="simulated")
    with TestClient(create_app(settings=cfg)) as client:
        resp = client.get("/segments")
        assert resp.status_code == 200
        body = resp.json()
        props = body["features"][0]["properties"]
        assert props["data_source"] == "simulated"
        assert props["weather"] is not None
        assert props["weather"]["data_source"] == "simulated"
        assert props["weather"]["is_live"] is False
        assert "Simulator" in props["weather"]["provider"]

        detail = client.get("/segments/seg-lum-bdp-001").json()
        assert detail["weather"]["data_source"] == "simulated"
        assert detail["weather"]["is_live"] is False


def test_cached_weather_mode_works_offline_without_internet(tmp_path: Path, monkeypatch) -> None:
    def fail_network(*args, **kwargs):
        raise RuntimeError("Offline environment: network disabled")

    monkeypatch.setattr(httpx, "get", fail_network)

    cfg = Settings(
        db_path=str(tmp_path / "cached.db"),
        data_mode="simulated",
        auth_secret_key="phase3-test-secret-key-at-least-32-bytes",
        admin_invite_code="phase3-invite",
    )
    with TestClient(create_app(settings=cfg)) as client:
        _auth_admin(client)
        mode_resp = client.post("/meta/mode", json={"mode": "cached"})
        assert mode_resp.status_code == 200
        assert mode_resp.json()["mode"] == "cached"
        assert mode_resp.json()["is_live"] is False

        seg_resp = client.get("/segments")
        assert seg_resp.status_code == 200
        body = seg_resp.json()
        props = body["features"][0]["properties"]
        assert props["weather"] is not None
        assert props["weather"]["data_source"] == "cached"
        assert props["weather"]["is_live"] is False
        assert "Open-Meteo" in props["weather"]["provider"]
        assert any("Cached Open-Meteo" in r for r in props["reasons"])

        detail = client.get("/segments/seg-lum-bdp-001").json()
        assert detail["weather"]["data_source"] == "cached"
        assert detail["weather"]["is_live"] is False


def test_cached_mode_missing_cache_falls_back_to_simulated_honestly(tmp_path: Path, monkeypatch) -> None:
    def fail_network(*args, **kwargs):
        raise RuntimeError("Offline")

    monkeypatch.setattr(httpx, "get", fail_network)

    missing_cache = tmp_path / "nonexistent_weather.json"
    cfg = Settings(
        db_path=str(tmp_path / "fallback.db"),
        data_mode="cached",
        weather_cache_path=str(missing_cache),
    )
    with TestClient(create_app(settings=cfg)) as client:
        props = client.get("/segments").json()["features"][0]["properties"]
        # Must NOT label simulated fallback as 'cached'
        assert props["weather"]["data_source"] == "simulated"
        assert props["weather"]["is_live"] is False
        assert "fallback" in props["weather"]["provider"].lower()


def test_live_mode_rejected_when_unconfigured_and_falls_back_when_unreachable(tmp_path: Path, monkeypatch) -> None:
    # 1. Default config has live_weather_enabled=False -> 'live' rejected with 422
    cfg_disabled = Settings(
        db_path=str(tmp_path / "disabled.db"),
        data_mode="simulated",
        auth_secret_key="phase3-test-secret-key-at-least-32-bytes",
        admin_invite_code="phase3-invite",
    )
    with TestClient(create_app(settings=cfg_disabled)) as client:
        _auth_admin(client)
        resp = client.post("/meta/mode", json={"mode": "live"})
        assert resp.status_code == 422

    # 2. When live_weather_enabled=True but API call fails -> falls back to cached snapshot (never 'live')
    def fail_live(*args, **kwargs):
        raise httpx.ConnectTimeout("Simulated upstream timeout")

    monkeypatch.setattr(httpx, "get", fail_live)

    cfg_enabled = Settings(
        db_path=str(tmp_path / "enabled_fail.db"),
        data_mode="simulated",
        live_weather_enabled=True,
        auth_secret_key="phase3-test-secret-key-at-least-32-bytes",
        admin_invite_code="phase3-invite",
    )
    with TestClient(create_app(settings=cfg_enabled)) as client:
        _auth_admin(client)
        mode_resp = client.post("/meta/mode", json={"mode": "live"})
        assert mode_resp.status_code == 200
        assert mode_resp.json()["mode"] == "live"

        props = client.get("/segments").json()["features"][0]["properties"]
        assert props["weather"]["data_source"] == "cached"
        assert props["weather"]["is_live"] is False


def test_live_weather_mode_when_configured_and_reachable(tmp_path: Path) -> None:
    """Verify configured live Open-Meteo integration returns live provenance (falls back honestly if offline)."""
    cfg = Settings(
        db_path=str(tmp_path / "live.db"),
        data_mode="live",
        live_weather_enabled=True,
    )
    with TestClient(create_app(settings=cfg)) as client:
        meta = client.get("/meta").json()
        assert meta["capabilities"]["weather_data"] is True
        assert meta["capabilities"]["live_weather_configured"] is True

        props = client.get("/segments").json()["features"][0]["properties"]
        assert props["weather"] is not None
        assert props["weather"]["data_source"] in ("live", "cached")
        if props["weather"]["data_source"] == "live":
            assert props["weather"]["is_live"] is True
            assert "Open-Meteo (live)" in props["weather"]["provider"]
        else:
            assert props["weather"]["is_live"] is False
