"""Authentication, Argon2id password hashing, signed expiring JWT sessions, and role management."""

from datetime import datetime, timedelta, timezone
import hmac
import os
import secrets
import sqlite3
from typing import Optional
import uuid

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
import jwt

from app.core.config import Settings
from app.db.database import get_connection
from app.schemas.auth import AuthSessionResponse, UserPublic, UserRole
from app.schemas.common import utc_now_iso
from app.services.fleet_service import FleetService, VehicleNotFoundError


class DuplicateEmailError(ValueError):
    """Raised when registering with an email that already exists."""


class InvalidEmailError(ValueError):
    """Raised when an email fails basic format validation."""


class InvalidInviteCodeError(PermissionError):
    """Raised when admin invite code is missing, unconfigured, or invalid."""


class InvalidCredentialsError(PermissionError):
    """Raised when login credentials are invalid or token is missing/expired/revoked."""


class RoleMismatchError(PermissionError):
    """Raised when a user logs in through the wrong role flow or lacks required role."""


class UserNotFoundError(LookupError):
    """Raised when a target user ID does not exist."""


class InvalidAssignmentError(ValueError):
    """Raised when attempting an invalid vehicle assignment (e.g., to an admin account)."""


def _normalize_email(raw_email: str) -> str:
    email = raw_email.strip().lower()
    if "@" not in email or email.startswith("@") or email.endswith("@"):
        raise InvalidEmailError("Enter a valid email address.")
    local, domain = email.split("@", 1)
    if not local or "." not in domain or domain.startswith(".") or domain.endswith("."):
        raise InvalidEmailError("Enter a valid email address.")
    return email


