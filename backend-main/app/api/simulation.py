"""Disruption simulation endpoints: POST /simulate and POST /simulate/reset."""

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import get_effective_mode, get_simulation_service, require_admin
from app.schemas.auth import UserPublic
from app.schemas.simulation import (
    SimulateRequest,
    SimulateResetResponse,
    SimulateResponse,
)
from app.services.routing_service import InvalidRouteRequestError, PlaceNotFoundError
from app.services.simulation_service import SegmentNotFoundError

router = APIRouter(tags=["simulation"])


@router.post("/simulate", response_model=SimulateResponse)
async def simulate_disruption(
    payload: SimulateRequest,
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> SimulateResponse:
    """Activate a deterministic simulated disruption, recompute routes, and emit events."""
    try:
        return await get_simulation_service(request).activate(
            payload, mode=get_effective_mode(request)
        )
    except (SegmentNotFoundError, PlaceNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidRouteRequestError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/simulate/reset", response_model=SimulateResetResponse)
async def reset_simulations(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> SimulateResetResponse:
    """Clear simulated disruptions, restore baseline segment state, and emit a reset event."""
    return await get_simulation_service(request).reset()
