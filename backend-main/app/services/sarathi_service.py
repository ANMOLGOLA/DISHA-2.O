"""Sarathi Hindi/Hinglish voice query orchestration grounded in DISHA services."""

import base64
import binascii
import re
from typing import Dict, List, Optional, Tuple

import anyio

from app.core.config import Settings
from app.core.constants import DataMode, DataSource, RoutePreference
from app.schemas.auth import UserPublic
from app.schemas.corridor import SegmentGeoJsonFeature
from app.schemas.routing import RouteRequest
from app.schemas.voice import (
    SarathiVoiceQueryRequest,
    SarathiVoiceQueryResponse,
    VoiceIntent,
    VoiceProvenance,
)
from app.services.corridor_service import CorridorService
from app.services.fleet_service import FleetService, VehicleNotFoundError
from app.services.routing_service import RoutingService
from app.services.sarvam_service import MIME_TYPE_BY_FORMAT, SarvamVoiceClient


class VehicleAccessDeniedError(PermissionError):
    """Raised when a driver requests telemetry for a vehicle not assigned to them."""

MAX_AUDIO_BYTES = 5 * 1024 * 1024

UNSUPPORTED_REPLY_HI = (
    "माफ़ कीजिए, सारथी केवल DISHA मार्ग, मौसम, सड़क बाधाओं और वाहन यात्रा की जानकारी में ही मदद कर सकता है।"
)

PLACE_ALIASES: Dict[str, Tuple[str, ...]] = {
    "guwahati": ("guwahati", "गुवाहाटी", "गौहाटी"),
    "jorabat": ("jorabat", "जोराबाट", "जोराबात"),
    "nongpoh": ("nongpoh", "नोंगपोह"),
    "sumer": ("sumer", "सुमेर"),
    "umiam": ("umiam", "उमियम"),
    "shillong": ("shillong", "शिलॉन्ग", "शिलांग", "शिलॉग", "शिलोंग", "शिलॉन"),
    "mawryngkneng": ("mawryngkneng", "मावरिंगकनेंग", "मावरींगनेग"),
    "jowai": ("jowai", "जोवाई"),
    "khliehriat": ("khliehriat", "खलीहरियात", "खलिहरियात"),
    "lumshnong": ("lumshnong", "लुमशनोंग"),
    "badarpur": ("badarpur", "बदरपुर"),
    "silchar": ("silchar", "सिलचर"),
}

PLACE_NAME_HI: Dict[str, str] = {
    "guwahati": "गुवाहाटी",
    "jorabat": "जोराबाट",
    "nongpoh": "नोंगपोह",
    "sumer": "सुमेर",
    "umiam": "उमियम",
    "shillong": "शिलॉन्ग",
    "mawryngkneng": "मावरिंगकनेंग",
    "jowai": "जोवाई",
    "khliehriat": "खलीहरियात",
    "lumshnong": "लुमशनोंग",
    "badarpur": "बदरपुर",
    "silchar": "सिलचर",
}

CONDITION_HI: Dict[str, str] = {
    "partly_cloudy": "आंशिक बादल",
    "overcast": "घने बादल",
    "fog": "कोहरा",
    "light_rain": "हल्की बारिश",
    "moderate_rain": "मध्यम बारिश",
    "heavy_rain": "तेज़ बारिश",
    "clear": "साफ़ मौसम",
}

VEHICLE_STATUS_HI: Dict[str, str] = {
    "en_route": "यात्रा पर",
    "rerouted": "वैकल्पिक मार्ग पर",
    "holding": "रुका हुआ",
    "stopped": "रुका हुआ",
    "blocked": "अवरुद्ध",
    "delayed": "विलंबित",
    "arrived": "गंतव्य पर पहुँच चुका",
}

ROUTE_LABEL_HI: Dict[str, str] = {
    "route-shillong-bypass": "शिलॉन्ग बायपास",
    "route-shillong-city": "शिलॉन्ग शहर",
    "route-nh6-direct": "मुख्य NH-6",
}

