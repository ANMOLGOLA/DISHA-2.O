"""
DISHA Physics-Informed ML Risk Scoring & Safe Corridor Routing Engine.
Computes calibrated landslide/flood failure probabilities, explainable factor
attributions (SHAP-style weights), and dynamic Fastest vs Safest route comparisons.
"""

import math
from dataclasses import dataclass
from .schemas import RiskLevel, RouteDetails, RouteDelta, RouteMode, RouteResponse, Segment, SegmentReason


@dataclass(frozen=True)
class SegmentPhysics:
    slope_deg: float        # Terrain incline (degrees)
    lithology_risk: float   # 0..1 (fractured Meghalaya shale = 0.85, alluvium = 0.25)
    drainage_health: float  # 0..1 (1 = clear culverts)
    base_rain_mm: float     # Baseline precipitation mm/h
    base_saturation: float  # Baseline soil moisture 0..1


SEGMENT_PHYSICS: dict[str, SegmentPhysics] = {
    "seg-1": SegmentPhysics(slope_deg=8.0, lithology_risk=0.22, drainage_health=0.92, base_rain_mm=4.0, base_saturation=0.28),
    "seg-2": SegmentPhysics(slope_deg=24.0, lithology_risk=0.45, drainage_health=0.78, base_rain_mm=14.0, base_saturation=0.46),
    "seg-3": SegmentPhysics(slope_deg=34.0, lithology_risk=0.68, drainage_health=0.58, base_rain_mm=32.0, base_saturation=0.72),
    "seg-4": SegmentPhysics(slope_deg=44.0, lithology_risk=0.89, drainage_health=0.42, base_rain_mm=48.0, base_saturation=0.92),
    "seg-5": SegmentPhysics(slope_deg=21.0, lithology_risk=0.38, drainage_health=0.84, base_rain_mm=11.0, base_saturation=0.36),
    "seg-6": SegmentPhysics(slope_deg=11.0, lithology_risk=0.24, drainage_health=0.88, base_rain_mm=6.0, base_saturation=0.31),
}


def score_segment(
    seg_id: str,
    rain_mm: float,
    saturation: float,
    override_blocked: bool = False,
) -> tuple[RiskLevel, float, float, list[SegmentReason]]:
    """
    Logistic physical hazard susceptibility model for North-East Himalayan/Meghalaya corridors.
    Returns (risk_level, probability, confidence, explainable_reasons).
    """
    phys = SEGMENT_PHYSICS.get(
        seg_id,
        SegmentPhysics(slope_deg=20.0, lithology_risk=0.4, drainage_health=0.8, base_rain_mm=10.0, base_saturation=0.4),
    )

    if override_blocked:
        reasons = [
            SegmentReason(
                factor="Active Landslide Blockage",
                weight=98,
                description="Confirmed slope displacement & mudflow obstructing NH-06 carriageway",
            ),
            SegmentReason(
                factor="Intense Monsoon Rainfall",
                weight=min(96, int(55 + rain_mm * 0.85)),
                description=f"{rain_mm:.0f} mm/h cloudburst exceeding critical hill saturation threshold",
            ),
            SegmentReason(
                factor="Fractured Shale Lithology",
                weight=int(phys.lithology_risk * 100),
                description=f"Steep {phys.slope_deg:.0f}° cut-slope instability under pore-water pressure",
            ),
        ]
        return "Blocked", 0.98, 0.97, reasons

    rain_norm = min(1.0, rain_mm / 55.0)
    slope_norm = min(1.0, phys.slope_deg / 48.0)
    drain_deficit = 1.0 - phys.drainage_health

    # Calibrated logit combining IMD rainfall, soil saturation, GSI slope & lithology
    logit = (
        -3.15
        + 2.35 * rain_norm
        + 2.10 * saturation
        + 1.45 * slope_norm
        + 1.25 * phys.lithology_risk
        + 0.95 * drain_deficit
    )
    prob = round(1.0 / (1.0 + math.exp(-logit)), 3)
    confidence = round(min(0.98, 0.84 + 0.12 * abs(prob - 0.5) * 2), 2)

    if prob >= 0.86:
        risk: RiskLevel = "Blocked"
    elif prob >= 0.45:
        risk = "High"
    else:
        risk = "Low"

    reasons = [
        SegmentReason(
            factor="Monsoon Precipitation Rate",
            weight=max(12, min(95, int(rain_norm * 100))),
            description=f"IMD radar reading {rain_mm:.0f} mm/h across corridor ridge",
        ),
        SegmentReason(
            factor="Soil Moisture Saturation",
            weight=max(15, min(95, int(saturation * 100))),
            description=f"{int(saturation * 100)}% subsurface pore-water saturation index",
        ),
        SegmentReason(
            factor="Slope & Drainage Stability",
            weight=max(15, min(94, int((slope_norm * 0.6 + phys.lithology_risk * 0.4) * 100))),
            description=f"{phys.slope_deg:.0f}° incline · drainage clearance {int(phys.drainage_health * 100)}%",
        ),
    ]
    reasons.sort(key=lambda r: r.weight, reverse=True)
    return risk, prob, confidence, reasons


