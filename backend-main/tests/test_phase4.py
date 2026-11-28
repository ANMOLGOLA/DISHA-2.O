"""Phase 4 verification tests: directed hazard-aware routing via POST /route and route preferences."""

import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import get_connection
from app.main import create_app


def _make_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_phase4.db"
    cfg = Settings(db_path=str(db_file), data_mode="simulated")
    return TestClient(create_app(settings=cfg))


def _set_block_override(db_path: Path, seg_id: str, blocked: bool) -> None:
    with get_connection(str(db_path)) as conn:
        row = conn.execute(
            "SELECT geometry_json FROM segments WHERE id = ?;",
            (seg_id,),
        ).fetchone()
        assert row is not None
        meta = json.loads(row["geometry_json"])
        meta["override"] = {"blocked": blocked, "reason": "Test block"} if blocked else None
        conn.execute(
            "UPDATE segments SET geometry_json = ? WHERE id = ?;",
            (json.dumps(meta), seg_id),
        )


def _set_link_risk_and_eta(
    db_path: Path,
    parent_link_id: str,
    *,
    probability: float,
    eta_multiplier: float,
) -> None:
    """Update simulated probability and current_eta_min for all subsegments of a corridor link."""
    with get_connection(str(db_path)) as conn:
        rows = conn.execute(
            "SELECT id, base_eta_min, geometry_json FROM segments;"
        ).fetchall()
        for row in rows:
            meta = json.loads(row["geometry_json"])
            if meta.get("parent_link_id") == parent_link_id:
                conn.execute(
                    "UPDATE segments SET risk_score = ?, current_eta_min = ? WHERE id = ?;",
                    (probability, round(float(row["base_eta_min"]) * eta_multiplier, 2), row["id"]),
                )


