"""Application settings loaded from environment variables or defaults."""

from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.constants import CORRIDOR_ID, CORRIDOR_NAME, DataMode

_BACKEND_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Configuration for the DISHA FastAPI backend."""

    model_config = SettingsConfigDict(
        env_prefix="DISHA_",
        env_file=str(_BACKEND_ENV_FILE),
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

    # Sarvam AI voice pipeline settings (API key read from SARVAM_API_KEY env/.env; never exposed)
    sarvam_api_key: Optional[str] = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices("SARVAM_API_KEY", "DISHA_SARVAM_API_KEY"),
    )
    sarvam_stt_model: str = "saaras:v4"
    sarvam_stt_mode: str = "codemix"
    sarvam_tts_model: str = "bulbul:v3"
    sarvam_tts_speaker: str = "shubh"
    sarvam_tts_codec: str = "wav"
    sarvam_timeout_sec: float = 15.0

    # Authentication & role-based access settings (stored in env/.env; never hardcoded)
    auth_secret_key: Optional[str] = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices("DISHA_AUTH_SECRET_KEY", "AUTH_SECRET_KEY"),
    )
    auth_token_ttl_min: int = 480
    admin_invite_code: Optional[str] = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices("DISHA_ADMIN_INVITE_CODE", "ADMIN_INVITE_CODE"),
    )
    seed_admin_email: Optional[str] = Field(
        default=None,
        validation_alias=AliasChoices("DISHA_SEED_ADMIN_EMAIL", "SEED_ADMIN_EMAIL"),
    )
    seed_admin_password: Optional[str] = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices("DISHA_SEED_ADMIN_PASSWORD", "SEED_ADMIN_PASSWORD"),
    )
    seed_admin_name: str = "DISHA Admin"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
