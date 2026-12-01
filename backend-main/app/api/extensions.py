"""
Non-breaking DISHA frontend extension endpoints layered cleanly on top of backend-main:
- GET  /weather          : Live NH-6 stop weather aggregated from CorridorService
- GET  /kpis             : Live fleet & corridor KPIs derived from FleetService + CorridorService
- GET  /reports          : Persisted field hazard reports (SQLite)
- POST /reports          : Submit a field hazard report (persists + broadcasts on EventBus)
- POST /agent/ask        : Dispatcher AI Q&A grounded in live Corridor/Routing/Fleet state
- POST /voice/ask        : Sarathi bilingual (EN/HI) Driver Voice Co-Pilot grounded in live state
- GET  /admin/fleet      : Enriched Admin GPS + AI MDVR telemetry built directly from FleetService
- PATCH /admin/fleet/{vehicle_id}/stream : Update a vehicle's VDO.Ninja MDVR stream ID
"""

from datetime import datetime, timezone
import os
import uuid
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from app.api.deps import (
    get_corridor_service,
    get_current_user,
    get_effective_mode,
    get_fleet_service,
    get_routing_service,
    get_simulation_service,
    require_admin,
)
from app.db.database import get_connection
from app.schemas.auth import UserPublic
from app.schemas.routing import RouteRequest
from app.schemas.simulation import SimulateRequest

router = APIRouter(tags=["extensions"])

DEFAULT_VDO_ID = os.getenv("DISHA_VDO_STREAM_ID", "i6Qc95P")

# Driver & MDVR metadata layered on top of backend-main's real Portal 1 vehicle IDs
MDVR_PROFILES: Dict[str, Dict[str, Any]] = {
    "veh-nh6-01": {
        "driver": "Ramesh Bora",
        "cargo": "Cold-Chain Insulin & Vaccines",
        "cargoTemp": "4.1°C",
        "dmsStatus": "Attentive",
        "adasStatus": "Lane Locked",
        "signal": "4G · 92%",
        "mdvrChannels": 4,
        "vdoStreamId": DEFAULT_VDO_ID,
    },
    "veh-nh6-02": {
        "driver": "B. Kharkongor",
        "cargo": "PDS Rice & Essential Grains",
        "cargoTemp": "Ambient",
        "dmsStatus": "Drowsiness Watch",
        "adasStatus": "Slippery Road",
        "signal": "4G · 81%",
        "mdvrChannels": 4,
        "vdoStreamId": DEFAULT_VDO_ID,
    },
    "veh-nh6-03": {
        "driver": "Subrata Debnath",
        "cargo": "Medical Liquid Oxygen",
        "cargoTemp": "-183°C",
        "dmsStatus": "Clear",
        "adasStatus": "Lane Locked",
        "signal": "4G · 95%",
        "mdvrChannels": 4,
        "vdoStreamId": DEFAULT_VDO_ID,
    },
    "veh-nh6-04": {
        "driver": "Dipankar Das",
        "cargo": "Fresh Dairy & Emergency Kits",
        "cargoTemp": "3.6°C",
        "dmsStatus": "Attentive",
        "adasStatus": "Lane Locked",
        "signal": "4G · 88%",
        "mdvrChannels": 4,
        "vdoStreamId": DEFAULT_VDO_ID,
    },
}


