"""Shared API request dependency helpers."""

from fastapi import Request

from app.core.constants import DataMode
from app.db.database import get_data_mode
from app.services.corridor_service import CorridorService
from app.services.fleet_service import FleetService
from app.services.routing_service import RoutingService
from app.services.simulation_service import SimulationService


def get_effective_mode(request: Request) -> DataMode:
    """Resolve the active data mode safely, never returning unconfigured live mode."""
    settings = request.app.state.settings
    mode = get_data_mode(settings.db_path, fallback=settings.data_mode)
    if mode == "live" and not settings.live_weather_enabled:
        return "cached"
    return mode


def get_corridor_service(request: Request) -> CorridorService:
    """Return app-scoped CorridorService singleton."""
    return request.app.state.corridor_service


def get_routing_service(request: Request) -> RoutingService:
    """Return app-scoped RoutingService singleton."""
    return request.app.state.routing_service


def get_simulation_service(request: Request) -> SimulationService:
    """Return app-scoped SimulationService singleton."""
    return request.app.state.simulation_service


def get_fleet_service(request: Request) -> FleetService:
    """Return app-scoped FleetService singleton."""
    return request.app.state.fleet_service
