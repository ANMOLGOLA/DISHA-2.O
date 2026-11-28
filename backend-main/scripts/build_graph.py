"""Build and verify the NH-6 routable graph (subsegments <= 2 km) and cached OSM geometry.

Fetches verifiable place coordinates from OpenStreetMap Nominatim and road-network
geometries + step-level road names/refs from OSRM (OpenStreetMap driving profile) for:
    Guwahati -> Shillong -> Jowai -> Silchar

Preserves verified forward directionality from OSRM driving routes; does not add
unverified reverse edges. Records alternate-path availability per link/subsegment.

Outputs:
    - app/data/nh6_corridor.json     (cached places and <=2km subsegments with provenance)
    - app/data/nh6_graph.json        (reusable directed routable graph artifact)
    - app/data/nh6_corridor.geojson  (RFC 7946 GeoJSON FeatureCollection of all <=2km subsegments)
"""

from __future__ import annotations

import argparse
from collections import deque
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import sys
import time
from typing import Any, Dict, List, Optional, Set, Tuple

import httpx

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.core.config import get_settings
from app.core.constants import (
    ALLOWED_SEGMENT_RISKS,
    CORRIDOR_ID,
    CORRIDOR_NAME,
    OSM_ATTRIBUTION,
    classify_segment_risk,
)
from app.db.database import get_connection, init_db

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving"
USER_AGENT = "DISHA-Backend/0.1 (NH-6 corridor graph builder)"
MAX_SUBSEGMENT_KM = 2.0
HIGHWAY_CODE_RE = re.compile(r"^(?:NH|SH|MDR|AH)[-\s]?\d+[A-Za-z]?$", re.IGNORECASE)

DATA_DIR = PROJECT_ROOT / "app" / "data"
CORRIDOR_JSON_PATH = DATA_DIR / "nh6_corridor.json"
CORRIDOR_GRAPH_PATH = DATA_DIR / "nh6_graph.json"
CORRIDOR_GEOJSON_PATH = DATA_DIR / "nh6_corridor.geojson"

PLACE_SPECS: List[Dict[str, Any]] = [
    {"id": "guwahati", "name": "Guwahati", "role": "origin_hub", "order": 1, "query": "Guwahati, Assam, India"},
    {"id": "jorabat", "name": "Jorabat", "role": "junction", "order": 2, "query": "Jorabat, Assam, India"},
    {"id": "nongpoh", "name": "Nongpoh", "role": "town", "order": 3, "query": "Nongpoh, Meghalaya, India"},
    {"id": "sumer", "name": "Sumer", "role": "junction", "order": 4, "query": "Shillong Bypass, Sumer, Ri-Bhoi, Meghalaya, 793122, India"},
    {"id": "umiam", "name": "Umiam", "role": "chokepoint", "order": 5, "query": "Umiam, Meghalaya, India"},
    {"id": "shillong", "name": "Shillong", "role": "corridor_hub", "order": 6, "query": "Shillong, Meghalaya, India"},
    {"id": "mawryngkneng", "name": "Mawryngkneng", "role": "junction", "order": 7, "query": "Shillong Bypass, Mawryngkneng, East Khasi Hills, Meghalaya, India"},
    {"id": "jowai", "name": "Jowai", "role": "corridor_hub", "order": 8, "query": "Jowai, Meghalaya, India"},
    {"id": "khliehriat", "name": "Khliehriat", "role": "town", "order": 9, "query": "Khliehriat, Meghalaya, India"},
    {"id": "lumshnong", "name": "Lumshnong", "role": "chokepoint", "order": 10, "query": "Lumshnong, Meghalaya, India"},
    {"id": "badarpur", "name": "Badarpur", "role": "junction", "order": 11, "query": "Badarpur, Assam, India"},
    {"id": "silchar", "name": "Silchar", "role": "destination_hub", "order": 12, "query": "Silchar, Assam, India"},
]

