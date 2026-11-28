"""Directed hazard-aware routing service backed by the cached <=2km NH-6 graph."""

import heapq
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from app.core.constants import DataMode, RoutePreference, classify_segment_risk
from app.schemas.common import LatLng
from app.schemas.corridor import PlaceItem, SegmentFeatureProperties, SegmentGeoJsonFeature
from app.schemas.routing import RouteOption, RouteRequest, RouteResponse
from app.services.corridor_service import CorridorService

_GRAPH_CACHE: Dict[str, Tuple[int, Dict[str, Any], Set[str]]] = {}


class PlaceNotFoundError(LookupError):
    """Raised when origin or destination does not match a known NH-6 place."""


class InvalidRouteRequestError(ValueError):
    """Raised when origin and destination are invalid (e.g. identical)."""


class RoutingService:
    """Computes risk-aware route options strictly along verified forward graph edges."""

    def __init__(self, graph_path: str, corridor_service: CorridorService) -> None:
        self._graph_path = Path(graph_path)
        self._corridor_service = corridor_service

    def _load_graph(self) -> Tuple[Dict[str, Any], Set[str]]:
        if not self._graph_path.exists():
            raise FileNotFoundError(
                f"Routable graph artifact not found at {self._graph_path}. "
                "Run 'python scripts/build_graph.py' first."
            )
        resolved = str(self._graph_path.resolve())
        mtime_ns = self._graph_path.stat().st_mtime_ns
        cached = _GRAPH_CACHE.get(resolved)
        if cached is not None and cached[0] == mtime_ns:
            return cached[1], cached[2]

        graph = json.loads(self._graph_path.read_text(encoding="utf-8"))
        if graph.get("bidirectional") is not False:
            raise ValueError("Graph invariant violated: bidirectional routing is unverified.")
        node_ids = {n["id"] for n in graph.get("nodes", [])}
        _GRAPH_CACHE[resolved] = (mtime_ns, graph, node_ids)
        return graph, node_ids

    @staticmethod
    def _resolve_node_id(
        raw: str,
        places_by_key: Dict[str, str],
        graph_node_ids: Set[str],
    ) -> str:
        key = raw.strip().lower()
        if key in places_by_key:
            return places_by_key[key]
        if raw.strip() in graph_node_ids:
            return raw.strip()
        raise PlaceNotFoundError(f"Unknown NH-6 place or graph node '{raw}'.")

    @staticmethod
    def _dijkstra_forward(
        adjacency: Dict[str, List[Dict[str, Any]]],
        start_node: str,
        end_node: str,
        seg_props_by_id: Dict[str, SegmentFeatureProperties],
        blocked_ids: Set[str],
        weight_fn,
        ignore_blocked: bool = False,
    ) -> Optional[List[str]]:
        """Find minimum-cost directed forward path of edge_ids from start_node to end_node."""
        dist: Dict[str, float] = {start_node: 0.0}
        prev_edge: Dict[str, Tuple[str, str]] = {}
        heap: List[Tuple[float, str]] = [(0.0, start_node)]
        visited: Set[str] = set()

        while heap:
            cur_cost, node = heapq.heappop(heap)
            if node in visited:
                continue
            visited.add(node)
            if node == end_node:
                break

            for step in adjacency.get(node, []):
                if step.get("direction") != "forward":
                    continue
                edge_id = step["edge_id"]
                props = seg_props_by_id.get(edge_id)
                if props is None:
                    continue
                if not ignore_blocked and (edge_id in blocked_ids or props.risk == "blocked"):
                    continue

                nxt = step["to_node"]
                cand = cur_cost + float(weight_fn(props))
                if cand < dist.get(nxt, float("inf")):
                    dist[nxt] = cand
                    prev_edge[nxt] = (node, edge_id)
                    heapq.heappush(heap, (cand, nxt))

        if end_node not in prev_edge:
            return None

        path_edges: List[str] = []
        cursor = end_node
        while cursor != start_node:
            parent_node, edge_id = prev_edge[cursor]
            path_edges.append(edge_id)
            cursor = parent_node
        path_edges.reverse()
        return path_edges

    @staticmethod
    def _build_route_option(
        *,
        route_id: str,
        name: str,
        route_type: str,
        recommended: bool,
        edge_ids: List[str],
        seg_props_by_id: Dict[str, SegmentFeatureProperties],
        seg_coords_by_id: Dict[str, List[List[float]]],
    ) -> RouteOption:
        total_distance_km = 0.0
        base_eta_min = 0.0
        current_eta_min = 0.0
        weighted_prob_sum = 0.0
        stitched_geometry: List[LatLng] = []
        advisories: List[str] = []
        seen_advisories: Set[str] = set()

        for eid in edge_ids:
            props = seg_props_by_id[eid]
            total_distance_km += props.distance_km
            base_eta_min += props.base_eta_min
            current_eta_min += props.current_eta_min
            weighted_prob_sum += props.probability * props.distance_km

            for adv in props.advisories:
                if adv not in seen_advisories:
                    seen_advisories.add(adv)
                    advisories.append(adv)

            for lng, lat in seg_coords_by_id.get(eid, []):
                pt = LatLng(lat=lat, lng=lng)
                if not stitched_geometry or (
                    stitched_geometry[-1].lat != pt.lat or stitched_geometry[-1].lng != pt.lng
                ):
                    stitched_geometry.append(pt)

        agg_prob = (
            round(min(1.0, max(0.0, weighted_prob_sum / total_distance_km)), 3)
            if total_distance_km > 0
            else 0.0
        )
        risk_tier = classify_segment_risk(agg_prob, override=None)
        delay_min = round(max(0.0, current_eta_min - base_eta_min), 1)
        status = "caution" if risk_tier in ("moderate", "high") else "normal"

        return RouteOption(
            id=route_id,
            name=name,
            route_type=route_type,
            recommended=recommended,
            status=status,
            total_distance_km=round(total_distance_km, 2),
            base_eta_min=round(base_eta_min, 1),
            current_eta_min=round(current_eta_min, 1),
            delay_min=delay_min,
            aggregate_risk_score=agg_prob,
            risk_level=risk_tier,
            segment_ids=edge_ids,
            geometry=stitched_geometry,
            geometry_source="cached_osm",
            advisories=advisories[:5],
        )

    @staticmethod
    def _route_variant_meta(
        edge_ids: List[str],
        seg_props_by_id: Dict[str, SegmentFeatureProperties],
    ) -> Tuple[str, str]:
        """Return stable (route_id, display_prefix) identifying the corridor branch."""
        parent_links = {seg_props_by_id[eid].parent_link_id for eid in edge_ids}
        if "link-sum-mwr" in parent_links:
            return "route-shillong-bypass", "NH-6 Corridor via Shillong Bypass"
        if "link-umi-shl" in parent_links:
            return "route-shillong-city", "NH-6 Corridor via Shillong City"
        return "route-nh6-direct", "NH-6 Direct Corridor"

    @staticmethod
    def _rank_candidates(
        options: List[RouteOption],
        preference: RoutePreference,
    ) -> List[RouteOption]:
        """Score and rank candidate routes according to 'safest', 'balanced', or 'fastest'."""
        if not options:
            return []

        etas = [o.current_eta_min for o in options]
        min_eta = min(etas)
        min_risk = min(o.aggregate_risk_score for o in options)

        def score_key(opt: RouteOption) -> Tuple[float, float]:
            if preference == "safest":
                return (opt.aggregate_risk_score, opt.current_eta_min)
            if preference == "fastest":
                return (opt.current_eta_min, opt.aggregate_risk_score)
            rel_eta_overhead = (opt.current_eta_min - min_eta) / max(min_eta, 1.0)
            risk_overhead = opt.aggregate_risk_score - min_risk
            return (round(0.5 * rel_eta_overhead + 0.5 * risk_overhead, 6), opt.current_eta_min)

        ranked = sorted(options, key=score_key)
        pref_label = preference.capitalize()
        for idx, opt in enumerate(ranked):
            is_best = idx == 0
            opt.recommended = is_best
            opt.route_type = "recommended" if is_best else "alternate"
            base_name = opt.name.split(" (")[0]
            opt.name = (
                f"{base_name} (Recommended: {pref_label})"
                if is_best
                else f"{base_name} (Alternate)"
            )
        return ranked

    def evaluate_routes(
        self,
        req: RouteRequest,
        mode: DataMode = "simulated",
        *,
        places: Optional[List[PlaceItem]] = None,
        features: Optional[List[SegmentGeoJsonFeature]] = None,
    ) -> RouteResponse:
        """Compute primary and alternate directed routes along NH-6 for the requested preference."""
        graph, graph_node_ids = self._load_graph()
        adjacency: Dict[str, List[Dict[str, Any]]] = graph["adjacency"]

        places_list = places if places is not None else self._corridor_service.list_places()
        places_by_key: Dict[str, str] = {}
        for p in places_list:
            places_by_key[p.id.lower()] = p.id
            places_by_key[p.name.lower()] = p.id

        origin_id = self._resolve_node_id(req.origin, places_by_key, graph_node_ids)
        dest_id = self._resolve_node_id(req.destination, places_by_key, graph_node_ids)
        if origin_id == dest_id:
            raise InvalidRouteRequestError("Origin and destination must be different places.")

        feature_list = (
            features
            if features is not None
            else self._corridor_service.list_segment_features(mode=mode)
        )
        seg_props_by_id = {f.id: f.properties for f in feature_list}
        seg_coords_by_id = {f.id: f.geometry.coordinates for f in feature_list}

        blocked_ids: Set[str] = {
            eid for eid, props in seg_props_by_id.items() if props.risk == "blocked"
        }
        requested_avoid = {s for s in req.avoid_segments if s in seg_props_by_id}
        all_blocked = blocked_ids | requested_avoid

        unblocked_path = self._dijkstra_forward(
            adjacency,
            origin_id,
            dest_id,
            seg_props_by_id,
            blocked_ids=set(),
            weight_fn=lambda p: p.current_eta_min,
            ignore_blocked=True,
        )
        if unblocked_path is None:
            return RouteResponse(
                origin=origin_id,
                destination=dest_id,
                preference=req.preference,
                data_source="simulated",
                geometry_source="cached_osm",
                is_live=False,
                route_status="unsupported_reverse_direction",
                alternate_available=False,
                message=(
                    f"No forward directed route from '{origin_id}' to '{dest_id}' in the NH-6 graph. "
                    "Reverse routing is disabled because bidirectional link traversability is unverified."
                ),
                recommended_route_id=None,
                routes=[],
            )

        def safest_weight(props: SegmentFeatureProperties) -> float:
            high_penalty = 50.0 if props.risk == "high" else 0.0
            return props.current_eta_min * (0.2 + 8.0 * props.probability + high_penalty)

        def balanced_weight(props: SegmentFeatureProperties) -> float:
            penalty = 1.0 + (2.5 * props.probability)
            if req.avoid_high_risk and props.risk == "high":
                penalty += 4.0
            return props.current_eta_min * penalty

        def fastest_weight(props: SegmentFeatureProperties) -> float:
            return props.current_eta_min

        weight_map = {
            "safest": safest_weight,
            "balanced": balanced_weight,
            "fastest": fastest_weight,
        }

        primary_path = self._dijkstra_forward(
            adjacency,
            origin_id,
            dest_id,
            seg_props_by_id,
            blocked_ids=all_blocked,
            weight_fn=weight_map[req.preference],
        )

        if primary_path is None:
            blocked_list = sorted(all_blocked)
            return RouteResponse(
                origin=origin_id,
                destination=dest_id,
                preference=req.preference,
                data_source="simulated",
                geometry_source="cached_osm",
                is_live=False,
                route_status="no_alternate_route_available",
                alternate_available=False,
                message=(
                    f"no alternate route available: closed/blocked segment(s) {blocked_list} "
                    "lie on a single-spine NH-6 section with no detour in the corridor graph."
                ),
                recommended_route_id=None,
                routes=[],
            )

        unique_paths: List[List[str]] = [primary_path]
        seen_signatures: Set[Tuple[str, ...]] = {tuple(primary_path)}

        for pref_key in ("safest", "balanced", "fastest"):
            cand = self._dijkstra_forward(
                adjacency,
                origin_id,
                dest_id,
                seg_props_by_id,
                blocked_ids=all_blocked,
                weight_fn=weight_map[pref_key],
            )
            if cand is not None and tuple(cand) not in seen_signatures:
                seen_signatures.add(tuple(cand))
                unique_paths.append(cand)

        if len(unique_paths) == 1:
            primary_links = {seg_props_by_id[eid].parent_link_id for eid in primary_path}
            if "link-sum-mwr" in primary_links or "link-umi-shl" in primary_links:
                branch_link = (
                    "link-sum-mwr" if "link-sum-mwr" in primary_links else "link-umi-shl"
                )
                branch_blocked = all_blocked | {
                    eid
                    for eid, props in seg_props_by_id.items()
                    if props.parent_link_id == branch_link
                }
                alt_path = self._dijkstra_forward(
                    adjacency,
                    origin_id,
                    dest_id,
                    seg_props_by_id,
                    blocked_ids=branch_blocked,
                    weight_fn=weight_map[req.preference],
                )
                if alt_path is not None and tuple(alt_path) not in seen_signatures:
                    seen_signatures.add(tuple(alt_path))
                    unique_paths.append(alt_path)

        built_options: List[RouteOption] = []
        used_ids: Set[str] = set()
        for idx, edge_ids in enumerate(unique_paths):
            base_id, base_name = self._route_variant_meta(edge_ids, seg_props_by_id)
            route_id = base_id if base_id not in used_ids else f"{base_id}-{idx + 1}"
            used_ids.add(route_id)
            built_options.append(
                self._build_route_option(
                    route_id=route_id,
                    name=base_name,
                    route_type="alternate",
                    recommended=False,
                    edge_ids=edge_ids,
                    seg_props_by_id=seg_props_by_id,
                    seg_coords_by_id=seg_coords_by_id,
                )
            )

        ranked_routes = self._rank_candidates(built_options, req.preference)
        has_alt = len(ranked_routes) > 1
        note = (
            None
            if has_alt
            else "Single-spine corridor section between origin and destination; no alternate route available if closed."
        )
        return RouteResponse(
            origin=origin_id,
            destination=dest_id,
            preference=req.preference,
            data_source="simulated",
            geometry_source="cached_osm",
            is_live=False,
            route_status="ok",
            alternate_available=has_alt,
            message=note,
            recommended_route_id=ranked_routes[0].id,
            routes=ranked_routes,
        )
