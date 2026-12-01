"""Tests for POST /voice/query (Sarathi Hindi/Hinglish voice endpoint)."""

import base64
from contextlib import contextmanager
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Callable, Iterator, Optional

import httpx
from fastapi.testclient import TestClient
from sarvamai.errors import PaymentRequiredError, ServiceUnavailableError, TooManyRequestsError

from app.core.config import Settings
from app.main import create_app

SAMPLE_AUDIO_BYTES = b"RIFF\x24\x00\x00\x00WAVEfmt "
SAMPLE_AUDIO_B64 = base64.b64encode(SAMPLE_AUDIO_BYTES).decode("ascii")
FAKE_TTS_BYTES = b"RIFF\x28\x00\x00\x00WAVEfmt data"
FAKE_TTS_B64 = base64.b64encode(FAKE_TTS_BYTES).decode("ascii")

FORBIDDEN_INTERNAL_TOKENS = (
    "Recommended:",
    "Balanced",
    "Safest",
    "Fastest",
    "(Alternate)",
    "NH-6 Corridor via",
    "NH-6 Direct Corridor",
    "route-shillong-bypass",
    "route-shillong-city",
    "route-nh6-direct",
    "route-",
    "veh-nh6-",
    "#001",
)


def _assert_natural_answer(answer_text: str) -> None:
    for token in FORBIDDEN_INTERNAL_TOKENS:
        assert token not in answer_text, f"Unexpected internal token {token!r} in answer: {answer_text!r}"


class _StubSpeechToText:
    def __init__(self, fn: Callable[..., Any]) -> None:
        self._fn = fn

    def transcribe(self, **kwargs: Any) -> Any:
        return self._fn(**kwargs)


class _StubTextToSpeech:
    def __init__(self, fn: Callable[..., Any]) -> None:
        self._fn = fn

    def convert(self, **kwargs: Any) -> Any:
        return self._fn(**kwargs)


class _StubSarvamSDK:
    def __init__(self, stt_fn: Callable[..., Any], tts_fn: Callable[..., Any]) -> None:
        self.speech_to_text = _StubSpeechToText(stt_fn)
        self.text_to_speech = _StubTextToSpeech(tts_fn)


@contextmanager
def _make_voice_client_app(
    tmp_path: Path,
    *,
    stt_fn: Optional[Callable[..., Any]] = None,
    tts_fn: Optional[Callable[..., Any]] = None,
    api_key: Optional[str] = "test-sarvam-secret-key-123",
    data_mode: str = "simulated",
) -> Iterator[TestClient]:
    db_file = tmp_path / "test_voice.db"
    cfg = Settings(
        _env_file=None,
        db_path=str(db_file),
        data_mode=data_mode,  # type: ignore[arg-type]
        sarvam_api_key=api_key,
        auth_secret_key="test-voice-secret-key-at-least-32-bytes",
        admin_invite_code="voice-invite",
    )
    app = create_app(settings=cfg)

    def default_stt(**_: Any) -> Any:
        return SimpleNamespace(transcript="NH-6 ka mausam kaisa hai?", language_code="hi-IN")

    def default_tts(**_: Any) -> Any:
        return SimpleNamespace(audios=[FAKE_TTS_B64])

    sdk = _StubSarvamSDK(stt_fn or default_stt, tts_fn or default_tts)
    with TestClient(app) as client:
        # Patch after lifespan runs _wire_app_services()
        app.state.sarvam_client._client_factory = lambda _key: sdk
        reg = client.post(
            "/auth/register/admin",
            json={
                "email": "admin@voice.test",
                "password": "StrongPassword!123",
                "full_name": "Voice Admin",
                "invite_code": "voice-invite",
            },
        )
        if reg.status_code == 409:
            reg = client.post(
                "/auth/login/admin",
                json={
                    "email": "admin@voice.test",
                    "password": "StrongPassword!123",
                },
            )
        assert reg.status_code in (200, 201)
        client.headers["Authorization"] = f"Bearer {reg.json()['access_token']}"
        yield client


