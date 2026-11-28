"""Simulated disruption activation, explicit block-override state, rerouting, and reset."""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

from app.core.constants import DataMode, classify_segment_risk
from app.db.database import (
    DEFAULT_CORRIDOR_CACHE_PATH,
    build_segment_metadata_dict,
    get_connection,
    load_corridor_cache_payload,
)
from app.events.bus import EventBus
from app.schemas.common import utc_now_iso
from app.schemas.events import EventItem
from app.schemas.routing import RouteRequest
from app.schemas.simulation import (
    SimulateRequest,
    SimulateResetResponse,
    SimulateResponse,
)
from app.services.corridor_service import CorridorService
from app.services.fleet_service import FleetService
from app.services.routing_service import RoutingService


class SegmentNotFoundError(LookupError):
    """Raised when the targeted simulation segment does not exist."""


PRESET_SCENARIOS: Dict[str, Dict[str, Any]] = {
    "detour_demo": {
        "segment_id": "seg-sum-mwr-001",
        "disruption_type": "roadblock",
        "severity": "high",
        "blocked": True,
        "title": "Simulated Closure: Shillong Bypass (Detour via Shillong City)",
    },
    "no_detour_demo": {
        "segment_id": "seg-lum-bdp-001",
        "disruption_type": "landslide",
        "severity": "critical",
        "blocked": True,
        "title": "Simulated Landslide Closure: Lumshnong → Badarpur (Single Spine)",
    },
}

SEVERITY_RISK_DELTA = {
    "info": 0.10,
    "warning": 0.25,
    "high": 0.45,
    "critical": 0.65,
}

SEVERITY_SPEED_FACTOR = {
    "info": 0.90,
    "warning": 0.75,
    "high": 0.55,
    "critical": 0.35,
}


