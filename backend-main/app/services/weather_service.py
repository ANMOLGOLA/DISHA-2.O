"""Weather provider and cached/simulated fallback service for NH-6 corridor segments."""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.core.constants import DataMode, DataSource
from app.schemas.common import utc_now_iso
from app.schemas.corridor import SegmentWeather
from scripts.fetch_weather import fetch_open_meteo_for_places

# Deterministic simulated demo weather baseline per corridor place.
# Labeled explicitly as 'simulated'; never labeled 'cached' or 'live'.
SIMULATED_PLACE_WEATHER: Dict[str, Dict[str, Any]] = {
    "guwahati": {"condition": "partly_cloudy", "temperature_c": 26.5, "precipitation_mm": 0.0, "rain_mm": 0.0, "wind_speed_kmh": 8.0, "wmo_code": 2},
    "jorabat": {"condition": "partly_cloudy", "temperature_c": 25.0, "precipitation_mm": 0.0, "rain_mm": 0.0, "wind_speed_kmh": 9.5, "wmo_code": 2},
    "nongpoh": {"condition": "overcast", "temperature_c": 22.0, "precipitation_mm": 0.4, "rain_mm": 0.4, "wind_speed_kmh": 11.0, "wmo_code": 3},
    "sumer": {"condition": "fog", "temperature_c": 18.5, "precipitation_mm": 0.2, "rain_mm": 0.0, "wind_speed_kmh": 12.0, "wmo_code": 45},
    "umiam": {"condition": "fog", "temperature_c": 17.8, "precipitation_mm": 0.3, "rain_mm": 0.2, "wind_speed_kmh": 13.5, "wmo_code": 45},
    "shillong": {"condition": "light_rain", "temperature_c": 16.5, "precipitation_mm": 1.2, "rain_mm": 1.2, "wind_speed_kmh": 14.0, "wmo_code": 61},
    "mawryngkneng": {"condition": "overcast", "temperature_c": 17.2, "precipitation_mm": 0.5, "rain_mm": 0.5, "wind_speed_kmh": 15.0, "wmo_code": 3},
    "jowai": {"condition": "light_rain", "temperature_c": 18.0, "precipitation_mm": 1.6, "rain_mm": 1.6, "wind_speed_kmh": 16.5, "wmo_code": 61},
    "khliehriat": {"condition": "moderate_rain", "temperature_c": 19.4, "precipitation_mm": 3.2, "rain_mm": 3.2, "wind_speed_kmh": 18.0, "wmo_code": 63},
    "lumshnong": {"condition": "moderate_rain", "temperature_c": 21.0, "precipitation_mm": 4.5, "rain_mm": 4.5, "wind_speed_kmh": 19.5, "wmo_code": 63},
    "badarpur": {"condition": "light_rain", "temperature_c": 25.2, "precipitation_mm": 1.0, "rain_mm": 1.0, "wind_speed_kmh": 10.5, "wmo_code": 61},
    "silchar": {"condition": "partly_cloudy", "temperature_c": 27.0, "precipitation_mm": 0.0, "rain_mm": 0.0, "wind_speed_kmh": 7.5, "wmo_code": 2},
}


