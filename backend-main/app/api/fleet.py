"""Simulated Portal 1 fleet endpoints: GET /fleet, GET /fleet/{vehicle_id}, POST /fleet/step."""

from fastapi import APIRouter, HTTPException, Request

from app.api.deps import get_effective_mode, get_fleet_service
from app.core.constants import CORRIDOR_ID
from app.schemas.fleet import (
    FleetResponse,
    FleetStepRequest,
    FleetStepResponse,
    FleetVehicle,
)
from app.services.fleet_service import VehicleNotFoundError

router = APIRouter(tags=["fleet"])


@router.get("/fleet", response_model=FleetResponse)
async def list_fleet_vehicles(request: Request) -> FleetResponse:
    """Return simulated Portal 1 fleet vehicles along NH-6."""
    vehicles = get_fleet_service(request).list_vehicles()
    return FleetResponse(
        corridor_id=CORRIDOR_ID,
        data_source="simulated",
        is_live=False,
        count=len(vehicles),
        vehicles=vehicles,
    )


@router.get("/fleet/{vehicle_id}", response_model=FleetVehicle)
async def get_fleet_vehicle(vehicle_id: str, request: Request) -> FleetVehicle:
    """Return telemetry and route assignment for one simulated vehicle."""
    vehicle = get_fleet_service(request).get_vehicle(vehicle_id)
    if vehicle is None:
        raise HTTPException(status_code=404, detail=f"Vehicle '{vehicle_id}' not found.")
    return vehicle


@router.post("/fleet/step", response_model=FleetStepResponse)
async def step_fleet(payload: FleetStepRequest, request: Request) -> FleetStepResponse:
    """Deterministically advance simulated vehicle positions and publish WebSocket updates."""
    try:
        return await get_fleet_service(request).step_fleet(
            payload, mode=get_effective_mode(request)
        )
    except VehicleNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