LINK_SPECS: List[Dict[str, Any]] = [
    {
        "id": "link-ghy-jrb",
        "code": "ghy-jrb",
        "name": "Guwahati → Jorabat",
        "from_place_id": "guwahati",
        "to_place_id": "jorabat",
        "base_prob": 0.22,
        "confidence": 0.84,
        "hazards": ["urban_exit"],
        "speed_factor": 1.0,
        "reason": "Simulated baseline: urban exit corridor toward Jorabat.",
    },
    {
        "id": "link-jrb-ngp",
        "code": "jrb-ngp",
        "name": "Jorabat → Nongpoh",
        "from_place_id": "jorabat",
        "to_place_id": "nongpoh",
        "base_prob": 0.31,
        "confidence": 0.82,
        "hazards": ["hill_curves"],
        "speed_factor": 0.95,
        "reason": "Simulated baseline: Ri-Bhoi hill ascent curves.",
    },
    {
        "id": "link-ngp-sum",
        "code": "ngp-sum",
        "name": "Nongpoh → Sumer",
        "from_place_id": "nongpoh",
        "to_place_id": "sumer",
        "base_prob": 0.35,
        "confidence": 0.80,
        "hazards": ["fog_pocket"],
        "speed_factor": 0.92,
        "reason": "Simulated baseline: intermittent mist approaching Sumer junction.",
    },
    {
        "id": "link-sum-umi",
        "code": "sum-umi",
        "name": "Sumer → Umiam",
        "from_place_id": "sumer",
        "to_place_id": "umiam",
        "base_prob": 0.32,
        "confidence": 0.83,
        "hazards": ["lake_causeway"],
        "speed_factor": 0.93,
        "reason": "Simulated baseline: Umiam valley approach.",
    },
    {
        "id": "link-umi-shl",
        "code": "umi-shl",
        "name": "Umiam → Shillong",
        "from_place_id": "umiam",
        "to_place_id": "shillong",
        "base_prob": 0.29,
        "confidence": 0.85,
        "hazards": ["urban_bottleneck"],
        "speed_factor": 0.90,
        "reason": "Simulated baseline: Shillong city approach traffic.",
    },
    {
        "id": "link-shl-mwr",
        "code": "shl-mwr",
        "name": "Shillong → Mawryngkneng",
        "from_place_id": "shillong",
        "to_place_id": "mawryngkneng",
        "base_prob": 0.34,
        "confidence": 0.81,
        "hazards": ["steep_gradient"],
        "speed_factor": 0.94,
        "reason": "Simulated baseline: East Khasi Hills ridge section.",
    },
    {
        "id": "link-sum-mwr",
        "code": "sum-mwr",
        "name": "Sumer → Mawryngkneng (Shillong Bypass)",
        "from_place_id": "sumer",
        "to_place_id": "mawryngkneng",
        "base_prob": 0.23,
        "confidence": 0.86,
        "hazards": [],
        "speed_factor": 1.0,
        "reason": "Simulated baseline: OSM-verified Shillong Bypass avoiding city core.",
        "expected_road_name": "Shillong Bypass",
    },
    {
        "id": "link-mwr-jow",
        "code": "mwr-jow",
        "name": "Mawryngkneng → Jowai",
        "from_place_id": "mawryngkneng",
        "to_place_id": "jowai",
        "base_prob": 0.33,
        "confidence": 0.82,
        "hazards": ["plateau_crosswind"],
        "speed_factor": 0.95,
        "reason": "Simulated baseline: plateau highway approaching Jowai.",
    },
    {
        "id": "link-jow-khl",
        "code": "jow-khl",
        "name": "Jowai → Khliehriat",
        "from_place_id": "jowai",
        "to_place_id": "khliehriat",
        "base_prob": 0.38,
        "confidence": 0.80,
        "hazards": ["heavy_freight_corridor"],
        "speed_factor": 0.92,
        "reason": "Simulated baseline: heavy freight movement along plateau.",
    },
    {
        "id": "link-khl-lum",
        "code": "khl-lum",
        "name": "Khliehriat → Lumshnong",
        "from_place_id": "khliehriat",
        "to_place_id": "lumshnong",
        "base_prob": 0.45,
        "confidence": 0.78,
        "hazards": ["monsoon_runoff"],
        "speed_factor": 0.88,
        "reason": "Simulated baseline: watch for surface runoff on bends.",
    },
    {
        "id": "link-lum-bdp",
        "code": "lum-bdp",
        "name": "Lumshnong → Badarpur",
        "from_place_id": "lumshnong",
        "to_place_id": "badarpur",
        "base_prob": 0.58,
        "confidence": 0.79,
        "hazards": ["landslide_prone_zone", "rockfall_watch"],
        "speed_factor": 0.82,
        "reason": "Simulated baseline: elevated landslide/rockfall watch zone.",
    },
    {
        "id": "link-bdp-slc",
        "code": "bdp-slc",
        "name": "Badarpur → Silchar",
        "from_place_id": "badarpur",
        "to_place_id": "silchar",
        "base_prob": 0.25,
        "confidence": 0.85,
        "hazards": ["valley_lowland"],
        "speed_factor": 0.96,
        "reason": "Simulated baseline: Barak valley lowland approach to Silchar.",
    },
]


