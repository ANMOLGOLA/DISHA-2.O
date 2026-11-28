"""Phase 2 verification tests: directed <=2km graph, road labels, alternate-path report, GeoJSON /segments + risk enum."""

import json
from pathlib import Path
import re

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.constants import ALLOWED_SEGMENT_RISKS, classify_segment_risk
from app.db.database import get_connection
from app.main import create_app
from scripts.build_graph import (
    CORRIDOR_GEOJSON_PATH,
    CORRIDOR_GRAPH_PATH,
    CORRIDOR_JSON_PATH,
    HIGHWAY_CODE_RE,
    MAX_SUBSEGMENT_KM,
    analyze_connectivity,
    validate_geojson,
)


def _make_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_phase2.db"
    cfg = Settings(db_path=str(db_file), data_mode="simulated")
    return TestClient(create_app(settings=cfg))


def test_segment_risk_enum_and_blocked_override_invariant() -> None:
    assert ALLOWED_SEGMENT_RISKS == ("low", "moderate", "high", "blocked")
    assert classify_segment_risk(0.10) == "low"
    assert classify_segment_risk(0.35) == "moderate"
    # High probability alone must never mark a segment 'blocked' or 'critical'
    assert classify_segment_risk(0.99) == "high"
    assert classify_segment_risk(0.99, override={"blocked": False}) == "high"
    # Only an explicit block override marks a segment 'blocked'
    assert classify_segment_risk(0.15, override={"blocked": True, "reason": "Landslide closure"}) == "blocked"


def test_directed_routable_graph_sub2km_labels_and_alternates() -> None:
    assert CORRIDOR_JSON_PATH.exists()
    assert CORRIDOR_GRAPH_PATH.exists()
    assert CORRIDOR_GEOJSON_PATH.exists()

    corridor = json.loads(CORRIDOR_JSON_PATH.read_text(encoding="utf-8"))
    graph = json.loads(CORRIDOR_GRAPH_PATH.read_text(encoding="utf-8"))
    geojson = json.loads(CORRIDOR_GEOJSON_PATH.read_text(encoding="utf-8"))

    assert corridor["is_live"] is False
    assert graph["is_live"] is False
    assert graph["geometry_source"] == "cached_osm"
    assert graph["max_segment_km"] == MAX_SUBSEGMENT_KM
    assert graph["bidirectional"] is False
    assert graph["reverse_routing_verified"] is False
    assert "reverse" in graph["direction_limitation"].lower()

    for _, steps in graph["adjacency"].items():
        assert all(step["direction"] == "forward" and step["reverse_verified"] is False for step in steps)

    segments = corridor["segments"]
    assert len(segments) > 100
    assert all(seg["distance_km"] <= MAX_SUBSEGMENT_KM + 0.01 for seg in segments)
    assert all(seg["risk"] in ("low", "moderate", "high") for seg in segments)

    for seg in segments:
        rname = seg.get("road_name")
        rref = seg.get("road_ref")
        if rname and rref and HIGHWAY_CODE_RE.match(rname):
            norm_name = re.sub(r"[-\s]+", "", rname.upper())
            norm_ref = re.sub(r"[-\s]+", "", rref.upper())
            assert norm_name in norm_ref, f"Mismatched road label pair on {seg['id']}: {rname} / {rref}"

    bypass_segs = [s for s in segments if s["parent_link_id"] == "link-sum-mwr"]
    assert len(bypass_segs) >= 1
    assert any(s["road_name"] == "Shillong Bypass" for s in bypass_segs)
    assert segments[0]["road_name"] == "G.S. Road"

    conn_report = analyze_connectivity(
        corridor["places"],
        graph["nodes"],
        segments,
        graph["adjacency"],
    )
    assert conn_report["guwahati_to_silchar_connected"] is True
    assert conn_report["all_places_reachable_forward"] is True
    assert conn_report["bidirectional"] is False

    alt = conn_report["alternate_path_analysis"]
    assert alt["segments_with_alternate_path"] > 0
    assert alt["segments_without_alternate_path"] > 0
    assert "link-sum-mwr" in alt["links_with_alternate_path"]
    assert "link-umi-shl" in alt["links_with_alternate_path"]
    assert "link-lum-bdp" in alt["links_without_alternate_path"]
    demo_seg = next(s for s in segments if s["id"] == alt["demo_disruption_segment_id"])
    assert demo_seg["parent_link_id"] in alt["links_with_alternate_path"]

    geo_report = validate_geojson(geojson, len(segments))
    assert geo_report["geojson_valid"] is True