class WeatherService:
    """Provides explicit-provenance weather data for NH-6 places and segments."""

    def __init__(
        self,
        *,
        cache_path: str,
        live_enabled: bool = False,
        api_url: str = "https://api.open-meteo.com/v1/forecast",
        timeout_sec: float = 10.0,
    ) -> None:
        self._cache_path = Path(cache_path)
        self._live_enabled = live_enabled
        self._api_url = api_url
        self._timeout_sec = timeout_sec
        self._cached_snapshot_key: Optional[Tuple[str, int]] = None
        self._cached_snapshot_map: Optional[Dict[str, SegmentWeather]] = None

    def _simulated_map(self, provider_note: str = "DISHA Weather Simulator") -> Dict[str, SegmentWeather]:
        now = utc_now_iso()
        return {
            pid: SegmentWeather(
                condition=vals["condition"],
                temperature_c=vals["temperature_c"],
                precipitation_mm=vals["precipitation_mm"],
                rain_mm=vals["rain_mm"],
                wind_speed_kmh=vals["wind_speed_kmh"],
                wmo_code=vals["wmo_code"],
                data_source="simulated",
                is_live=False,
                provider=provider_note,
                observed_at=now,
            )
            for pid, vals in SIMULATED_PLACE_WEATHER.items()
        }

    def _load_cached_map(self) -> Optional[Dict[str, SegmentWeather]]:
        if not self._cache_path.exists():
            return None
        try:
            key = (str(self._cache_path.resolve()), self._cache_path.stat().st_mtime_ns)
            if self._cached_snapshot_key == key and self._cached_snapshot_map is not None:
                return self._cached_snapshot_map
            payload = json.loads(self._cache_path.read_text(encoding="utf-8"))
            places_raw = payload.get("places")
            if not isinstance(places_raw, dict) or not places_raw:
                return None
            provider = str(payload.get("provider") or "Open-Meteo")
            if payload.get("data_source") != "cached":
                return None
            result: Dict[str, SegmentWeather] = {}
            for pid, rec in places_raw.items():
                result[pid] = SegmentWeather(
                    condition=str(rec["condition"]),
                    temperature_c=float(rec["temperature_c"]),
                    precipitation_mm=float(rec.get("precipitation_mm", 0.0)),
                    rain_mm=float(rec.get("rain_mm", 0.0)),
                    wind_speed_kmh=float(rec.get("wind_speed_kmh", 0.0)),
                    wmo_code=rec.get("wmo_code"),
                    data_source="cached",
                    is_live=False,
                    provider=f"{provider} (cached snapshot)",
                    observed_at=str(rec.get("observed_at") or payload.get("fetched_at") or utc_now_iso()),
                )
            self._cached_snapshot_key = key
            self._cached_snapshot_map = result
            return result
        except Exception:
            return None

    def get_weather_by_place(
        self,
        mode: DataMode,
        places: List[Dict[str, Any]],
    ) -> Tuple[Dict[str, SegmentWeather], DataSource]:
        """Resolve weather observations by place with strict provenance and fallback."""
        if mode == "live" and self._live_enabled:
            try:
                live_payload = fetch_open_meteo_for_places(
                    places,
                    api_url=self._api_url,
                    timeout_sec=self._timeout_sec,
                )
                live_map = {
                    pid: SegmentWeather(
                        condition=str(rec["condition"]),
                        temperature_c=float(rec["temperature_c"]),
                        precipitation_mm=float(rec.get("precipitation_mm", 0.0)),
                        rain_mm=float(rec.get("rain_mm", 0.0)),
                        wind_speed_kmh=float(rec.get("wind_speed_kmh", 0.0)),
                        wmo_code=rec.get("wmo_code"),
                        data_source="live",
                        is_live=True,
                        provider="Open-Meteo (live)",
                        observed_at=str(rec["observed_at"]),
                    )
                    for pid, rec in live_payload["places"].items()
                }
                return live_map, "live"
            except Exception:
                cached = self._load_cached_map()
                if cached is not None:
                    return cached, "cached"
                return self._simulated_map("DISHA Weather Simulator (fallback: live & cache unavailable)"), "simulated"

        if mode == "cached":
            cached = self._load_cached_map()
            if cached is not None:
                return cached, "cached"
            # Honest fallback: never label simulated fallback data as 'cached'
            return self._simulated_map("DISHA Weather Simulator (fallback: cache unavailable)"), "simulated"

        return self._simulated_map(), "simulated"


def weather_risk_adjustment(weather: SegmentWeather) -> Tuple[float, Optional[str]]:
    """Compute deterministic rule-based probability adjustment and reason from weather."""
    delta = 0.0
    if weather.precipitation_mm >= 5.0 or weather.wmo_code in (65, 82, 95, 96, 99):
        delta += 0.14
    elif weather.precipitation_mm >= 1.0 or weather.wmo_code in (61, 63, 80, 81):
        delta += 0.07
    elif weather.precipitation_mm > 0.0 or weather.wmo_code in (45, 48, 51, 53, 55):
        delta += 0.04

    if weather.wind_speed_kmh >= 30.0:
        delta += 0.04

    source_tag = (
        "Live Open-Meteo"
        if weather.data_source == "live"
        else ("Cached Open-Meteo" if weather.data_source == "cached" else "Simulated demo weather")
    )
    reason = (
        f"{source_tag}: {weather.condition.replace('_', ' ')} "
        f"({weather.precipitation_mm:.1f} mm precip, {weather.temperature_c:.1f}°C, "
        f"wind {weather.wind_speed_kmh:.1f} km/h)."
    )
    return round(delta, 3), reason