class SimulationService:
    """Manages deterministic simulated disruptions, explicit block overrides, and resets."""

    def __init__(
        self,
        *,
        db_path: str,
        graph_path: str,
        corridor_service: CorridorService,
        event_bus: EventBus,
        cache_path: Optional[Path] = None,
    ) -> None:
        self._db_path = db_path
        self._graph_path = graph_path
        self._corridor_service = corridor_service
        self._routing_service = RoutingService(graph_path, corridor_service)
        self._event_bus = event_bus
        self._cache_path = cache_path or DEFAULT_CORRIDOR_CACHE_PATH
        self._fleet_service = FleetService(
            db_path=db_path,
            graph_path=graph_path,
            corridor_service=corridor_service,
            event_bus=event_bus,
        )

    async def activate(
        self,
        req: SimulateRequest,
        mode: DataMode = "simulated",
    ) -> SimulateResponse:
        """Apply a deterministic simulated disruption, recompute routes, and publish events."""
        preset = PRESET_SCENARIOS.get(req.scenario) if req.scenario else None
        segment_id = req.segment_id or (preset["segment_id"] if preset else None)
        if not segment_id:
            raise SegmentNotFoundError("Target segment_id could not be resolved.")

        disruption_type = req.disruption_type or (
            preset["disruption_type"] if preset else "roadblock"
        )
        severity = preset["severity"] if (preset and "severity" not in req.model_fields_set) else req.severity
        blocked = (
            req.blocked
            if req.blocked is not None
            else (preset["blocked"] if preset else False)
        )
        title = req.title or (
            preset["title"]
            if preset
            else f"Simulated {disruption_type.replace('_', ' ').title()} on {segment_id}"
        )

        # Capture unblocked baseline route options before applying disruption
        baseline_route_resp = self._routing_service.evaluate_routes(
            RouteRequest(
                origin=req.origin,
                destination=req.destination,
                preference=req.preference,
            ),
            mode=mode,
        )
        baseline_rec = next(
            (r for r in baseline_route_resp.routes if r.id == baseline_route_resp.recommended_route_id),
            None,
        )
        previous_route_id = baseline_rec.id if baseline_rec else None
        baseline_eta = baseline_rec.current_eta_min if baseline_rec else 0.0

        now = utc_now_iso()
        disruption_id = f"dis-{uuid4().hex[:10]}"

        with get_connection(self._db_path) as conn:
            row = conn.execute(
                """
                SELECT id, base_eta_min, risk_score, geometry_json
                FROM segments
                WHERE id = ?;
                """,
                (segment_id,),
            ).fetchone()

            if row is None:
                raise SegmentNotFoundError(f"Segment '{segment_id}' not found.")

            meta = json.loads(row["geometry_json"] or "{}")
            base_prob = float(row["risk_score"])
            risk_delta = SEVERITY_RISK_DELTA[severity]
            new_prob = round(min(0.95, max(0.05, base_prob + risk_delta)), 3)

            speed_factor = 0.0 if blocked else SEVERITY_SPEED_FACTOR[severity]
            base_eta = float(row["base_eta_min"])
            new_eta = round(base_eta * 5.0, 2) if blocked else round(base_eta / speed_factor, 2)

            # Explicit block override is required to mark a segment 'blocked';
            # high probability alone never produces 'blocked'.
            override_obj: Dict[str, Any] = {
                "active": True,
                "blocked": bool(blocked),
                "disruption_id": disruption_id,
                "disruption_type": disruption_type,
                "severity": severity,
                "duration_min": req.duration_min,
                "reason": title,
                "data_source": "simulated",
            }
            segment_risk = classify_segment_risk(new_prob, override=override_obj)

            reason_line = (
                f"Simulated disruption ({disruption_type}, severity={severity}, "
                f"{'BLOCKED' if blocked else 'OPEN_WITH_DELAY'}): {title}"
            )
            reasons = list(meta.get("reasons", []))
            if reason_line not in reasons:
                reasons.append(reason_line)

            hazards = list(meta.get("active_hazards", []))
            if disruption_type not in hazards:
                hazards.append(disruption_type)

            meta["override"] = override_obj
            meta["reasons"] = reasons
            meta["active_hazards"] = hazards
            meta["speed_factor"] = speed_factor
            meta["advisories"] = list(dict.fromkeys([reason_line, *meta.get("advisories", [])]))

            conn.execute(
                """
                UPDATE segments
                SET risk_score = ?,
                    risk_level = ?,
                    current_eta_min = ?,
                    status = ?,
                    geometry_json = ?,
                    updated_at = ?
                WHERE id = ?;
                """,
                (
                    new_prob,
                    segment_risk,
                    new_eta,
                    "blocked" if blocked else "disrupted",
                    json.dumps(meta),
                    now,
                    segment_id,
                ),
            )

            conn.execute(
                """
                INSERT INTO disruptions (
                    id, segment_id, disruption_type, severity, title,
                    risk_delta, speed_factor, blocked, active, data_source, started_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'simulated', ?);
                """,
                (
                    disruption_id,
                    segment_id,
                    disruption_type,
                    severity,
                    title,
                    risk_delta,
                    speed_factor,
                    1 if blocked else 0,
                    now,
                ),
            )

        # Recompute route options using existing preference logic
        updated_route_resp = self._routing_service.evaluate_routes(
            RouteRequest(
                origin=req.origin,
                destination=req.destination,
                preference=req.preference,
            ),
            mode=mode,
        )
        updated_rec = next(
            (r for r in updated_route_resp.routes if r.id == updated_route_resp.recommended_route_id),
            None,
        )
        updated_eta = updated_rec.current_eta_min if updated_rec else 0.0
        eta_delta_min = (
            round(updated_eta - baseline_eta, 1)
            if updated_rec is not None and baseline_rec is not None
            else 0.0
        )

        reroute_recommended = (
            updated_route_resp.route_status == "ok"
            and updated_rec is not None
            and baseline_rec is not None
            and (
                updated_rec.id != baseline_rec.id
                or updated_rec.segment_ids != baseline_rec.segment_ids
            )
        )

        emitted: List[EventItem] = []
        evt_disruption = await self._event_bus.publish(
            event_type="disruption_triggered",
            severity=severity,
            title=title,
            message=(
                f"Simulated {disruption_type} activated on {segment_id} "
                f"(segment_risk={segment_risk}, blocked={blocked})."
            ),
            segment_id=segment_id,
            disruption_id=disruption_id,
            data_source="simulated",
            metadata={
                "scenario": req.scenario,
                "disruption_type": disruption_type,
                "blocked": blocked,
                "segment_risk": segment_risk,
                "estimated_risk_score": new_prob,
                "route_status": updated_route_resp.route_status,
            },
        )
        emitted.append(evt_disruption)

        if updated_route_resp.route_status == "no_alternate_route_available":
            evt_route = await self._event_bus.publish(
                event_type="reroute_advisory",
                severity="critical",
                title="No Alternate Route Available",
                message=updated_route_resp.message
                or f"No alternate route available around blocked segment {segment_id}.",
                segment_id=segment_id,
                disruption_id=disruption_id,
                data_source="simulated",
                metadata={
                    "preference": req.preference,
                    "route_status": "no_alternate_route_available",
                    "alternate_available": False,
                    "recommended_route_id": None,
                },
            )
            emitted.append(evt_route)
        elif reroute_recommended or eta_delta_min != 0.0:
            evt_route = await self._event_bus.publish(
                event_type="reroute_advisory",
                severity="warning",
                title="Corridor Reroute & ETA Update",
                message=(
                    f"Recommended route '{updated_route_resp.recommended_route_id}' "
                    f"(preference={req.preference}, eta_delta_min={eta_delta_min:+.1f})."
                ),
                segment_id=segment_id,
                disruption_id=disruption_id,
                data_source="simulated",
                metadata={
                    "preference": req.preference,
                    "route_status": updated_route_resp.route_status,
                    "alternate_available": updated_route_resp.alternate_available,
                    "reroute_recommended": reroute_recommended,
                    "previous_route_id": previous_route_id,
                    "recommended_route_id": updated_route_resp.recommended_route_id,
                    "eta_delta_min": eta_delta_min,
                },
            )
            emitted.append(evt_route)

        fleet_events = await self._fleet_service.reconcile_after_disruption(
            disruption_id=disruption_id,
            segment_id=segment_id,
            mode=mode,
        )

        return SimulateResponse(
            corridor_id="NH-6",
            data_source="simulated",
            is_live=False,
            scenario=req.scenario,
            disruption_id=disruption_id,
            segment_id=segment_id,
            disruption_type=disruption_type,
            severity=severity,
            blocked=blocked,
            segment_risk=segment_risk,
            estimated_risk_score=new_prob,
            eta_delta_min=eta_delta_min,
            impacted_segments=[segment_id],
            preference=req.preference,
            route_status=updated_route_resp.route_status,
            alternate_available=updated_route_resp.alternate_available,
            message=updated_route_resp.message,
            reroute_recommended=reroute_recommended,
            previous_route_id=previous_route_id,
            recommended_route_id=updated_route_resp.recommended_route_id,
            routes=updated_route_resp.routes,
            emitted_events=emitted,
            fleet_events=fleet_events,
        )

    async def reset(self) -> SimulateResetResponse:
        """Clear all active simulated disruptions, restore baseline segment state, and publish reset event."""
        baseline_payload = load_corridor_cache_payload(self._cache_path)
        baseline_segments = baseline_payload["segments"]
        now = utc_now_iso()

        reset_rows = [
            (
                seg["current_eta_min"],
                seg.get("probability", seg.get("risk_score", 0.2)),
                seg.get("risk", seg.get("risk_level", "low")),
                seg["status"],
                json.dumps(build_segment_metadata_dict(seg, clear_override=True)),
                now,
                seg["id"],
            )
            for seg in baseline_segments
        ]

        with get_connection(self._db_path) as conn:
            cleared_count = conn.execute(
                "SELECT COUNT(*) FROM disruptions WHERE active = 1;"
            ).fetchone()[0]
            conn.execute(
                "UPDATE disruptions SET active = 0, cleared_at = ? WHERE active = 1;",
                (now,),
            )
            cur = conn.executemany(
                """
                UPDATE segments
                SET current_eta_min = ?,
                    risk_score = ?,
                    risk_level = ?,
                    status = ?,
                    geometry_json = ?,
                    updated_at = ?
                WHERE id = ?;
                """,
                reset_rows,
            )
            restored_count = cur.rowcount if cur.rowcount >= 0 else len(reset_rows)

        fleet_restored = self._fleet_service.reset_fleet()

        evt_cleared = await self._event_bus.publish(
            event_type="disruption_cleared",
            severity="info",
            title="Simulated Disruptions Reset",
            message=(
                f"Cleared {cleared_count} simulated disruption(s), restored "
                f"{restored_count} corridor segments and {fleet_restored} fleet vehicles."
            ),
            data_source="simulated",
            metadata={
                "cleared_disruptions": cleared_count,
                "segments_restored": restored_count,
                "fleet_restored": fleet_restored,
            },
        )

        return SimulateResetResponse(
            corridor_id="NH-6",
            data_source="simulated",
            is_live=False,
            cleared_disruptions=cleared_count,
            segments_restored=restored_count,
            fleet_restored=fleet_restored,
            emitted_events=[evt_cleared],
            reset_at=now,
        )
