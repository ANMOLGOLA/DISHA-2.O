"""Authentication, role registration, session lookup, and driver vehicle assignment endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import (
    extract_bearer_token,
    get_auth_service,
    get_current_user,
    require_admin,
)
from app.schemas.auth import (
    AdminAccountRegisterRequest,
    AuthSessionResponse,
    DriverAccountRegisterRequest,
    DriversListResponse,
    DriverVehicleAssignmentRequest,
    LoginRequest,
    UserPublic,
)
from app.services.auth_service import (
    DuplicateEmailError,
    InvalidAssignmentError,
    InvalidCredentialsError,
    InvalidEmailError,
    InvalidInviteCodeError,
    RoleMismatchError,
    UserNotFoundError,
)
from app.services.fleet_service import VehicleNotFoundError

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register/driver", response_model=AuthSessionResponse, status_code=201)
async def register_driver_account(
    payload: DriverAccountRegisterRequest,
    request: Request,
) -> AuthSessionResponse:
    """Register a new driver account (always role='driver', unassigned vehicle initially)."""
    try:
        return get_auth_service(request).register_driver(
            email=payload.email,
            password=payload.password,
            full_name=payload.full_name,
        )
    except InvalidEmailError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except DuplicateEmailError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/register/admin", response_model=AuthSessionResponse, status_code=201)
async def register_admin_account(
    payload: AdminAccountRegisterRequest,
    request: Request,
) -> AuthSessionResponse:
    """Register a new admin account only when a valid server-side invite code is supplied."""
    try:
        return get_auth_service(request).register_admin(
            email=payload.email,
            password=payload.password,
            full_name=payload.full_name,
            invite_code=payload.invite_code,
        )
    except InvalidInviteCodeError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except InvalidEmailError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except DuplicateEmailError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/login", response_model=AuthSessionResponse)
async def login_user(payload: LoginRequest, request: Request) -> AuthSessionResponse:
    """Authenticate an existing driver or admin and return a signed expiring session token."""
    try:
        return get_auth_service(request).login(
            email=payload.email,
            password=payload.password,
            expected_role=payload.expected_role,
        )
    except InvalidCredentialsError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    except RoleMismatchError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@router.post("/login/driver", response_model=AuthSessionResponse)
async def login_driver(payload: LoginRequest, request: Request) -> AuthSessionResponse:
    """Authenticate specifically into the Driver portal."""
    try:
        return get_auth_service(request).login(
            email=payload.email,
            password=payload.password,
            expected_role="driver",
        )
    except InvalidCredentialsError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    except RoleMismatchError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@router.post("/login/admin", response_model=AuthSessionResponse)
async def login_admin(payload: LoginRequest, request: Request) -> AuthSessionResponse:
    """Authenticate specifically into the Admin portal."""
    try:
        return get_auth_service(request).login(
            email=payload.email,
            password=payload.password,
            expected_role="admin",
        )
    except InvalidCredentialsError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    except RoleMismatchError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@router.get("/me", response_model=UserPublic)
async def get_current_session(
    current_user: UserPublic = Depends(get_current_user),
) -> UserPublic:
    """Return the authenticated user's profile and role."""
    return current_user


@router.post("/logout")
async def logout_user(
    request: Request,
    current_user: UserPublic = Depends(get_current_user),
) -> dict:
    """Revoke the current Bearer session token."""
    token = extract_bearer_token(request)
    if token:
        try:
            get_auth_service(request).revoke_token(token)
        except InvalidCredentialsError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc
    return {"status": "logged_out", "user_id": current_user.id}


@router.get("/drivers", response_model=DriversListResponse)
async def list_driver_accounts(
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> DriversListResponse:
    """Admin-only listing of registered driver accounts for vehicle assignment."""
    drivers = get_auth_service(request).list_driver_users()
    return DriversListResponse(count=len(drivers), drivers=drivers)


@router.patch("/users/{user_id}/vehicle", response_model=UserPublic)
async def assign_vehicle_to_driver(
    user_id: str,
    payload: DriverVehicleAssignmentRequest,
    request: Request,
    _: UserPublic = Depends(require_admin),
) -> UserPublic:
    """Admin-only endpoint to link or unlink a fleet vehicle for a driver account."""
    try:
        return get_auth_service(request).assign_driver_vehicle(
            user_id=user_id,
            vehicle_id=payload.vehicle_id,
        )
    except (UserNotFoundError, VehicleNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidAssignmentError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