def test_route_guwahati_to_silchar_returns_bypass_and_city_options(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.post(
            "/route",
            json={"origin": "Guwahati", "destination": "Silchar", "avoid_high_risk": True},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["origin"] == "guwahati"
        assert body["destination"] == "silchar"
        assert body["preference"] == "balanced"
        assert body["data_source"] == "simulated"
        assert body["geometry_source"] == "cached_osm"
        assert body["is_live"] is False
        assert body["route_status"] == "ok"
        assert body["alternate_available"] is True
        assert body["recommended_route_id"] == "route-shillong-bypass"
        assert len(body["routes"]) == 2

        primary, alternate = body["routes"][0], body["routes"][1]
        assert primary["recommended"] is True
        assert primary["route_type"] == "recommended"
        assert alternate["recommended"] is False
        assert alternate["route_type"] == "alternate"
        assert "Shillong Bypass" in primary["name"]
        assert "Shillong City" in alternate["name"]
        assert primary["total_distance_km"] > 300.0
        assert primary["current_eta_min"] >= primary["base_eta_min"]
        assert primary["geometry_source"] == "cached_osm"
        assert len(primary["segment_ids"]) > 100
        assert len(primary["geometry"]) > 100


def test_route_preferences_safest_balanced_fastest_diverge_on_tradeoff(tmp_path: Path) -> None:
    """Verify safest, balanced, and fastest select distinct recommendations under a speed-vs-risk tradeoff."""
    db_file = tmp_path / "test_phase4.db"
    with _make_client(tmp_path) as client:
        # Scenario: Shillong Bypass stays fast (1.0x ETA) but carries high simulated risk (0.85),
        # while Shillong City has low risk (0.08) and moderate congestion (1.35x ETA).
        _set_link_risk_and_eta(db_file, "link-sum-mwr", probability=0.85, eta_multiplier=1.0)
        _set_link_risk_and_eta(db_file, "link-sum-umi", probability=0.08, eta_multiplier=1.35)
        _set_link_risk_and_eta(db_file, "link-umi-shl", probability=0.08, eta_multiplier=1.35)
        _set_link_risk_and_eta(db_file, "link-shl-mwr", probability=0.08, eta_multiplier=1.35)

        fastest = client.post(
            "/route",
            json={"origin": "sumer", "destination": "mawryngkneng", "preference": "fastest"},
        ).json()
        assert fastest["preference"] == "fastest"
        assert fastest["recommended_route_id"] == "route-shillong-bypass"
        assert fastest["routes"][0]["recommended"] is True
        assert fastest["routes"][0]["current_eta_min"] < fastest["routes"][1]["current_eta_min"]
        assert len(fastest["routes"]) == 2

        safest = client.post(
            "/route",
            json={"origin": "sumer", "destination": "mawryngkneng", "preference": "safest"},
        ).json()
        assert safest["preference"] == "safest"
        assert safest["recommended_route_id"] == "route-shillong-city"
        assert safest["routes"][0]["recommended"] is True
        assert safest["routes"][0]["aggregate_risk_score"] < safest["routes"][1]["aggregate_risk_score"]
        assert len(safest["routes"]) == 2

        # With bypass=0.85 risk / 1.0x ETA vs city=0.08 risk / 1.35x ETA,
        # balanced weighs risk reduction vs ETA overhead and recommends Shillong City,
        # whereas when bypass has only slightly higher risk (0.28) and much faster ETA, balanced picks bypass.
        balanced = client.post(
            "/route",
            json={"origin": "sumer", "destination": "mawryngkneng", "preference": "balanced"},
        ).json()
        assert balanced["preference"] == "balanced"
        assert balanced["recommended_route_id"] == "route-shillong-city"
        assert balanced["routes"][0]["recommended"] is True
        assert balanced["routes"][1]["recommended"] is False
        assert len(balanced["routes"]) == 2

        # Flip tradeoff: modest risk difference (0.28 vs 0.12) with large ETA advantage on bypass (1.0x vs 2.0x)
        _set_link_risk_and_eta(db_file, "link-sum-mwr", probability=0.28, eta_multiplier=1.0)
        _set_link_risk_and_eta(db_file, "link-sum-umi", probability=0.12, eta_multiplier=2.0)
        _set_link_risk_and_eta(db_file, "link-umi-shl", probability=0.12, eta_multiplier=2.0)
        _set_link_risk_and_eta(db_file, "link-shl-mwr", probability=0.12, eta_multiplier=2.0)

        balanced_fast = client.post(
            "/route",
            json={"origin": "sumer", "destination": "mawryngkneng", "preference": "balanced"},
        ).json()
        assert balanced_fast["recommended_route_id"] == "route-shillong-bypass"
        safest_still_city = client.post(
            "/route",
            json={"origin": "sumer", "destination": "mawryngkneng", "preference": "safest"},
        ).json()
        assert safest_still_city["recommended_route_id"] == "route-shillong-city"


def test_invalid_route_preference_rejected(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.post(
            "/route",
            json={"origin": "guwahati", "destination": "silchar", "preference": "cheapest"},
        )
        assert resp.status_code == 422


def test_route_reroutes_around_blocked_loop_segment_for_all_preferences(tmp_path: Path) -> None:
    db_file = tmp_path / "test_phase4.db"
    with _make_client(tmp_path) as client:
        # Block Shillong City link -> all preferences must still exclude it and route via Shillong Bypass
        _set_block_override(db_file, "seg-umi-shl-001", True)
        for pref in ("safest", "balanced", "fastest"):
            resp = client.post(
                "/route",
                json={"origin": "guwahati", "destination": "silchar", "preference": pref},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["route_status"] == "ok"
            assert body["recommended_route_id"] == "route-shillong-bypass"
            assert len(body["routes"]) == 1
            assert "seg-umi-shl-001" not in body["routes"][0]["segment_ids"]

        # Unblock Shillong City, block Shillong Bypass -> all preferences must route via Shillong City
        _set_block_override(db_file, "seg-umi-shl-001", False)
        _set_block_override(db_file, "seg-sum-mwr-001", True)
        for pref in ("safest", "balanced", "fastest"):
            resp2 = client.post(
                "/route",
                json={"origin": "guwahati", "destination": "silchar", "preference": pref},
            )
            assert resp2.status_code == 200
            body2 = resp2.json()
            assert body2["route_status"] == "ok"
            assert body2["recommended_route_id"] == "route-shillong-city"
            assert len(body2["routes"]) == 1
            assert "seg-sum-mwr-001" not in body2["routes"][0]["segment_ids"]


def test_route_reports_no_alternate_when_single_spine_blocked(tmp_path: Path) -> None:
    db_file = tmp_path / "test_phase4.db"
    with _make_client(tmp_path) as client:
        _set_block_override(db_file, "seg-lum-bdp-001", True)
        for pref in ("safest", "balanced", "fastest"):
            resp = client.post(
                "/route",
                json={"origin": "guwahati", "destination": "silchar", "preference": pref},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["preference"] == pref
            assert body["route_status"] == "no_alternate_route_available"
            assert body["alternate_available"] is False
            assert body["recommended_route_id"] is None
            assert body["routes"] == []
            assert "no alternate route available" in (body["message"] or "").lower()


def test_route_blocks_unverified_reverse_direction(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        for pref in ("safest", "balanced", "fastest"):
            resp = client.post(
                "/route",
                json={"origin": "silchar", "destination": "guwahati", "preference": pref},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["preference"] == pref
            assert body["route_status"] == "unsupported_reverse_direction"
            assert body["alternate_available"] is False
            assert body["recommended_route_id"] is None
            assert body["routes"] == []
            assert "reverse" in (body["message"] or "").lower()


def test_route_validation_errors(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        unknown = client.post("/route", json={"origin": "unknown_town", "destination": "silchar"})
        assert unknown.status_code == 404

        same = client.post("/route", json={"origin": "guwahati", "destination": "guwahati"})
        assert same.status_code == 422
