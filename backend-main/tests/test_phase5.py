"""Phase 5 verification tests: simulated disruption activation, before/after rerouting, no-detour, WS events, reset, repeatability."""

from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@contextmanager
def _make_client(tmp_path: Path) -> Iterator[TestClient]:
    db_file = tmp_path / "test_phase5.db"
    cfg = Settings(
        _env_file=None,
        db_path=str(db_file),
        data_mode="simulated",
        auth_secret_key="test-phase5-secret-key",
        admin_invite_code="phase5-invite",
    )
    with TestClient(create_app(settings=cfg)) as client:
        reg = client.post(
            "/auth/register/admin",
            json={
                "email": "admin@phase5.test",
                "password": "StrongPassword!123",
                "full_name": "Phase5 Admin",
                "invite_code": "phase5-invite",
            },
        )
        assert reg.status_code == 201
        client.headers["Authorization"] = f"Bearer {reg.json()['access_token']}"
        yield client


def test_simulate_detour_demo_changes_recommended_route_and_emits_ws_events(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        baseline = client.post(
            "/route",
            json={"origin": "guwahati", "destination": "silchar", "preference": "balanced"},
        ).json()
        assert baseline["recommended_route_id"] == "route-shillong-bypass"
        baseline_eta = baseline["routes"][0]["current_eta_min"]
        assert "seg-sum-mwr-001" in baseline["routes"][0]["segment_ids"]

        with client.websocket_connect("/ws/events") as ws:
            ack = ws.receive_json()
            assert ack["type"] == "connection_ack"

            sim_resp = client.post(
                "/simulate",
                json={"scenario": "detour_demo", "preference": "balanced"},
            )
            assert sim_resp.status_code == 200
            body = sim_resp.json()

            assert body["data_source"] == "simulated"
            assert body["is_live"] is False
            assert body["scenario"] == "detour_demo"
            assert body["segment_id"] == "seg-sum-mwr-001"
            assert body["blocked"] is True
            assert body["segment_risk"] == "blocked"
            assert body["route_status"] == "ok"
            assert body["previous_route_id"] == "route-shillong-bypass"
            assert body["recommended_route_id"] == "route-shillong-city"
            assert body["reroute_recommended"] is True
            assert body["eta_delta_min"] > 0.0
            assert len(body["routes"]) == 1
            assert body["eta_delta_min"] == round(body["routes"][0]["current_eta_min"] - baseline_eta, 1)
            assert "seg-sum-mwr-001" not in body["routes"][0]["segment_ids"]
            assert len(body["emitted_events"]) == 2

            seg_detail = client.get("/segments/seg-sum-mwr-001").json()
            assert seg_detail["risk"] == "blocked"
            assert seg_detail["override"]["blocked"] is True
            assert seg_detail["override"]["disruption_id"] == body["disruption_id"]

            evt1 = ws.receive_json()
            evt2 = ws.receive_json()
            assert evt1["type"] == "disruption_triggered"
            assert evt1["data_source"] == "simulated"
            assert evt1["is_live"] is False
            assert evt1["payload"]["segment_id"] == "seg-sum-mwr-001"
            assert evt2["type"] == "reroute_advisory"
            assert evt2["payload"]["metadata"]["previous_route_id"] == "route-shillong-bypass"
            assert evt2["payload"]["metadata"]["recommended_route_id"] == "route-shillong-city"
            assert evt2["payload"]["metadata"]["reroute_recommended"] is True


def test_simulate_blocking_unused_alternate_keeps_reroute_recommended_false(tmp_path: Path) -> None:
    """When baseline recommended route already avoids the blocked segment, reroute_recommended must be False."""
    with _make_client(tmp_path) as client:
        baseline = client.post(
            "/route",
            json={"origin": "guwahati", "destination": "silchar", "preference": "balanced"},
        ).json()
        assert baseline["recommended_route_id"] == "route-shillong-bypass"
        assert "seg-umi-shl-001" not in baseline["routes"][0]["segment_ids"]

        sim_resp = client.post(
            "/simulate",
            json={
                "segment_id": "seg-umi-shl-001",
                "disruption_type": "roadblock",
                "severity": "high",
                "blocked": True,
                "preference": "balanced",
            },
        )
        assert sim_resp.status_code == 200
        body = sim_resp.json()
        assert body["segment_risk"] == "blocked"
        assert body["route_status"] == "ok"
        assert body["previous_route_id"] == "route-shillong-bypass"
        assert body["recommended_route_id"] == "route-shillong-bypass"
        assert body["reroute_recommended"] is False
        assert body["eta_delta_min"] == 0.0
        assert "seg-umi-shl-001" not in body["routes"][0]["segment_ids"]
        assert [e["event_type"] for e in body["emitted_events"]] == ["disruption_triggered"]


def test_simulate_detour_demo_works_across_all_preferences(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        for pref in ("safest", "balanced", "fastest"):
            sim = client.post(
                "/simulate",
                json={"scenario": "detour_demo", "preference": pref},
            )
            assert sim.status_code == 200
            body = sim.json()
            assert body["preference"] == pref
            assert body["route_status"] == "ok"
            assert body["previous_route_id"] == "route-shillong-bypass"
            assert body["recommended_route_id"] == "route-shillong-city"
            assert body["reroute_recommended"] is True
            assert body["eta_delta_min"] > 0.0
            assert "seg-sum-mwr-001" not in body["routes"][0]["segment_ids"]

            reset = client.post("/simulate/reset")
            assert reset.status_code == 200


def test_high_risk_disruption_without_block_override_never_marks_blocked(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.post(
            "/simulate",
            json={
                "segment_id": "seg-lum-bdp-001",
                "disruption_type": "heavy_rain",
                "severity": "critical",
                "blocked": False,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["blocked"] is False
        assert body["segment_risk"] == "high"
        assert body["estimated_risk_score"] >= 0.75
        assert body["route_status"] == "ok"
        assert body["recommended_route_id"] is not None

        seg = client.get("/segments/seg-lum-bdp-001").json()
        assert seg["risk"] == "high"
        assert seg["override"]["blocked"] is False


def test_simulate_no_detour_demo_reports_no_alternate_and_emits_alert(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        with client.websocket_connect("/ws/events") as ws:
            ws.receive_json()  # connection_ack

            resp = client.post(
                "/simulate",
                json={"scenario": "no_detour_demo", "preference": "safest"},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["scenario"] == "no_detour_demo"
            assert body["segment_id"] == "seg-lum-bdp-001"
            assert body["blocked"] is True
            assert body["segment_risk"] == "blocked"
            assert body["route_status"] == "no_alternate_route_available"
            assert body["alternate_available"] is False
            assert body["reroute_recommended"] is False
            assert body["previous_route_id"] == "route-shillong-bypass"
            assert body["recommended_route_id"] is None
            assert body["routes"] == []
            assert "no alternate route available" in (body["message"] or "").lower()

            evt1 = ws.receive_json()
            evt2 = ws.receive_json()
            assert evt1["type"] == "disruption_triggered"
            assert evt2["type"] == "reroute_advisory"
            assert evt2["payload"]["metadata"]["route_status"] == "no_alternate_route_available"


def test_simulate_reset_restores_baseline_and_is_repeatable(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        baseline_seg = client.get("/segments/seg-sum-mwr-001").json()
        baseline_route = client.post("/route", json={"origin": "guwahati", "destination": "silchar"}).json()
        assert baseline_route["recommended_route_id"] == "route-shillong-bypass"
        assert len(baseline_route["routes"]) == 2

        with client.websocket_connect("/ws/events") as ws:
            ws.receive_json()  # connection_ack

            for _ in range(2):
                sim1 = client.post("/simulate", json={"scenario": "detour_demo"}).json()
                assert sim1["segment_risk"] == "blocked"
                assert sim1["previous_route_id"] == "route-shillong-bypass"
                assert sim1["recommended_route_id"] == "route-shillong-city"
                assert sim1["reroute_recommended"] is True
                assert ws.receive_json()["type"] == "disruption_triggered"
                assert ws.receive_json()["type"] == "reroute_advisory"
                # Drain fleet_rerouted events emitted for affected vehicles in Phase 6
                for _ in sim1.get("fleet_events", []):
                    evt_f = ws.receive_json()
                    assert evt_f["type"] in ("fleet_rerouted", "fleet_update", "fleet_alert")

                rst = client.post("/simulate/reset")
                assert rst.status_code == 200
                rst_body = rst.json()
                assert rst_body["data_source"] == "simulated"
                assert rst_body["is_live"] is False
                assert rst_body["cleared_disruptions"] == 1
                assert rst_body["segments_restored"] == 220
                assert rst_body["emitted_events"][0]["event_type"] == "disruption_cleared"

                evt_rst = ws.receive_json()
                assert evt_rst["type"] == "disruption_cleared"
                assert evt_rst["payload"]["metadata"]["cleared_disruptions"] == 1

                restored_seg = client.get("/segments/seg-sum-mwr-001").json()
                assert restored_seg["risk"] == baseline_seg["risk"]
                assert restored_seg["probability"] == baseline_seg["probability"]
                assert restored_seg["override"] is None

                restored_route = client.post(
                    "/route", json={"origin": "guwahati", "destination": "silchar"}
                ).json()
                assert restored_route["route_status"] == "ok"
                assert restored_route["recommended_route_id"] == "route-shillong-bypass"
                assert len(restored_route["routes"]) == 2

        feed = client.get("/events", params={"limit": 20}).json()
        event_types = [e["event_type"] for e in feed["events"]]
        assert "disruption_cleared" in event_types
        assert "disruption_triggered" in event_types


def test_simulate_validation_errors(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        missing_target = client.post("/simulate", json={"disruption_type": "landslide"})
        assert missing_target.status_code == 422

        unknown_seg = client.post(
            "/simulate",
            json={"segment_id": "seg-does-not-exist", "blocked": True},
        )
        assert unknown_seg.status_code == 404
