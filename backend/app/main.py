"""
DISHA (दिशा) FastAPI Backend — Real-time Risk Prediction, Routing, Fleet GPS/MDVR,
Field Reports, Weather, Sarathi Voice Agent, and WebSocket Telemetry Broadcast.
"""

import asyncio
import json
import os
from contextlib import asynccontextmanager
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .agent import handle_dispatcher_ask, handle_voice_ask
from .schemas import (
    AdminTruck,
    AgentAskRequest,
    AgentAskResponse,
    AppEvent,
    FieldReport,
    FieldReportCreate,
    KPIs,
    ModelMeta,
    Place,
    RouteRequest,
    RouteResponse,
    Segment,
    SimulateRequest,
    SimulateResponse,
    StreamUpdateRequest,
    Vehicle,
    VoiceAskRequest,
    VoiceAskResponse,
    WeatherStop,
)
from .store import store

load_dotenv()


class ConnectionManager:
    def __init__(self) -> None:
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.active:
            self.active.remove(ws)

    async def broadcast(self, message: dict[str, Any]) -> None:
        if not self.active:
            return
        payload = json.dumps(message)
        stale: list[WebSocket] = []
        for ws in self.active:
            try:
                await ws.send_text(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)


ws_manager = ConnectionManager()


async def _gps_telemetry_loop() -> None:
    while True:
        await asyncio.sleep(5)
        trucks = store.tick_gps()
        if ws_manager.active:
            await ws_manager.broadcast(
                {
                    "type": "gps_tick",
                    "trucks": [t.model_dump() for t in trucks],
                }
            )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(_gps_telemetry_loop())
    yield
    task.cancel()


app = FastAPI(
    title="DISHA (दिशा) API",
    version="2.4.0",
    description="Disruption Intelligence & Safe Highway Advisor for North-East India",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins + ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "disha-backend",
        "segments_tracked": len(store.segments),
        "fleet_active": len(store.admin_trucks),
        "ws_clients": len(ws_manager.active),
    }


@app.get("/places", response_model=list[Place])
def get_places() -> list[Place]:
    return store.places


@app.get("/segments", response_model=list[Segment])
def get_segments() -> list[Segment]:
    return store.segments


@app.get("/segments/geojson")
def get_segments_geojson() -> dict[str, Any]:
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [[lon, lat] for lat, lon in s.coordinates],
                },
                "properties": s.model_dump(exclude={"coordinates"}),
            }
            for s in store.segments
        ],
    }


@app.get("/segments/{seg_id}", response_model=Segment)
def get_segment(seg_id: str) -> Segment:
    for seg in store.segments:
        if seg.seg_id == seg_id:
            return seg
    raise HTTPException(status_code=404, detail=f"Segment {seg_id} not found")


@app.post("/route", response_model=RouteResponse)
def calculate_route(req: RouteRequest) -> RouteResponse:
    return store.get_route(req.mode)


@app.post("/simulate", response_model=SimulateResponse)
async def run_simulation(req: SimulateRequest) -> SimulateResponse:
    resp, evt = store.simulate(req.event, seg_id=req.seg_id or "seg-4", intensity_mm=req.intensity_mm)
    await ws_manager.broadcast(
        {
            "type": "simulation_update",
            "event": evt.model_dump(),
            "segments": [s.model_dump() for s in store.segments],
        }
    )
    return resp


@app.post("/simulate/reset", response_model=SimulateResponse)
async def reset_simulation() -> SimulateResponse:
    resp, evt = store.simulate("clear")
    await ws_manager.broadcast(
        {
            "type": "simulation_update",
            "event": evt.model_dump(),
            "segments": [s.model_dump() for s in store.segments],
        }
    )
    return resp


@app.get("/fleet", response_model=list[Vehicle])
def get_fleet() -> list[Vehicle]:
    return store.vehicles


@app.get("/admin/fleet", response_model=list[AdminTruck])
def get_admin_fleet() -> list[AdminTruck]:
    return store.admin_trucks


@app.patch("/admin/fleet/{truck_id}/stream", response_model=AdminTruck)
async def update_admin_stream(truck_id: str, body: StreamUpdateRequest) -> AdminTruck:
    updated = store.update_truck_stream(truck_id, body.vdoStreamId)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Truck {truck_id} not found")
    await ws_manager.broadcast({"type": "mdvr_stream_updated", "truck": updated.model_dump()})
    return updated


@app.get("/kpis", response_model=KPIs)
def get_kpis() -> KPIs:
    return store.kpis


@app.get("/events", response_model=list[AppEvent])
def get_events() -> list[AppEvent]:
    return store.events


@app.get("/reports", response_model=list[FieldReport])
def get_reports() -> list[FieldReport]:
    return store.list_reports()


@app.post("/reports", response_model=FieldReport)
async def submit_report(payload: FieldReportCreate) -> FieldReport:
    report, evt = store.create_report(payload)
    await ws_manager.broadcast(
        {
            "type": "report_created",
            "report": report.model_dump(),
            "event": evt.model_dump(),
            "segments": [s.model_dump() for s in store.segments],
        }
    )
    return report


@app.get("/weather", response_model=list[WeatherStop])
async def get_weather() -> list[WeatherStop]:
    return await store.get_ner_weather()


@app.get("/meta", response_model=ModelMeta)
def get_meta() -> ModelMeta:
    return store.meta


@app.post("/agent/ask", response_model=AgentAskResponse)
async def agent_ask(req: AgentAskRequest) -> AgentAskResponse:
    return await handle_dispatcher_ask(store, req)


@app.post("/voice/ask", response_model=VoiceAskResponse)
async def voice_ask(req: VoiceAskRequest) -> VoiceAskResponse:
    return await handle_voice_ask(store, req)


@app.websocket("/ws/telemetry")
async def telemetry_ws(websocket: WebSocket) -> None:
    await ws_manager.connect(websocket)
    try:
        await websocket.send_text(
            json.dumps(
                {
                    "type": "connected",
                    "segments": [s.model_dump() for s in store.segments],
                    "kpis": store.kpis.model_dump(),
                }
            )
        )
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
