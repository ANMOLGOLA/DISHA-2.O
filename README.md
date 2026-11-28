# DISHA (दिशा) — Disruption Intelligence & Safe Highway Advisor

Production-integrated North-East India (`NH-6: Guwahati → Shillong → Jowai → Silchar`) highway intelligence platform with cleanly separated `frontend/` and `backend-main/` folders.

## Folder Structure

```text
DISHA-2.O/
├── frontend/                  # React 18 + TypeScript + Vite + Tailwind + Leaflet + Zustand
│   ├── .env.example           # VITE_API_URL=http://localhost:8000 · VITE_USE_MOCK=false
│   ├── src/
│   │   ├── api/               # types.ts, client.ts (backend-main adapter + WS), mock.ts
│   │   ├── store/             # Zustand state + real-time WS /ws/events subscriber
│   │   ├── pages/             # Landing, Console, DriverHUD, AdminMode, Fleet, FieldReport, AboutModel
│   │   └── components/        # brand/, console/, landing/, layout/, map/, ui/, voice/
│   └── package.json
│
├── backend-main/              # Modular FastAPI NH-6 Backend (Phases 1–6 + Extensions)
│   ├── app/
│   │   ├── main.py            # FastAPI lifespan, CORS, router mounting
│   │   ├── api/               # health, corridor, routing, simulation, fleet, events, extensions
│   │   ├── services/          # CorridorService, RoutingService, SimulationService, FleetService, WeatherService
│   │   ├── events/            # Real-time WebSocket EventBus (WS /ws/events)
│   │   ├── db/                # SQLite persistence (corridor, disruptions, events, fleet, field_reports)
│   │   ├── schemas/           # Strict Pydantic v2 schemas
│   │   └── data/              # Cached OSM/OSRM NH-6 <= 2 km GeoJSON, directed graph, weather cache
│   ├── tests/                 # 35 automated pytest tests (test_phase1.py – test_phase6.py)
│   └── docs/api-contract.md
│
├── API_CONTRACT.md            # Unified frontend <-> backend-main contract
└── DESIGN.md                  # Brand & UI design system
```

## Quick Start

### 1. Start Backend (`backend-main`)
```bash
cd backend-main
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Swagger Docs: `http://127.0.0.1:8000/docs` · Run tests: `python -m pytest -q`

### 2. Start Frontend (`frontend`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173`

## Active Routes
- `/` — Minimal NER visual homepage (Dark/Light themes, live weather, Sarathi Voice)
- `/console` — Live NH-6 Leaflet map (`<= 2 km` OSM subsegments), route planner (`Compare / Safest / Fastest`), disruption simulator (`Heavy Rain`, `Landslide Detour`, `Spine Cut`, `Reset`), `Why Risk?` drawer with weather, live WebSocket toasts
- `/driver` — Driver Mode co-pilot (live `/weather`, elevation profile, road advisories, bilingual Sarathi Voice HUD)
- `/admin` — Admin Fleet Command (live GPS map from `/admin/fleet`, `Step GPS +3`, and auto-playing AI MDVR dashcam via VDO.Ninja `d9BDbAB`)
- `/fleet` — Portal 1 vehicle table with deterministic `Step Fleet (+5 segs)` + live event stream
- `/report` — Mobile-first Field Hazard Report persisted to SQLite (`POST /reports`)
- `/about-model` — Transparent AI & data provenance card
