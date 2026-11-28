"""
Stateful Telemetry, SQLite Persistence, Live Open-Meteo NER Weather, and Fleet GPS Store.
"""

import os
import sqlite3
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import httpx

from .ml_engine import SEGMENT_PHYSICS, compute_routes, score_segment
from .schemas import (
    AdminTruck,
    AppEvent,
    FieldReport,
    FieldReportCreate,
    KPIs,
    ModelMeta,
    Place,
    RouteMode,
    RouteResponse,
    Segment,
    SimulateEventType,
    SimulateResponse,
    Vehicle,
    WeatherStop,
)

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "disha.db"
DEFAULT_VDO_ID = os.getenv("VDO_NINJA_STREAM_ID", "d9BDbAB")


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _now_label() -> str:
    return "Just now"


class DishaStore:
    def __init__(self) -> None:
        self.places: list[Place] = [
            Place(id="gau", name="Guwahati Terminal", code="GAU", lat=26.1445, lon=91.7362, elevation_m=55),
            Place(id="shl", name="Shillong Central Hub", code="SHL", lat=25.5788, lon=91.8933, elevation_m=1525),
            Place(id="jow", name="Jowai Junction", code="JOW", lat=25.4452, lon=92.1978, elevation_m=1380),
            Place(id="sil", name="Silchar Valley Depot", code="SIL", lat=24.8333, lon=92.7789, elevation_m=25),
        ]

        self.segments: list[Segment] = self._build_initial_segments()
        self.vehicles: list[Vehicle] = self._build_initial_vehicles()
        self.admin_trucks: list[AdminTruck] = self._build_initial_admin_trucks()
        self.kpis: KPIs = KPIs(
            reroutes=14,
            risk_exposure_avoided_km=412.5,
            delay_added_min=14,
            vehicles_at_risk_now=1,
        )
        self.events: list[AppEvent] = [
            AppEvent(
                id="evt-101",
                type="segment_blocked",
                title="NH-06 Jowai Km 142 Blocked",
                message="Slope displacement confirmed. Northern Bypass activated automatically.",
                timestamp="2 min ago",
                severity="critical",
                metadata={"seg_id": "seg-4"},
            ),
            AppEvent(
                id="evt-102",
                type="reroute",
                title="Cold-Chain Truck Rerouted Early",
                message="Truck #AS-01-EA-4912 flipped to Safest Northern Bypass (+14 min, -77% risk).",
                timestamp="4 min ago",
                severity="success",
                metadata={"vehicle_id": "veh-1"},
            ),
            AppEvent(
                id="evt-103",
                type="alert",
                title="Cloudburst Warning: Shillong Ridge",
                message="48 mm/h precipitation rate detected on IMD Doppler feed.",
                timestamp="11 min ago",
                severity="warning",
                metadata={"seg_id": "seg-3"},
            ),
        ]
        self.meta: ModelMeta = ModelMeta(
            model_name="DISHA-Ensemble-XGBoost-Conv1D",
            version="2.4.0-Bharat",
            f1_score=0.942,
            precision=0.938,
            recall=0.946,
            training_data="10 years North-East monsoon records + GSI slope database",
            latency_ms=18,
            last_trained="2026-10-15",
            data_sources=[
                "IMD Doppler Radar Guwahati",
                "NASA GPM Global Precipitation",
                "Survey of India Digital Elevation Model (10m)",
                "NHIDCL Hill Inclinometer Sensors",
            ],
        )

        self._weather_cache: tuple[float, list[WeatherStop]] | None = None
        self._init_db()

    def _init_db(self) -> None:
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(DB_PATH) as conn:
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

    def _build_initial_segments(self) -> list[Segment]:
        defs: list[tuple[str, str, bool, list[tuple[float, float]]]] = [
            ("seg-1", "NH-06 Guwahati–Nongpoh", False, [(26.1445, 91.7362), (26.02, 91.81), (25.9032, 91.8812)]),
            ("seg-2", "NH-06 Nongpoh–Umiam Lake", False, [(25.9032, 91.8812), (25.76, 91.90), (25.6548, 91.8842)]),
            ("seg-3", "NH-06 Umiam–Shillong Bypass", False, [(25.6548, 91.8842), (25.5788, 91.8933), (25.52, 92.04)]),
            ("seg-4", "NH-06 Jowai–Ratacherra (Km 142)", True, [(25.52, 92.04), (25.4452, 92.1978), (25.25, 92.42)]),
            ("seg-5", "Northern Bypass (Haflong Link)", False, [(25.9032, 91.8812), (25.78, 92.15), (25.60, 92.52), (25.15, 92.70)]),
            ("seg-6", "NH-306 Barak Valley–Silchar", False, [(25.25, 92.42), (25.15, 92.70), (24.8333, 92.7789)]),
        ]
        result: list[Segment] = []
        for seg_id, name, blocked_override, coords in defs:
            phys = SEGMENT_PHYSICS[seg_id]
            risk, prob, conf, reasons = score_segment(
                seg_id, phys.base_rain_mm, phys.base_saturation, override_blocked=blocked_override
            )
            result.append(
                Segment(
                    seg_id=seg_id,
                    name=name,
                    risk=risk,
                    probability=prob,
                    confidence=conf,
                    reasons=reasons,
                    override=blocked_override,
                    updated_at="2 min ago",
                    coordinates=coords,
                )
            )
        return result

    def _build_initial_vehicles(self) -> list[Vehicle]:
        return [
            Vehicle(
                id="veh-1",
                name="Truck #AS-01-EA-4912",
                cargo="Cold-Chain Insulin & Vaccines",
                status="Rerouted",
                current_km=142,
                total_km=228,
                eta_min=94,
                origin="Guwahati",
                destination="Silchar Civil Hospital",
                at_risk=False,
                active_segment_id="seg-5",
            ),
            Vehicle(
                id="veh-2",
                name="Carrier #ML-05-D-8821",
                cargo="Public Distribution Rice & Wheat",
                status="On Route",
                current_km=88,
                total_km=210,
                eta_min=145,
                origin="Guwahati",
                destination="Jowai Food Depot",
                at_risk=True,
                active_segment_id="seg-3",
            ),
            Vehicle(
                id="veh-3",
                name="Tanker #TR-01-AX-1044",
                cargo="Medical Liquid Oxygen (Cryogenic)",
                status="Holding",
                current_km=52,
                total_km=228,
                eta_min=210,
                origin="Guwahati",
                destination="Agartala Medical College",
                at_risk=False,
                active_segment_id="seg-2",
            ),
            Vehicle(
                id="veh-4",
                name="Truck #AS-11-BC-6239",
                cargo="Fresh Dairy & Infant Formula",
                status="On Route",
                current_km=185,
                total_km=228,
                eta_min=48,
                origin="Shillong",
                destination="Silchar Market",
                at_risk=False,
                active_segment_id="seg-6",
            ),
            Vehicle(
                id="veh-5",
                name="Van #MZ-01-K-3309",
                cargo="Emergency Trauma Supplies",
                status="Delivered",
                current_km=228,
                total_km=228,
                eta_min=0,
                origin="Guwahati",
                destination="Aizawl Emergency Center",
                at_risk=False,
                active_segment_id="seg-6",
            ),
        ]

    def _build_initial_admin_trucks(self) -> list[AdminTruck]:
        return [
            AdminTruck(
                id="veh-1",
                reg="AS-01-EA-4912",
                driver="Ramesh Bora",
                cargo="Cold-Chain Insulin & Vaccines",
                corridor="NH-06 → NH-306 Bypass",
                status="Rerouted",
                speedKmh=42,
                lat=25.6812,
                lng=91.9125,
                dmsStatus="Attentive",
                adasStatus="Bypass Active",
                cargoTemp="4.1°C",
                signal="4G · 92%",
                mdvrChannels=4,
                vdoStreamId=DEFAULT_VDO_ID,
            ),
            AdminTruck(
                id="veh-2",
                reg="ML-05-D-8821",
                driver="B. Kharkongor",
                cargo="PDS Rice & Essential Grains",
                corridor="NH-06 Shillong–Jowai",
                status="Alert",
                speedKmh=28,
                lat=25.4982,
                lng=92.1142,
                dmsStatus="Drowsiness Watch",
                adasStatus="Slippery Road",
                cargoTemp="Ambient",
                signal="4G · 78%",
                mdvrChannels=4,
                vdoStreamId=DEFAULT_VDO_ID,
            ),
            AdminTruck(
                id="veh-3",
                reg="TR-01-AX-1044",
                driver="Subrata Debnath",
                cargo="Medical Liquid Oxygen",
                corridor="NH-06 Nongpoh Ascent",
                status="Holding",
                speedKmh=0,
                lat=25.9032,
                lng=91.8812,
                dmsStatus="Clear",
                adasStatus="Lane Locked",
                cargoTemp="-183°C",
                signal="4G · 96%",
                mdvrChannels=4,
                vdoStreamId=DEFAULT_VDO_ID,
            ),
            AdminTruck(
                id="veh-4",
                reg="AS-11-BC-6239",
                driver="Dipankar Das",
                cargo="Fresh Dairy & Infant Formula",
                corridor="NH-306 Barak Valley",
                status="Moving",
                speedKmh=54,
                lat=24.9412,
                lng=92.6311,
                dmsStatus="Attentive",
                adasStatus="Lane Locked",
                cargoTemp="3.6°C",
                signal="4G · 88%",
                mdvrChannels=4,
                vdoStreamId=DEFAULT_VDO_ID,
            ),
            AdminTruck(
                id="veh-5",
                reg="MZ-01-K-3309",
                driver="Lalrinmawia",
                cargo="Emergency Trauma Kits",
                corridor="NH-306 Silchar–Aizawl",
                status="Moving",
                speedKmh=46,
                lat=24.5124,
                lng=92.7521,
                dmsStatus="Attentive",
                adasStatus="Lane Locked",
                cargoTemp="18.0°C",
                signal="4G · 84%",
                mdvrChannels=4,
                vdoStreamId=DEFAULT_VDO_ID,
            ),
        ]

    def get_route(self, mode: RouteMode) -> RouteResponse:
        return compute_routes(self.segments, mode)

    def simulate(self, event: SimulateEventType, seg_id: str = "seg-4", intensity_mm: Optional[float] = None) -> tuple[SimulateResponse, AppEvent]:
        affected: list[str] = []
        updated_segments: list[Segment] = []

        for seg in self.segments:
            phys = SEGMENT_PHYSICS[seg.seg_id]
            if event == "clear":
                risk, prob, conf, reasons = score_segment(seg.seg_id, min(14.0, phys.base_rain_mm), min(0.45, phys.base_saturation), override_blocked=False)
                updated_segments.append(
                    seg.model_copy(update={"risk": risk, "probability": prob, "confidence": conf, "reasons": reasons, "override": False, "updated_at": _now_label()})
                )
                affected.append(seg.seg_id)
            elif event == "heavy_rain" and seg.seg_id in ("seg-3", "seg-4"):
                rain = intensity_mm or 52.0
                risk, prob, conf, reasons = score_segment(seg.seg_id, rain, 0.90, override_blocked=False)
                if risk == "Blocked":
                    risk = "High"
                    prob = 0.82
                updated_segments.append(
                    seg.model_copy(update={"risk": risk, "probability": prob, "confidence": conf, "reasons": reasons, "override": False, "updated_at": _now_label()})
                )
                affected.append(seg.seg_id)
            elif event == "landslide" and seg.seg_id == seg_id:
                risk, prob, conf, reasons = score_segment(seg.seg_id, intensity_mm or 54.0, 0.95, override_blocked=True)
                updated_segments.append(
                    seg.model_copy(update={"risk": risk, "probability": prob, "confidence": conf, "reasons": reasons, "override": True, "updated_at": _now_label()})
                )
                affected.append(seg.seg_id)
            else:
                updated_segments.append(seg)

        self.segments = updated_segments

        if event == "landslide":
            self.kpis.reroutes += 1
            self.kpis.risk_exposure_avoided_km = round(self.kpis.risk_exposure_avoided_km + 24.0, 1)
            new_evt = AppEvent(
                id=f"evt-{uuid.uuid4().hex[:6]}",
                type="segment_blocked",
                title="Landslide Cut at Jowai Km 142",
                message="Active mudflow detected. Rerouting all NH-06 trucks via Safest Northern Bypass.",
                timestamp=_now_label(),
                severity="critical",
                metadata={"seg_id": seg_id},
            )
        elif event == "heavy_rain":
            new_evt = AppEvent(
                id=f"evt-{uuid.uuid4().hex[:6]}",
                type="risk_updated",
                title="Heavy Monsoon Cloudburst (52 mm/h)",
                message="Elevated landslide susceptibility along Shillong–Jowai corridor.",
                timestamp=_now_label(),
                severity="warning",
                metadata={"seg_id": "seg-4"},
            )
        else:
            new_evt = AppEvent(
                id=f"evt-{uuid.uuid4().hex[:6]}",
                type="simulation_reset",
                title="Corridor Restored to Nominal Baseline",
                message="Highway debris cleared and drainage stabilized across NH-06.",
                timestamp=_now_label(),
                severity="success",
            )

        self.events = [new_evt, *self.events][:25]
        resp = SimulateResponse(
            status="success",
            event=event,
            affected_segments=affected or [seg_id],
            message=new_evt.message,
            timestamp=_now_iso(),
        )
        return resp, new_evt

    def create_report(self, payload: FieldReportCreate) -> tuple[FieldReport, AppEvent]:
        report_id = f"rep-{uuid.uuid4().hex[:6]}"
        auto_apply = payload.blocks_road or payload.severity >= 2
        report = FieldReport(
            id=report_id,
            lat=payload.lat,
            lon=payload.lon,
            hazard_type=payload.hazard_type,
            severity=payload.severity,
            blocks_road=payload.blocks_road,
            confidence=0.92 if auto_apply else 0.76,
            status="Auto-applied" if auto_apply else "Pending review",
            note=payload.note,
            reporter=payload.reporter,
            created_at=_now_iso(),
        )

        with sqlite3.connect(DB_PATH) as conn:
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

        # Apply hazard override to live segment if severe
        if payload.blocks_road:
            self.simulate("landslide", seg_id=payload.seg_id or "seg-4")
        elif payload.severity >= 2:
            self.simulate("heavy_rain", seg_id=payload.seg_id or "seg-4")

        evt = AppEvent(
            id=f"evt-{uuid.uuid4().hex[:6]}",
            type="report_created",
            title=f"Field Report: {payload.hazard_type.replace('_', ' ').title()}",
            message=payload.note or f"Verified GPS report at {payload.lat:.4f}°N, {payload.lon:.4f}°E.",
            timestamp=_now_label(),
            severity="critical" if payload.blocks_road else "warning",
            metadata={"seg_id": payload.seg_id or "seg-4"},
        )
        self.events = [evt, *self.events][:25]
        return report, evt

    def list_reports(self) -> list[FieldReport]:
        with sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute("SELECT * FROM field_reports ORDER BY created_at DESC LIMIT 50").fetchall()
        return [
            FieldReport(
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

    def update_truck_stream(self, truck_id: str, stream_id: str) -> Optional[AdminTruck]:
        for idx, truck in enumerate(self.admin_trucks):
            if truck.id == truck_id:
                updated = truck.model_copy(update={"vdoStreamId": stream_id})
                self.admin_trucks[idx] = updated
                return updated
        return None

    def tick_gps(self) -> list[AdminTruck]:
        """Subtle live GPS progression for moving trucks so admin telemetry stays alive."""
        for idx, t in enumerate(self.admin_trucks):
            if t.speedKmh > 0:
                delta_lat = -0.0006 if idx % 2 == 0 else -0.0004
                delta_lng = 0.0007 if idx % 2 == 0 else 0.0005
                self.admin_trucks[idx] = t.model_copy(
                    update={
                        "lat": round(t.lat + delta_lat, 4),
                        "lng": round(t.lng + delta_lng, 4),
                    }
                )
        return self.admin_trucks

    async def get_ner_weather(self) -> list[WeatherStop]:
        """Fetches real-time Open-Meteo weather for NER corridor cities with 10-min cache + fallback."""
        now = time.time()
        if self._weather_cache and (now - self._weather_cache[0]) < 600:
            return self._weather_cache[1]

        fallback = [
            WeatherStop(place="Guwahati", elev="55m", temp=31, cond="Partly Cloudy", rain_mm=4.0, wind_kmh=12, vis="8 km", status="low", source="curated"),
            WeatherStop(place="Nongpoh", elev="485m", temp=24, cond="Light Showers", rain_mm=14.0, wind_kmh=16, vis="3.2 km", status="low", source="curated"),
            WeatherStop(place="Shillong", elev="1,525m", temp=15, cond="Heavy Monsoon Rain", rain_mm=48.0, wind_kmh=28, vis="45 m", status="high", source="curated"),
            WeatherStop(place="Jowai Bypass", elev="1,380m", temp=18, cond="Slope Slip · Detour", rain_mm=32.0, wind_kmh=22, vis="120 m", status="blocked", source="curated"),
            WeatherStop(place="Silchar", elev="25m", temp=28, cond="Clear Valley", rain_mm=2.0, wind_kmh=8, vis="10 km", status="low", source="curated"),
        ]

        if os.getenv("ENABLE_LIVE_WEATHER", "true").lower() != "true":
            self._weather_cache = (now, fallback)
            return fallback

        cities = [
            ("Guwahati", "55m", 26.1445, 91.7362),
            ("Nongpoh", "485m", 25.9032, 91.8812),
            ("Shillong", "1,525m", 25.5788, 91.8933),
            ("Jowai Bypass", "1,380m", 25.4452, 92.1978),
            ("Silchar", "25m", 24.8333, 92.7789),
        ]

        try:
            lats = ",".join(str(c[2]) for c in cities)
            lons = ",".join(str(c[3]) for c in cities)
            url = f"https://api.open-meteo.com/v1/forecast?latitude={lats}&longitude={lons}&current=temperature_2m,precipitation,wind_speed_10m"
            async with httpx.AsyncClient(timeout=3.5) as client:
                resp = await client.get(url)
                resp.raise_for_status()
                payload = resp.json()
                items = payload if isinstance(payload, list) else [payload]

            jowai_blocked = any(s.seg_id == "seg-4" and s.risk == "Blocked" for s in self.segments)
            live_stops: list[WeatherStop] = []
            for idx, (name, elev, _, _) in enumerate(cities):
                cur = items[idx].get("current", {}) if idx < len(items) else {}
                temp = int(round(cur.get("temperature_2m", fallback[idx].temp)))
                rain = round(float(cur.get("precipitation", fallback[idx].rain_mm)), 1)
                wind = int(round(cur.get("wind_speed_10m", fallback[idx].wind_kmh)))
                if name == "Jowai Bypass" and jowai_blocked:
                    status = "blocked"
                    cond = "Slope Slip · Detour"
                    vis = "120 m"
                elif rain >= 10.0:
                    status = "high"
                    cond = "Heavy Rain"
                    vis = "180 m"
                elif rain > 0.5:
                    status = "low"
                    cond = "Light Showers"
                    vis = "3.5 km"
                else:
                    status = "low"
                    cond = "Clear / Mist"
                    vis = "8 km"

                live_stops.append(
                    WeatherStop(
                        place=name,
                        elev=elev,
                        temp=temp,
                        cond=cond,
                        rain_mm=rain,
                        wind_kmh=wind,
                        vis=vis,
                        status=status,
                        source="open-meteo-live",
                    )
                )

            self._weather_cache = (now, live_stops)
            return live_stops
        except Exception:
            self._weather_cache = (now, fallback)
            return fallback


store = DishaStore()
