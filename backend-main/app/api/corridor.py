"""Corridor endpoints: GET /places, GET /segments (GeoJSON), GET /segments/{seg_id}."""

from typing import Optional, Tuple

from fastapi import APIRouter, HTTPException, Query, Request

from app.api.deps import get_corridor_service, get_effective_mode
from app.core.constants import CORRIDOR_ID, OSM_ATTRIBUTION, RiskLevel
from app.schemas.corridor import PlacesResponse, SegmentDetail, SegmentsResponse

router = APIRouter(tags=["corridor"])


def _parse_bbox(raw_bbox: Optional[str]) -> Optional[Tuple[float, float, float, float]]:
    """Parse 'min_lng,min_lat,max_lng,max_lat' into a validated 4-tuple."""
    if raw_bbox is None:
        return None
    parts = [p.strip() for p in raw_bbox.split(",")]
    if len(parts) != 4:
        raise HTTPException(
            status_code=422,
            detail="Invalid bbox format. Expected 'min_lng,min_lat,max_lng,max_lat'.",
        )
    try:
        min_lng, min_lat, max_lng, max_lat = (float(x) for x in parts)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail="Invalid bbox coordinates. All four values must be numeric.",
        ) from exc

    if not (-180.0 <= min_lng <= max_lng <= 180.0 and -90.0 <= min_lat <= max_lat <= 90.0):
        raise HTTPException(
            status_code=422,
            detail="Invalid bbox bounds. Expected -180<=min_lng<=max_lng<=180 and -90<=min_lat<=max_lat<=90.",
        )
    return (min_lng, min_lat, max_lng, max_lat)


@router.get("/places", response_model=PlacesResponse)
async def get_places(request: Request) -> PlacesResponse:
    """Return ordered NH-6 corridor places using cached OpenStreetMap coordinates."""
    return PlacesResponse(
        corridor_id=CORRIDOR_ID,
        data_source="cached",
        is_live=False,
        places=get_corridor_service(request).list_places(),
    )


@router.get("/segments", response_model=SegmentsResponse)
async def get_segments(
    request: Request,
    bbox: Optional[str] = Query(
        default=None,
        description="Optional bounding box filter: min_lng,min_lat,max_lng,max_lat",
    ),
    min_probability: Optional[float] = Query(default=None, ge=0.0, le=1.0),
    risk: Optional[RiskLevel] = Query(default=None),
) -> SegmentsResponse:
    """Return NH-6 subsegments as a GeoJSON FeatureCollection with cached OSM geometry and weather."""
    features = get_corridor_service(request).list_segment_features(
        min_probability=min_probability,
        risk=risk,
        bbox=_parse_bbox(bbox),
        mode=get_effective_mode(request),
    )
    return SegmentsResponse(
        type="FeatureCollection",
        corridor_id=CORRIDOR_ID,
        data_source="simulated",
        geometry_source="cached_osm",
        is_live=False,
        attribution=OSM_ATTRIBUTION,
        count=len(features),
        features=features,
    )


@router.get("/segments/{seg_id}", response_model=SegmentDetail)
async def get_segment_detail(seg_id: str, request: Request) -> SegmentDetail:
    """Return detailed telemetry, weather, and cached OSM geometry for a single NH-6 subsegment."""
    detail = get_corridor_service(request).get_segment(
        seg_id, mode=get_effective_mode(request)
    )
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Segment '{seg_id}' not found.")
    return detail
