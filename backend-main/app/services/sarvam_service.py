"""Sarvam AI speech-to-text (Saaras) and text-to-speech (Bulbul) client."""

import base64
import io
import os
from typing import Callable, Optional, Tuple

import httpx
from sarvamai import SarvamAI
from sarvamai.core.api_error import ApiError
from sarvamai.errors import (
    BadGatewayError,
    BadRequestError,
    ContentTooLargeError,
    ForbiddenError,
    GatewayTimeoutError,
    InternalServerError,
    PaymentRequiredError,
    RequestTimeoutError,
    ServiceUnavailableError,
    TooManyRequestsError,
    UnauthorizedError,
    UnprocessableEntityError,
)

from app.core.config import Settings

MIME_TYPE_BY_FORMAT = {
    "wav": "audio/wav",
    "mp3": "audio/mpeg",
    "ogg": "audio/ogg",
    "opus": "audio/opus",
    "webm": "audio/webm",
    "flac": "audio/flac",
    "aac": "audio/aac",
    "m4a": "audio/mp4",
}


class SarvamServiceError(RuntimeError):
    """Domain error raised when Sarvam speech services are misconfigured or fail."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _sanitize_message(raw: object, secret: str) -> str:
    text = str(raw or "").strip()
    if secret:
        text = text.replace(secret, "***")
    return text or "Upstream speech service error."


class SarvamVoiceClient:
    """Thin wrapper around SarvamAI Saaras STT and Bulbul TTS with safe error mapping."""

    def __init__(
        self,
        settings: Settings,
        client_factory: Optional[Callable[[str], SarvamAI]] = None,
    ) -> None:
        self._settings = settings
        self._client_factory = client_factory

    def _resolve_api_key(self) -> str:
        # Prefer explicit settings value (including test overrides), falling back to process env.
        key = (self._settings.sarvam_api_key or os.getenv("SARVAM_API_KEY") or "").strip()
        if not key:
            raise SarvamServiceError(
                status_code=503,
                detail="Sarvam voice service is not configured (SARVAM_API_KEY is missing).",
            )
        return key

    def _build_client(self, api_key: str) -> SarvamAI:
        if self._client_factory is not None:
            return self._client_factory(api_key)
        return SarvamAI(
            api_subscription_key=api_key,
            timeout=self._settings.sarvam_timeout_sec,
        )

    @staticmethod
    def _map_exception(exc: Exception, api_key: str) -> SarvamServiceError:
        if isinstance(exc, SarvamServiceError):
            return exc
        if isinstance(exc, (PaymentRequiredError, TooManyRequestsError)):
            return SarvamServiceError(
                status_code=503,
                detail="Sarvam API credits exhausted or quota exceeded.",
            )
        if isinstance(exc, (UnauthorizedError, ForbiddenError)):
            return SarvamServiceError(
                status_code=503,
                detail="Sarvam API authentication failed; verify SARVAM_API_KEY.",
            )
        if isinstance(
            exc,
            (
                ServiceUnavailableError,
                GatewayTimeoutError,
                BadGatewayError,
                RequestTimeoutError,
                InternalServerError,
                httpx.HTTPError,
                TimeoutError,
                OSError,
            ),
        ):
            return SarvamServiceError(
                status_code=503,
                detail="Sarvam voice service is unreachable or timed out.",
            )
        if isinstance(exc, (BadRequestError, UnprocessableEntityError, ContentTooLargeError)):
            msg = _sanitize_message(getattr(exc, "body", None) or exc, api_key)
            return SarvamServiceError(
                status_code=422,
                detail=f"Sarvam rejected the voice payload: {msg}",
            )
        if isinstance(exc, ApiError):
            status = getattr(exc, "status_code", None)
            if status in (402, 429):
                return SarvamServiceError(
                    status_code=503,
                    detail="Sarvam API credits exhausted or quota exceeded.",
                )
            if status in (401, 403):
                return SarvamServiceError(
                    status_code=503,
                    detail="Sarvam API authentication failed; verify SARVAM_API_KEY.",
                )
            msg = _sanitize_message(getattr(exc, "body", None) or exc, api_key)
            return SarvamServiceError(
                status_code=502,
                detail=f"Sarvam API error: {msg}",
            )
        msg = _sanitize_message(exc, api_key)
        return SarvamServiceError(
            status_code=502,
            detail=f"Sarvam voice processing failed: {msg}",
        )

    def transcribe_hindi(
        self,
        *,
        audio_bytes: bytes,
        audio_format: str = "wav",
        language_code: str = "hi-IN",
    ) -> Tuple[str, Optional[str]]:
        """Transcribe short Hindi/Hinglish speech audio using Sarvam Saaras."""
        api_key = self._resolve_api_key()
        mime_type = MIME_TYPE_BY_FORMAT.get(audio_format, "audio/wav")
        filename = f"query.{audio_format}"

        try:
            client = self._build_client(api_key)
            resp = client.speech_to_text.transcribe(
                file=(filename, io.BytesIO(audio_bytes), mime_type),
                model=self._settings.sarvam_stt_model,
                mode=self._settings.sarvam_stt_mode,
                language_code=language_code,
            )
        except Exception as exc:
            raise self._map_exception(exc, api_key) from exc

        transcript = (getattr(resp, "transcript", None) or "").strip()
        if not transcript:
            raise SarvamServiceError(
                status_code=422,
                detail="No speech could be transcribed from the provided audio.",
            )
        detected_language = getattr(resp, "language_code", None)
        return transcript, detected_language

    def synthesize_hindi(self, text: str) -> Tuple[str, str]:
        """Synthesize short Hindi reply audio using Sarvam Bulbul."""
        api_key = self._resolve_api_key()
        codec = self._settings.sarvam_tts_codec

        try:
            client = self._build_client(api_key)
            resp = client.text_to_speech.convert(
                text=text,
                language_code="hi-IN",
                speaker=self._settings.sarvam_tts_speaker,
                model=self._settings.sarvam_tts_model,
                output_audio_codec=codec,
            )
        except Exception as exc:
            raise self._map_exception(exc, api_key) from exc

        audios = getattr(resp, "audios", None) or []
        if not audios or not isinstance(audios[0], str) or not audios[0].strip():
            raise SarvamServiceError(
                status_code=502,
                detail="Sarvam TTS returned an empty audio payload.",
            )
        try:
            base64.b64decode(audios[0], validate=True)
        except Exception as exc:
            raise SarvamServiceError(
                status_code=502,
                detail="Sarvam TTS returned invalid base64 audio.",
            ) from exc

        return audios[0], codec
