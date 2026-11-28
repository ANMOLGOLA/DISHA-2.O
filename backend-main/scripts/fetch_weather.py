"""Fetch and cache real Open-Meteo weather observations for NH-6 corridor places."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
from typing import Any, Dict, List

import httpx

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.core.constants import CORRIDOR_ID, CORRIDOR_NAME, WEATHER_ATTRIBUTION

CORRIDOR_JSON_PATH = PROJECT_ROOT / "app" / "data" / "nh6_corridor.json"
WEATHER_CACHE_PATH = PROJECT_ROOT / "app" / "data" / "nh6_weather_cache.json"
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

WMO_CONDITION_MAP: Dict[int, str] = {
    0: "clear",
    1: "mainly_clear",
    2: "partly_cloudy",
    3: "overcast",
    45: "fog",
    48: "rime_fog",
    51: "light_drizzle",
    53: "moderate_drizzle",
    55: "dense_drizzle",
    61: "light_rain",
    63: "moderate_rain",
    65: "heavy_rain",
    80: "rain_showers",
    81: "moderate_showers",
    82: "violent_showers",
    95: "thunderstorm",
    96: "thunderstorm_hail",
    99: "severe_thunderstorm",
}


def decode_wmo_code(code: int | None) -> str:
    """Map WMO weather code into a concise condition label."""
    if code is None:
        return "unknown"
    return WMO_CONDITION_MAP.get(int(code), f"wmo_{code}")


def fetch_open_meteo_for_places(
    places: List[Dict[str, Any]],
    api_url: str = OPEN_METEO_URL,
    timeout_sec: float = 15.0,
) -> Dict[str, Any]:
    """Fetch current Open-Meteo observations for all corridor places in one batch request."""
    latitudes = ",".join(str(p["location"]["lat"]) for p in places)
    longitudes = ",".join(str(p["location"]["lng"]) for p in places)

    resp = httpx.get(
        api_url,
        params={
            "latitude": latitudes,
            "longitude": longitudes,
            "current": "temperature_2m,precipitation,rain,weather_code,wind_speed_10m",
        },
        timeout=timeout_sec,
    )
    resp.raise_for_status()
    raw = resp.json()
    entries = raw if isinstance(raw, list) else [raw]
    if len(entries) != len(places):
        raise RuntimeError(
            f"Open-Meteo returned {len(entries)} locations, expected {len(places)}"
        )

    fetched_at = datetime.now(timezone.utc).isoformat()
    by_place: Dict[str, Dict[str, Any]] = {}
    for place, entry in zip(places, entries):
        cur = entry.get("current") or {}
        wmo = cur.get("weather_code")
        by_place[place["id"]] = {
            "place_id": place["id"],
            "place_name": place["name"],
            "lat": float(entry.get("latitude", place["location"]["lat"])),
            "lng": float(entry.get("longitude", place["location"]["lng"])),
            "condition": decode_wmo_code(wmo),
            "temperature_c": round(float(cur.get("temperature_2m", 0.0)), 1),
            "precipitation_mm": round(float(cur.get("precipitation", 0.0)), 2),
            "rain_mm": round(float(cur.get("rain", 0.0)), 2),
            "wind_speed_kmh": round(float(cur.get("wind_speed_10m", 0.0)), 1),
            "wmo_code": int(wmo) if wmo is not None else None,
            "observed_at": str(cur.get("time") or fetched_at),
        }

    return {
        "corridor_id": CORRIDOR_ID,
        "corridor_name": CORRIDOR_NAME,
        "provider": "Open-Meteo",
        "source_url": api_url,
        "attribution": WEATHER_ATTRIBUTION,
        "data_source": "cached",
        "is_live": False,
        "fetched_at": fetched_at,
        "places": by_place,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch and cache Open-Meteo weather for NH-6.")
    parser.add_argument("--out", default=str(WEATHER_CACHE_PATH), help="Output JSON cache file path.")
    args = parser.parse_args()

    corridor = json.loads(CORRIDOR_JSON_PATH.read_text(encoding="utf-8"))
    snapshot = fetch_open_meteo_for_places(corridor["places"])
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    print(
        json.dumps(
            {
                "cached_file": str(out_path),
                "provider": snapshot["provider"],
                "data_source": snapshot["data_source"],
                "is_live": snapshot["is_live"],
                "places_count": len(snapshot["places"]),
                "fetched_at": snapshot["fetched_at"],
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