def _ensure_reports_table(db_path: str) -> None:
    with get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS field_reports (
                id TEXT PRIMARY KEY,
                lat REAL NOT NULL,
                lon REAL NOT NULL,
                hazard_type TEXT NOT NULL,
                severity INTEGER NOT NULL,
                blocks_road INTEGER NOT NULL,
                confidence REAL NOT NULL,
                status TEXT NOT NULL,
                note TEXT,
                reporter TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


class FieldReportCreate(BaseModel):
    lat: float = 25.4452
    lon: float = 92.1978
    hazard_type: str = "landslide"
    severity: Literal[0, 1, 2, 3] = 2
    blocks_road: bool = False
    note: Optional[str] = None
    reporter: str = "Field Driver"
    segment_id: Optional[str] = None


class FieldReportOut(BaseModel):
    id: str
    lat: float
    lon: float
    hazard_type: str
    severity: Literal[0, 1, 2, 3]
    blocks_road: bool
    confidence: float
    status: Literal["Auto-applied", "Pending review", "Confirmed", "Rejected"]
    note: Optional[str] = None
    reporter: str
    created_at: str


class AgentAskIn(BaseModel):
    question: str
    vehicle_id: Optional[str] = None
    lang: str = "en"
    history: List[Dict[str, str]] = Field(default_factory=list)


class AgentAskOut(BaseModel):
    answer: str
    tool_calls: List[str]
    data_freshness: str


VoiceLang = Literal["en", "hi", "as", "bn", "ne"]


class VoiceHistoryItem(BaseModel):
    role: Literal["user", "model", "sarathi"] = "user"
    text: str


class VoiceAskIn(BaseModel):
    prompt: str
    lang: VoiceLang = "en"
    vehicle_id: Optional[str] = None
    history: List[VoiceHistoryItem] = Field(default_factory=list)


class VoiceActionOut(BaseModel):
    type: Literal["navigate", "plan_trip", "sos"]
    label: str
    target: str
    origin: Optional[str] = None
    destination: Optional[str] = None


class VoiceAskOut(BaseModel):
    tag: str
    reply: str
    lang: VoiceLang
    recommended_speed_kmh: int
    reroute_active: bool
    rain_mm: float = 0.0
    eta_min: int = 0
    action: Optional[VoiceActionOut] = None
    timestamp: str


class StreamUpdateIn(BaseModel):
    vdoStreamId: str = Field(..., min_length=2, max_length=64)


@router.get("/kpis")
async def get_kpis(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> Dict[str, Any]:
    fleet = get_fleet_service(request).list_vehicles()
    features = get_corridor_service(request).list_segment_features(mode=get_effective_mode(request))
    rerouted = sum(1 for v in fleet if v.reroute_status == "rerouted" or v.status == "rerouted")
    at_risk = sum(1 for v in fleet if v.reroute_status == "no_alternate_route_available" or v.status in ("blocked", "delayed"))
    blocked_km = round(sum(f.properties.distance_km for f in features if f.properties.risk == "blocked"), 1)
    total_delay = int(round(sum(v.delay_min for v in fleet)))
    return {
        "reroutes": rerouted,
        "risk_exposure_avoided_km": round(max(blocked_km * 4.5, rerouted * 18.4), 1),
        "delay_added_min": total_delay,
        "vehicles_at_risk_now": at_risk,
    }


@router.get("/weather")
async def get_corridor_weather(request: Request) -> List[Dict[str, Any]]:
    mode = get_effective_mode(request)
    corridor = get_corridor_service(request)
    places = corridor.list_places()
    features = corridor.list_segment_features(mode=mode)

    elev_map = {
        "guwahati": "55m",
        "nongpoh": "485m",
        "umiam": "1,020m",
        "sumer": "1,180m",
        "shillong": "1,525m",
        "mawryngkneng": "1,410m",
        "jowai": "1,380m",
        "ladrymbai": "1,240m",
        "lumshnong": "890m",
        "badarpur": "32m",
        "silchar": "25m",
    }

    stops: List[Dict[str, Any]] = []
    seen: set[str] = set()
    for p in places:
        if p.id in seen:
            continue
        seen.add(p.id)
        # Find representative segment touching this place
        seg = next(
            (f for f in features if f.properties.from_place_id == p.id or f.properties.to_place_id == p.id),
            features[0] if features else None,
        )
        w = seg.properties.weather if seg and seg.properties.weather else None
        risk = seg.properties.risk if seg else "low"
        status = "blocked" if risk == "blocked" else ("high" if risk in ("high", "moderate") else "low")
        rain_val = round(w.rain_mm if w else 0.0, 1)
        vis = "45 m" if rain_val >= 20 else ("180 m" if rain_val >= 8 else ("2.4 km" if rain_val > 0.5 else "8 km"))
        stops.append(
            {
                "place": p.name,
                "place_id": p.id,
                "elev": elev_map.get(p.id, "450m"),
                "temp": int(round(w.temperature_c)) if w else 24,
                "cond": w.condition if w else "Partly Cloudy",
                "rain_mm": rain_val,
                "wind_kmh": int(round(w.wind_speed_kmh)) if w else 12,
                "vis": vis,
                "status": status,
                "source": w.provider if w else "DISHA Weather Cache",
            }
        )
    return stops[:6]


@router.get("/admin/fleet")
async def get_admin_fleet(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> List[Dict[str, Any]]:
    vehicles = get_fleet_service(request).list_vehicles()
    enriched: List[Dict[str, Any]] = []
    for v in vehicles:
        prof = MDVR_PROFILES.get(
            v.vehicle_id,
            {
                "driver": "Assigned Driver",
                "cargo": v.vehicle_type.replace("_", " ").title(),
                "cargoTemp": "Nominal",
                "dmsStatus": "Attentive",
                "adasStatus": "Lane Locked",
                "signal": "4G · 86%",
                "mdvrChannels": 4,
                "vdoStreamId": DEFAULT_VDO_ID,
            },
        )
        if v.reroute_status == "no_alternate_route_available" or v.status == "blocked":
            admin_status = "Alert"
            adas = "Slippery Road"
        elif v.reroute_status == "rerouted" or v.status == "rerouted":
            admin_status = "Rerouted"
            adas = "Bypass Active"
        elif v.speed_kmh <= 1.0 or v.status in ("holding", "stopped"):
            admin_status = "Holding"
            adas = prof["adasStatus"]
        else:
            admin_status = "Moving"
            adas = prof["adasStatus"]

        enriched.append(
            {
                "id": v.vehicle_id,
                "reg": v.callsign,
                "driver": prof["driver"],
                "cargo": prof["cargo"],
                "corridor": f"{v.origin.title()} → {v.destination.title()} ({v.assigned_route_id or 'NH-6'})",
                "status": admin_status,
                "speedKmh": int(round(v.speed_kmh)),
                "lat": v.position.lat,
                "lng": v.position.lng,
                "dmsStatus": prof["dmsStatus"],
                "adasStatus": adas,
                "cargoTemp": prof["cargoTemp"],
                "signal": prof["signal"],
                "mdvrChannels": prof["mdvrChannels"],
                "vdoStreamId": prof["vdoStreamId"],
                "eta_min": round(v.eta_min, 1),
                "delay_min": round(v.delay_min, 1),
                "current_segment_id": v.current_segment_id,
            }
        )
    return enriched


@router.patch("/admin/fleet/{vehicle_id}/stream")
async def update_admin_stream(
    vehicle_id: str,
    payload: StreamUpdateIn,
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> Dict[str, Any]:
    vehicle = get_fleet_service(request).get_vehicle(vehicle_id)
    if vehicle is None:
        raise HTTPException(status_code=404, detail=f"Vehicle '{vehicle_id}' not found.")
    prof = MDVR_PROFILES.setdefault(
        vehicle_id,
        {
            "driver": "Assigned Driver",
            "cargo": vehicle.vehicle_type,
            "cargoTemp": "Nominal",
            "dmsStatus": "Attentive",
            "adasStatus": "Lane Locked",
            "signal": "4G · 88%",
            "mdvrChannels": 4,
        },
    )
    prof["vdoStreamId"] = payload.vdoStreamId
    return {"vehicle_id": vehicle_id, "vdoStreamId": payload.vdoStreamId}


@router.get("/reports", response_model=List[FieldReportOut])
async def list_reports(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> List[FieldReportOut]:
    db_path = request.app.state.settings.db_path
    _ensure_reports_table(db_path)
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM field_reports ORDER BY created_at DESC LIMIT 50").fetchall()
    return [
        FieldReportOut(
            id=r["id"],
            lat=r["lat"],
            lon=r["lon"],
            hazard_type=r["hazard_type"],
            severity=r["severity"],
            blocks_road=bool(r["blocks_road"]),
            confidence=r["confidence"],
            status=r["status"],
            note=r["note"],
            reporter=r["reporter"],
            created_at=r["created_at"],
        )
        for r in rows
    ]


@router.post("/reports", response_model=FieldReportOut)
async def create_report(
    payload: FieldReportCreate,
    request: Request,
    _: UserPublic = Depends(get_current_user),
) -> FieldReportOut:
    db_path = request.app.state.settings.db_path
    _ensure_reports_table(db_path)
    now = datetime.now(timezone.utc).isoformat()
    rep_id = f"rep-{uuid.uuid4().hex[:6]}"
    auto_apply = payload.blocks_road or payload.severity >= 2
    report = FieldReportOut(
        id=rep_id,
        lat=payload.lat,
        lon=payload.lon,
        hazard_type=payload.hazard_type,
        severity=payload.severity,
        blocks_road=payload.blocks_road,
        confidence=0.92 if auto_apply else 0.78,
        status="Auto-applied" if auto_apply else "Pending review",
        note=payload.note,
        reporter=payload.reporter,
        created_at=now,
    )
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO field_reports
            (id, lat, lon, hazard_type, severity, blocks_road, confidence, status, note, reporter, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report.id,
                report.lat,
                report.lon,
                report.hazard_type,
                report.severity,
                int(report.blocks_road),
                report.confidence,
                report.status,
                report.note,
                report.reporter,
                report.created_at,
            ),
        )
        conn.commit()

    # If the field report indicates a roadblock, activate live detour simulation on NH-6
    if payload.blocks_road:
        sim_req = SimulateRequest(
            scenario="detour_demo" if not payload.segment_id else None,
            segment_id=payload.segment_id,
            disruption_type=payload.hazard_type,
            severity="critical",
            blocked=True,
            title=f"Field Report: {payload.hazard_type.replace('_', ' ').title()}",
        )
        await get_simulation_service(request).activate(sim_req, mode=get_effective_mode(request))
    else:
        await request.app.state.event_bus.publish(
            event_type="system",
            severity="warning" if payload.severity >= 2 else "info",
            title=f"Field Report: {payload.hazard_type.replace('_', ' ').title()}",
            message=payload.note or f"Driver hazard logged at {payload.lat:.4f}°N, {payload.lon:.4f}°E.",
            data_source=get_effective_mode(request),
            metadata={"report_id": report.id, "hazard_type": payload.hazard_type},
        )
    return report


@router.post("/agent/ask", response_model=AgentAskOut)
async def ask_dispatcher(
    payload: AgentAskIn,
    request: Request,
    current_user: UserPublic = Depends(get_current_user),
) -> AgentAskOut:
    if (
        current_user.role == "driver"
        and payload.vehicle_id
        and payload.vehicle_id != current_user.assigned_vehicle_id
    ):
        raise HTTPException(
            status_code=403,
            detail="Drivers can only query their assigned vehicle.",
        )

    mode = get_effective_mode(request)
    features = get_corridor_service(request).list_segment_features(mode=mode)
    fleet_service = get_fleet_service(request)
    route_res = get_routing_service(request).evaluate_routes(
        RouteRequest(origin="guwahati", destination="silchar", preference="balanced"),
        mode=mode,
    )

    blocked = [f for f in features if f.properties.risk == "blocked"]
    high = [f for f in features if f.properties.risk == "high"]
    rec_route = next((r for r in route_res.routes if r.recommended), route_res.routes[0] if route_res.routes else None)
    q = payload.question.lower()
    tools = ["corridor.list_segments()", "routing.evaluate_routes(guwahati→silchar)"]

    if any(k in q for k in ("truck", "fleet", "medicine", "insulin", "vehicle", "silchar", "eta")):
        if current_user.role == "driver":
            tools.append("driver.get_assigned_vehicle()")
            v = (
                fleet_service.get_vehicle(current_user.assigned_vehicle_id)
                if current_user.assigned_vehicle_id
                else None
            )
            if v is None:
                ans = "No vehicle is currently assigned to your driver account."
            elif blocked:
                ans = (
                    f"Your assigned vehicle {v.callsign} ({v.status}) is on {v.assigned_route_id or 'safe alternate'} "
                    f"with ETA {round(v.eta_min)} min (+{round(v.delay_min)} min delay)."
                )
            else:
                ans = (
                    f"Your assigned vehicle {v.callsign} is on {v.assigned_route_id or 'NH-6'} "
                    f"with ETA {round(v.eta_min)} min."
                )
        else:
            tools.append("fleet.list_vehicles()")
            fleet = fleet_service.list_vehicles()
            v = (
                fleet_service.get_vehicle(payload.vehicle_id)
                if payload.vehicle_id
                else (fleet[0] if fleet else None)
            )
            if v and blocked:
                ans = (
                    f"Vehicle {v.callsign} ({v.status}) is assigned to {v.assigned_route_id or 'safe alternate'} "
                    f"with ETA {round(v.eta_min)} min (+{round(v.delay_min)} min delay), bypassing {len(blocked)} blocked NH-6 subsegment(s)."
                )
            elif v:
                ans = (
                    f"All {len(fleet)} NH-6 fleet vehicles are operating normally. {v.callsign} is on "
                    f"{v.assigned_route_id} with ETA {round(v.eta_min)} min."
                )
            else:
                ans = "No fleet vehicles currently active."
    elif any(k in q for k in ("rain", "weather", "fog", "storm")):
        tools.append("corridor.weather_summary()")
        max_rain_seg = max(features, key=lambda f: f.properties.weather.rain_mm if f.properties.weather else 0.0)
        rain_mm = max_rain_seg.properties.weather.rain_mm if max_rain_seg.properties.weather else 0.0
        ans = (
            f"Peak NH-6 precipitation is {rain_mm:.1f} mm/h near {max_rain_seg.properties.name}. "
            f"{len(high)} subsegments are currently rated High risk."
        )
    else:
        if blocked and rec_route:
            ans = (
                f"{len(blocked)} NH-6 subsegment(s) blocked ({blocked[0].properties.name}). "
                f"Recommended route: {rec_route.name} ({rec_route.total_distance_km:.1f} km, {round(rec_route.current_eta_min)} min ETA)."
            )
        elif blocked and not route_res.alternate_available:
            ans = (
                f"Critical single-spine blockage at {blocked[0].properties.name}. "
                "No verified alternate route exists — holding affected vehicles at safe laybys."
            )
        elif rec_route:
            ans = (
                f"NH-6 corridor is open ({len(features)} subsegments monitored, {len(high)} High risk). "
                f"Recommended corridor: {rec_route.name} ({round(rec_route.current_eta_min)} min ETA)."
            )
        else:
            ans = "Corridor telemetry synced with DISHA NH-6 backend."

    from app.api.gemini_sarathi import ask_gemini_sarathi

    max_rain_seg = max(features, key=lambda f: f.properties.weather.rain_mm if f.properties.weather else 0.0)
    peak_rain = round(max_rain_seg.properties.weather.rain_mm if max_rain_seg.properties.weather else 0.0, 1)
    if current_user.role == "driver":
        assigned_veh = (
            fleet_service.get_vehicle(current_user.assigned_vehicle_id)
            if current_user.assigned_vehicle_id
            else None
        )
        visible_fleet = [assigned_veh] if assigned_veh is not None else []
    else:
        visible_fleet = fleet_service.list_vehicles()
    fleet_summary = "; ".join(
        f"{v.callsign} ({v.status}, ETA {round(v.eta_min)}m, route {v.assigned_route_id or 'NH-6'})"
        for v in visible_fleet[:4]
    ) or ("No vehicle assigned" if current_user.role == "driver" else "No active vehicles")
    blocked_summary = (
        ", ".join(f.properties.name for f in blocked[:3])
        if blocked
        else "None (all 220 NH-6 subsegments open)"
    )
    telemetry_context = (
        f"- Mode: {mode}\n"
        f"- Active Fleet: {fleet_summary}\n"
        f"- Blocked subsegments: {blocked_summary}\n"
        f"- High-risk subsegments count: {len(high)} of {len(features)}\n"
        f"- Peak rainfall: {peak_rain} mm/h near {max_rain_seg.properties.name}\n"
        f"- Recommended corridor: {rec_route.name if rec_route else 'NH-6'} "
        f"({rec_route.total_distance_km:.1f} km, ETA {round(rec_route.current_eta_min)} min)"
        if rec_route
        else f"- Mode: {mode}\n- Blocked: {blocked_summary}\n- Peak rain: {peak_rain} mm/h"
    )
    ai_answer = await ask_gemini_sarathi(
        prompt=payload.question,
        lang=payload.lang if payload.lang in ("en", "hi", "as", "bn", "ne") else "en",
        history=payload.history,
        telemetry_context=telemetry_context,
    )
    if ai_answer:
        tools.append("gemini-2.5-flash.reason()")
        ans = ai_answer
        freshness = f"Gemini 2.5 Flash · Live NH-6 ({mode} · {len(features)} subsegments)"
    else:
        freshness = f"Live backend-main ({mode} mode · {len(features)} OSM subsegments)"

    return AgentAskOut(
        answer=ans,
        tool_calls=tools,
        data_freshness=freshness,
    )


_PLACE_ALIASES: Dict[str, List[str]] = {
    "guwahati": ["guwahati", "गुवाहाटी", "গুৱাহাটী", "গুয়াহাটি"],
    "nongpoh": ["nongpoh", "नोंगपोह", "নংপো"],
    "umiam": ["umiam", "उमियम", "উমিয়াম"],
    "shillong": ["shillong", "शिलॉन्ग", "शिलङ", "শ্বিলং", "শিলং"],
    "jowai": ["jowai", "जोवाई", "জোৱাই", "জোয়াই"],
    "lumshnong": ["lumshnong", "लुमशनोंग", "লুমশনং"],
    "badarpur": ["badarpur", "बदरपुर", "বদৰপুৰ", "বদরপুর"],
    "silchar": ["silchar", "सिलचर", "শিলচৰ", "শিলচর"],
}


def _extract_route_places(prompt_lower: str) -> tuple[str, str, bool]:
    found: List[tuple[int, str]] = []
    for place_id, aliases in _PLACE_ALIASES.items():
        for alias in aliases:
            idx = prompt_lower.find(alias)
            if idx != -1:
                found.append((idx, place_id))
                break
    found.sort(key=lambda x: x[0])
    if len(found) >= 2:
        return found[0][1], found[1][1], True
    if len(found) == 1:
        dest = found[0][1]
        origin = "guwahati" if dest != "guwahati" else "silchar"
        return origin, dest, True
    return "guwahati", "silchar", False


@router.post("/voice/ask", response_model=VoiceAskOut)
async def ask_sarathi_voice(
    payload: VoiceAskIn,
    request: Request,
    current_user: UserPublic = Depends(get_current_user),
) -> VoiceAskOut:
    if (
        current_user.role == "driver"
        and payload.vehicle_id
        and payload.vehicle_id != current_user.assigned_vehicle_id
    ):
        raise HTTPException(
            status_code=403,
            detail="Drivers can only query their assigned vehicle.",
        )
    mode = get_effective_mode(request)
    features = get_corridor_service(request).list_segment_features(mode=mode)
    origin, destination, mentioned_place = _extract_route_places(payload.prompt.lower())
    route_res = get_routing_service(request).evaluate_routes(
        RouteRequest(origin=origin, destination=destination, preference="safest"),
        mode=mode,
    )
    blocked = [f for f in features if f.properties.risk == "blocked"]
    rec_route = next((r for r in route_res.routes if r.recommended), route_res.routes[0] if route_res.routes else None)
    max_seg = max(features, key=lambda f: f.properties.weather.rain_mm if f.properties.weather else 0.0)
    rain_mm = round(max_seg.properties.weather.rain_mm if max_seg.properties.weather else 0.0, 1)
    eta_m = int(round(rec_route.current_eta_min)) if rec_route else 340
    hrs, mins = eta_m // 60, eta_m % 60
    dist_km = round(rec_route.total_distance_km, 1) if rec_route else 305.0
    route_name = rec_route.name if rec_route else "NH-6 Corridor"

    lang = payload.lang
    p = payload.prompt.lower()
    action: Optional[VoiceActionOut] = None

    if any(k in p for k in ("sos", "emergency", "112", "1033", "police", "ambulance", "help", "इमरजेंसी", "मदद", "জৰুৰী", "জরুরি", "आपत")):
        tag = "EMERGENCY SOS"
        speed = 0
        replies = {
            "en": "Emergency alert ready. Dial 112 for National Emergency or 1033 for NHAI Highway Patrol. Tap the SOS button below to call immediately.",
            "hi": "इमरजेंसी सहायता तैयार है। तुरंत 112 या हाईवे हेल्पलाइन 1033 पर कॉल करें। नीचे SOS बटन दबाएं।",
            "as": "জৰুৰীকালীন সহায় সাজু আছে। তৎক্ষণাত ১১২ বা হাইৱে সহায় ১০৩৩ ত কল কৰক। তলৰ SOS বুটাম টিপক।",
            "bn": "জরুরি সাহায্য প্রস্তুত। এখনই ১১২ বা হাইওয়ে হেল্পলাইন ১০৩৩-এ কল করুন। নিচের SOS বাটনে ট্যাপ করুন।",
            "ne": "आपतकालीन मद्दत तयार छ। तुरुन्त ११२ वा हाईवे मद्दत १०३३ मा कल गर्नुहोस्। तलको SOS बटन थिच्नुहोस्।",
        }
        action = VoiceActionOut(type="sos", label="Call 112 Emergency", target="tel:112")
    elif any(k in p for k in ("report", "landslide", "debris", "pothole", "tree", "accident", "भूस्खलन", "रिपोर्ट", "खतरा", "পহিৰো", "ধস", "पहिरो")):
        tag = "FIELD REPORT"
        speed = 30
        replies = {
            "en": "Opening Field Hazard Report. You can log landslide, waterlogging, or blockage with GPS in 10 seconds to warn drivers behind you.",
            "hi": "सड़क खतरा रिपोर्ट खोल रहा हूँ। 10 सेकंड में GPS के साथ भूस्खलन या जाम दर्ज करें ताकि पीछे के ड्राइवर सतर्क हो सकें।",
            "as": "পথৰ বিপদ ৰিপোৰ্ট খুলি আছোঁ। ১০ ছেকেণ্ডত GPS সহ ভূমিস্খলন বা অৱৰোধ নথিভুক্ত কৰক।",
            "bn": "রাস্তার বিপদ রিপোর্ট খুলছি। ১০ সেকেন্ডে GPS সহ ধস বা অবরোধ জানিয়ে পিছনের ড্রাইভারদের সতর্ক করুন।",
            "ne": "सडक खतरा रिपोर्ट खोल्दैछु। १० सेकेन्डमा GPS सहित पहिरो वा अवरोध पठाउनुहोस्।",
        }
        action = VoiceActionOut(type="navigate", label="Open Hazard Report", target="/report")
    elif any(k in p for k in ("rain", "weather", "fog", "mist", "storm", "बारिश", "मौसम", "कोहरा", "বৰষুণ", "কুঁৱলী", "বৃষ্টি", "কুয়াশা", "वर्षा", "कुहिरो")):
        tag = "LIVE WEATHER"
        speed = 35 if rain_mm >= 10 else 45
        seg_name = max_seg.properties.name
        replies = {
            "en": f"Live telemetry shows peak rainfall of {rain_mm} mm/h near {seg_name}. Switch on fog lamps and hold {speed} km/h on hill curves.",
            "hi": f"लाइव मौसम के अनुसार {seg_name} के पास {rain_mm} मिमी/घंटा बारिश है। फॉग लाइट जलाएं और गति {speed} किमी/घंटा रखें।",
            "as": f"লাইভ বতৰ অনুসৰি {seg_name} ৰ ওচৰত {rain_mm} মিমি/ঘণ্টা বৰষুণ হৈছে। ফগ লাইট জ্বলাওক আৰু গতি {speed} কিমি/ঘণ্টা ৰাখক।",
            "bn": f"লাইভ আবহাওয়ায় {seg_name}-এর কাছে {rain_mm} মিমি/ঘণ্টা বৃষ্টি চলছে। ফগ লাইট জ্বালান এবং গতি {speed} কিমি/ঘণ্টা রাখুন।",
            "ne": f"लाइभ मौसम अनुसार {seg_name} नजिक {rain_mm} मिमी/घण्टा वर्षा छ। फग लाइट बाल्नुहोस् र गति {speed} किमी/घण्टा राख्नुहोस्।",
        }
    elif any(k in p for k in ("stop", "halt", "diesel", "fuel", "petrol", "dhaba", "food", "layby", "rest", "पड़ाव", "रुकने", "पेट्रोल", "ढाबा", "ধাবা", "পেট্ৰল", "পেট্রল", "विश्राम")):
        tag = "SAFE LAYBY"
        speed = 40
        replies = {
            "en": "Nongpoh Highway Layby (11 km ahead) and Umiam Junction are open on stable flat terrain with diesel, hot meals, and first aid.",
            "hi": "नोंगपोह हाईवे पड़ाव (11 किमी आगे) और उमियम जंक्शन सुरक्षित समतल जगह पर खुले हैं। डीज़ल, खाना और प्राथमिक चिकित्सा उपलब्ध है।",
            "as": "নংপো হাইৱে বিৰতি স্থল (১১ কিমি আগত) আৰু উমিয়াম নিৰাপদ সমতল ঠাইত খোলা আছে। ডিজেল, আহাৰ আৰু চিকিৎসা উপলব্ধ।",
            "bn": "নংপো হাইওয়ে বিশ্রামস্থল (১১ কিমি সামনে) এবং উমিয়াম নিরাপদ সমতল জায়গায় খোলা আছে। ডিজেল, খাবার ও প্রাথমিক চিকিৎসা আছে।",
            "ne": "नोंगपोह विश्रामस्थल (११ किमी अगाडि) र उमियम सुरक्षित समतल ठाउँमा खुला छन्। डिजेल, खाना र प्राथमिक उपचार उपलब्ध छ।",
        }
    elif mentioned_place or any(k in p for k in ("plan", "trip", "route", "map", "console", "eta", "time", "speed", "यात्रा", "रूट", "नक्शा", "समय", "মেপ", "ম্যাপ", "नक्सा")):
        tag = "LIVE ROUTE READY"
        speed = 36 if blocked else (38 if rain_mm >= 8 else 48)
        o_cap, d_cap = origin.title(), destination.title()
        replies = {
            "en": f"Safest route from {o_cap} to {d_cap}: {route_name} ({dist_km} km, ETA {hrs}h {mins}m). Peak rain is {rain_mm} mm/h — hold {speed} km/h. Tap below to open on Live Map.",
            "hi": f"{o_cap} से {d_cap} के लिए सबसे सुरक्षित रास्ता {route_name} है ({dist_km} किमी, समय {hrs} घंटे {mins} मिनट)। सुरक्षित गति {speed} किमी/घंटा रखें। नीचे लाइव नक्शा खोलें।",
            "as": f"{o_cap} ৰ পৰা {d_cap} লৈ আটাইতকৈ নিৰাপদ পথ {route_name} ({dist_km} কিমি, সময় {hrs} ঘণ্টা {mins} মিনিট)। গতি {speed} কিমি/ঘণ্টা ৰাখক। তলত লাইভ মেপ খোলক।",
            "bn": f"{o_cap} থেকে {d_cap}-এর সবচেয়ে নিরাপদ রুট {route_name} ({dist_km} কিমি, সময় {hrs} ঘণ্টা {mins} মিনিট)। গতি {speed} কিমি/ঘণ্টা রাখুন। নিচে লাইভ ম্যাপ খুলুন।",
            "ne": f"{o_cap} देखि {d_cap} सम्मको सबैभन्दा सुरक्षित मार्ग {route_name} हो ({dist_km} किमी, समय {hrs} घण्टा {mins} मिनेट)। गति {speed} किमी/घण्टा राख्नुहोस्। तल लाइभ नक्सा खोल्नुहोस्।",
        }
        action = VoiceActionOut(
            type="plan_trip",
            label=f"Open Map: {o_cap} → {d_cap}",
            target=f"/console?origin={origin}&destination={destination}&mode=safest&trip=1",
            origin=origin,
            destination=destination,
        )
    else:
        has_block = bool(blocked)
        tag = "REROUTE ACTIVE" if has_block else "CORRIDOR LIVE"
        speed = 36 if has_block else (40 if rain_mm >= 8 else 50)
        if has_block:
            blk_name = blocked[0].properties.name
            replies = {
                "en": f"Alert: {blk_name} is currently blocked. DISHA routed you onto {route_name} ({hrs}h {mins}m ETA). Hold {speed} km/h.",
                "hi": f"चेतावनी: {blk_name} अभी बंद है। दिशा ने आपको सुरक्षित मार्ग {route_name} ({hrs} घंटे {mins} मिनट) पर मोड़ दिया है। गति {speed} किमी/घंटा रखें।",
                "as": f"সতৰ্কবাণী: {blk_name} বৰ্তমান বন্ধ আছে। দিশাই আপোনাক নিৰাপদ পথ {route_name} লৈ সলনি কৰিছে। গতি {speed} কিমি/ঘণ্টা ৰাখক।",
                "bn": f"সতর্কতা: {blk_name} এখন বন্ধ। দিশা আপনাকে নিরাপদ রুট {route_name}-এ ঘুরিয়ে দিয়েছে। গতি {speed} কিমি/ঘণ্টা রাখুন।",
                "ne": f"चेतावनी: {blk_name} अहिले बन्द छ। दिशाले तपाईंलाई सुरक्षित मार्ग {route_name} मा सारेको छ। गति {speed} किमी/घण्टा राख्नुहोस्।",
            }
        else:
            replies = {
                "en": f"NH-6 corridor is open. Recommended route: {route_name} ({dist_km} km, {hrs}h {mins}m ETA). Peak rain {rain_mm} mm/h — safe speed {speed} km/h.",
                "hi": f"गुवाहाटी से सिलचर NH-6 खुला है। सुरक्षित मार्ग {route_name} ({hrs} घंटे {mins} मिनट) है। बारिश {rain_mm} मिमी/घंटा — गति {speed} किमी/घंटा रखें।",
                "as": f"গুৱাহাটীৰ পৰা শিলচৰ NH-6 খোলা আছে। নিৰাপদ পথ {route_name} ({hrs} ঘণ্টা {mins} মিনিট)। গতি {speed} কিমি/ঘণ্টা ৰাখক।",
                "bn": f"গুয়াহাটি থেকে শিলচর NH-6 খোলা আছে। নিরাপদ রুট {route_name} ({hrs} ঘণ্টা {mins} মিনিট)। গতি {speed} কিমি/ঘণ্টা রাখুন।",
                "ne": f"गुवाहाटी देखि सिलचर NH-6 खुला छ। सुरक्षित मार्ग {route_name} ({hrs} घण्टा {mins} मिनेट)। गति {speed} किमी/घण्टा राख्नुहोस्।",
            }
        action = VoiceActionOut(
            type="navigate",
            label="View Live NH-6 Map",
            target="/console",
        )

    from app.api.gemini_sarathi import ask_gemini_sarathi

    blocked_summary = (
        ", ".join(f.properties.name for f in blocked[:3])
        if blocked
        else "None (all 220 NH-6 subsegments open)"
    )
    telemetry_context = (
        f"- Mode: {mode}\n"
        f"- Route evaluated: {origin.title()} -> {destination.title()} via {route_name} ({dist_km} km, ETA {hrs}h {mins}m)\n"
        f"- Blocked subsegments: {blocked_summary}\n"
        f"- Peak rainfall: {rain_mm} mm/h near {max_seg.properties.name}\n"
        f"- Recommended safe hill speed: {speed} km/h\n"
        f"- Safe laybys: Nongpoh Highway Layby (diesel, meals, first aid), Umiam Junction\n"
        f"- Emergency helplines: 112 (Emergency), 1033 (NHAI Highway Patrol)"
    )
    ai_reply = await ask_gemini_sarathi(
        prompt=payload.prompt,
        lang=lang,
        history=[{"role": h.role, "text": h.text} for h in payload.history],
        telemetry_context=telemetry_context,
    )
    final_reply = ai_reply if ai_reply else replies.get(lang, replies["en"])
    final_tag = f"{tag} · GEMINI AI" if ai_reply else tag

    return VoiceAskOut(
        tag=final_tag,
        reply=final_reply,
        lang=lang,
        recommended_speed_kmh=speed,
        reroute_active=bool(blocked),
        rain_mm=rain_mm,
        eta_min=eta_m,
        action=action,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


# ---------------------------------------------------------------------------
# Driver Self-Registration + DigiLocker KYC Verification (SQLite-persisted)
# ---------------------------------------------------------------------------

def _ensure_drivers_table(db_path: str) -> None:
    with get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS driver_registrations (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                truck_number TEXT NOT NULL,
                license_number TEXT NOT NULL,
                license_photo TEXT,
                company_name TEXT NOT NULL,
                digilocker_status TEXT NOT NULL,
                digilocker_ref_id TEXT,
                digilocker_rto TEXT,
                admin_approval TEXT NOT NULL,
                vdo_stream_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        count = conn.execute("SELECT COUNT(*) FROM driver_registrations").fetchone()[0]
        if count == 0:
            now = datetime.now(timezone.utc).isoformat()
            seed_rows = [
                (
                    "drv-nh6-01",
                    "Ramesh Bora",
                    "+91 98640 44102",
                    "AS-01-TR-4401",
                    "AS01-20190048211",
                    None,
                    "North-East ColdChain Logistics",
                    "verified",
                    "DIGI-DL-AS01-98412",
                    "Kamrup Metro RTO (Guwahati)",
                    "approved",
                    DEFAULT_VDO_ID,
                    now,
                ),
                (
                    "drv-nh6-02",
                    "B. Kharkongor",
                    "+91 94361 88219",
                    "AS-01-LC-2108",
                    "ML05-20200019482",
                    None,
                    "Meghalaya Hills Freight Co.",
                    "verified",
                    "DIGI-DL-ML05-77219",
                    "East Khasi Hills DTO (Shillong)",
                    "approved",
                    DEFAULT_VDO_ID,
                    now,
                ),
                (
                    "drv-nh6-03",
                    "Subrata Debnath",
                    "+91 98621 55304",
                    "ML-05-HV-8812",
                    "TR01-20180071204",
                    None,
                    "Barak Valley Cryo Transports",
                    "verified",
                    "DIGI-DL-TR01-66402",
                    "West Tripura DTO (Agartala)",
                    "approved",
                    DEFAULT_VDO_ID,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO driver_registrations
                (id, full_name, phone, truck_number, license_number, license_photo, company_name,
                 digilocker_status, digilocker_ref_id, digilocker_rto, admin_approval, vdo_stream_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_rows,
            )
        conn.commit()


class DigiLockerVerifyIn(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    license_number: str = Field(..., min_length=6, max_length=32)
    otp: str = Field(default="123456", min_length=4, max_length=8)


class DigiLockerVerifyOut(BaseModel):
    verified: bool
    provider: str
    digilocker_ref_id: str
    license_number: str
    holder_name: str
    issuing_rto: str
    vehicle_class: str
    valid_upto: str
    verified_at: str


class DriverRegisterIn(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=8, max_length=24)
    truck_number: str = Field(..., min_length=4, max_length=24)
    license_number: str = Field(..., min_length=6, max_length=32)
    license_photo: Optional[str] = None
    company_name: str = Field(default="North-East Logistics", min_length=2, max_length=120)
    digilocker_verified: bool = False
    digilocker_ref_id: Optional[str] = None
    digilocker_rto: Optional[str] = None


class DriverRecordOut(BaseModel):
    id: str
    full_name: str
    phone: str
    truck_number: str
    license_number: str
    license_photo: Optional[str] = None
    company_name: str
    digilocker_status: Literal["verified", "pending"]
    digilocker_ref_id: Optional[str] = None
    digilocker_rto: Optional[str] = None
    admin_approval: Literal["pending", "approved", "flagged"]
    vdo_stream_id: str
    created_at: str


class DriverStatusUpdateIn(BaseModel):
    admin_approval: Literal["pending", "approved", "flagged"]


def _infer_rto(dl_number: str) -> str:
    prefix = dl_number.strip().upper()[:2]
    rto_map = {
        "AS": "Kamrup Metro RTO (Assam)",
        "ML": "East Khasi Hills DTO (Meghalaya)",
        "TR": "West Tripura DTO (Agartala)",
        "MZ": "Aizawl DTO (Mizoram)",
        "MN": "Imphal West DTO (Manipur)",
        "NL": "Kohima RTO (Nagaland)",
        "AR": "Itanagar DTO (Arunachal Pradesh)",
        "SK": "Gangtok RTO (Sikkim)",
    }
    return rto_map.get(prefix, "MoRTH Parivahan National Registry")


@router.post("/drivers/digilocker/verify", response_model=DigiLockerVerifyOut)
async def verify_digilocker_dl(
    payload: DigiLockerVerifyIn,
    _: UserPublic = Depends(get_current_user),
) -> DigiLockerVerifyOut:
    """Sandbox DigiLocker Driving License KYC verification handshake."""
    clean_dl = payload.license_number.strip().upper()
    if len(clean_dl) < 6:
        raise HTTPException(status_code=422, detail="Enter a valid Indian Driving License number (e.g. AS01-20210048291).")
    if not payload.otp.strip().isdigit():
        raise HTTPException(status_code=422, detail="OTP must be numeric.")

    prefix = clean_dl[:4].replace("-", "") or "IN00"
    ref_id = f"DIGI-DL-{prefix}-{uuid.uuid4().hex[:5].upper()}"
    return DigiLockerVerifyOut(
        verified=True,
        provider="DigiLocker · MoRTH Sarathi Parivahan (Sandbox Verified)",
        digilocker_ref_id=ref_id,
        license_number=clean_dl,
        holder_name=payload.full_name.strip(),
        issuing_rto=_infer_rto(clean_dl),
        vehicle_class="HMV / TRANS (Heavy Transport Vehicle)",
        valid_upto="2034-08-31",
        verified_at=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/drivers", response_model=List[DriverRecordOut])
async def list_registered_drivers(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> List[DriverRecordOut]:
    db_path = request.app.state.settings.db_path
    _ensure_drivers_table(db_path)
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM driver_registrations ORDER BY created_at DESC LIMIT 100").fetchall()
    return [
        DriverRecordOut(
            id=r["id"],
            full_name=r["full_name"],
            phone=r["phone"],
            truck_number=r["truck_number"],
            license_number=r["license_number"],
            license_photo=r["license_photo"],
            company_name=r["company_name"],
            digilocker_status=r["digilocker_status"],
            digilocker_ref_id=r["digilocker_ref_id"],
            digilocker_rto=r["digilocker_rto"],
            admin_approval=r["admin_approval"],
            vdo_stream_id=r["vdo_stream_id"],
            created_at=r["created_at"],
        )
        for r in rows
    ]


@router.post("/drivers/register", response_model=DriverRecordOut)
async def register_driver(
    payload: DriverRegisterIn,
    request: Request,
    _: UserPublic = Depends(get_current_user),
) -> DriverRecordOut:
    db_path = request.app.state.settings.db_path
    _ensure_drivers_table(db_path)
    now = datetime.now(timezone.utc).isoformat()
    drv_id = f"drv-{uuid.uuid4().hex[:6]}"
    clean_truck = payload.truck_number.strip().upper()
    clean_dl = payload.license_number.strip().upper()
    dl_status: Literal["verified", "pending"] = "verified" if payload.digilocker_verified else "pending"
    approval: Literal["pending", "approved", "flagged"] = "approved" if payload.digilocker_verified else "pending"

    record = DriverRecordOut(
        id=drv_id,
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip(),
        truck_number=clean_truck,
        license_number=clean_dl,
        license_photo=payload.license_photo,
        company_name=payload.company_name.strip(),
        digilocker_status=dl_status,
        digilocker_ref_id=payload.digilocker_ref_id,
        digilocker_rto=payload.digilocker_rto or _infer_rto(clean_dl),
        admin_approval=approval,
        vdo_stream_id=DEFAULT_VDO_ID,
        created_at=now,
    )

    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO driver_registrations
            (id, full_name, phone, truck_number, license_number, license_photo, company_name,
             digilocker_status, digilocker_ref_id, digilocker_rto, admin_approval, vdo_stream_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record.id,
                record.full_name,
                record.phone,
                record.truck_number,
                record.license_number,
                record.license_photo,
                record.company_name,
                record.digilocker_status,
                record.digilocker_ref_id,
                record.digilocker_rto,
                record.admin_approval,
                record.vdo_stream_id,
                record.created_at,
            ),
        )
        conn.commit()

    await request.app.state.event_bus.publish(
        event_type="system",
        severity="info",
        title=f"New Driver Registered: {record.full_name}",
        message=f"Truck {record.truck_number} ({record.company_name}) · DigiLocker {record.digilocker_status.upper()}",
        data_source=get_effective_mode(request),
        metadata={"driver_id": record.id, "truck_number": record.truck_number},
    )
    return record


@router.patch("/drivers/{driver_id}/status", response_model=DriverRecordOut)
async def update_driver_approval(
    driver_id: str,
    payload: DriverStatusUpdateIn,
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> DriverRecordOut:
    db_path = request.app.state.settings.db_path
    _ensure_drivers_table(db_path)
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT * FROM driver_registrations WHERE id = ?", (driver_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail=f"Driver '{driver_id}' not found.")
        conn.execute(
            "UPDATE driver_registrations SET admin_approval = ? WHERE id = ?",
            (payload.admin_approval, driver_id),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM driver_registrations WHERE id = ?", (driver_id,)).fetchone()

    return DriverRecordOut(
        id=updated["id"],
        full_name=updated["full_name"],
        phone=updated["phone"],
        truck_number=updated["truck_number"],
        license_number=updated["license_number"],
        license_photo=updated["license_photo"],
        company_name=updated["company_name"],
        digilocker_status=updated["digilocker_status"],
        digilocker_ref_id=updated["digilocker_ref_id"],
        digilocker_rto=updated["digilocker_rto"],
        admin_approval=updated["admin_approval"],
        vdo_stream_id=updated["vdo_stream_id"],
        created_at=updated["created_at"],
    )

