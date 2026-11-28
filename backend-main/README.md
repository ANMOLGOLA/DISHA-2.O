# DISHA Backend

Modular Python FastAPI backend for **DISHA (Disruption Intelligence & Safe Highway Advisor)** covering the **NH-6** corridor: **Guwahati → Shillong → Jowai → Silchar**.

## Setup & Run

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

## Run Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

## Data Provenance

All simulated or cached corridor, route, fleet, weather, and disruption payloads are explicitly labeled (`data_source: "simulated" | "cached"`, `is_live: false`), and placeholder geometries are tagged `geometry_source: "simulated_placeholder" | "cached_approximate"`.

See [docs/api-contract.md](docs/api-contract.md) for the agreed core API contract.
