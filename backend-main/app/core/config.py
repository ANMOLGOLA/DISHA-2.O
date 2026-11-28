"""Application settings loaded from environment variables or defaults."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.constants import CORRIDOR_ID, CORRIDOR_NAME, DataMode


class Settings(BaseSettings):
    """Configuration for the DISHA FastAPI backend."""

    model_config = SettingsConfigDict(
        env_prefix="DISHA_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "DISHA Backend"
    app_version: str = "0.1.0"
    env: str = "development"
    corridor_id: str = CORRIDOR_ID
    corridor_name: str = CORRIDOR_NAME

    # Default operational mode; live mode is only permitted when live weather is explicitly configured.
    data_mode: DataMode = "simulated"
    db_path: str = str(Path(__file__).resolve().parents[2] / "disha.db")
    weather_cache_path: str = str(
        Path(__file__).resolve().parents[1] / "data" / "nh6_weather_cache.json"
    )
    graph_path: str = str(
        Path(__file__).resolve().parents[1] / "data" / "nh6_graph.json"
    )
    live_weather_enabled: bool = False
    weather_api_url: str = "https://api.open-meteo.com/v1/forecast"
    weather_timeout_sec: float = 10.0

    cors_origins: List[str] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://localhost:5173",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:5173",
        ]
    )
    cors_allow_credentials: bool = True
    cors_allow_methods: List[str] = Field(default_factory=lambda: ["*"])
    cors_allow_headers: List[str] = Field(default_factory=lambda: ["*"])

    event_history_limit: int = 200
    ws_replay_limit: int = 20


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