class AuthService:
    """Handles Argon2id password hashing, signed expiring JWT tokens, and SQLite users."""

    def __init__(self, settings: Settings, fleet_service: FleetService) -> None:
        self._settings = settings
        self._fleet = fleet_service
        self._hasher = PasswordHasher()
        self._ephemeral_secret: Optional[str] = None

    def _get_signing_secret(self) -> str:
        configured = (
            self._settings.auth_secret_key
            or os.getenv("DISHA_AUTH_SECRET_KEY")
            or os.getenv("AUTH_SECRET_KEY")
            or ""
        ).strip()
        if configured:
            return configured
        if self._settings.env.lower() == "production":
            raise RuntimeError("DISHA_AUTH_SECRET_KEY must be set in production.")
        if self._ephemeral_secret is None:
            self._ephemeral_secret = secrets.token_urlsafe(32)
        return self._ephemeral_secret

    @staticmethod
    def _row_to_user(row: sqlite3.Row) -> UserPublic:
        return UserPublic(
            id=row["id"],
            email=row["email"],
            full_name=row["full_name"],
            role=row["role"],
            assigned_vehicle_id=row["assigned_vehicle_id"],
            created_at=row["created_at"],
        )

    def _issue_session(self, user: UserPublic) -> AuthSessionResponse:
        now = datetime.now(timezone.utc)
        ttl_min = max(5, int(self._settings.auth_token_ttl_min))
        expires = now + timedelta(minutes=ttl_min)
        payload = {
            "sub": user.id,
            "role": user.role,
            "jti": uuid.uuid4().hex,
            "iat": int(now.timestamp()),
            "exp": int(expires.timestamp()),
        }
        token = jwt.encode(payload, self._get_signing_secret(), algorithm="HS256")
        return AuthSessionResponse(
            access_token=token,
            token_type="bearer",
            expires_at=expires.isoformat(),
            user=user,
        )

    def register_driver(
        self,
        *,
        email: str,
        password: str,
        full_name: str,
    ) -> AuthSessionResponse:
        """Create a driver account with no pre-assigned vehicle and return a signed session."""
        norm_email = _normalize_email(email)
        pw_hash = self._hasher.hash(password)
        now = utc_now_iso()
        user_id = f"usr-{uuid.uuid4().hex[:10]}"

        try:
            with get_connection(self._settings.db_path) as conn:
                conn.execute(
                    """
                    INSERT INTO users (
                        id, email, full_name, password_hash, role,
                        assigned_vehicle_id, is_active, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, 'driver', NULL, 1, ?, ?);
                    """,
                    (user_id, norm_email, full_name.strip(), pw_hash, now, now),
                )
                row = conn.execute(
                    "SELECT id, email, full_name, role, assigned_vehicle_id, created_at FROM users WHERE id = ?;",
                    (user_id,),
                ).fetchone()
        except sqlite3.IntegrityError as exc:
            raise DuplicateEmailError("An account with this email already exists.") from exc

        assert row is not None
        return self._issue_session(self._row_to_user(row))

    def register_admin(
        self,
        *,
        email: str,
        password: str,
        full_name: str,
        invite_code: str,
    ) -> AuthSessionResponse:
        """Create an admin account only when a valid server-side invitation code is provided."""
        configured_code = (
            self._settings.admin_invite_code
            or os.getenv("DISHA_ADMIN_INVITE_CODE")
            or os.getenv("ADMIN_INVITE_CODE")
            or ""
        ).strip()
        if not configured_code:
            raise InvalidInviteCodeError(
                "Admin registration is disabled because DISHA_ADMIN_INVITE_CODE is not configured."
            )
        if not hmac.compare_digest(invite_code.strip(), configured_code):
            raise InvalidInviteCodeError("Invalid admin invitation code.")

        norm_email = _normalize_email(email)
        pw_hash = self._hasher.hash(password)
        now = utc_now_iso()
        user_id = f"usr-{uuid.uuid4().hex[:10]}"

        try:
            with get_connection(self._settings.db_path) as conn:
                conn.execute(
                    """
                    INSERT INTO users (
                        id, email, full_name, password_hash, role,
                        assigned_vehicle_id, is_active, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, 'admin', NULL, 1, ?, ?);
                    """,
                    (user_id, norm_email, full_name.strip(), pw_hash, now, now),
                )
                row = conn.execute(
                    "SELECT id, email, full_name, role, assigned_vehicle_id, created_at FROM users WHERE id = ?;",
                    (user_id,),
                ).fetchone()
        except sqlite3.IntegrityError as exc:
            raise DuplicateEmailError("An account with this email already exists.") from exc

        assert row is not None
        return self._issue_session(self._row_to_user(row))

    def ensure_seeded_admin(self) -> None:
        """Seed an initial admin account if DISHA_SEED_ADMIN_EMAIL and PASSWORD are set in env."""
        raw_email = (
            self._settings.seed_admin_email
            or os.getenv("DISHA_SEED_ADMIN_EMAIL")
            or os.getenv("SEED_ADMIN_EMAIL")
            or ""
        ).strip()
        raw_password = (
            self._settings.seed_admin_password
            or os.getenv("DISHA_SEED_ADMIN_PASSWORD")
            or os.getenv("SEED_ADMIN_PASSWORD")
            or ""
        ).strip()
        if not raw_email or not raw_password:
            return

        norm_email = _normalize_email(raw_email)
        with get_connection(self._settings.db_path) as conn:
            existing = conn.execute(
                "SELECT id FROM users WHERE email = ?;",
                (norm_email,),
            ).fetchone()
            if existing is not None:
                return
            now = utc_now_iso()
            user_id = f"usr-{uuid.uuid4().hex[:10]}"
            pw_hash = self._hasher.hash(raw_password)
            conn.execute(
                """
                INSERT INTO users (
                    id, email, full_name, password_hash, role,
                    assigned_vehicle_id, is_active, created_at, updated_at
                ) VALUES (?, ?, ?, ?, 'admin', NULL, 1, ?, ?);
                """,
                (user_id, norm_email, self._settings.seed_admin_name, pw_hash, now, now),
            )

    def login(
        self,
        *,
        email: str,
        password: str,
        expected_role: Optional[UserRole] = None,
    ) -> AuthSessionResponse:
        """Authenticate credentials and issue a signed expiring token."""
        try:
            norm_email = _normalize_email(email)
        except InvalidEmailError as exc:
            raise InvalidCredentialsError("Invalid email or password.") from exc

        with get_connection(self._settings.db_path) as conn:
            row = conn.execute(
                """
                SELECT id, email, full_name, password_hash, role,
                       assigned_vehicle_id, is_active, created_at
                FROM users
                WHERE email = ?;
                """,
                (norm_email,),
            ).fetchone()

        if row is None or not bool(row["is_active"]):
            raise InvalidCredentialsError("Invalid email or password.")

        try:
            self._hasher.verify(row["password_hash"], password)
        except (VerifyMismatchError, VerificationError, InvalidHashError) as exc:
            raise InvalidCredentialsError("Invalid email or password.") from exc

        if expected_role is not None and row["role"] != expected_role:
            raise RoleMismatchError(
                f"Account role '{row['role']}' cannot sign in through the '{expected_role}' portal."
            )

        return self._issue_session(self._row_to_user(row))

    def authenticate_token(self, token: str) -> UserPublic:
        """Validate JWT signature, expiry, revocation status, and active user record."""
        try:
            claims = jwt.decode(token, self._get_signing_secret(), algorithms=["HS256"])
        except jwt.ExpiredSignatureError as exc:
            raise InvalidCredentialsError("Session expired. Please log in again.") from exc
        except jwt.InvalidTokenError as exc:
            raise InvalidCredentialsError("Invalid authentication token.") from exc

        user_id = claims.get("sub")
        jti = claims.get("jti")
        if not isinstance(user_id, str) or not isinstance(jti, str):
            raise InvalidCredentialsError("Malformed authentication token.")

        with get_connection(self._settings.db_path) as conn:
            revoked = conn.execute(
                "SELECT jti FROM revoked_tokens WHERE jti = ?;",
                (jti,),
            ).fetchone()
            if revoked is not None:
                raise InvalidCredentialsError("Session has been logged out.")

            row = conn.execute(
                """
                SELECT id, email, full_name, role, assigned_vehicle_id, is_active, created_at
                FROM users
                WHERE id = ?;
                """,
                (user_id,),
            ).fetchone()

        if row is None or not bool(row["is_active"]):
            raise InvalidCredentialsError("Account is inactive or no longer exists.")

        return self._row_to_user(row)

    def revoke_token(self, token: str) -> None:
        """Revoke an active session token so it cannot be reused after logout."""
        try:
            claims = jwt.decode(token, self._get_signing_secret(), algorithms=["HS256"])
        except jwt.InvalidTokenError as exc:
            raise InvalidCredentialsError("Invalid or expired session token.") from exc

        jti = claims.get("jti")
        exp = claims.get("exp")
        if not isinstance(jti, str):
            raise InvalidCredentialsError("Malformed session token.")

        exp_iso = (
            datetime.fromtimestamp(float(exp), tz=timezone.utc).isoformat()
            if isinstance(exp, (int, float))
            else utc_now_iso()
        )
        now = utc_now_iso()
        with get_connection(self._settings.db_path) as conn:
            conn.execute(
                """
                INSERT INTO revoked_tokens (jti, expires_at, revoked_at)
                VALUES (?, ?, ?)
                ON CONFLICT(jti) DO NOTHING;
                """,
                (jti, exp_iso, now),
            )

    def list_driver_users(self) -> list[UserPublic]:
        """List registered driver accounts for admin vehicle assignment."""
        with get_connection(self._settings.db_path) as conn:
            rows = conn.execute(
                """
                SELECT id, email, full_name, role, assigned_vehicle_id, created_at
                FROM users
                WHERE role = 'driver'
                ORDER BY created_at DESC;
                """
            ).fetchall()
        return [self._row_to_user(r) for r in rows]

    def assign_driver_vehicle(
        self,
        *,
        user_id: str,
        vehicle_id: Optional[str],
    ) -> UserPublic:
        """Assign or clear a fleet vehicle on a driver account."""
        clean_vehicle_id = vehicle_id.strip() if isinstance(vehicle_id, str) and vehicle_id.strip() else None
        if clean_vehicle_id is not None:
            if self._fleet.get_vehicle(clean_vehicle_id) is None:
                raise VehicleNotFoundError(f"Vehicle '{clean_vehicle_id}' not found.")

        now = utc_now_iso()
        with get_connection(self._settings.db_path) as conn:
            row = conn.execute(
                "SELECT id, role FROM users WHERE id = ?;",
                (user_id,),
            ).fetchone()
            if row is None:
                raise UserNotFoundError(f"User '{user_id}' not found.")
            if row["role"] != "driver":
                raise InvalidAssignmentError("Vehicles can only be assigned to driver accounts.")

            conn.execute(
                "UPDATE users SET assigned_vehicle_id = ?, updated_at = ? WHERE id = ?;",
                (clean_vehicle_id, now, user_id),
            )
            updated = conn.execute(
                """
                SELECT id, email, full_name, role, assigned_vehicle_id, created_at
                FROM users
                WHERE id = ?;
                """,
                (user_id,),
            ).fetchone()

        assert updated is not None
        return self._row_to_user(updated)