RISK_LEVEL_HI: Dict[str, str] = {
    "low": "कम",
    "moderate": "मध्यम",
    "high": "उच्च",
}

VEHICLE_KEYWORDS = (
    "vehicle",
    "truck",
    "fleet",
    "gaadi",
    "gadi",
    "vahan",
    "eta",
    "trip",
    "pahunche",
    "pahunchega",
    "pahunch",
    "kab",
    "गाड़ी",
    "गाडी",
    "ट्रक",
    "वाहन",
    "ईटीए",
    "यात्रा",
    "पहुंच",
    "पहुँच",
    "पहुंचेग",
    "पहुँचेग",
)

DETOUR_KEYWORDS = (
    "detour",
    "alternate",
    "alternative",
    "bypass",
    "reroute",
    "divert",
    "diversion",
    "doosra rasta",
    "dusra rasta",
    "वैकल्पिक",
    "बाईपास",
    "डायवर्जन",
    "डीटोर",
    "डिटोर",
    "अल्टरनेट",
    "दूसरा रास्ता",
    "दूसरा मार्ग",
    "मोड़",
)

WEATHER_KEYWORDS = (
    "weather",
    "rain",
    "rainfall",
    "fog",
    "mist",
    "wind",
    "temp",
    "temperature",
    "storm",
    "cloudy",
    "visibility",
    "mausam",
    "mausum",
    "mosam",
    "mosum",
    "barish",
    "baarish",
    "kohra",
    "dhund",
    "dhundh",
    "baadal",
    "badal",
    "toofan",
    "aandhi",
    "hawa",
    "मौसम",
    "मॉसम",
    "वेदर",
    "बारिश",
    "बरसात",
    "बूंदाबांदी",
    "बूँदाबाँदी",
    "कोहरा",
    "धुंध",
    "धुँध",
    "बादल",
    "तापमान",
    "हवा",
    "तूफ़ान",
    "तूफान",
    "आंधी",
    "आँधी",
    "दृश्यता",
    "ठंड",
    "गर्मी",
)

RISK_KEYWORDS = (
    "risk",
    "hazard",
    "disruption",
    "blocked",
    "block",
    "landslide",
    "closure",
    "closed",
    "danger",
    "alert",
    "khatra",
    "bandh",
    "bhuskhalan",
    "halat",
    "haalat",
    "sadak",
    "रिस्क",
    "ब्लॉक",
    "ब्लॉकेज",
    "लैंडस्लाइड",
    "अवरोध",
    "अवरुद्ध",
    "बाधा",
    "खतरा",
    "जोखिम",
    "भूस्खलन",
    "चेतावनी",
    "बंद",
    "सड़क",
    "हालात",
)

ROUTE_KEYWORDS = (
    "route",
    "routes",
    "option",
    "options",
    "safest",
    "fastest",
    "balanced",
    "rasta",
    "raasta",
    "marg",
    "मार्ग",
    "रास्ता",
    "रास्ते",
    "रूट",
    "विकल्प",
)

DISTANCE_KEYWORDS = (
    "distance",
    "km",
    "kms",
    "kilometer",
    "kilometers",
    "kilometre",
    "kilometres",
    "how far",
    "doori",
    "duri",
    "kitni dur",
    "kitna dur",
    "दूरी",
    "कितनी दूर",
    "किलोमीटर",
    "किमी",
    "डिस्टेंस",
)


def _contains_any(text: str, keywords: Tuple[str, ...]) -> bool:
    for kw in keywords:
        if kw.isascii():
            if re.search(rf"\b{re.escape(kw)}\w*", text):
                return True
        elif kw in text:
            return True
    return False


def _extract_vehicle_id(text: str) -> Optional[str]:
    match = re.search(r"\bveh-nh6-\d+\b", text)
    return match.group(0) if match else None


def _extract_place_id(text: str) -> Optional[str]:
    places = _extract_ordered_places(text)
    return places[0] if places else None


