"""Domain constants for the DISHA NH-6 corridor backend."""

from typing import Any, Dict, Literal, Optional

CORRIDOR_ID = "NH-6"
CORRIDOR_NAME = "Guwahati → Shillong → Jowai → Silchar"
CORRIDOR_STOPS = ("Guwahati", "Shillong", "Jowai", "Silchar")
OSM_ATTRIBUTION = "© OpenStreetMap contributors (ODbL 1.0); routed via OSRM"

DataMode = Literal["simulated", "cached", "live"]
DataSource = Literal["simulated", "cached", "live"]
GeometrySource = Literal["simulated_placeholder", "cached_approximate", "cached_osm"]
WEATHER_ATTRIBUTION = "Weather data by Open-Meteo.com (CC BY 4.0)"

RiskLevel = Literal["low", "moderate", "high", "blocked"]
ALLOWED_SEGMENT_RISKS = ("low", "moderate", "high", "blocked")
RoutePreference = Literal["safest", "balanced", "fastest"]
SeverityLevel = Literal["info", "warning", "high", "critical"]


def classify_segment_risk(
    probability: float,
    override: Optional[Dict[str, Any]] = None,
) -> RiskLevel:
    """Classify segment risk into low | moderate | high | blocked.

    Risk scoring alone only yields low, moderate, or high. A segment may be
    'blocked' only when an explicit block override exists.
    """
    if isinstance(override, dict) and (
        override.get("blocked") is True or override.get("risk") == "blocked"
    ):
        return "blocked"
    if probability < 0.25:
        return "low"
    if probability < 0.50:
        return "moderate"
    return "high"
EventType = Literal[
    "connection_ack",
    "system",
    "mode_changed",
    "disruption_triggered",
    "disruption_cleared",
    "reroute_advisory",
    "fleet_update",
    "fleet_rerouted",
    "fleet_alert",
    "pong",
]

EXCLUDED_CAPABILITIES = (
    "field_reports",
    "photo_upload",
    "image_verification",
    "dashcam_integration",
    "chatbot",
    "voice_agent",
)

PLANNED_CORE_ENDPOINTS = (
    "GET /health",
    "GET /meta",
    "GET /places",
    "GET /segments",
    "GET /segments/{seg_id}",
    "POST /route",
    "POST /simulate",
    "POST /simulate/reset",
    "POST /meta/mode",
    "GET /fleet",
    "GET /fleet/{vehicle_id}",
    "POST /fleet/step",
    "GET /events",
    "WS /ws/events",
)
