# DISHA Frontend ↔ Backend API Contract

Every frontend API call goes through `frontend/src/api/client.ts` and is strictly typed in `frontend/src/api/types.ts`.
Your final backend can replace `backend/` completely — as long as it returns these shapes (and allows CORS), the frontend works with zero edits. Any missing or unreachable endpoint automatically falls back to local mock data.

Base URL: configured by `VITE_API_URL` in `frontend/.env` (default `http://localhost:8000`).

---

## Core Corridor & Routing

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Health check (`{ "status": "ok" }`) |
| `GET` | `/places` | `Place[]` — NER hubs (`id, name, code, lat, lon, elevation_m`) |
| `GET` | `/segments` | `Segment[]` — Corridor segments with `risk: "Low" \| "High" \| "Blocked"`, `probability`, `confidence`, `reasons[]`, `coordinates: [lat, lon][]` |
| `GET` | `/segments/geojson` | GeoJSON `FeatureCollection` (optional map format) |
| `POST` | `/route` | Body: `{ origin, destination, mode: "fastest" \| "safest" \| "compare" }` → `RouteResponse` (`routes[]`, `delta`) |
| `POST` | `/simulate` | Body: `{ event: "heavy_rain" \| "landslide" \| "clear", seg_id? }` → `SimulateResponse` |

## Fleet, Admin MDVR & Field Reports

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/fleet` | `Vehicle[]` — Supply fleet list for `/fleet` |
| `GET` | `/admin/fleet` | `AdminTruck[]` — Live GPS (`lat, lng`), speed, DMS/ADAS, and `vdoStreamId` for `/admin` dashcam |
| `PATCH` | `/admin/fleet/{truck_id}/stream` | Body: `{ "vdoStreamId": "d9BDbAB" }` — Swap truck MDVR camera stream ID |
| `GET` | `/reports` | `FieldReport[]` — Submitted hazard reports |
| `POST` | `/reports` | Body: `{ lat, lon, hazard_type, severity: 0\|1\|2\|3, blocks_road, note?, reporter? }` → `FieldReport` |
| `GET` | `/kpis` | `KPIs` — `{ reroutes, risk_exposure_avoided_km, delay_added_min, vehicles_at_risk_now }` |
| `GET` | `/events` | `AppEvent[]` — Live event & toast feed |

## Weather, AI Model & Voice Agents

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/weather` | `WeatherStop[]` — NER corridor weather (`place, elev, temp, cond, rain_mm, wind_kmh, vis, status`) |
| `GET` | `/meta` | `ModelMeta` — Model card metrics for `/about-model` |
| `POST` | `/agent/ask` | Body: `{ question, vehicle_id? }` → `{ answer, tool_calls[], data_freshness }` |
| `POST` | `/voice/ask` | Body: `{ prompt, lang: "en" \| "hi", vehicle_id? }` → `{ tag, reply, lang, recommended_speed_kmh, reroute_active }` |
| `WS` | `/ws/telemetry` | Optional live push for `gps_tick`, `simulation_update`, `report_created` |
