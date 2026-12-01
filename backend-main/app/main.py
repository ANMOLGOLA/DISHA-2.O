"""FastAPI application factory and lifespan setup for DISHA."""

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.corridor import router as corridor_router
from app.api.events import router as events_router
from app.api.extensions import router as extensions_router
from app.api.fleet import router as fleet_router
from app.api.health import router as health_router
from app.api.routing import router as routing_router
from app.api.simulation import router as simulation_router
from app.api.voice import router as voice_router
from app.core.config import Settings, get_settings
from app.db.database import init_db, seed_corridor_from_cache
from app.events.bus import EventBus
from app.services.auth_service import AuthService
from app.services.corridor_service import CorridorService
from app.services.fleet_service import FleetService
from app.services.routing_service import RoutingService
from app.services.sarathi_service import SarathiService
from app.services.sarvam_service import SarvamVoiceClient
from app.services.simulation_service import SimulationService
from app.services.weather_service import WeatherService


def _wire_app_services(application: FastAPI, cfg: Settings) -> None:
    """Attach app-scoped singleton services onto application.state."""
    event_bus = EventBus(
        db_path=cfg.db_path,
        history_limit=cfg.event_history_limit,
        ws_replay_limit=cfg.ws_replay_limit,
    )
    weather_service = WeatherService(
        cache_path=cfg.weather_cache_path,
        live_enabled=cfg.live_weather_enabled,
        api_url=cfg.weather_api_url,
        timeout_sec=cfg.weather_timeout_sec,
    )
    corridor_service = CorridorService(cfg.db_path, weather_service=weather_service)
    routing_service = RoutingService(cfg.graph_path, corridor_service)
    fleet_service = FleetService(
        db_path=cfg.db_path,
        graph_path=cfg.graph_path,
        corridor_service=corridor_service,
        event_bus=event_bus,
    )
    simulation_service = SimulationService(
        db_path=cfg.db_path,
        graph_path=cfg.graph_path,
        corridor_service=corridor_service,
        event_bus=event_bus,
    )
    sarvam_client = SarvamVoiceClient(settings=cfg)
    sarathi_service = SarathiService(
        settings=cfg,
        sarvam_client=sarvam_client,
        corridor_service=corridor_service,
        routing_service=routing_service,
        fleet_service=fleet_service,
    )
    auth_service = AuthService(settings=cfg, fleet_service=fleet_service)

    application.state.settings = cfg
    application.state.event_bus = event_bus
    application.state.weather_service = weather_service
    application.state.corridor_service = corridor_service
    application.state.routing_service = routing_service
    application.state.fleet_service = fleet_service
    application.state.simulation_service = simulation_service
    application.state.sarvam_client = sarvam_client
    application.state.sarathi_service = sarathi_service
    application.state.auth_service = auth_service


def create_app(settings: Optional[Settings] = None) -> FastAPI:
    """Create and configure the DISHA FastAPI application."""
    cfg = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        init_db(cfg.db_path, default_mode=cfg.data_mode)
        seed_corridor_from_cache(cfg.db_path)
        _wire_app_services(app_instance, cfg)
        app_instance.state.fleet_service.ensure_seeded()
        app_instance.state.auth_service.ensure_seeded_admin()
        yield

    application = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "DISHA (Disruption Intelligence & Safe Highway Advisor) backend for the "
            "NH-6 corridor: Guwahati → Shillong → Jowai → Silchar."
        ),
        lifespan=lifespan,
    )

    _wire_app_services(application, cfg)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_origin_regex=r"https://.*\.(vercel\.app|netlify\.app|onrender\.com)$",
        allow_credentials=cfg.cors_allow_credentials,
        allow_methods=cfg.cors_allow_methods,
        allow_headers=cfg.cors_allow_headers,
    )

    application.include_router(auth_router)
    application.include_router(health_router)
    application.include_router(corridor_router)
    application.include_router(routing_router)
    application.include_router(simulation_router)
    application.include_router(fleet_router)
    application.include_router(events_router)
    application.include_router(voice_router)
    application.include_router(extensions_router)

    return application


app = create_app()