def test_get_places_returns_ordered_cached_stops(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.get("/places")
        assert resp.status_code == 200
        body = resp.json()
        assert body["corridor_id"] == "NH-6"
        assert body["data_source"] == "cached"
        assert body["is_live"] is False
        places = body["places"]
        assert len(places) == 12
        ids = [p["id"] for p in places]
        assert ids[0] == "guwahati"
        assert ids[-1] == "silchar"
        assert ids.index("guwahati") < ids.index("shillong") < ids.index("jowai") < ids.index("silchar")
        assert all(p["data_source"] == "cached" for p in places)


def test_get_segments_geojson_contract_risk_enum_and_filters(tmp_path: Path) -> None:
    db_file = tmp_path / "test_phase2.db"
    with _make_client(tmp_path) as client:
        resp = client.get("/segments")
        assert resp.status_code == 200
        body = resp.json()
        assert body["type"] == "FeatureCollection"
        assert body["corridor_id"] == "NH-6"
        assert body["data_source"] == "simulated"
        assert body["geometry_source"] == "cached_osm"
        assert body["is_live"] is False
        assert "OpenStreetMap" in body["attribution"]
        assert body["count"] == len(body["features"])
        assert body["count"] > 100

        sample = body["features"][0]
        assert sample["type"] == "Feature"
        assert sample["geometry"]["type"] == "LineString"
        assert len(sample["geometry"]["coordinates"]) >= 2

        props = sample["properties"]
        for field in (
            "id",
            "name",
            "parent_link_id",
            "from_place_id",
            "to_place_id",
            "from_node",
            "to_node",
            "distance_km",
            "base_eta_min",
            "current_eta_min",
            "risk",
            "probability",
            "confidence",
            "reasons",
            "override",
            "updated_at",
            "geometry_source",
            "data_source",
            "is_live",
        ):
            assert field in props, f"Missing required GeoJSON property '{field}'"

        assert all(f["properties"]["risk"] in ("low", "moderate", "high") for f in body["features"])
        assert props["distance_km"] <= MAX_SUBSEGMENT_KM + 0.01
        assert props["geometry_source"] == "cached_osm"
        assert props["data_source"] == "simulated"
        assert props["is_live"] is False
        assert 0.0 <= props["probability"] <= 1.0
        assert 0.0 <= props["confidence"] <= 1.0
        assert isinstance(props["reasons"], list) and len(props["reasons"]) >= 1
        assert props["override"] is None

        # Filter by bbox around Guwahati -> Jorabat
        bbox_resp = client.get("/segments", params={"bbox": "91.70,26.05,91.92,26.22"})
        assert bbox_resp.status_code == 200
        bbox_body = bbox_resp.json()
        assert 0 < bbox_body["count"] < body["count"]
        assert all(
            f["properties"]["from_place_id"] in ("guwahati", "jorabat")
            for f in bbox_body["features"]
        )

        # Invalid bbox returns 422
        bad_bbox = client.get("/segments", params={"bbox": "91.9,26.2,91.7,26.0"})
        assert bad_bbox.status_code == 422

        # All four valid risk values are accepted; 'blocked' is empty without a block override
        for tier in ("low", "moderate", "high"):
            tier_resp = client.get("/segments", params={"risk": tier})
            assert tier_resp.status_code == 200
            tier_body = tier_resp.json()
            assert tier_body["count"] >= 1
            assert all(f["properties"]["risk"] == tier for f in tier_body["features"])

        blocked_resp = client.get("/segments", params={"risk": "blocked"})
        assert blocked_resp.status_code == 200
        assert blocked_resp.json()["count"] == 0

        # Unsupported risk values ('critical', 'extreme') are rejected with 422
        for bad_risk in ("critical", "extreme"):
            bad_resp = client.get("/segments", params={"risk": bad_risk})
            assert bad_resp.status_code == 422

        # Verify that even if DB risk_score is 0.99 without block override, risk remains 'high',
        # and only an explicit block override produces 'blocked'
        with get_connection(str(db_file)) as conn:
            row = conn.execute(
                "SELECT geometry_json FROM segments WHERE id = 'seg-umi-shl-001';"
            ).fetchone()
            meta = json.loads(row["geometry_json"])
            conn.execute(
                "UPDATE segments SET risk_score = 0.99 WHERE id = 'seg-umi-shl-001';"
            )

        no_override_detail = client.get("/segments/seg-umi-shl-001").json()
        assert no_override_detail["risk"] == "high"

        meta["override"] = {"blocked": True, "reason": "Simulated block override"}
        with get_connection(str(db_file)) as conn:
            conn.execute(
                "UPDATE segments SET geometry_json = ? WHERE id = 'seg-umi-shl-001';",
                (json.dumps(meta),),
            )

        blocked_now = client.get("/segments", params={"risk": "blocked"}).json()
        assert blocked_now["count"] == 1
        assert blocked_now["features"][0]["id"] == "seg-umi-shl-001"
        assert blocked_now["features"][0]["properties"]["risk"] == "blocked"


def test_get_segment_detail_and_404(tmp_path: Path) -> None:
    with _make_client(tmp_path) as client:
        resp = client.get("/segments/seg-lum-bdp-001")
        assert resp.status_code == 200
        seg = resp.json()
        assert seg["id"] == "seg-lum-bdp-001"
        assert seg["parent_link_id"] == "link-lum-bdp"
        assert seg["from_place_id"] == "lumshnong"
        assert seg["to_place_id"] == "badarpur"
        assert seg["distance_km"] <= MAX_SUBSEGMENT_KM + 0.01
        assert seg["risk"] == "high"
        assert 0.0 <= seg["probability"] <= 1.0
        assert 0.0 <= seg["confidence"] <= 1.0
        assert isinstance(seg["reasons"], list) and len(seg["reasons"]) >= 1
        assert seg["override"] is None
        assert seg["geometry_source"] == "cached_osm"
        assert seg["data_source"] == "simulated"
        assert seg["is_live"] is False
        assert len(seg["geometry"]) >= 2

        missing = client.get("/segments/seg-nonexistent")
        assert missing.status_code == 404