def _extract_ordered_places(text: str, extra_place_ids: Optional[List[str]] = None) -> List[str]:
    """Extract NH-6 place IDs mentioned in transcript in order of appearance."""
    alias_table: Dict[str, List[str]] = {
        pid: list(aliases) for pid, aliases in PLACE_ALIASES.items()
    }
    for pid in extra_place_ids or []:
        key = pid.strip().lower()
        if key and key not in alias_table:
            alias_table[key] = [key]

    matches: List[Tuple[int, int, str]] = []
    for place_id, aliases in alias_table.items():
        for alias in aliases:
            if alias.isascii():
                for m in re.finditer(rf"\b{re.escape(alias)}\b", text):
                    matches.append((m.start(), m.end(), place_id))
            else:
                start = 0
                while True:
                    idx = text.find(alias, start)
                    if idx == -1:
                        break
                    matches.append((idx, idx + len(alias), place_id))
                    start = idx + len(alias)

    # Prefer earlier start, then longer match to avoid partial overlaps
    matches.sort(key=lambda item: (item[0], -(item[1] - item[0])))
    ordered: List[str] = []
    last_end = -1
    for start, end, place_id in matches:
        if start < last_end:
            continue
        last_end = end
        ordered.append(place_id)
    return ordered


def _is_distance_query(text: str) -> bool:
    return _contains_any(text, DISTANCE_KEYWORDS)


def _format_eta_hi(eta_min: float) -> str:
    total_mins = max(1, int(round(eta_min)))
    hours, mins = divmod(total_mins, 60)
    if hours > 0 and mins > 0:
        hr_unit = "घंटा" if hours == 1 else "घंटे"
        return f"{hours} {hr_unit} {mins} मिनट"
    if hours > 0:
        hr_unit = "घंटा" if hours == 1 else "घंटे"
        return f"{hours} {hr_unit}"
    return f"{mins} मिनट"


def _spoken_route_label(route_id: Optional[str]) -> str:
    if not route_id:
        return "मुख्य NH-6"
    if route_id in ROUTE_LABEL_HI:
        return ROUTE_LABEL_HI[route_id]
    lower = route_id.lower()
    if "bypass" in lower:
        return "शिलॉन्ग बायपास"
    if "city" in lower:
        return "शिलॉन्ग शहर"
    return "मुख्य NH-6"


def _spoken_segment_label(feature: SegmentGeoJsonFeature) -> str:
    orig = PLACE_NAME_HI.get(
        feature.properties.from_place_id,
        feature.properties.from_place_id.title(),
    )
    dest = PLACE_NAME_HI.get(
        feature.properties.to_place_id,
        feature.properties.to_place_id.title(),
    )
    if orig == dest:
        return orig
    return f"{orig} से {dest} के बीच"


def _infer_route_preference(text: str, default: RoutePreference) -> RoutePreference:
    if any(k in text for k in ("safest", "safe", "सुरक्षित", "surakshit")):
        return "safest"
    if any(k in text for k in ("fastest", "fast", "तेज", "तेज़", "jaldi", "जल्दी")):
        return "fastest"
    return default


