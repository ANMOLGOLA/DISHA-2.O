# DISHA (दिशा) Backend API

FastAPI backend providing North-East highway landslide/flood risk scoring, safe bypass routing, live Open-Meteo corridor weather, SQLite-persisted field hazard reports, Admin GPS + AI MDVR fleet telemetry, Sarathi bilingual voice agent, and WebSocket live updates.

## Run Locally

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive Swagger docs: `http://127.0.0.1:8000/docs`

## Endpoints

- `GET /health` — service & connected WebSocket status
- `GET /places` — NER corridor hubs (Guwahati, Shillong, Jowai, Silchar)
- `GET /segments` / `GET /segments/geojson` / `GET /segments/{seg_id}` — ML risk scores & factor attributions
- `POST /route` — dynamic Fastest vs Safest Northern Bypass comparison
- `POST /simulate` / `POST /simulate/reset` — inject `heavy_rain`, `landslide`, or `clear`
- `GET /fleet` & `GET /admin/fleet` & `PATCH /admin/fleet/{id}/stream` — fleet status & VDO.Ninja MDVR streams
- `GET /reports` & `POST /reports` — SQLite-persisted field hazard reports (auto-updates segment risk)
- `GET /weather` — live Open-Meteo NER corridor weather with cached fallback
- `POST /agent/ask` — Dispatcher AI Q&A with tool traces
- `POST /voice/ask` — Sarathi bilingual (`en` / `hi`) hands-free driver voice agent
- `GET /kpis`, `GET /events`, `GET /meta`
- `WS /ws/telemetry` — real-time GPS ticks, simulation & field report broadcasts
