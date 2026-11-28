# DISHA (दिशा) — Disruption Intelligence & Safe Highway Advisor

Cleanly separated **frontend** and **backend** workspaces so you can swap or upgrade the backend at any time without breaking the UI.

## Folder Structure

```text
DISHA-2.O/
├── frontend/                  # Standalone React 18 + TypeScript + Vite + Tailwind app
│   ├── .env.example           # Single switch: VITE_API_URL + VITE_USE_MOCK
│   ├── src/
│   │   ├── api/
│   │   │   ├── types.ts       # Strict TypeScript API contract
│   │   │   ├── client.ts      # Single API gateway (auto-falls back if backend offline)
│   │   │   └── mock.ts        # Offline curated NER data
│   │   ├── store/             # Zustand state (theme, console, voice agent)
│   │   ├── pages/             # Landing, Console, DriverHUD, AdminMode, Fleet, FieldReport, AboutModel
│   │   └── components/        # brand/, console/, landing/, layout/, map/, ui/, voice/
│   └── package.json
│
├── backend/                   # Standalone FastAPI + SQLite + WebSocket service
│   ├── .env.example           # PORT, CORS_ORIGINS, VDO_NINJA_STREAM_ID, GEMINI_API_KEY
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py            # FastAPI routes + WS /ws/telemetry
│   │   ├── schemas.py         # Pydantic request/response models (matches frontend/src/api/types.ts)
│   │   ├── ml_engine.py       # Landslide/flood risk scoring + Fastest vs Safest router
│   │   ├── store.py           # State store + SQLite field reports + Open-Meteo weather
│   │   └── agent.py           # Dispatcher Q&A + Sarathi bilingual (EN/HI) voice handler
│   └── data/                  # Runtime SQLite DB (gitignored)
│
├── API_CONTRACT.md            # Exact JSON contract for swapping in your final backend
└── DESIGN.md                  # Brand & UI design system
```

## Quick Start

### 1. Run Frontend Only (Zero Backend Required)
```bash
cd frontend
npm install
# Optional: set VITE_USE_MOCK=true in frontend/.env to force offline mode
npm run dev
```
Open `http://127.0.0.1:5173`

### 2. Run Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Swagger docs: `http://127.0.0.1:8000/docs`

## How to Swap in Your Final Backend Without Errors

1. Keep `frontend/` untouched — all network calls go through **one file**: `frontend/src/api/client.ts`.
2. Point `frontend/.env` to your backend URL:
   ```env
   VITE_API_URL=http://localhost:8000
   VITE_USE_MOCK=false
   ```
3. Implement the JSON endpoints in [API_CONTRACT.md](./API_CONTRACT.md) (or only a subset — any endpoint your final backend hasn't implemented yet safely falls back to `frontend/src/api/mock.ts` without crashing the UI).
4. Enable CORS on your backend for `http://localhost:5173` (and your deployed frontend origin).
