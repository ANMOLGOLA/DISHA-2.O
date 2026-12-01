"""Shared API request dependency helpers, authentication, and role guards."""

from typing import Optional

from fastapi import Depends, HTTPException, Request

from app.core.constants import DataMode
from app.db.database import get_data_mode
from app.schemas.auth import UserPublic
from app.services.auth_service import AuthService, InvalidCredentialsError
from app.services.corridor_service import CorridorService
from app.services.fleet_service import FleetService
from app.services.routing_service import RoutingService
from app.services.sarathi_service import SarathiService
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


def get_sarathi_service(request: Request) -> SarathiService:
    """Return app-scoped SarathiService singleton."""
    return request.app.state.sarathi_service


def get_auth_service(request: Request) -> AuthService:
    """Return app-scoped AuthService singleton."""
    return request.app.state.auth_service


def extract_bearer_token(request: Request) -> Optional[str]:
    """Extract Bearer token from Authorization header if present."""
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return None
    parts = auth_header.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=401,
            detail="Invalid Authorization header format. Expected 'Bearer <token>'.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return parts[1].strip()


def get_current_user(request: Request) -> UserPublic:
    """Require a valid signed session token and return the authenticated user."""
    token = extract_bearer_token(request)
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return get_auth_service(request).authenticate_token(token)
    except InvalidCredentialsError as exc:
        raise HTTPException(
            status_code=401,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def require_admin(current_user: UserPublic = Depends(get_current_user)) -> UserPublic:
    """Enforce admin-only access on fleet-wide and system-control endpoints."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin role required for this operation.",
        )
    return current_user


def require_driver(current_user: UserPublic = Depends(get_current_user)) -> UserPublic:
    """Enforce driver-only access on driver personal endpoints."""
    if current_user.role != "driver":
        raise HTTPException(
            status_code=403,
            detail="Driver role required for this operation.",
        )
    return current_user