def haversine_km(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    """Compute great-circle distance in kilometers between two [lng, lat] points."""
    r = 6371.0088
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def polyline_length_km(coords: List[List[float]]) -> float:
    """Return total geodesic length in km for a list of [lng, lat] points."""
    return sum(
        haversine_km(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1])
        for i in range(len(coords) - 1)
    )


def split_polyline_max_km(
    coords: List[List[float]],
    max_km: float = MAX_SUBSEGMENT_KM,
) -> List[List[List[float]]]:
    """Split an OSM [lng, lat] polyline into contiguous chunks each <= max_km."""
    if len(coords) < 2:
        raise ValueError("Cannot split polyline with fewer than 2 coordinates.")

    chunks: List[List[List[float]]] = []
    current_chunk: List[List[float]] = [[round(coords[0][0], 6), round(coords[0][1], 6)]]
    accumulated_km = 0.0

    for idx in range(len(coords) - 1):
        p1 = [float(coords[idx][0]), float(coords[idx][1])]
        p2 = [float(coords[idx + 1][0]), float(coords[idx + 1][1])]
        seg_km = haversine_km(p1[0], p1[1], p2[0], p2[1])
        if seg_km == 0.0:
            continue

        remaining = seg_km
        start_pt = p1
        while accumulated_km + remaining > max_km:
            need = max_km - accumulated_km
            frac = max(0.0, min(1.0, need / remaining))
            cut_pt = [
                round(start_pt[0] + frac * (p2[0] - start_pt[0]), 6),
                round(start_pt[1] + frac * (p2[1] - start_pt[1]), 6),
            ]
            if cut_pt != current_chunk[-1]:
                current_chunk.append(cut_pt)
            if len(current_chunk) >= 2:
                chunks.append(current_chunk)
            current_chunk = [cut_pt]
            start_pt = cut_pt
            remaining = haversine_km(start_pt[0], start_pt[1], p2[0], p2[1])
            accumulated_km = 0.0

        end_pt = [round(p2[0], 6), round(p2[1], 6)]
        if end_pt != current_chunk[-1]:
            current_chunk.append(end_pt)
        accumulated_km += remaining

    if len(current_chunk) >= 2:
        chunks.append(current_chunk)
    elif chunks and len(current_chunk) == 1 and current_chunk[0] != chunks[-1][-1]:
        chunks[-1].append(current_chunk[0])

    return chunks


def _risk_tier_from_probability(prob: float) -> str:
    return classify_segment_risk(prob, override=None)


