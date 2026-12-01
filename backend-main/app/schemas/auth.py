"""Authentication, registration, and role/ownership schemas for DISHA."""

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.fleet import FleetVehicle

UserRole = Literal["driver", "admin"]


class DriverAccountRegisterRequest(BaseModel):
    """Public registration payload for driver accounts (role is always 'driver')."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)


class AdminAccountRegisterRequest(BaseModel):
    """Invitation-gated registration payload for admin accounts."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)
    invite_code: str = Field(..., min_length=1, max_length=128)


class LoginRequest(BaseModel):
    """Email + password login request."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)
    expected_role: Optional[UserRole] = None


class UserPublic(BaseModel):
    """Public user representation (never includes password hashes)."""

    id: str
    email: str
    full_name: str
    role: UserRole
    assigned_vehicle_id: Optional[str] = None
    created_at: str


class AuthSessionResponse(BaseModel):
    """Signed session token and authenticated user profile."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_at: str
    user: UserPublic


class DriverVehicleAssignmentRequest(BaseModel):
    """Admin request to assign or unassign a fleet vehicle for a driver account."""

    vehicle_id: Optional[str] = None


class DriverVehicleResponse(BaseModel):
    """Driver's personal vehicle assignment and live telemetry (or pending state)."""

    assigned: bool
    status: Literal["assigned", "pending_assignment"]
    vehicle: Optional[FleetVehicle] = None
    message: Optional[str] = None


class DriversListResponse(BaseModel):
    """Admin list of registered driver accounts."""

    count: int
    drivers: List[UserPublic] = Field(default_factory=list)