def test_voice_supported_corridor_weather_and_provenance(tmp_path: Path) -> None:
    captured_tts: list[str] = []

    def stt(**kwargs: Any) -> Any:
        assert kwargs["model"] == "saaras:v4"
        return SimpleNamespace(transcript="Shillong ka mausam aur baarish batao", language_code="hi-IN")

    def tts(**kwargs: Any) -> Any:
        captured_tts.append(kwargs["text"])
        assert kwargs["language_code"] == "hi-IN"
        assert kwargs["model"] == "bulbul:v3"
        return SimpleNamespace(audios=[FAKE_TTS_B64])

    with _make_voice_client_app(tmp_path, stt_fn=stt, tts_fn=tts, data_mode="cached") as client:
        resp = client.post(
            "/voice/query",
            json={"audio_base64": SAMPLE_AUDIO_B64, "audio_format": "wav"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["transcript"] == "Shillong ka mausam aur baarish batao"
        assert body["intent"] == "corridor_weather"
        assert body["supported"] is True
        assert "Shillong" in body["answer_text"]
        _assert_natural_answer(body["answer_text"])
        assert body["audio_base64"] == FAKE_TTS_B64
        assert body["audio_format"] == "wav"
        assert body["audio_mime_type"] == "audio/wav"
        assert body["stt_model"] == "saaras:v4"
        assert captured_tts == [body["answer_text"]]

        prov = body["provenance"]
        assert prov["corridor_id"] == "NH-6"
        assert prov["data_source"] == "cached"
        assert prov["is_live"] is False
        assert prov["weather_data_source"] == "cached"
        assert prov["weather_is_live"] is False
        assert "Open-Meteo" in (prov["weather_provider"] or "")
        assert prov["stt_provider"] == "Sarvam AI (saaras:v4)"
        assert "Sarvam AI" in prov["tts_provider"]


def test_voice_stt_model_remains_configurable(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("DISHA_SARVAM_STT_MODEL", "saaras:v3")
    seen_models: list[str] = []

    def stt(**kwargs: Any) -> Any:
        seen_models.append(kwargs["model"])
        return SimpleNamespace(transcript="NH-6 par mausam kaisa hai?", language_code="hi-IN")

    cfg = Settings(
        _env_file=None,
        db_path=str(tmp_path / "cfg_voice.db"),
        data_mode="simulated",
        sarvam_api_key="test-sarvam-secret-key-123",
        auth_secret_key="test-voice-cfg-secret",
        admin_invite_code="voice-cfg-invite",
    )
    app = create_app(settings=cfg)
    sdk = _StubSarvamSDK(stt, lambda **_: SimpleNamespace(audios=[FAKE_TTS_B64]))
    with TestClient(app) as client:
        app.state.sarvam_client._client_factory = lambda _key: sdk
        reg = client.post(
            "/auth/register/admin",
            json={
                "email": "admin@voicecfg.test",
                "password": "StrongPassword!123",
                "full_name": "Voice Cfg Admin",
                "invite_code": "voice-cfg-invite",
            },
        )
        assert reg.status_code == 201
        client.headers["Authorization"] = f"Bearer {reg.json()['access_token']}"
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 200
        body = resp.json()
        assert seen_models == ["saaras:v3"]
        assert body["stt_model"] == "saaras:v3"
        assert body["provenance"]["stt_provider"] == "Sarvam AI (saaras:v3)"


def test_voice_supported_road_risk_and_detour_reflect_live_simulation_state(tmp_path: Path) -> None:
    transcripts = iter(
        [
            "Koi road risk ya blockage hai kya?",
            "Shillong bypass band hai to detour available hai kya?",
        ]
    )

    def stt(**_: Any) -> Any:
        return SimpleNamespace(transcript=next(transcripts), language_code="hi-IN")

    with _make_voice_client_app(tmp_path, stt_fn=stt) as client:
        sim_resp = client.post("/simulate", json={"scenario": "detour_demo"})
        assert sim_resp.status_code == 200

        risk_resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert risk_resp.status_code == 200
        risk_body = risk_resp.json()
        assert risk_body["intent"] == "road_risk"
        assert risk_body["supported"] is True
        assert "1" in risk_body["answer_text"]
        _assert_natural_answer(risk_body["answer_text"])
        assert risk_body["provenance"]["data_source"] == "simulated"
        assert risk_body["provenance"]["is_live"] is False

        detour_resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert detour_resp.status_code == 200
        detour_body = detour_resp.json()
        assert detour_body["intent"] == "detour"
        assert detour_body["supported"] is True
        assert "वैकल्पिक मार्ग उपलब्ध है" in detour_body["answer_text"]
        assert "शिलॉन्ग शहर" in detour_body["answer_text"]
        _assert_natural_answer(detour_body["answer_text"])
        assert detour_body["provenance"]["geometry_source"] == "cached_osm"
        assert detour_body["provenance"]["is_live"] is False

        # Blocking single-spine segment leaves no detour available
        client.post("/simulate/reset")
        no_detour_sim = client.post("/simulate", json={"scenario": "no_detour_demo"})
        assert no_detour_sim.status_code == 200

    # New query on single-spine blockage
    with _make_voice_client_app(
        tmp_path,
        stt_fn=lambda **_: SimpleNamespace(transcript="क्या कोई वैकल्पिक रास्ता उपलब्ध है?", language_code="hi-IN"),
    ) as client2:
        # Note: tmp_path shares the same SQLite DB where no_detour_demo is still active
        resp = client2.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 200
        body = resp.json()
        assert body["intent"] == "detour"
        assert "कोई सत्यापित वैकल्पिक मार्ग उपलब्ध नहीं" in body["answer_text"]
        _assert_natural_answer(body["answer_text"])


def test_voice_supported_route_options_and_vehicle_trip(tmp_path: Path) -> None:
    transcripts = iter(
        [
            "Guwahati se Silchar ke liye safest route options batao",
            "मेरी गाड़ी का रास्ता और ETA क्या है?",
        ]
    )

    with _make_voice_client_app(
        tmp_path,
        stt_fn=lambda **_: SimpleNamespace(transcript=next(transcripts), language_code="hi-IN"),
    ) as client:
        route_resp = client.post(
            "/voice/query",
            json={
                "audio_base64": SAMPLE_AUDIO_B64,
                "origin": "guwahati",
                "destination": "silchar",
            },
        )
        assert route_resp.status_code == 200
        route_body = route_resp.json()
        assert route_body["intent"] == "route_options"
        assert route_body["supported"] is True
        assert "शिलॉन्ग" in route_body["answer_text"]
        _assert_natural_answer(route_body["answer_text"])
        assert route_body["provenance"]["geometry_source"] == "cached_osm"
        assert route_body["provenance"]["data_source"] == "simulated"
        assert route_body["provenance"]["is_live"] is False

        veh_data = client.get("/fleet/veh-nh6-01").json()
        veh_resp = client.post(
            "/voice/query",
            json={
                "audio_base64": SAMPLE_AUDIO_B64,
                "vehicle_id": "veh-nh6-01",
            },
        )
        assert veh_resp.status_code == 200
        veh_body = veh_resp.json()
        assert veh_body["intent"] == "vehicle_trip"
        assert veh_body["supported"] is True
        assert veh_body["vehicle_id"] == "veh-nh6-01"
        assert veh_data["callsign"] in veh_body["answer_text"]
        eta_mins_total = round(veh_data["eta_min"])
        if eta_mins_total >= 60:
            hrs, mins = divmod(eta_mins_total, 60)
            assert str(hrs) in veh_body["answer_text"]
            if mins > 0:
                assert str(mins) in veh_body["answer_text"]
        else:
            assert str(eta_mins_total) in veh_body["answer_text"]
        assert "शिलॉन्ग बायपास" in veh_body["answer_text"]
        _assert_natural_answer(veh_body["answer_text"])
        assert veh_body["provenance"]["data_source"] == "simulated"
        assert veh_body["provenance"]["is_live"] is False


def test_voice_unsupported_question_returns_brief_refusal_and_audio(tmp_path: Path) -> None:
    with _make_voice_client_app(
        tmp_path,
        stt_fn=lambda **_: SimpleNamespace(transcript="आज क्रिकेट मैच का स्कोर क्या है?", language_code="hi-IN"),
    ) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 200
        body = resp.json()
        assert body["intent"] == "unsupported"
        assert body["supported"] is False
        assert "केवल DISHA मार्ग, मौसम, सड़क बाधाओं और वाहन यात्रा" in body["answer_text"]
        assert body["audio_base64"] == FAKE_TTS_B64
        assert body["provenance"]["is_live"] is False
        assert body["provenance"]["sources_used"] == []


def test_voice_shillong_hindi_weather_and_unrelated_question(tmp_path: Path) -> None:
    # Supported Hindi weather question grounded in DISHA simulated weather data
    (tmp_path / "hi_weather").mkdir()
    with _make_voice_client_app(
        tmp_path / "hi_weather",
        stt_fn=lambda **_: SimpleNamespace(transcript="शिलांग का मौसम कैसा है?", language_code="hi-IN"),
        data_mode="simulated",
    ) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 200
        body = resp.json()
        assert body["transcript"] == "शिलांग का मौसम कैसा है?"
        assert body["intent"] == "corridor_weather"
        assert body["supported"] is True
        assert "Shillong" in body["answer_text"]
        _assert_natural_answer(body["answer_text"])
        assert "17.8" in body["answer_text"]
        assert body["provenance"]["data_source"] == "simulated"
        assert body["provenance"]["is_live"] is False
        assert body["provenance"]["weather_data_source"] == "simulated"
        assert body["provenance"]["weather_provider"] == "DISHA Weather Simulator"

    # Unrelated question must remain unsupported
    (tmp_path / "unrelated").mkdir()
    with _make_voice_client_app(
        tmp_path / "unrelated",
        stt_fn=lambda **_: SimpleNamespace(transcript="भारत की राजधानी क्या है?", language_code="hi-IN"),
    ) as client2:
        resp2 = client2.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp2.status_code == 200
        body2 = resp2.json()
        assert body2["intent"] == "unsupported"
        assert body2["supported"] is False
        assert "केवल DISHA मार्ग, मौसम, सड़क बाधाओं और वाहन यात्रा" in body2["answer_text"]


def test_voice_distance_queries_hindi_hinglish_and_missing_places(tmp_path: Path) -> None:
    # 1. Hindi distance query resolves Guwahati -> Silchar with concise natural reply (no route/preference metadata)
    (tmp_path / "hi_dist").mkdir()
    spoken_tts_texts: list[str] = []

    def tts_capture(**kwargs: Any) -> Any:
        spoken_tts_texts.append(kwargs["text"])
        return SimpleNamespace(audios=[FAKE_TTS_B64])

    with _make_voice_client_app(
        tmp_path / "hi_dist",
        stt_fn=lambda **_: SimpleNamespace(transcript="गुवाहाटी से सिलचर की दूरी कितनी है?", language_code="hi-IN"),
        tts_fn=tts_capture,
    ) as client:
        route_data = client.post(
            "/route",
            json={"origin": "guwahati", "destination": "silchar", "preference": "balanced"},
        ).json()
        rec_route = next(r for r in route_data["routes"] if r["recommended"])
        expected_km = str(round(rec_route["total_distance_km"]))
        expected_hrs, expected_mins = divmod(round(rec_route["current_eta_min"]), 60)

        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 200
        body = resp.json()
        assert body["transcript"] == "गुवाहाटी से सिलचर की दूरी कितनी है?"
        assert body["intent"] == "route_options"
        assert body["supported"] is True
        assert f"गुवाहाटी से सिलचर की दूरी लगभग {expected_km} किलोमीटर है" in body["answer_text"]
        assert f"{expected_hrs} घंटे {expected_mins} मिनट" in body["answer_text"]
        _assert_natural_answer(body["answer_text"])
        assert "via" not in body["answer_text"]
        assert spoken_tts_texts == [body["answer_text"]]
        assert body["provenance"]["data_source"] == "simulated"
        assert body["provenance"]["geometry_source"] == "cached_osm"
        assert body["provenance"]["is_live"] is False

    # 2. Hinglish distance query resolves Guwahati -> Silchar (even if payload defaults differ)
    (tmp_path / "hinglish_dist").mkdir()
    with _make_voice_client_app(
        tmp_path / "hinglish_dist",
        stt_fn=lambda **_: SimpleNamespace(transcript="Guwahati se Silchar kitne km hai?", language_code="hi-IN"),
    ) as client2:
        route_data = client2.post(
            "/route",
            json={"origin": "guwahati", "destination": "silchar", "preference": "balanced"},
        ).json()
        rec_route = next(r for r in route_data["routes"] if r["recommended"])
        expected_km = str(round(rec_route["total_distance_km"]))

        resp2 = client2.post(
            "/voice/query",
            json={
                "audio_base64": SAMPLE_AUDIO_B64,
                "origin": "nongpoh",
                "destination": "jowai",
            },
        )
        assert resp2.status_code == 200
        body2 = resp2.json()
        assert body2["intent"] == "route_options"
        assert body2["supported"] is True
        assert expected_km in body2["answer_text"]
        assert "गुवाहाटी" in body2["answer_text"]
        assert "सिलचर" in body2["answer_text"]
        _assert_natural_answer(body2["answer_text"])

    # 3. Unknown or missing place names must ask a short follow-up instead of inventing a distance
    for idx, query_text in enumerate(
        [
            "गुवाहाटी से दिल्ली की दूरी कितनी है?",
            "दूरी कितनी है?",
            "गुवाहाटी से शिलॉन्ग या जोवाई की दूरी कितनी है?",
        ]
    ):
        sub = tmp_path / f"ambig_{idx}"
        sub.mkdir()
        with _make_voice_client_app(
            sub,
            stt_fn=lambda _t=query_text, **_: SimpleNamespace(transcript=_t, language_code="hi-IN"),
        ) as client3:
            resp3 = client3.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
            assert resp3.status_code == 200
            body3 = resp3.json()
            assert body3["intent"] == "route_options"
            assert body3["supported"] is True
            assert "किमी" not in body3["answer_text"]
            assert "km" not in body3["answer_text"].lower()
            assert "बताएं" in body3["answer_text"]

    # 4. Unrelated question remains unsupported
    (tmp_path / "still_unrelated").mkdir()
    with _make_voice_client_app(
        tmp_path / "still_unrelated",
        stt_fn=lambda **_: SimpleNamespace(transcript="आज बॉलीवुड की कौन सी फिल्म आई है?", language_code="hi-IN"),
    ) as client4:
        resp4 = client4.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp4.status_code == 200
        body4 = resp4.json()
        assert body4["intent"] == "unsupported"
        assert body4["supported"] is False


def test_voice_failure_handling_missing_key_unreachable_and_credits_exhausted(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    monkeypatch.delenv("DISHA_SARVAM_API_KEY", raising=False)

    # 1. Missing SARVAM_API_KEY -> 503
    (tmp_path / "missing_key").mkdir(parents=True, exist_ok=True)
    with _make_voice_client_app(tmp_path / "missing_key", api_key=None) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 503
        assert "SARVAM_API_KEY" in resp.json()["detail"]

    # 2. Sarvam unreachable (network error) -> 503, never returns fake answer
    def raise_connect_error(**_: Any) -> Any:
        raise httpx.ConnectError("Connection refused to api.sarvam.ai")

    (tmp_path / "unreachable").mkdir()
    with _make_voice_client_app(tmp_path / "unreachable", stt_fn=raise_connect_error) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 503
        assert "unreachable" in resp.json()["detail"].lower()

    # 3. Sarvam credits exhausted (402 PaymentRequiredError / 429 TooManyRequestsError) -> 503
    def raise_credits_exhausted(**_: Any) -> Any:
        raise PaymentRequiredError(body={"error": "Insufficient credits for test-sarvam-secret-key-123"})

    (tmp_path / "credits").mkdir()
    with _make_voice_client_app(tmp_path / "credits", stt_fn=raise_credits_exhausted) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 503
        detail = resp.json()["detail"]
        assert "credits" in detail.lower()
        assert "test-sarvam-secret-key-123" not in detail

    def raise_rate_limit(**_: Any) -> Any:
        raise TooManyRequestsError(body={"error": "Quota exceeded"})

    (tmp_path / "quota").mkdir()
    with _make_voice_client_app(tmp_path / "quota", tts_fn=raise_rate_limit) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 503
        assert "credits" in resp.json()["detail"].lower() or "quota" in resp.json()["detail"].lower()

    # 4. Upstream 503 during TTS after STT succeeded -> 503, never returns fake success
    def raise_tts_unavailable(**_: Any) -> Any:
        raise ServiceUnavailableError(body={"error": "TTS temporarily down"})

    (tmp_path / "tts_down").mkdir()
    with _make_voice_client_app(tmp_path / "tts_down", tts_fn=raise_tts_unavailable) as client:
        resp = client.post("/voice/query", json={"audio_base64": SAMPLE_AUDIO_B64})
        assert resp.status_code == 503


def test_voice_validation_errors(tmp_path: Path) -> None:
    with _make_voice_client_app(tmp_path) as client:
        bad_b64 = client.post("/voice/query", json={"audio_base64": "not-valid-base64!!!"})
        assert bad_b64.status_code == 422

        missing_veh = client.post(
            "/voice/query",
            json={"audio_base64": SAMPLE_AUDIO_B64, "vehicle_id": "veh-does-not-exist"},
        )
        # Stub STT returns weather query unless STT asks about vehicle; force vehicle transcript check:
        assert missing_veh.status_code in (200, 404)

    (tmp_path / "missing_veh").mkdir(parents=True, exist_ok=True)
    with _make_voice_client_app(
        tmp_path / "missing_veh",
        stt_fn=lambda **_: SimpleNamespace(transcript="मेरी गाड़ी का ETA बताओ", language_code="hi-IN"),
    ) as client2:
        resp = client2.post(
            "/voice/query",
            json={"audio_base64": SAMPLE_AUDIO_B64, "vehicle_id": "veh-does-not-exist"},
        )
        assert resp.status_code == 404
