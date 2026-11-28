"""Simulated Portal 1 fleet service with deterministic movement and disruption reconciliation."""

import json
import math
from typing import Any, Dict, List, Optional, Tuple

from app.core.constants import CORRIDOR_ID, DataMode
from app.db.database import get_connection
from app.events.bus import EventBus
from app.schemas.common import LatLng, utc_now_iso
from app.schemas.events import EventItem
from app.schemas.fleet import FleetStepRequest, FleetStepResponse, FleetVehicle
from app.schemas.routing import RouteRequest
from app.services.corridor_service import CorridorService
from app.services.routing_service import RoutingService


class VehicleNotFoundError(LookupError):
    """Raised when a requested fleet vehicle ID does not exist."""


DEMO_FLEET_SPECS: List[Dict[str, Any]] = [
    {
        "id": "veh-nh6-01",
        "company_id": "comp-ne-logistics",
        "fleet_id": "fleet-nh6-alpha",
        "callsign": "AS-01-TR-4401",
        "vehicle_type": "cargo_truck",
        "origin": "guwahati",
        "destination": "silchar",
        "preference": "balanced",
        "speed_kmh": 44.0,
        "start_index": 36,
    },
    {
        "id": "veh-nh6-02",
        "company_id": "comp-ne-logistics",
        "fleet_id": "fleet-nh6-alpha",
        "callsign": "AS-01-LC-2108",
        "vehicle_type": "light_commercial",
        "origin": "guwahati",
        "destination": "silchar",
        "preference": "fastest",
        "speed_kmh": 52.0,
        "start_index": 8,
    },
    {
        "id": "veh-nh6-03",
        "company_id": "comp-ne-logistics",
        "fleet_id": "fleet-nh6-alpha",
        "callsign": "ML-05-HV-8812",
        "vehicle_type": "fuel_tanker",
        "origin": "umiam",
        "destination": "silchar",
        "preference": "safest",
        "speed_kmh": 38.0,
        "start_index": 1,
    },
    {
        "id": "veh-nh6-04",
        "company_id": "comp-ne-logistics",
        "fleet_id": "fleet-nh6-beta",
        "callsign": "AS-11-TR-9034",
        "vehicle_type": "cargo_truck",
        "origin": "jowai",
        "destination": "silchar",
        "preference": "balanced",
        "speed_kmh": 42.0,
        "start_index": 4,
    },
]


def _bearing_deg(p1: LatLng, p2: LatLng) -> float:
    """Compute compass bearing in [0.0, 360.0) from p1 to p2."""
    if p1.lat == p2.lat and p1.lng == p2.lng:
        return 0.0
    lat1 = math.radians(p1.lat)
    lat2 = math.radians(p2.lat)
    dlng = math.radians(p2.lng - p1.lng)
    y = math.sin(dlng) * math.cos(lat2)
    x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlng)
    deg = (math.degrees(math.atan2(y, x)) + 360.0) % 360.0
    return round(deg if deg < 360.0 else 0.0, 1)


