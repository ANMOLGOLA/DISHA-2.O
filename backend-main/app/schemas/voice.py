"""Schemas for POST /voice/query (Sarathi Hindi/Hinglish voice assistant)."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

from app.core.constants import CORRIDOR_ID, DataSource, GeometrySource, RoutePreference
from app.schemas.common import utc_now_iso

AudioFormat = Literal["wav", "mp3", "ogg", "opus", "webm", "flac", "aac", "m4a"]
VoiceLanguageCode = Literal["hi-IN", "unknown"]
VoiceIntent = Literal[
    "corridor_weather",
    "road_risk",
    "route_options",
    "detour",
    "vehicle_trip",
    "unsupported",
]


class SarathiVoiceQueryRequest(BaseModel):
    """Request payload for POST /voice/query."""

    audio_base64: str = Field(
        ...,
        min_length=1,
        description="Base64-encoded short audio clip (optionally prefixed with a data URI header).",
    )
    audio_format: AudioFormat = Field(
        default="wav",
        description="Audio container/codec format of the input clip.",
    )
    language_code: VoiceLanguageCode = Field(
        default="hi-IN",
        description="Expected input speech language code ('hi-IN' for Hindi/Hinglish, or 'unknown').",
    )
    vehicle_id: Optional[str] = Field(
        default=None,
        description="Optional selected fleet vehicle ID (e.g., 'veh-nh6-01') for trip route/ETA queries.",
    )
    origin: str = Field(
        default="guwahati",
        description="Optional origin place ID or name for route/detour questions.",
    )
    destination: str = Field(
        default="silchar",
        description="Optional destination place ID or name for route/detour questions.",
    )
    preference: RoutePreference = Field(
        default="balanced",
        description="Preferred route optimization criteria when evaluating routes or detours.",
    )


class VoiceProvenance(BaseModel):
    """Explicit data and speech-provider provenance for Sarathi voice responses."""

    corridor_id: str = CORRIDOR_ID
    data_source: DataSource
    is_live: bool = False
    weather_data_source: Optional[DataSource] = None
    weather_is_live: Optional[bool] = None
    weather_provider: Optional[str] = None
    geometry_source: Optional[GeometrySource] = None
    stt_provider: str = "Sarvam AI (saaras:v4)"
    tts_provider: str = "Sarvam AI (bulbul:v3)"
    sources_used: List[str] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class SarathiVoiceQueryResponse(BaseModel):
    """Response payload for POST /voice/query."""

    transcript: str
    detected_language: Optional[str] = None
    intent: VoiceIntent
    supported: bool
    answer_text: str
    audio_base64: str
    audio_format: str = "wav"
    audio_mime_type: str = "audio/wav"
    stt_model: str
    tts_model: str
    tts_speaker: str
    vehicle_id: Optional[str] = None
    provenance: VoiceProvenance