def decode_audio_base64(raw_b64: str) -> bytes:
    """Decode base64 audio payload (with optional data-URI prefix) and enforce size limits."""
    cleaned = raw_b64.strip()
    if "," in cleaned and cleaned.lower().startswith("data:"):
        cleaned = cleaned.split(",", 1)[1].strip()
    if not cleaned:
        raise ValueError("Audio payload is empty.")
    try:
        audio_bytes = base64.b64decode(cleaned, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Invalid base64 audio payload.") from exc
    if not audio_bytes:
        raise ValueError("Decoded audio payload is empty.")
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise ValueError("Audio payload exceeds the 5 MB limit for short voice queries.")
    return audio_bytes


def classify_intent(transcript: str, has_selected_vehicle: bool = False) -> VoiceIntent:
    """Classify a Hindi/Hinglish transcript into one of the 5 supported DISHA topics or unsupported."""
    text = transcript.strip().lower()
    if not text:
        return "unsupported"

    if _extract_vehicle_id(text) or _contains_any(text, VEHICLE_KEYWORDS):
        return "vehicle_trip"
    if has_selected_vehicle and any(k in text for k in ("कहाँ", "कहां", "kahan", "where", "स्थिति", "status")):
        return "vehicle_trip"
    if _contains_any(text, DETOUR_KEYWORDS):
        return "detour"
    if _contains_any(text, WEATHER_KEYWORDS):
        return "corridor_weather"
    if _contains_any(text, RISK_KEYWORDS):
        return "road_risk"
    if _contains_any(text, ROUTE_KEYWORDS) or _contains_any(text, DISTANCE_KEYWORDS):
        return "route_options"
    return "unsupported"


class SarathiService:
    """Grounded DISHA voice assistant backed by Sarvam STT/TTS and existing NH-6 services."""

    def __init__(
        self,
        *,
        settings: Settings,
        sarvam_client: SarvamVoiceClient,
        corridor_service: CorridorService,
        routing_service: RoutingService,
        fleet_service: FleetService,
    ) -> None:
        self._settings = settings
        self._sarvam = sarvam_client
        self._corridor = corridor_service
        self._routing = routing_service
        self._fleet = fleet_service

    def _answer_weather(
        self,
        transcript: str,
        mode: DataMode,
    ) -> Tuple[str, VoiceProvenance]:
        features = self._corridor.list_segment_features(mode=mode)
        place_id = _extract_place_id(transcript.lower())

        target_feat: Optional[SegmentGeoJsonFeature] = None
        if place_id:
            target_feat = next(
                (
                    f
                    for f in features
                    if f.properties.from_place_id == place_id or f.properties.to_place_id == place_id
                ),
                None,
            )

        if target_feat and target_feat.properties.weather:
            w = target_feat.properties.weather
            cond_hi = CONDITION_HI.get(w.condition, w.condition)
            answer = (
                f"{place_id.title()} के पास मौसम {cond_hi} है, तापमान {w.temperature_c:.1f} डिग्री सेल्सियस, "
                f"बारिश {w.rain_mm:.1f} मिमी और हवा की गति {w.wind_speed_kmh:.0f} किमी प्रति घंटा है।"
            )
            w_source: DataSource = w.data_source
            w_live = w.is_live
            w_provider = w.provider
        else:
            with_weather = [f for f in features if f.properties.weather is not None]
            if not with_weather:
                answer = "फिलहाल NH-6 कॉरिडोर के मौसम का डेटा उपलब्ध नहीं है।"
                w_source = mode
                w_live = False
                w_provider = None
            else:
                peak_seg = max(with_weather, key=lambda f: f.properties.weather.rain_mm)  # type: ignore[union-attr]
                pw = peak_seg.properties.weather
                assert pw is not None
                temps = [f.properties.weather.temperature_c for f in with_weather if f.properties.weather]
                fog_count = sum(1 for f in with_weather if f.properties.weather and f.properties.weather.condition == "fog")
                cond_hi = CONDITION_HI.get(pw.condition, pw.condition)
                fog_note = f" {fog_count} हिस्सों में कोहरा भी है।" if fog_count > 0 else ""
                peak_loc = _spoken_segment_label(peak_seg)
                answer = (
                    f"NH-6 पर सबसे अधिक बारिश {peak_loc} "
                    f"{pw.rain_mm:.1f} मिमी ({cond_hi}) है। तापमान {min(temps):.0f} से {max(temps):.0f} डिग्री सेल्सियस के बीच है।{fog_note}"
                )
                w_source = pw.data_source
                w_live = pw.is_live
                w_provider = pw.provider

        provenance = VoiceProvenance(
            data_source=w_source,
            is_live=w_live,
            weather_data_source=w_source,
            weather_is_live=w_live,
            weather_provider=w_provider,
            stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
            tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
            sources_used=["CorridorService.list_segment_features", "WeatherService.get_weather_by_place"],
        )
        return answer, provenance

    def _answer_road_risk(self, mode: DataMode) -> Tuple[str, VoiceProvenance]:
        features = self._corridor.list_segment_features(mode=mode)
        blocked = [f for f in features if f.properties.risk == "blocked"]
        high = [f for f in features if f.properties.risk == "high"]
        moderate = [f for f in features if f.properties.risk == "moderate"]

        if blocked:
            names = ", ".join(_spoken_segment_label(f) for f in blocked[:2])
            answer = (
                f"NH-6 पर {len(blocked)} जगह रास्ता बंद है: {names}। "
                f"इसके अलावा {len(high)} हिस्सों में उच्च जोखिम और {len(moderate)} हिस्सों में मध्यम जोखिम है।"
            )
        elif high:
            top_high = max(high, key=lambda f: f.properties.probability)
            answer = (
                f"NH-6 पर कोई रास्ता बंद नहीं है, लेकिन {len(high)} हिस्सों में उच्च जोखिम है, "
                f"जिनमें सबसे अधिक जोखिम {_spoken_segment_label(top_high)} है।"
            )
        else:
            answer = (
                f"NH-6 कॉरिडोर खुला है। {len(features)} हिस्सों में कोई अवरोध या उच्च जोखिम नहीं है, "
                f"और {len(moderate)} हिस्सों में मध्यम जोखिम है।"
            )

        sample_weather = next((f.properties.weather for f in features if f.properties.weather), None)
        data_source: DataSource = features[0].properties.data_source if features else mode
        provenance = VoiceProvenance(
            data_source=data_source,
            is_live=False,
            weather_data_source=sample_weather.data_source if sample_weather else None,
            weather_is_live=sample_weather.is_live if sample_weather else None,
            weather_provider=sample_weather.provider if sample_weather else None,
            geometry_source="cached_osm",
            stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
            tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
            sources_used=["CorridorService.list_segment_features"],
        )
        return answer, provenance

    def _answer_route_or_detour(
        self,
        *,
        intent: VoiceIntent,
        transcript: str,
        payload: SarathiVoiceQueryRequest,
        mode: DataMode,
    ) -> Tuple[str, VoiceProvenance]:
        text_lower = transcript.lower()
        pref = _infer_route_preference(text_lower, payload.preference)
        places = self._corridor.list_places()
        place_names = {p.id: p.name for p in places}
        mentioned_raw = _extract_ordered_places(text_lower, extra_place_ids=list(place_names.keys()))
        mentioned_unique = list(dict.fromkeys(mentioned_raw))
        is_distance = intent == "route_options" and _is_distance_query(text_lower)

        if is_distance:
            # Distance queries require an unambiguous origin -> destination pair of known NH-6 stops.
            if len(mentioned_raw) == 2 and mentioned_raw[0] == mentioned_raw[1]:
                same_name = place_names.get(mentioned_raw[0], mentioned_raw[0].title())
                answer = (
                    f"{same_name} से {same_name} के लिए अलग-अलग प्रारंभ और गंतव्य स्थान चुनें। "
                    "कृपया बताएं आप NH-6 पर किस स्थान से किस स्थान की दूरी जानना चाहते हैं?"
                )
                return answer, VoiceProvenance(
                    data_source=mode,
                    is_live=False,
                    stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
                    tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
                    sources_used=["CorridorService.list_places"],
                )
            if len(mentioned_unique) != 2:
                if len(mentioned_unique) == 1:
                    known_name = place_names.get(mentioned_unique[0], mentioned_unique[0].title())
                    answer = (
                        f"आपने केवल {known_name} बताया है। कृपया दूसरा NH-6 स्थान बताएं "
                        "(जैसे गुवाहाटी, नोंगपोह, उमियम, शिलॉन्ग, जोवाई या सिलचर) ताकि मैं सही दूरी बता सकूँ।"
                    )
                elif len(mentioned_unique) > 2:
                    answer = (
                        "आपने दो से अधिक स्थानों का उल्लेख किया है। कृपया स्पष्ट बताएं आप किन दो NH-6 स्थानों के बीच की दूरी जानना चाहते हैं?"
                    )
                else:
                    answer = (
                        "कृपया दोनों NH-6 स्थानों के नाम बताएं — आप कहाँ से कहाँ की दूरी जानना चाहते हैं? "
                        "(जैसे गुवाहाटी से सिलचर)"
                    )
                return answer, VoiceProvenance(
                    data_source=mode,
                    is_live=False,
                    stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
                    tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
                    sources_used=["CorridorService.list_places"],
                )
            origin_id, dest_id = mentioned_unique[0], mentioned_unique[1]
        elif len(mentioned_unique) >= 2:
            origin_id, dest_id = mentioned_unique[0], mentioned_unique[1]
        else:
            origin_id, dest_id = payload.origin, payload.destination

        route_res = self._routing.evaluate_routes(
            RouteRequest(
                origin=origin_id,
                destination=dest_id,
                preference=pref,
            ),
            mode=mode,
        )
        features = self._corridor.list_segment_features(mode=mode)
        blocked = [f for f in features if f.properties.risk == "blocked"]
        rec = next(
            (r for r in route_res.routes if r.recommended),
            route_res.routes[0] if route_res.routes else None,
        )
        orig_label = place_names.get(route_res.origin, route_res.origin.title())
        dest_label = place_names.get(route_res.destination, route_res.destination.title())

        orig_hi = PLACE_NAME_HI.get(route_res.origin, orig_label)
        dest_hi = PLACE_NAME_HI.get(route_res.destination, dest_label)

        if intent == "detour":
            if route_res.route_status == "no_alternate_route_available" or rec is None:
                blocked_names = ", ".join(_spoken_segment_label(f) for f in blocked[:2]) or "इस मार्ग"
                answer = (
                    f"{blocked_names} पर रास्ता बंद है और कोई सत्यापित वैकल्पिक मार्ग उपलब्ध नहीं है।"
                )
            elif blocked:
                route_hi = _spoken_route_label(rec.id)
                rounded_km = int(round(rec.total_distance_km))
                eta_hi = _format_eta_hi(rec.current_eta_min)
                blocked_loc = _spoken_segment_label(blocked[0])
                answer = (
                    f"हाँ, वैकल्पिक मार्ग उपलब्ध है। {blocked_loc} अवरुद्ध होने के कारण इस स्थिति में "
                    f"{route_hi} का रास्ता उपलब्ध है, दूरी लगभग {rounded_km} किलोमीटर और पहुँचने में करीब {eta_hi} लगेंगे।"
                )
            elif route_res.alternate_available:
                route_hi = _spoken_route_label(rec.id)
                rounded_km = int(round(rec.total_distance_km))
                eta_hi = _format_eta_hi(rec.current_eta_min)
                answer = (
                    f"हाँ, {len(route_res.routes)} रास्ते उपलब्ध हैं। अभी {route_hi} का रास्ता बेहतर है, "
                    f"दूरी लगभग {rounded_km} किलोमीटर और पहुँचने में करीब {eta_hi} लगेंगे।"
                )
            else:
                route_hi = _spoken_route_label(rec.id)
                rounded_km = int(round(rec.total_distance_km))
                eta_hi = _format_eta_hi(rec.current_eta_min)
                answer = (
                    f"इस हिस्से पर केवल {route_hi} का मुख्य रास्ता उपलब्ध है, दूरी लगभग {rounded_km} किलोमीटर और "
                    f"अनुमानित समय करीब {eta_hi} है। यहाँ कोई अलग बाईपास उपलब्ध नहीं है।"
                )
        elif is_distance:
            if route_res.route_status == "unsupported_reverse_direction":
                answer = (
                    f"फिलहाल {orig_hi} से {dest_hi} के लिए मार्ग दूरी उपलब्ध नहीं है। "
                    "केवल गुवाहाटी से सिलचर दिशा की जानकारी उपलब्ध है।"
                )
            elif rec is None:
                answer = (
                    f"{orig_hi} से {dest_hi} के बीच अभी कोई खुला मार्ग उपलब्ध नहीं है।"
                )
            else:
                rounded_km = int(round(rec.total_distance_km))
                eta_hi = _format_eta_hi(rec.current_eta_min)
                answer = (
                    f"{orig_hi} से {dest_hi} की दूरी लगभग {rounded_km} किलोमीटर है। "
                    f"अनुमानित समय करीब {eta_hi} है।"
                )
        else:
            if route_res.route_status == "unsupported_reverse_direction":
                answer = (
                    f"फिलहाल {orig_hi} से {dest_hi} की दिशा में मार्ग जानकारी उपलब्ध नहीं है।"
                )
            elif rec is None:
                answer = (
                    f"{orig_hi} से {dest_hi} के बीच अभी कोई खुला रास्ता उपलब्ध नहीं है।"
                )
            else:
                route_hi = _spoken_route_label(rec.id)
                rounded_km = int(round(rec.total_distance_km))
                eta_hi = _format_eta_hi(rec.current_eta_min)
                risk_hi = RISK_LEVEL_HI.get(rec.risk_level, "")
                risk_note = f" मार्ग पर {risk_hi} जोखिम है।" if risk_hi else ""
                answer = (
                    f"{orig_hi} से {dest_hi} के लिए {len(route_res.routes)} रास्ते उपलब्ध हैं। "
                    f"इस स्थिति में {route_hi} का रास्ता बेहतर है, दूरी लगभग {rounded_km} किलोमीटर है और "
                    f"इस रास्ते से पहुँचने में लगभग {eta_hi} लगेंगे।{risk_note}"
                )

        provenance = VoiceProvenance(
            data_source=route_res.data_source,
            is_live=route_res.is_live,
            geometry_source=route_res.geometry_source,
            stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
            tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
            sources_used=[
                "CorridorService.list_places",
                "RoutingService.evaluate_routes",
                "CorridorService.list_segment_features",
            ],
        )
        return answer, provenance

    def _answer_vehicle_trip(
        self,
        *,
        transcript: str,
        payload: SarathiVoiceQueryRequest,
        mode: DataMode,
        current_user: Optional[UserPublic] = None,
    ) -> Tuple[str, Optional[str], VoiceProvenance]:
        mentioned_vehicle_id = _extract_vehicle_id(transcript.lower())
        requested_vehicle_id = payload.vehicle_id or mentioned_vehicle_id

        if current_user is not None and current_user.role == "driver":
            if requested_vehicle_id and requested_vehicle_id != current_user.assigned_vehicle_id:
                raise VehicleAccessDeniedError("Drivers can only query their assigned vehicle.")
            target_vehicle_id = current_user.assigned_vehicle_id
        else:
            target_vehicle_id = requested_vehicle_id

        if not target_vehicle_id:
            answer = (
                "आपके खाते से अभी कोई वाहन जुड़ा नहीं है। कृपया एडमिन से वाहन असाइन करने को कहें।"
                if current_user is not None and current_user.role == "driver"
                else "कृपया किसी वाहन को चुनें ताकि मैं उसका मार्ग और अनुमानित पहुँच समय बता सकूँ।"
            )
            provenance = VoiceProvenance(
                data_source=mode,
                is_live=False,
                stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
                tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
                sources_used=["FleetService.get_vehicle"],
            )
            return answer, None, provenance

        vehicle = self._fleet.get_vehicle(target_vehicle_id)
        if vehicle is None:
            raise VehicleNotFoundError(f"Vehicle '{target_vehicle_id}' not found.")

        status_hi = VEHICLE_STATUS_HI.get(vehicle.status, vehicle.status)
        route_label = _spoken_route_label(vehicle.assigned_route_id)
        orig_hi = PLACE_NAME_HI.get(vehicle.origin, vehicle.origin.title())
        dest_hi = PLACE_NAME_HI.get(vehicle.destination, vehicle.destination.title())
        if vehicle.status == "arrived":
            answer = (
                f"वाहन {vehicle.callsign} {dest_hi} गंतव्य पर पहुँच चुका है।"
            )
        elif vehicle.reroute_status == "no_alternate_route_available":
            answer = (
                f"वाहन {vehicle.callsign} अभी {orig_hi} से {dest_hi} रास्ते पर रुका हुआ है "
                "क्योंकि आगे कोई वैकल्पिक रास्ता उपलब्ध नहीं है।"
            )
        else:
            eta_hi = _format_eta_hi(vehicle.eta_min)
            delay_note = f" इसमें करीब {round(vehicle.delay_min)} मिनट की देरी है।" if vehicle.delay_min > 0 else ""
            answer = (
                f"वाहन {vehicle.callsign} अभी {route_label} के रास्ते पर {status_hi} है। "
                f"{dest_hi} पहुँचने में लगभग {eta_hi} लगेंगे।{delay_note}"
            )

        provenance = VoiceProvenance(
            data_source=vehicle.data_source,
            is_live=vehicle.is_live,
            stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
            tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
            sources_used=["FleetService.get_vehicle"],
        )
        return answer, vehicle.vehicle_id, provenance

    async def handle_voice_query(
        self,
        *,
        payload: SarathiVoiceQueryRequest,
        mode: DataMode,
        current_user: Optional[UserPublic] = None,
    ) -> SarathiVoiceQueryResponse:
        """Transcribe Hindi/Hinglish audio via Saaras, answer from DISHA state, and speak via Bulbul."""
        if (
            current_user is not None
            and current_user.role == "driver"
            and payload.vehicle_id
            and payload.vehicle_id != current_user.assigned_vehicle_id
        ):
            raise VehicleAccessDeniedError("Drivers can only query their assigned vehicle.")

        audio_bytes = decode_audio_base64(payload.audio_base64)

        transcript, detected_language = await anyio.to_thread.run_sync(
            lambda: self._sarvam.transcribe_hindi(
                audio_bytes=audio_bytes,
                audio_format=payload.audio_format,
                language_code=payload.language_code,
            )
        )

        intent = classify_intent(
            transcript,
            has_selected_vehicle=bool(
                payload.vehicle_id or (current_user and current_user.assigned_vehicle_id)
            ),
        )
        resolved_vehicle_id = payload.vehicle_id or (
            current_user.assigned_vehicle_id
            if current_user is not None and current_user.role == "driver"
            else None
        )

        if intent == "corridor_weather":
            answer_text, provenance = self._answer_weather(transcript, mode)
            supported = True
        elif intent == "road_risk":
            answer_text, provenance = self._answer_road_risk(mode)
            supported = True
        elif intent in ("route_options", "detour"):
            answer_text, provenance = self._answer_route_or_detour(
                intent=intent,
                transcript=transcript,
                payload=payload,
                mode=mode,
            )
            supported = True
        elif intent == "vehicle_trip":
            answer_text, resolved_vehicle_id, provenance = self._answer_vehicle_trip(
                transcript=transcript,
                payload=payload,
                mode=mode,
                current_user=current_user,
            )
            supported = True
        else:
            answer_text = UNSUPPORTED_REPLY_HI
            supported = False
            provenance = VoiceProvenance(
                data_source=mode,
                is_live=False,
                stt_provider=f"Sarvam AI ({self._settings.sarvam_stt_model})",
                tts_provider=f"Sarvam AI ({self._settings.sarvam_tts_model})",
                sources_used=[],
            )

        audio_b64, audio_codec = await anyio.to_thread.run_sync(
            lambda: self._sarvam.synthesize_hindi(answer_text)
        )

        return SarathiVoiceQueryResponse(
            transcript=transcript,
            detected_language=detected_language,
            intent=intent,
            supported=supported,
            answer_text=answer_text,
            audio_base64=audio_b64,
            audio_format=audio_codec,
            audio_mime_type=MIME_TYPE_BY_FORMAT.get(audio_codec, "audio/wav"),
            stt_model=self._settings.sarvam_stt_model,
            tts_model=self._settings.sarvam_tts_model,
            tts_speaker=self._settings.sarvam_tts_speaker,
            vehicle_id=resolved_vehicle_id,
            provenance=provenance,
        )