def _segment_pose(coords_lnglat: List[List[float]]) -> Tuple[LatLng, float]:
    """Return midpoint LatLng and heading_deg along a segment polyline."""
    if not coords_lnglat:
        return LatLng(lat=25.5759931, lng=91.8827872), 0.0
    if len(coords_lnglat) == 1:
        return LatLng(lat=coords_lnglat[0][1], lng=coords_lnglat[0][0]), 0.0
    mid = coords_lnglat[len(coords_lnglat) // 2]
    start = LatLng(lat=coords_lnglat[0][1], lng=coords_lnglat[0][0])
    end = LatLng(lat=coords_lnglat[-1][1], lng=coords_lnglat[-1][0])
    return LatLng(lat=mid[1], lng=mid[0]), _bearing_deg(start, end)


class FleetService:
    """Manages deterministic simulated Portal 1 fleet vehicles and route state."""

    def __init__(
        self,
        *,
        db_path: str,
        graph_path: str,
        corridor_service: CorridorService,
        event_bus: EventBus,
    ) -> None:
        self._db_path = db_path
        self._corridor_service = corridor_service
        self._routing_service = RoutingService(graph_path, corridor_service)
        self._event_bus = event_bus

    def ensure_seeded(self) -> None:
        """Seed demo fleet if fleet_vehicles table is empty."""
        with get_connection(self._db_path) as conn:
            cnt = conn.execute("SELECT COUNT(*) FROM fleet_vehicles;").fetchone()[0]
        if cnt == 0:
            self.reset_fleet()

    def reset_fleet(self) -> int:
        """Restore deterministic baseline demo fleet into SQLite using one shared snapshot."""
        places = self._corridor_service.list_places()
        features = self._corridor_service.list_segment_features(mode="simulated")
        feat_by_id = {f.id: f for f in features}
        now = utc_now_iso()

        rows_to_insert: List[Tuple[Any, ...]] = []
        for spec in DEMO_FLEET_SPECS:
            route_resp = self._routing_service.evaluate_routes(
                RouteRequest(
                    origin=spec["origin"],
                    destination=spec["destination"],
                    preference=spec["preference"],
                ),
                mode="simulated",
                places=places,
                features=features,
            )
            if not route_resp.routes:
                continue
            chosen = route_resp.routes[0]
            seg_ids = list(chosen.segment_ids)
            idx = min(int(spec["start_index"]), max(0, len(seg_ids) - 1))
            remaining = seg_ids[idx:]
            current_seg_id = remaining[0]
            feat = feat_by_id[current_seg_id]
            pos, heading = _segment_pose(feat.geometry.coordinates)
            eta_min = round(sum(feat_by_id[sid].properties.current_eta_min for sid in remaining), 1)

            meta = {
                "vehicle_id": spec["id"],
                "company_id": spec["company_id"],
                "fleet_id": spec["fleet_id"],
                "origin": spec["origin"],
                "destination": spec["destination"],
                "preference": spec["preference"],
                "remaining_segment_ids": remaining,
                "reroute_status": "ok",
                "status_message": "Operating on baseline assigned route (simulated).",
                "baseline_eta_min": eta_min,
                "baseline_speed_kmh": spec["speed_kmh"],
            }
            rows_to_insert.append(
                (
                    spec["id"],
                    spec["callsign"],
                    spec["vehicle_type"],
                    pos.lat,
                    pos.lng,
                    heading,
                    spec["speed_kmh"],
                    current_seg_id,
                    chosen.id,
                    "en_route",
                    eta_min,
                    0.0,
                    json.dumps(meta),
                    now,
                )
            )

        with get_connection(self._db_path) as conn:
            conn.execute("DELETE FROM fleet_vehicles;")
            conn.executemany(
                """
                INSERT INTO fleet_vehicles (
                    id, callsign, vehicle_type, lat, lng, heading_deg, speed_kmh,
                    current_segment_id, assigned_route_id, status, eta_min, delay_min,
                    data_source, metadata_json, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'simulated', ?, ?);
                """,
                rows_to_insert,
            )
        return len(rows_to_insert)

    @staticmethod
    def _row_to_vehicle(row) -> FleetVehicle:
        meta = json.loads(row["metadata_json"] or "{}")
        return FleetVehicle(
            id=row["id"],
            vehicle_id=meta.get("vehicle_id", row["id"]),
            company_id=meta.get("company_id", "comp-ne-logistics"),
            fleet_id=meta.get("fleet_id", "fleet-nh6-alpha"),
            callsign=row["callsign"],
            vehicle_type=row["vehicle_type"],
            position=LatLng(lat=row["lat"], lng=row["lng"]),
            heading_deg=row["heading_deg"],
            speed_kmh=row["speed_kmh"],
            current_segment_id=row["current_segment_id"],
            origin=meta.get("origin", "guwahati"),
            destination=meta.get("destination", "silchar"),
            assigned_route_id=row["assigned_route_id"],
            preference=meta.get("preference", "balanced"),
            remaining_segment_ids=meta.get("remaining_segment_ids", []),
            status=row["status"],
            reroute_status=meta.get("reroute_status", "ok"),
            status_message=meta.get("status_message"),
            eta_min=row["eta_min"],
            delay_min=row["delay_min"],
            data_source=row["data_source"],
            is_live=False,
            updated_at=row["updated_at"],
        )

    def list_vehicles(self) -> List[FleetVehicle]:
        """List all simulated fleet vehicles ordered by vehicle ID."""
        self.ensure_seeded()
        with get_connection(self._db_path) as conn:
            rows = conn.execute("SELECT * FROM fleet_vehicles ORDER BY id ASC;").fetchall()
        return [self._row_to_vehicle(r) for r in rows]

    def get_vehicle(self, vehicle_id: str) -> Optional[FleetVehicle]:
        """Return one vehicle's details, or None if not found."""
        self.ensure_seeded()
        with get_connection(self._db_path) as conn:
            row = conn.execute(
                "SELECT * FROM fleet_vehicles WHERE id = ?;",
                (vehicle_id,),
            ).fetchone()
        return self._row_to_vehicle(row) if row is not None else None

    async def step_fleet(
        self,
        req: FleetStepRequest,
        mode: DataMode = "simulated",
    ) -> FleetStepResponse:
        """Advance eligible vehicles deterministically by `steps` subsegments and publish events."""
        self.ensure_seeded()
        with get_connection(self._db_path) as conn:
            if req.vehicle_id:
                rows = conn.execute(
                    "SELECT * FROM fleet_vehicles WHERE id = ?;",
                    (req.vehicle_id,),
                ).fetchall()
                if not rows:
                    raise VehicleNotFoundError(f"Vehicle '{req.vehicle_id}' not found.")
            else:
                rows = conn.execute("SELECT * FROM fleet_vehicles ORDER BY id ASC;").fetchall()

        features = self._corridor_service.list_segment_features(mode=mode)
        feat_by_id = {f.id: f for f in features}
        now = utc_now_iso()

        updated_vehicles: List[FleetVehicle] = []
        pending_events: List[Dict[str, Any]] = []
        db_updates: List[Tuple[Any, ...]] = []

        for row in rows:
            meta = json.loads(row["metadata_json"] or "{}")
            veh = self._row_to_vehicle(row)

            if veh.status in ("halted_no_detour", "arrived") or not veh.remaining_segment_ids:
                updated_vehicles.append(veh)
                continue

            remaining = list(veh.remaining_segment_ids)
            advance = min(req.steps, len(remaining))
            crossed_blocked = next(
                (
                    sid
                    for sid in remaining[:advance]
                    if sid in feat_by_id and feat_by_id[sid].properties.risk == "blocked"
                ),
                None,
            )

            if crossed_blocked is not None:
                new_status = "halted_no_detour"
                new_speed = 0.0
                msg = f"Vehicle halted ahead of blocked segment {crossed_blocked}."
                meta["reroute_status"] = "no_alternate_route_available"
                meta["status_message"] = msg
                db_updates.append(
                    (
                        veh.position.lat,
                        veh.position.lng,
                        veh.heading_deg,
                        new_speed,
                        veh.current_segment_id,
                        new_status,
                        veh.eta_min,
                        json.dumps(meta),
                        now,
                        veh.id,
                    )
                )
                halted = veh.model_copy(
                    update={
                        "speed_kmh": new_speed,
                        "status": new_status,
                        "reroute_status": "no_alternate_route_available",
                        "status_message": msg,
                        "updated_at": now,
                    }
                )
                updated_vehicles.append(halted)
                pending_events.append(
                    {
                        "event_type": "fleet_alert",
                        "severity": "critical",
                        "title": f"Fleet Halted: {veh.callsign}",
                        "message": msg,
                        "segment_id": crossed_blocked,
                        "metadata": {"vehicle_id": veh.id, "status": new_status},
                    }
                )
                continue

            if advance >= len(remaining):
                last_sid = remaining[-1]
                end_pt = feat_by_id[last_sid].geometry.coordinates[-1]
                new_pos = LatLng(lat=end_pt[1], lng=end_pt[0])
                heading = veh.heading_deg
                new_remaining: List[str] = []
                new_current_sid = last_sid
                new_eta = 0.0
                new_speed = 0.0
                new_status = "arrived"
                msg = f"Arrived at destination '{veh.destination}' (simulated)."
            else:
                new_remaining = remaining[advance:]
                new_current_sid = new_remaining[0]
                feat = feat_by_id[new_current_sid]
                new_pos, heading = _segment_pose(feat.geometry.coordinates)
                new_eta = round(
                    sum(feat_by_id[sid].properties.current_eta_min for sid in new_remaining),
                    1,
                )
                new_status = "rerouted" if veh.status == "rerouted" else "en_route"
                new_speed = float(meta.get("baseline_speed_kmh", veh.speed_kmh or 45.0))
                msg = f"Advanced {advance} segment(s) to {new_current_sid} (simulated)."

            meta["remaining_segment_ids"] = new_remaining
            meta["status_message"] = msg
            db_updates.append(
                (
                    new_pos.lat,
                    new_pos.lng,
                    heading,
                    new_speed,
                    new_current_sid,
                    new_status,
                    new_eta,
                    json.dumps(meta),
                    now,
                    veh.id,
                )
            )
            refreshed = veh.model_copy(
                update={
                    "position": new_pos,
                    "heading_deg": heading,
                    "speed_kmh": new_speed,
                    "current_segment_id": new_current_sid,
                    "remaining_segment_ids": new_remaining,
                    "status": new_status,
                    "status_message": msg,
                    "eta_min": new_eta,
                    "updated_at": now,
                }
            )
            updated_vehicles.append(refreshed)
            pending_events.append(
                {
                    "event_type": "fleet_update",
                    "severity": "info",
                    "title": f"Vehicle Position Update: {refreshed.callsign}",
                    "message": msg,
                    "segment_id": refreshed.current_segment_id,
                    "metadata": {
                        "vehicle_id": refreshed.id,
                        "callsign": refreshed.callsign,
                        "position": refreshed.position.model_dump(),
                        "speed_kmh": refreshed.speed_kmh,
                        "current_segment_id": refreshed.current_segment_id,
                        "assigned_route_id": refreshed.assigned_route_id,
                        "eta_min": refreshed.eta_min,
                        "status": refreshed.status,
                    },
                }
            )

        if db_updates:
            with get_connection(self._db_path) as conn:
                conn.executemany(
                    """
                    UPDATE fleet_vehicles
                    SET lat = ?, lng = ?, heading_deg = ?, speed_kmh = ?,
                        current_segment_id = ?, status = ?, eta_min = ?,
                        metadata_json = ?, updated_at = ?
                    WHERE id = ?;
                    """,
                    db_updates,
                )

        emitted_events: List[EventItem] = []
        for evt_kwargs in pending_events:
            emitted_events.append(
                await self._event_bus.publish(data_source="simulated", **evt_kwargs)
            )

        return FleetStepResponse(
            corridor_id=CORRIDOR_ID,
            data_source="simulated",
            is_live=False,
            steps_requested=req.steps,
            updated_count=len(emitted_events),
            vehicles=updated_vehicles,
            emitted_events=emitted_events,
            stepped_at=now,
        )

    async def reconcile_after_disruption(
        self,
        *,
        disruption_id: str,
        segment_id: str,
        mode: DataMode = "simulated",
    ) -> List[EventItem]:
        """Re-evaluate routes and ETAs for vehicles affected by a simulated disruption."""
        self.ensure_seeded()
        with get_connection(self._db_path) as conn:
            rows = conn.execute("SELECT * FROM fleet_vehicles ORDER BY id ASC;").fetchall()

        places = self._corridor_service.list_places()
        features = self._corridor_service.list_segment_features(mode=mode)
        feat_by_id = {f.id: f for f in features}
        now = utc_now_iso()

        db_updates: List[Tuple[Any, ...]] = []
        pending_events: List[Dict[str, Any]] = []

        for row in rows:
            meta = json.loads(row["metadata_json"] or "{}")
            veh = self._row_to_vehicle(row)
            if veh.status == "arrived":
                continue
            if segment_id not in veh.remaining_segment_ids and veh.current_segment_id != segment_id:
                continue

            cur_feat = feat_by_id.get(veh.current_segment_id or "")
            if cur_feat is None:
                continue

            route_resp = self._routing_service.evaluate_routes(
                RouteRequest(
                    origin=cur_feat.properties.from_node,
                    destination=veh.destination,
                    preference=veh.preference,
                ),
                mode=mode,
                places=places,
                features=features,
            )
            baseline_eta = float(meta.get("baseline_eta_min", veh.eta_min))

            if route_resp.route_status == "no_alternate_route_available" or not route_resp.routes:
                msg = (
                    f"No alternate route available for {veh.callsign} around blocked segment {segment_id}."
                )
                meta["reroute_status"] = "no_alternate_route_available"
                meta["status_message"] = msg
                db_updates.append(
                    (
                        0.0,
                        veh.assigned_route_id,
                        "halted_no_detour",
                        veh.eta_min,
                        veh.delay_min,
                        json.dumps(meta),
                        now,
                        veh.id,
                    )
                )
                pending_events.append(
                    {
                        "event_type": "fleet_alert",
                        "severity": "critical",
                        "title": f"No Alternate Route: {veh.callsign}",
                        "message": msg,
                        "segment_id": segment_id,
                        "disruption_id": disruption_id,
                        "metadata": {
                            "vehicle_id": veh.id,
                            "callsign": veh.callsign,
                            "preference": veh.preference,
                            "assigned_route_id": veh.assigned_route_id,
                            "route_status": "no_alternate_route_available",
                        },
                    }
                )
                continue

            new_route = route_resp.routes[0]
            previous_route_id = veh.assigned_route_id
            route_changed = (
                new_route.id != previous_route_id
                or new_route.segment_ids != veh.remaining_segment_ids
            )
            new_eta = new_route.current_eta_min
            new_delay = round(max(0.0, new_eta - baseline_eta), 1)
            new_status = "rerouted" if route_changed else "delayed"
            msg = (
                f"Rerouted from {previous_route_id} to {new_route.id} avoiding {segment_id} "
                f"(preference={veh.preference}, eta={new_eta} min, delay={new_delay:+.1f} min)."
                if route_changed
                else f"Delay advisory on {new_route.id} near {segment_id} (eta={new_eta} min, delay={new_delay:+.1f} min)."
            )

            meta["remaining_segment_ids"] = new_route.segment_ids
            meta["reroute_status"] = new_status
            meta["status_message"] = msg
            db_updates.append(
                (
                    veh.speed_kmh,
                    new_route.id,
                    new_status,
                    new_eta,
                    new_delay,
                    json.dumps(meta),
                    now,
                    veh.id,
                )
            )
            pending_events.append(
                {
                    "event_type": "fleet_rerouted" if route_changed else "fleet_update",
                    "severity": "warning",
                    "title": (
                        f"Vehicle Rerouted: {veh.callsign}"
                        if route_changed
                        else f"Vehicle ETA Updated: {veh.callsign}"
                    ),
                    "message": msg,
                    "segment_id": segment_id,
                    "disruption_id": disruption_id,
                    "metadata": {
                        "vehicle_id": veh.id,
                        "callsign": veh.callsign,
                        "preference": veh.preference,
                        "previous_route_id": previous_route_id,
                        "assigned_route_id": new_route.id,
                        "eta_min": new_eta,
                        "delay_min": new_delay,
                        "route_changed": route_changed,
                        "route_status": "ok",
                    },
                }
            )

        if db_updates:
            with get_connection(self._db_path) as conn:
                conn.executemany(
                    """
                    UPDATE fleet_vehicles
                    SET speed_kmh = ?, assigned_route_id = ?, status = ?,
                        eta_min = ?, delay_min = ?, metadata_json = ?, updated_at = ?
                    WHERE id = ?;
                    """,
                    db_updates,
                )

        emitted: List[EventItem] = []
        for evt_kwargs in pending_events:
            emitted.append(await self._event_bus.publish(data_source="simulated", **evt_kwargs))
        return emitted
