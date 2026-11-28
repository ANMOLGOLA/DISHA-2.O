"""Corridor query service for NH-6 places and GeoJSON road subsegments with weather."""

import json
from typing import Any, Dict, List, Optional, Tuple

from app.core.constants import DataMode, RiskLevel, classify_segment_risk
from app.db.database import get_connection
from app.schemas.common import LatLng
from app.schemas.corridor import (
    GeoJsonLineStringGeometry,
    PlaceItem,
    SegmentDetail,
    SegmentFeatureProperties,
    SegmentGeoJsonFeature,
    SegmentWeather,
)
from app.services.weather_service import WeatherService, weather_risk_adjustment


def _bbox_intersects(
    coords_lnglat: List[List[float]],
    bbox: Tuple[float, float, float, float],
) -> bool:
    """Return True if polyline bounding box overlaps [min_lng, min_lat, max_lng, max_lat]."""
    if not coords_lnglat:
        return False
    min_lng, min_lat, max_lng, max_lat = bbox
    xs = [pt[0] for pt in coords_lnglat]
    ys = [pt[1] for pt in coords_lnglat]
    return not (max(xs) < min_lng or min(xs) > max_lng or max(ys) < min_lat or min(ys) > max_lat)


class CorridorService:
    """Reads persisted NH-6 places and <=2km segments from SQLite and attaches weather provenance."""

    def __init__(
        self,
        db_path: str,
        weather_service: Optional[WeatherService] = None,
    ) -> None:
        self._db_path = db_path
        self._weather_service = weather_service

    def list_places(self) -> List[PlaceItem]:
        """Return ordered NH-6 corridor places."""
        with get_connection(self._db_path) as conn:
            rows = conn.execute(
                """
                SELECT id, name, role, lat, lng, corridor_order, data_source
                FROM places
                ORDER BY corridor_order ASC;
                """
            ).fetchall()

        return [
            PlaceItem(
                id=row["id"],
                name=row["name"],
                role=row["role"],
                location=LatLng(lat=row["lat"], lng=row["lng"]),
                corridor_order=row["corridor_order"],
                data_source=row["data_source"],
            )
            for row in rows
        ]

    def _resolve_weather_map(self, mode: DataMode) -> Dict[str, SegmentWeather]:
        if self._weather_service is None:
            return {}
        places_dicts: List[Dict[str, Any]] = [
            {
                "id": p.id,
                "name": p.name,
                "location": {"lat": p.location.lat, "lng": p.location.lng},
            }
            for p in self.list_places()
        ]
        weather_map, _ = self._weather_service.get_weather_by_place(mode, places_dicts)
        return weather_map

    def list_segment_features(
        self,
        min_probability: Optional[float] = None,
        risk: Optional[RiskLevel] = None,
        bbox: Optional[Tuple[float, float, float, float]] = None,
        mode: DataMode = "simulated",
    ) -> List[SegmentGeoJsonFeature]:
        """Return NH-6 subsegments as GeoJSON Features with weather and optional filters."""
        weather_map = self._resolve_weather_map(mode)

        with get_connection(self._db_path) as conn:
            rows = conn.execute(
                """
                SELECT id, name, from_place_id, to_place_id, distance_km,
                       base_eta_min, current_eta_min, risk_score, risk_level, status,
                       geometry_json, geometry_source, data_source, updated_at
                FROM segments
                ORDER BY rowid ASC;
                """
            ).fetchall()

        features: List[SegmentGeoJsonFeature] = []
        for row in rows:
            meta = json.loads(row["geometry_json"] or "{}")
            override = meta.get("override")
            weather = weather_map.get(row["from_place_id"]) or weather_map.get(row["to_place_id"])

            base_prob = float(row["risk_score"])
            reasons = list(meta.get("reasons", meta.get("advisories", [])))
            if weather is not None:
                delta, w_reason = weather_risk_adjustment(weather)
                probability = round(min(0.95, max(0.05, base_prob + delta)), 3)
                if w_reason:
                    reasons.append(w_reason)
            else:
                probability = base_prob

            if min_probability is not None and probability < min_probability:
                continue

            effective_risk = classify_segment_risk(probability, override=override)
            if risk is not None and effective_risk != risk:
                continue

            coords_lnglat = meta.get("geometry_lnglat")
            if not coords_lnglat:
                coords_lnglat = [
                    [pt["lng"], pt["lat"]] for pt in meta.get("geometry", [])
                ]

            if bbox is not None and not _bbox_intersects(coords_lnglat, bbox):
                continue

            features.append(
                SegmentGeoJsonFeature(
                    id=row["id"],
                    geometry=GeoJsonLineStringGeometry(coordinates=coords_lnglat),
                    properties=SegmentFeatureProperties(
                        id=row["id"],
                        name=row["name"],
                        parent_link_id=meta.get("parent_link_id", ""),
                        from_place_id=row["from_place_id"],
                        to_place_id=row["to_place_id"],
                        from_node=meta.get("from_node", row["from_place_id"]),
                        to_node=meta.get("to_node", row["to_place_id"]),
                        road_name=meta.get("road_name"),
                        road_ref=meta.get("road_ref"),
                        distance_km=row["distance_km"],
                        base_eta_min=row["base_eta_min"],
                        current_eta_min=row["current_eta_min"],
                        risk=effective_risk,
                        probability=probability,
                        confidence=float(meta.get("confidence", 0.80)),
                        reasons=reasons,
                        override=override,
                        updated_at=row["updated_at"],
                        status=row["status"],
                        active_hazards=meta.get("active_hazards", []),
                        speed_factor=float(meta.get("speed_factor", 1.0)),
                        advisories=meta.get("advisories", []),
                        weather=weather,
                        geometry_source=row["geometry_source"],
                        data_source=row["data_source"],
                        is_live=False,
                    ),
                )
            )
        return features

    def get_segment(self, seg_id: str, mode: DataMode = "simulated") -> Optional[SegmentDetail]:
        """Return detailed information for a single road segment, or None if missing."""
        with get_connection(self._db_path) as conn:
            row = conn.execute(
                """
                SELECT id, name, from_place_id, to_place_id, distance_km,
                       base_eta_min, current_eta_min, risk_score, risk_level,
                       status, geometry_json, geometry_source, data_source, updated_at
                FROM segments
                WHERE id = ?;
                """,
                (seg_id,),
            ).fetchone()

        if row is None:
            return None

        meta = json.loads(row["geometry_json"] or "{}")
        override = meta.get("override")
        weather_map = self._resolve_weather_map(mode)
        weather = weather_map.get(row["from_place_id"]) or weather_map.get(row["to_place_id"])

        base_prob = float(row["risk_score"])
        reasons = list(meta.get("reasons", meta.get("advisories", [])))
        if weather is not None:
            delta, w_reason = weather_risk_adjustment(weather)
            probability = round(min(0.95, max(0.05, base_prob + delta)), 3)
            if w_reason:
                reasons.append(w_reason)
        else:
            probability = base_prob

        effective_risk = classify_segment_risk(probability, override=override)
        geom = [LatLng(**pt) for pt in meta.get("geometry", [])]
        return SegmentDetail(
            id=row["id"],
            name=row["name"],
            parent_link_id=meta.get("parent_link_id"),
            from_place_id=row["from_place_id"],
            to_place_id=row["to_place_id"],
            from_node=meta.get("from_node"),
            to_node=meta.get("to_node"),
            road_name=meta.get("road_name"),
            road_ref=meta.get("road_ref"),
            distance_km=row["distance_km"],
            base_eta_min=row["base_eta_min"],
            current_eta_min=row["current_eta_min"],
            risk=effective_risk,
            probability=probability,
            confidence=float(meta.get("confidence", 0.80)),
            reasons=reasons,
            override=override,
            status=row["status"],
            active_hazards=meta.get("active_hazards", []),
            geometry=geom,
            geometry_source=row["geometry_source"],
            data_source=row["data_source"],
            is_live=False,
            speed_factor=float(meta.get("speed_factor", 1.0)),
            advisories=meta.get("advisories", []),
            weather=weather,
            updated_at=row["updated_at"],
        )
