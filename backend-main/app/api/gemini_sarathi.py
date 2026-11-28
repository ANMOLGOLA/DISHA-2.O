"""
Google Gemini 2.5 Flash integration for DISHA Sarathi AI Voice Co-Pilot.
Reads GEMINI_API_KEY from environment or backend-main/.env (never hardcoded).
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, List, Optional

import httpx

_GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"

_LANG_NAMES: Dict[str, str] = {
    "en": "English (clear, simple Indian highway English)",
    "hi": "Hindi (natural conversational Devanagari हिन्दी)",
    "as": "Assamese (natural conversational অসমীয়া script)",
    "bn": "Bengali (natural conversational বাংলা script)",
    "ne": "Nepali (natural conversational नेपाली Devanagari script)",
}


def get_gemini_api_key() -> Optional[str]:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if key:
        return key
    env_path = Path(__file__).resolve().parents[2] / ".env"
    if env_path.exists():
        try:
            for line in env_path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                if k.strip() == "GEMINI_API_KEY" and v.strip():
                    return v.strip().strip('"').strip("'")
        except OSError:
            return None
    return None


async def ask_gemini_sarathi(
    *,
    prompt: str,
    lang: str,
    history: List[Dict[str, str]],
    telemetry_context: str,
) -> Optional[str]:
    api_key = get_gemini_api_key()
    if not api_key:
        return None

    lang_desc = _LANG_NAMES.get(lang, _LANG_NAMES["en"])
    system_text = (
        "You are Sarathi (सारथी), the live AI voice highway co-pilot inside DISHA for Indian truck drivers "
        "on North-East India's NH-6 corridor (Guwahati -> Nongpoh -> Umiam -> Shillong -> Jowai -> Lumshnong -> Badarpur -> Silchar).\n"
        f"LIVE TELEMETRY RIGHT NOW:\n{telemetry_context}\n\n"
        "RULES:\n"
        f"1. ALWAYS reply ONLY in {lang_desc}.\n"
        "2. Answer the driver's exact question directly and conversationally. NEVER repeat canned generic status lines unless they asked for corridor status.\n"
        "3. Keep responses short, clear, and natural for spoken voice (1 to 3 concise sentences, max ~50 words).\n"
        "4. Do NOT use markdown bullets, asterisks, emojis, or formatting symbols — output plain spoken text.\n"
        "5. Use the live telemetry numbers above when answering about road risk, rain, routes, ETA, speed, fuel/laybys (Nongpoh Layby, Umiam Junction), or emergencies (112 Emergency, 1033 NHAI Highway Patrol).\n"
        "6. If the driver asks a general driving, truck maintenance, navigation, weather, fatigue, or friendly question, answer helpfully like an experienced co-pilot."
    )

    contents: List[Dict[str, object]] = []
    for item in history[-8:]:
        role = "model" if item.get("role") in ("model", "sarathi", "assistant") else "user"
        text = (item.get("text") or "").strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})

    contents.append({"role": "user", "parts": [{"text": prompt}]})

    body = {
        "systemInstruction": {"parts": [{"text": system_text}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.65,
            "maxOutputTokens": 400,
            "thinkingConfig": {"thinkingBudget": 0},
        },
    }

    try:
        async with httpx.AsyncClient(timeout=14.0) as client:
            res = await client.post(f"{_GEMINI_URL}?key={api_key}", json=body)
            if res.status_code != 200:
                return None
            data = res.json()
            candidates = data.get("candidates") or []
            if not candidates:
                return None
            parts = candidates[0].get("content", {}).get("parts") or []
            reply = " ".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
            # Clean any stray markdown markers for clean TTS readout
            reply = reply.replace("**", "").replace("*", "").replace("`", "").strip()
            return reply or None
    except Exception:
        return None