def _normalize_step_labels(raw_name: Optional[str], raw_ref: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    """Retain road_name / road_ref only when consistent for the step; never pair conflicting NH codes."""
    name = (raw_name or "").strip() or None
    ref = (raw_ref or "").strip() or None

    if ref and ";" in ref:
        # Multi-ref tags (e.g. 'NH6; NH37') remain verbatim if exact, or normalize spacing
        ref = "; ".join(part.strip() for part in ref.split(";") if part.strip())

    if name and ref:
        norm_name = re.sub(r"[-\s]+", "", name.upper())
        norm_ref = re.sub(r"[-\s]+", "", ref.upper())
        if norm_name == norm_ref:
            # Redundant highway code in name; keep canonical ref only
            name = None
        elif HIGHWAY_CODE_RE.match(name) and norm_name not in norm_ref:
            # Legacy highway number in OSM 'name' (e.g. 'NH37' paired with 'NH27') — omit mismatched name
            name = None

    return name, ref


def _build_step_spans(route: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Build cumulative distance intervals [start_km, end_km] for each OSRM step."""
    spans: List[Dict[str, Any]] = []
    cursor_km = 0.0
    for leg in route.get("legs") or []:
        for step in leg.get("steps") or []:
            dist_km = float(step.get("distance") or 0.0) / 1000.0
            if dist_km <= 0.0:
                continue
            name, ref = _normalize_step_labels(step.get("name"), step.get("ref"))
            spans.append(
                {
                    "start_km": cursor_km,
                    "end_km": cursor_km + dist_km,
                    "road_name": name,
                    "road_ref": ref,
                }
            )
            cursor_km += dist_km
    return spans


def _labels_for_subsegment(
    spans: List[Dict[str, Any]],
    seg_start_km: float,
    seg_end_km: float,
) -> Tuple[Optional[str], Optional[str]]:
    """Pick verified (road_name, road_ref) from the dominant OSRM step overlapping [seg_start_km, seg_end_km]."""
    best_overlap = -1.0
    best_pair: Tuple[Optional[str], Optional[str]] = (None, None)
    for span in spans:
        overlap = min(seg_end_km, span["end_km"]) - max(seg_start_km, span["start_km"])
        if overlap > best_overlap:
            best_overlap = overlap
            best_pair = (span["road_name"], span["road_ref"])
    return best_pair


def fetch_places(client: httpx.Client) -> List[Dict[str, Any]]:
    """Resolve corridor places via OpenStreetMap Nominatim."""
    places: List[Dict[str, Any]] = []
    for idx, spec in enumerate(PLACE_SPECS):
        if idx > 0:
            time.sleep(1.1)
        resp = client.get(
            NOMINATIM_URL,
            params={"q": spec["query"], "format": "json", "limit": 1},
            headers={"User-Agent": USER_AGENT},
            timeout=20.0,
        )
        resp.raise_for_status()
        results = resp.json()
        if not results:
            raise RuntimeError(f"Nominatim returned no match for '{spec['query']}'")
        hit = results[0]
        places.append(
            {
                "id": spec["id"],
                "name": spec["name"],
                "role": spec["role"],
                "corridor_order": spec["order"],
                "location": {
                    "lat": round(float(hit["lat"]), 7),
                    "lng": round(float(hit["lon"]), 7),
                },
                "osm_type": hit.get("osm_type"),
                "osm_id": hit.get("osm_id"),
                "display_name": hit.get("display_name"),
                "data_source": "cached",
            }
        )
    return places


def fetch_links_and_subsegments(
    client: httpx.Client,
    places_by_id: Dict[str, Dict[str, Any]],
    built_at: str,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Fetch OSRM road geometry and split each link into <=2 km directed subsegments."""
    nodes_by_id: Dict[str, Dict[str, Any]] = {
        pid: {
            "id": pid,
            "kind": "place",
            "place_id": pid,
            "name": p["name"],
            "lat": p["location"]["lat"],
            "lng": p["location"]["lng"],
        }
        for pid, p in places_by_id.items()
    }
    subsegments: List[Dict[str, Any]] = []

    for spec in LINK_SPECS:
        src = places_by_id[spec["from_place_id"]]
        dst = places_by_id[spec["to_place_id"]]
        url = (
            f"{OSRM_ROUTE_URL}/"
            f"{src['location']['lng']},{src['location']['lat']};"
            f"{dst['location']['lng']},{dst['location']['lat']}"
        )
        resp = client.get(
            url,
            params={"overview": "full", "geometries": "geojson", "steps": "true"},
            headers={"User-Agent": USER_AGENT},
            timeout=25.0,
        )
        resp.raise_for_status()
        payload = resp.json()
        routes = payload.get("routes") or []
        if payload.get("code") != "Ok" or not routes:
            raise RuntimeError(f"OSRM failed for {spec['id']}: {payload.get('code')}")

        route = routes[0]
        raw_coords = route.get("geometry", {}).get("coordinates") or []
        if len(raw_coords) < 2:
            raise RuntimeError(f"OSRM returned insufficient geometry for {spec['id']}")

        step_spans = _build_step_spans(route)
        expected_name = spec.get("expected_road_name")
        if expected_name and not any(s["road_name"] == expected_name for s in step_spans):
            raise RuntimeError(
                f"Road data for {spec['id']} did not confirm expected name '{expected_name}'"
            )

        total_duration_min = float(route["duration"]) / 60.0
        total_route_km = float(route["distance"]) / 1000.0
        chunks = split_polyline_max_km(raw_coords, max_km=MAX_SUBSEGMENT_KM)
        chunk_lengths = [polyline_length_km(c) for c in chunks]
        total_chunk_km = sum(chunk_lengths)

        cursor_km = 0.0
        for idx, (chunk_coords, chunk_km) in enumerate(zip(chunks, chunk_lengths), start=1):
            from_node = (
                spec["from_place_id"]
                if idx == 1
                else f"n-{spec['code']}-{idx - 1:03d}"
            )
            to_node = (
                spec["to_place_id"]
                if idx == len(chunks)
                else f"n-{spec['code']}-{idx:03d}"
            )
            if to_node not in nodes_by_id:
                end_pt = chunk_coords[-1]
                nodes_by_id[to_node] = {
                    "id": to_node,
                    "kind": "split_node",
                    "place_id": None,
                    "name": None,
                    "lat": end_pt[1],
                    "lng": end_pt[0],
                }

            scale = (total_route_km / total_chunk_km) if total_chunk_km > 0 else 1.0
            span_start = cursor_km * scale
            span_end = (cursor_km + chunk_km) * scale
            cursor_km += chunk_km
            road_name, road_ref = _labels_for_subsegment(step_spans, span_start, span_end)

            dist_km = round(chunk_km, 3)
            ratio = chunk_km / total_chunk_km if total_chunk_km > 0 else 1.0 / len(chunks)
            base_eta_min = round(max(0.1, total_duration_min * ratio), 2)
            speed_factor = float(spec["speed_factor"])
            current_eta_min = round(base_eta_min / speed_factor, 2)

            variation = ((idx % 5) - 2) * 0.015
            probability = round(max(0.05, min(0.95, float(spec["base_prob"]) + variation)), 3)
            risk_tier = _risk_tier_from_probability(probability)
            status = "caution" if probability >= 0.40 else "normal"

            subseg_id = f"seg-{spec['code']}-{idx:03d}"
            subsegments.append(
                {
                    "id": subseg_id,
                    "name": f"{spec['name']} #{idx:03d}",
                    "parent_link_id": spec["id"],
                    "from_place_id": spec["from_place_id"],
                    "to_place_id": spec["to_place_id"],
                    "from_node": from_node,
                    "to_node": to_node,
                    "direction": "forward",
                    "reverse_verified": False,
                    "road_name": road_name,
                    "road_ref": road_ref,
                    "distance_km": dist_km,
                    "base_eta_min": base_eta_min,
                    "current_eta_min": current_eta_min,
                    "risk": risk_tier,
                    "probability": probability,
                    "confidence": float(spec["confidence"]),
                    "reasons": [spec["reason"]],
                    "override": None,
                    "status": status,
                    "active_hazards": list(spec["hazards"]),
                    "speed_factor": speed_factor,
                    "advisories": [spec["reason"]],
                    "updated_at": built_at,
                    "geometry_lnglat": chunk_coords,
                    "geometry": [{"lat": pt[1], "lng": pt[0]} for pt in chunk_coords],
                    "geometry_source": "cached_osm",
                    "data_source": "simulated",
                }
            )

    return list(nodes_by_id.values()), subsegments


def _bfs_forward(
    adjacency: Dict[str, List[Dict[str, Any]]],
    start: str,
    blocked_edge_id: Optional[str] = None,
) -> Set[str]:
    visited: Set[str] = set()
    q = deque([start])
    while q:
        cur = q.popleft()
        if cur in visited:
            continue
        visited.add(cur)
        for step in adjacency.get(cur, []):
            if blocked_edge_id and step["edge_id"] == blocked_edge_id:
                continue
            if step.get("direction") != "forward":
                continue
            nxt = step["to_node"]
            if nxt not in visited:
                q.append(nxt)
    return visited


def build_routable_graph(
    places: List[Dict[str, Any]],
    nodes: List[Dict[str, Any]],
    segments: List[Dict[str, Any]],
    built_at: str,
) -> Dict[str, Any]:
    """Construct a directed routable graph preserving verified forward OSRM directionality."""
    adjacency: Dict[str, List[Dict[str, Any]]] = {n["id"]: [] for n in nodes}

    # First pass: populate forward-only adjacency
    for seg in segments:
        adjacency[seg["from_node"]].append(
            {
                "edge_id": seg["id"],
                "to_node": seg["to_node"],
                "direction": "forward",
                "reverse_verified": False,
                "distance_km": seg["distance_km"],
                "base_eta_min": seg["base_eta_min"],
            }
        )

    connectivity_report = analyze_connectivity(places, nodes, segments, adjacency)
    links_with_alt = set(connectivity_report["alternate_path_analysis"]["links_with_alternate_path"])

    edges: List[Dict[str, Any]] = []
    for seg in segments:
        edges.append(
            {
                "id": seg["id"],
                "parent_link_id": seg["parent_link_id"],
                "from_node": seg["from_node"],
                "to_node": seg["to_node"],
                "from_place_id": seg["from_place_id"],
                "to_place_id": seg["to_place_id"],
                "direction": "forward",
                "reverse_verified": False,
                "has_alternate_path": seg["parent_link_id"] in links_with_alt,
                "distance_km": seg["distance_km"],
                "base_eta_min": seg["base_eta_min"],
                "road_name": seg.get("road_name"),
                "road_ref": seg.get("road_ref"),
                "geometry_source": seg["geometry_source"],
            }
        )

    return {
        "corridor_id": CORRIDOR_ID,
        "corridor_name": CORRIDOR_NAME,
        "source": "OpenStreetMap Nominatim + OSRM driving profile (cached)",
        "attribution": OSM_ATTRIBUTION,
        "geometry_source": "cached_osm",
        "risk_data_source": "simulated",
        "is_live": False,
        "max_segment_km": MAX_SUBSEGMENT_KM,
        "bidirectional": False,
        "reverse_routing_verified": False,
        "direction_limitation": (
            "Graph edges preserve OSRM-verified forward driving direction (Guwahati -> Silchar). "
            "Reverse edges are omitted because two-way traversability on identical carriageway geometry "
            "has not been verified for each link; routing must not traverse unverified reverse edges."
        ),
        "built_at": built_at,
        "nodes": nodes,
        "edges": edges,
        "adjacency": adjacency,
        "connectivity_report": connectivity_report,
    }


def analyze_connectivity(
    places: List[Dict[str, Any]],
    nodes: List[Dict[str, Any]],
    segments: List[Dict[str, Any]],
    adjacency: Dict[str, List[Dict[str, Any]]],
) -> Dict[str, Any]:
    """Verify directed forward graph connectivity and alternate paths on edge removal."""
    place_ids = {p["id"] for p in places}
    if not {"guwahati", "shillong", "jowai", "silchar"}.issubset(place_ids):
        raise ValueError("Missing required NH-6 corridor stop.")

    # Guard against any accidental unverified reverse edge in adjacency
    for node_id, steps in adjacency.items():
        for step in steps:
            if step.get("direction") != "forward":
                raise ValueError(
                    f"Unverified non-forward edge detected from '{node_id}' ({step})"
                )

    max_observed = max(seg["distance_km"] for seg in segments)
    if max_observed > MAX_SUBSEGMENT_KM + 0.05:
        raise ValueError(f"Subsegment exceeded ~{MAX_SUBSEGMENT_KM} km limit: {max_observed} km")

    reached_all = _bfs_forward(adjacency, "guwahati")
    if len(reached_all) != len(nodes):
        raise ValueError(
            f"Directed graph from Guwahati failed to reach all nodes: {len(reached_all)}/{len(nodes)}"
        )

    with_alt_count = 0
    without_alt_count = 0
    links_with_alt: Set[str] = set()
    links_without_alt: Set[str] = set()

    for seg in segments:
        reached = _bfs_forward(adjacency, "guwahati", blocked_edge_id=seg["id"])
        if "silchar" in reached:
            with_alt_count += 1
            links_with_alt.add(seg["parent_link_id"])
        else:
            without_alt_count += 1
            links_without_alt.add(seg["parent_link_id"])

    return {
        "places_count": len(places),
        "nodes_count": len(nodes),
        "segments_count": len(segments),
        "max_segment_km_observed": round(max_observed, 3),
        "bidirectional": False,
        "reverse_routing_verified": False,
        "all_places_reachable_forward": place_ids.issubset(reached_all),
        "all_nodes_reachable_forward": len(reached_all) == len(nodes),
        "guwahati_to_silchar_connected": "silchar" in reached_all,
        "alternate_path_analysis": {
            "segments_with_alternate_path": with_alt_count,
            "segments_without_alternate_path": without_alt_count,
            "links_with_alternate_path": sorted(links_with_alt),
            "links_without_alternate_path": sorted(links_without_alt),
            "demo_disruption_segment_id": "seg-sum-mwr-001",
            "no_alternate_message": "no alternate route available",
            "note": (
                "Alternates exist only on the Sumer->Mawryngkneng loop (via Shillong city vs. "
                "OSM-verified Shillong Bypass). Single-spine NH-6 links have no alternate path "
                "when closed, and reverse routing is disabled due to unverified bidirectional links."
            ),
        },
    }


def build_geojson(segments: List[Dict[str, Any]], built_at: str) -> Dict[str, Any]:
    """Construct an RFC 7946 GeoJSON FeatureCollection for all <=2km NH-6 subsegments."""
    features: List[Dict[str, Any]] = []
    for seg in segments:
        features.append(
            {
                "type": "Feature",
                "id": seg["id"],
                "geometry": {
                    "type": "LineString",
                    "coordinates": seg["geometry_lnglat"],
                },
                "properties": {
                    "id": seg["id"],
                    "name": seg["name"],
                    "parent_link_id": seg["parent_link_id"],
                    "from_place_id": seg["from_place_id"],
                    "to_place_id": seg["to_place_id"],
                    "from_node": seg["from_node"],
                    "to_node": seg["to_node"],
                    "road_name": seg.get("road_name"),
                    "road_ref": seg.get("road_ref"),
                    "distance_km": seg["distance_km"],
                    "base_eta_min": seg["base_eta_min"],
                    "current_eta_min": seg["current_eta_min"],
                    "risk": seg["risk"],
                    "probability": seg["probability"],
                    "confidence": seg["confidence"],
                    "reasons": seg["reasons"],
                    "override": seg["override"],
                    "updated_at": seg["updated_at"],
                    "status": seg["status"],
                    "active_hazards": seg["active_hazards"],
                    "speed_factor": seg["speed_factor"],
                    "advisories": seg["advisories"],
                    "geometry_source": seg["geometry_source"],
                    "data_source": seg["data_source"],
                    "is_live": False,
                },
            }
        )

    return {
        "type": "FeatureCollection",
        "corridor_id": CORRIDOR_ID,
        "data_source": "simulated",
        "geometry_source": "cached_osm",
        "is_live": False,
        "attribution": OSM_ATTRIBUTION,
        "count": len(features),
        "generated_at": built_at,
        "features": features,
    }


def validate_geojson(geojson: Dict[str, Any], expected_segments: int) -> Dict[str, Any]:
    """Validate RFC 7946 GeoJSON FeatureCollection structure, required properties, and bounds."""
    if geojson.get("type") != "FeatureCollection":
        raise ValueError("GeoJSON root must be FeatureCollection")
    features = geojson.get("features")
    if not isinstance(features, list) or len(features) != expected_segments:
        raise ValueError(f"Expected {expected_segments} features, got {len(features or [])}")

    required_props = {
        "id",
        "name",
        "from_place_id",
        "to_place_id",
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
    }

    for feat in features:
        if feat.get("type") != "Feature":
            raise ValueError("Invalid GeoJSON feature type")
        geom = feat.get("geometry") or {}
        if geom.get("type") != "LineString":
            raise ValueError(f"Segment feature {feat.get('id')} must be LineString")
        coords = geom.get("coordinates")
        if not isinstance(coords, list) or len(coords) < 2:
            raise ValueError(f"Invalid LineString coordinates on {feat.get('id')}")
        for pt in coords:
            if not (isinstance(pt, list) and len(pt) == 2):
                raise ValueError(f"Invalid [lng, lat] point on {feat.get('id')}")
            lng, lat = pt
            if not (-180 <= lng <= 180 and -90 <= lat <= 90):
                raise ValueError(f"Out-of-bounds coordinate on {feat.get('id')}: {pt}")
        props = feat.get("properties") or {}
        missing = required_props - set(props.keys())
        if missing:
            raise ValueError(f"Missing required properties on {feat.get('id')}: {sorted(missing)}")
        if props.get("risk") not in ALLOWED_SEGMENT_RISKS:
            raise ValueError(f"Unsupported risk value on {feat.get('id')}: {props.get('risk')}")
        if props.get("risk") == "blocked":
            ov = props.get("override")
            if not (isinstance(ov, dict) and (ov.get("blocked") is True or ov.get("risk") == "blocked")):
                raise ValueError(f"Segment {feat.get('id')} marked blocked without block override")
        if props.get("geometry_source") != "cached_osm" or props.get("data_source") != "simulated":
            raise ValueError(f"Invalid provenance labels on {feat.get('id')}")

    return {"geojson_valid": True, "geojson_features": len(features)}


def seed_sqlite_corridor(db_path: str, payload: Dict[str, Any]) -> None:
    """Replace places and segments in SQLite with the cached NH-6 dataset."""
    init_db(db_path)
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM places;")
        conn.execute("DELETE FROM segments;")
        for place in payload["places"]:
            conn.execute(
                """
                INSERT INTO places (id, name, role, lat, lng, corridor_order, data_source)
                VALUES (?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    place["id"],
                    place["name"],
                    place["role"],
                    place["location"]["lat"],
                    place["location"]["lng"],
                    place["corridor_order"],
                    place["data_source"],
                ),
            )
        for seg in payload["segments"]:
            geom_meta = {
                "geometry": seg["geometry"],
                "geometry_lnglat": seg["geometry_lnglat"],
                "parent_link_id": seg["parent_link_id"],
                "from_node": seg["from_node"],
                "to_node": seg["to_node"],
                "road_name": seg.get("road_name"),
                "road_ref": seg.get("road_ref"),
                "confidence": seg["confidence"],
                "reasons": seg["reasons"],
                "override": seg["override"],
                "active_hazards": seg["active_hazards"],
                "speed_factor": seg["speed_factor"],
                "advisories": seg["advisories"],
            }
            conn.execute(
                """
                INSERT INTO segments (
                    id, name, from_place_id, to_place_id, distance_km,
                    base_eta_min, current_eta_min, risk_score, risk_level,
                    status, geometry_json, geometry_source, data_source, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    seg["id"],
                    seg["name"],
                    seg["from_place_id"],
                    seg["to_place_id"],
                    seg["distance_km"],
                    seg["base_eta_min"],
                    seg["current_eta_min"],
                    seg["probability"],
                    seg["risk"],
                    seg["status"],
                    json.dumps(geom_meta),
                    seg["geometry_source"],
                    seg["data_source"],
                    seg.get("updated_at", now),
                ),
            )


def main() -> int:
    parser = argparse.ArgumentParser(description="Build and verify the NH-6 <=2km directed routable graph.")
    parser.add_argument("--verify-only", action="store_true", help="Validate existing cached files without network calls.")
    parser.add_argument("--seed-db", action="store_true", help="Also populate SQLite places and segments.")
    parser.add_argument("--db-path", default=None, help="Override SQLite DB path when using --seed-db.")
    args = parser.parse_args()

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    if args.verify_only:
        corridor = json.loads(CORRIDOR_JSON_PATH.read_text(encoding="utf-8"))
        graph = json.loads(CORRIDOR_GRAPH_PATH.read_text(encoding="utf-8"))
        geojson = json.loads(CORRIDOR_GEOJSON_PATH.read_text(encoding="utf-8"))
        conn_report = analyze_connectivity(
            corridor["places"],
            graph["nodes"],
            corridor["segments"],
            graph["adjacency"],
        )
        geo_report = validate_geojson(geojson, len(corridor["segments"]))
        print("Verification (cached):", json.dumps({**conn_report, **geo_report}, indent=2))
        return 0

    built_at = datetime.now(timezone.utc).isoformat()
    with httpx.Client() as client:
        places = fetch_places(client)
        places_by_id = {p["id"]: p for p in places}
        nodes, segments = fetch_links_and_subsegments(client, places_by_id, built_at)

    graph = build_routable_graph(places, nodes, segments, built_at)
    geojson = build_geojson(segments, built_at)
    geo_report = validate_geojson(geojson, len(segments))

    corridor_payload = {
        "corridor_id": CORRIDOR_ID,
        "corridor_name": CORRIDOR_NAME,
        "source": "OpenStreetMap Nominatim + OSRM driving profile (cached)",
        "attribution": OSM_ATTRIBUTION,
        "geometry_source": "cached_osm",
        "risk_data_source": "simulated",
        "is_live": False,
        "max_segment_km": MAX_SUBSEGMENT_KM,
        "bidirectional": False,
        "reverse_routing_verified": False,
        "built_at": built_at,
        "places": places,
        "segments": segments,
    }

    CORRIDOR_JSON_PATH.write_text(json.dumps(corridor_payload, indent=2), encoding="utf-8")
    CORRIDOR_GRAPH_PATH.write_text(json.dumps(graph, indent=2), encoding="utf-8")
    CORRIDOR_GEOJSON_PATH.write_text(json.dumps(geojson, indent=2), encoding="utf-8")

    if args.seed_db:
        db_target = args.db_path or get_settings().db_path
        seed_sqlite_corridor(db_target, corridor_payload)

    summary = {**graph["connectivity_report"], **geo_report}
    print("Build & Verification:", json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
