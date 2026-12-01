"""Phase 6 verification tests: Portal 1 simulated fleet, deterministic step, WS updates, disruption rerouting, no-detour."""

from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@contextmanager
def _make_client(tmp_path: Path) -> Iterator[TestClient]:
    db_file = tmp_path / "test_phase6.db"
    cfg = Settings(
        _env_file=None,
        db_path=str(db_file),
        data_mode="simulated",
        auth_secret_key="test-phase6-secret-key",
        admin_invite_code="phase6-invite",
    )
    with TestClient(create_app(settings=cfg)) as client:
        reg = client.post(
            "/auth/register/admin",
            json={
                "email": "admin@phase6.test",
                "password": "StrongPassword!123",
                "full_name": "Phase6 Admin",
                "invite_code": "phase6-invite",
            },
        )
        assert reg.status_code == 201
        client.headers["Authorization"] = f"Bearer {reg.json()['access_token']}"
        yield client


def test_fleet_list_and_vehicle_detail_provenance(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.get("/fleet")
        assert resp.status_code == 200
        body = resp.json()
        assert body["corridor_id"] == "NH-6"
        assert body["data_source"] == "simulated"
        assert body["is_live"] is False
        assert body["count"] == 4
        assert len(body["vehicles"]) == 4

        ids = [v["id"] for v in body["vehicles"]]
        assert ids == ["veh-nh6-01", "veh-nh6-02", "veh-nh6-03", "veh-nh6-04"]

        for veh in body["vehicles"]:
            assert veh["vehicle_id"] == veh["id"]
            assert veh["company_id"] == "comp-ne-logistics"
            assert veh["fleet_id"].startswith("fleet-nh6-")
            assert veh["data_source"] == "simulated"
            assert veh["is_live"] is False
            assert veh["preference"] in ("safest", "balanced", "fastest")
            assert veh["eta_min"] > 0
            assert veh["speed_kmh"] > 0
            assert veh["status"] == "en_route"
            assert veh["current_segment_id"] is not None
            assert len(veh["remaining_segment_ids"]) >= 1
            assert veh["updated_at"]

        detail = client.get("/fleet/veh-nh6-01")
        assert detail.status_code == 200
        d = detail.json()
        assert d["id"] == "veh-nh6-01"
        assert d["assigned_route_id"] == "route-shillong-bypass"
        assert d["preference"] == "balanced"
        assert "seg-sum-mwr-001" in d["remaining_segment_ids"]

        missing = client.get("/fleet/veh-missing")
        assert missing.status_code == 404


def test_fleet_step_is_deterministic_and_emits_ws_events(tmp_path: Path) -> None:
    # Run twice from fresh DBs and confirm identical deterministic positions/ETAs
    snapshots = []
    for run in range(2):
        sub_dir = tmp_path / f"run_{run}"
        sub_dir.mkdir()
        with _make_client(sub_dir) as client:
            before = client.get("/fleet/veh-nh6-01").json()
            with client.websocket_connect("/ws/events") as ws:
                ws.receive_json()  # connection_ack

                step_resp = client.post("/fleet/step", json={"steps": 3, "vehicle_id": "veh-nh6-01"})
                assert step_resp.status_code == 200
                step_body = step_resp.json()
                assert step_body["data_source"] == "simulated"
                assert step_body["is_live"] is False
                assert step_body["steps_requested"] == 3
                assert step_body["updated_count"] == 1
                moved = step_body["vehicles"][0]
                assert moved["current_segment_id"] == before["remaining_segment_ids"][3]
                assert moved["eta_min"] < before["eta_min"]
                assert moved["position"] != before["position"]
                assert len(step_body["emitted_events"]) == 1
                assert step_body["emitted_events"][0]["event_type"] == "fleet_update"

                ws_evt = ws.receive_json()
                assert ws_evt["type"] == "fleet_update"
                assert ws_evt["data_source"] == "simulated"
                assert ws_evt["is_live"] is False
                assert ws_evt["payload"]["metadata"]["vehicle_id"] == "veh-nh6-01"
                assert ws_evt["payload"]["metadata"]["current_segment_id"] == moved["current_segment_id"]

            snapshots.append((moved["position"], moved["current_segment_id"], moved["eta_min"]))

    assert snapshots[0] == snapshots[1]


def test_fleet_step_validation_and_arrival(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        bad_veh = client.post("/fleet/step", json={"steps": 1, "vehicle_id": "veh-unknown"})
        assert bad_veh.status_code == 404

        # Advance veh-nh6-04 repeatedly until arrival
        v4 = client.get("/fleet/veh-nh6-04").json()
        remaining_count = len(v4["remaining_segment_ids"])
        while remaining_count > 0:
            step = min(50, remaining_count)
            res = client.post("/fleet/step", json={"steps": step, "vehicle_id": "veh-nh6-04"}).json()
            v4 = res["vehicles"][0]
            remaining_count = len(v4["remaining_segment_ids"])

        assert v4["status"] == "arrived"
        assert v4["speed_kmh"] == 0.0
        assert v4["eta_min"] == 0.0


def test_disruption_reroutes_affected_fleet_and_emits_reroute_events(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        v1_before = client.get("/fleet/veh-nh6-01").json()
        v3_before = client.get("/fleet/veh-nh6-03").json()
        assert v1_before["assigned_route_id"] == "route-shillong-bypass"
        assert v3_before["assigned_route_id"] == "route-shillong-city"

        with client.websocket_connect("/ws/events") as ws:
            ws.receive_json()  # connection_ack

            sim = client.post("/simulate", json={"scenario": "detour_demo", "preference": "balanced"})
            assert sim.status_code == 200
            sim_body = sim.json()
            assert len(sim_body["fleet_events"]) == 2  # veh-nh6-01 and veh-nh6-02
            assert all(e["event_type"] == "fleet_rerouted" for e in sim_body["fleet_events"])

            # Verify WebSocket receives disruption_triggered, reroute_advisory, and fleet_rerouted events
            received_types = []
            for _ in range(2 + len(sim_body["fleet_events"])):
                received_types.append(ws.receive_json()["type"])
            assert "disruption_triggered" in received_types
            assert "reroute_advisory" in received_types
            assert received_types.count("fleet_rerouted") == 2

        v1_after = client.get("/fleet/veh-nh6-01").json()
        v2_after = client.get("/fleet/veh-nh6-02").json()
        v3_after = client.get("/fleet/veh-nh6-03").json()

        assert v1_after["assigned_route_id"] == "route-shillong-city"
        assert v1_after["status"] == "rerouted"
        assert v1_after["reroute_status"] == "rerouted"
        assert v1_after["eta_min"] > v1_before["eta_min"]
        assert v1_after["delay_min"] > 0.0
        assert "seg-sum-mwr-001" not in v1_after["remaining_segment_ids"]

        assert v2_after["assigned_route_id"] == "route-shillong-city"
        assert v2_after["status"] == "rerouted"

        # veh-nh6-03 was already on Shillong City and unaffected by seg-sum-mwr-001
        assert v3_after["assigned_route_id"] == "route-shillong-city"
        assert v3_after["status"] == "en_route"

        # Reset restores baseline fleet cleanly
        client.post("/simulate/reset")
        v1_reset = client.get("/fleet/veh-nh6-01").json()
        assert v1_reset["assigned_route_id"] == "route-shillong-bypass"
        assert v1_reset["status"] == "en_route"
        assert v1_reset["delay_min"] == 0.0


def test_no_detour_disruption_halts_fleet_without_inventing_detour(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        with client.websocket_connect("/ws/events") as ws:
            ws.receive_json()  # connection_ack

            sim = client.post("/simulate", json={"scenario": "no_detour_demo", "preference": "safest"})
            assert sim.status_code == 200
            sim_body = sim.json()
            assert sim_body["route_status"] == "no_alternate_route_available"
            assert len(sim_body["fleet_events"]) == 4
            assert all(e["event_type"] == "fleet_alert" for e in sim_body["fleet_events"])

            ws_types = [ws.receive_json()["type"] for _ in range(2 + len(sim_body["fleet_events"]))]
            assert ws_types.count("fleet_alert") == 4

        fleet = client.get("/fleet").json()["vehicles"]
        for veh in fleet:
            assert veh["status"] == "halted_no_detour"
            assert veh["reroute_status"] == "no_alternate_route_available"
            assert veh["speed_kmh"] == 0.0
            assert "no alternate route" in (veh["status_message"] or "").lower()