def compute_routes(segments: list[Segment], mode: RouteMode) -> RouteResponse:
    """
    Dynamically evaluates Direct NH-06 (Fastest baseline) vs Northern Bypass (Safest)
    using live segment risk probabilities.
    """
    seg_map = {s.seg_id: s for s in segments}
    seg4 = seg_map.get("seg-4")
    seg3 = seg_map.get("seg-3")

    jowai_blocked = bool(seg4 and seg4.risk == "Blocked")
    jowai_high = bool(seg4 and seg4.risk == "High")
    shillong_high = bool(seg3 and seg3.risk in ("High", "Blocked"))

    # Direct NH-06 corridor path
    direct_path: list[tuple[float, float]] = [
        (26.1445, 91.7362),
        (25.9032, 91.8812),
        (25.5788, 91.8933),
        (25.4452, 92.1978),
        (24.8333, 92.7789),
    ]
    # Northern Bypass path (avoids Jowai shale ridge)
    bypass_path: list[tuple[float, float]] = [
        (26.1445, 91.7362),
        (25.9032, 91.8812),
        (25.7800, 92.1500),
        (25.6000, 92.5200),
        (25.1500, 92.7000),
        (24.8333, 92.7789),
    ]

    direct_blocked_km = 24.0 if jowai_blocked else 0.0
    direct_high_km = (42.0 if shillong_high else 14.0) + (24.0 if jowai_high else 0.0)
    direct_low_km = max(0.0, round(228.0 - direct_blocked_km - direct_high_km, 1))
    direct_exposure = 84 if jowai_blocked else (58 if jowai_high or shillong_high else 18)
    direct_eta = 320 + (240 if jowai_blocked else (35 if jowai_high else 0))

    safest_exposure = 19 if (jowai_blocked or jowai_high) else 14
    safest_eta = 334

    fastest = RouteDetails(
        id="route-fastest",
        name="Direct NH-06 via Jowai",
        mode="fastest",
        path=direct_path,
        distance_km=228.0,
        eta_min=direct_eta,
        risk_exposure=direct_exposure,
        low_risk_km=direct_low_km,
        high_risk_km=direct_high_km,
        blocked_km=direct_blocked_km,
        blocked_avoided=not jowai_blocked,
        summary=(
            "Blocked at Jowai Km 142 due to active landslide — 4h+ stranding risk."
            if jowai_blocked
            else "Direct mountain ridge corridor; monitor Shillong–Jowai rain intensity."
        ),
    )

    safest = RouteDetails(
        id="route-safest",
        name="Safest Northern Bypass (NH-306 Link)",
        mode="safest",
        path=bypass_path,
        distance_km=242.0,
        eta_min=safest_eta,
        risk_exposure=safest_exposure,
        low_risk_km=216.0,
        high_risk_km=26.0,
        blocked_km=0.0,
        blocked_avoided=True,
        summary="Bypasses unstable Jowai shale cliffs on low-gradient all-weather carriageway.",
    )

    exposure_reduction = max(0, round(((direct_exposure - safest_exposure) / max(1, direct_exposure)) * 100))
    extra_min = max(0, safest_eta - 320)

    if mode == "fastest":
        routes = [fastest]
    elif mode == "safest":
        routes = [safest]
    else:
        routes = [safest, fastest]

    return RouteResponse(
        mode=mode,
        routes=routes,
        delta=RouteDelta(extra_min=extra_min, exposure_reduction_pct=exposure_reduction),
    )
