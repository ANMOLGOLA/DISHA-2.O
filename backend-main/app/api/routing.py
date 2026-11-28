"""Routing endpoint: POST /route."""

from fastapi import APIRouter, HTTPException, Request

from app.api.deps import get_effective_mode, get_routing_service
from app.schemas.routing import RouteRequest, RouteResponse
from app.services.routing_service import InvalidRouteRequestError, PlaceNotFoundError

router = APIRouter(tags=["routing"])


@router.post("/route", response_model=RouteResponse)
async def evaluate_route(payload: RouteRequest, request: Request) -> RouteResponse:
    """Evaluate directed hazard-aware route options along the NH-6 corridor."""
    try:
        return get_routing_service(request).evaluate_routes(
            payload, mode=get_effective_mode(request)
        )
    except PlaceNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidRouteRequestError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
