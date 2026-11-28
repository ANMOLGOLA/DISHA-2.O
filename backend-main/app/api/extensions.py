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

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.api.deps import (
    get_corridor_service,
    get_effective_mode,
    get_fleet_service,
    get_routing_service,
    get_simulation_service,
)
from app.db.database import get_connection
from app.schemas.routing import RouteRequest
from app.schemas.simulation import SimulateRequest

router = APIRouter(tags=["extensions"])

DEFAULT_VDO_ID = os.getenv("DISHA_VDO_STREAM_ID", "d9BDbAB")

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


class AgentAskOut(BaseModel):
    answer: str
    tool_calls: List[str]
    data_freshness: str


class VoiceAskIn(BaseModel):
    prompt: str
    lang: Literal["en", "hi"] = "en"
    vehicle_id: Optional[str] = "veh-nh6-01"


class VoiceAskOut(BaseModel):
    tag: str
    reply: str
    lang: Literal["en", "hi"]
    recommended_speed_kmh: int
    reroute_active: bool
    timestamp: str


class StreamUpdateIn(BaseModel):
    vdoStreamId: str = Field(..., min_length=2, max_length=64)


@router.get("/kpis")
async def get_kpis(request: Request) -> Dict[str, Any]:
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
async def get_admin_fleet(request: Request) -> List[Dict[str, Any]]:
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
async def update_admin_stream(vehicle_id: str, payload: StreamUpdateIn, request: Request) -> Dict[str, Any]:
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
async def list_reports(request: Request) -> List[FieldReportOut]:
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
async def create_report(payload: FieldReportCreate, request: Request) -> FieldReportOut:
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
async def ask_dispatcher(payload: AgentAskIn, request: Request) -> AgentAskOut:
    mode = get_effective_mode(request)
    features = get_corridor_service(request).list_segment_features(mode=mode)
    fleet = get_fleet_service(request).list_vehicles()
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
        tools.append("fleet.list_vehicles()")
        v = fleet[0] if fleet else None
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

    return AgentAskOut(
        answer=ans,
        tool_calls=tools,
        data_freshness=f"Live backend-main ({mode} mode · {len(features)} OSM subsegments)",
    )


@router.post("/voice/ask", response_model=VoiceAskOut)
async def ask_sarathi_voice(payload: VoiceAskIn, request: Request) -> VoiceAskOut:
    mode = get_effective_mode(request)
    features = get_corridor_service(request).list_segment_features(mode=mode)
    route_res = get_routing_service(request).evaluate_routes(
        RouteRequest(origin="guwahati", destination="silchar", preference="safest"),
        mode=mode,
    )
    blocked = [f for f in features if f.properties.risk == "blocked"]
    rec_route = next((r for r in route_res.routes if r.recommended), route_res.routes[0] if route_res.routes else None)
    hi = payload.lang == "hi"
    p = payload.prompt.lower()

    if any(k in p for k in ("rain", "weather", "fog", "बारिश", "कोहरा")):
        max_seg = max(features, key=lambda f: f.properties.weather.rain_mm if f.properties.weather else 0.0)
        rain_mm = max_seg.properties.weather.rain_mm if max_seg.properties.weather else 0.0
        tag = "WEATHER & VISIBILITY"
        speed = 35 if rain_mm >= 10 else 48
        reply = (
            f"{max_seg.properties.name} के पास {rain_mm:.1f} मिमी/घंटा बारिश दर्ज हुई है। कृपया गति {speed} किमी/घंटा रखें।"
            if hi
            else f"Peak rainfall is {rain_mm:.1f} mm/h near {max_seg.properties.name}. Hold {speed} km/h with fog lamps on."
        )
    elif any(k in p for k in ("stop", "halt", "diesel", "layby", "पड़ाव", "रुकने")):
        tag = "SAFE SHELTER"
        speed = 40
        reply = (
            "नोंगपोह और उमियम हाईवे पड़ाव सुरक्षित समतल भूमि पर खुले हैं। ईंधन और प्राथमिक चिकित्सा उपलब्ध है।"
            if hi
            else "Nongpoh and Umiam highway laybys are open on stable terrain with diesel, meals, and first aid."
        )
    elif any(k in p for k in ("eta", "time", "समय", "पहुंच")):
        tag = "DISPATCH SYNC"
        eta_m = int(round(rec_route.current_eta_min)) if rec_route else 340
        hrs, mins = eta_m // 60, eta_m % 60
        speed = 42
        reply = (
            f"सिलचर पहुंचने का सुरक्षित अनुमानित समय {hrs} घंटे {mins} मिनट है।"
            if hi
            else f"Current safe ETA to Silchar is {hrs} hours {mins} minutes via {rec_route.name if rec_route else 'NH-6'}."
        )
    else:
        has_block = bool(blocked)
        tag = "REROUTE ADVISORY" if has_block else "CORRIDOR CLEAR"
        speed = 36 if has_block else 52
        if has_block and rec_route:
            reply = (
                f"{blocked[0].properties.name} अवरुद्ध है। आपको सुरक्षित मार्ग {rec_route.name} पर मोड़ा गया है।"
                if hi
                else f"Blockage active at {blocked[0].properties.name}. Switched to verified alternate {rec_route.name}."
            )
        elif has_block:
            reply = (
                f"{blocked[0].properties.name} पर सिंगल-स्पाइन अवरोध है। कृपया नजदीकी सुरक्षित पड़ाव पर रुकें।"
                if hi
                else f"Single-spine blockage at {blocked[0].properties.name} with no detour. Hold at nearest safe layby."
            )
        else:
            reply = (
                "गुवाहाटी से सिलचर तक NH-6 मार्ग खुला है। सुरक्षित गति से यात्रा जारी रखें।"
                if hi
                else "NH-6 from Guwahati to Silchar is open. Proceed at recommended hill cruise speed."
            )

    return VoiceAskOut(
        tag=tag,
        reply=reply,
        lang=payload.lang,
        recommended_speed_kmh=speed,
        reroute_active=bool(blocked),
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
async def verify_digilocker_dl(payload: DigiLockerVerifyIn) -> DigiLockerVerifyOut:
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
async def list_registered_drivers(request: Request) -> List[DriverRecordOut]:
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
async def register_driver(payload: DriverRegisterIn, request: Request) -> DriverRecordOut:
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
async def update_driver_approval(driver_id: str, payload: DriverStatusUpdateIn, request: Request) -> DriverRecordOut:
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

