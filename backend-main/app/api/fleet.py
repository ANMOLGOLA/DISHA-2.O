"""Simulated Portal 1 fleet & ownership-enforced driver vehicle endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import (
    get_current_user,
    get_effective_mode,
    get_fleet_service,
    require_admin,
)
from app.core.constants import CORRIDOR_ID
from app.schemas.auth import DriverVehicleResponse, UserPublic
from app.schemas.fleet import (
    FleetResponse,
    FleetStepRequest,
    FleetStepResponse,
    FleetVehicle,
)
from app.services.fleet_service import VehicleNotFoundError

router = APIRouter(tags=["fleet"])


@router.get("/driver/vehicle", response_model=DriverVehicleResponse)
async def get_my_driver_vehicle(
    request: Request,
    current_user: UserPublic = Depends(get_current_user),
) -> DriverVehicleResponse:
    """Return the authenticated driver's assigned vehicle, or a clear pending state."""
    if current_user.role == "admin" and not current_user.assigned_vehicle_id:
        raise HTTPException(
            status_code=403,
            detail="Admin accounts cannot open a driver's personal vehicle view unless explicitly assigned.",
        )

    if not current_user.assigned_vehicle_id:
        return DriverVehicleResponse(
            assigned=False,
            status="pending_assignment",
            vehicle=None,
            message="No vehicle is assigned to your account yet. Ask an admin to assign a vehicle.",
        )

    vehicle = get_fleet_service(request).get_vehicle(current_user.assigned_vehicle_id)
    if vehicle is None:
        return DriverVehicleResponse(
            assigned=False,
            status="pending_assignment",
            vehicle=None,
            message="Your assigned vehicle is not currently active in the fleet registry.",
        )

    return DriverVehicleResponse(
        assigned=True,
        status="assigned",
        vehicle=vehicle,
        message=None,
    )


@router.get("/fleet", response_model=FleetResponse)
async def list_fleet_vehicles(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> FleetResponse:
    """Admin-only fleet-wide listing of simulated NH-6 vehicles."""
    vehicles = get_fleet_service(request).list_vehicles()
    return FleetResponse(
        corridor_id=CORRIDOR_ID,
        data_source="simulated",
        is_live=False,
        count=len(vehicles),
        vehicles=vehicles,
    )


@router.get("/fleet/{vehicle_id}", response_model=FleetVehicle)
async def get_fleet_vehicle(
    vehicle_id: str,
    request: Request,
    current_user: UserPublic = Depends(get_current_user),
) -> FleetVehicle:
    """Return vehicle telemetry (admin: any vehicle; driver: assigned vehicle only)."""
    if current_user.role == "driver" and current_user.assigned_vehicle_id != vehicle_id:
        raise HTTPException(
            status_code=403,
            detail="Drivers can only access their assigned vehicle.",
        )

    vehicle = get_fleet_service(request).get_vehicle(vehicle_id)
    if vehicle is None:
        raise HTTPException(status_code=404, detail=f"Vehicle '{vehicle_id}' not found.")
    return vehicle


@router.post("/fleet/step", response_model=FleetStepResponse)
async def step_fleet(
    payload: FleetStepRequest,
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> FleetStepResponse:
    """Admin-only deterministic fleet progression across NH-6 subsegments."""
    try:
        return await get_fleet_service(request).step_fleet(
            payload, mode=get_effective_mode(request)
        )
    except VehicleNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
