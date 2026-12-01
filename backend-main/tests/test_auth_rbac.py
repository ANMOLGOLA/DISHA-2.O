"""Role-based authentication, registration, session expiry, and ownership tests."""

from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sqlite3
from typing import Iterator

from fastapi.testclient import TestClient
import jwt

from app.core.config import Settings
from app.main import create_app


@contextmanager
def _make_auth_client(
    tmp_path: Path,
    *,
    invite_code: str = "secret-admin-invite",
    seed_admin_email: str | None = None,
    seed_admin_password: str | None = None,
) -> Iterator[TestClient]:
    db_file = tmp_path / "test_auth.db"
    cfg = Settings(
        _env_file=None,
        db_path=str(db_file),
        data_mode="simulated",
        auth_secret_key="test-signing-secret-must-be-long-and-random",
        admin_invite_code=invite_code,
        seed_admin_email=seed_admin_email,
        seed_admin_password=seed_admin_password,
    )
    with TestClient(create_app(settings=cfg)) as client:
        yield client


def test_unauthenticated_requests_rejected_with_401(tmp_path: Path) -> None:
    with _make_auth_client(tmp_path) as client:
        protected = [
            ("GET", "/auth/me", None),
            ("POST", "/auth/logout", None),
            ("GET", "/auth/drivers", None),
            ("PATCH", "/auth/users/usr-123/vehicle", {"vehicle_id": "veh-nh6-01"}),
            ("GET", "/driver/vehicle", None),
            ("GET", "/fleet", None),
            ("GET", "/fleet/veh-nh6-01", None),
            ("POST", "/fleet/step", {"steps": 1}),
            ("POST", "/simulate", {"scenario": "detour_demo"}),
            ("POST", "/simulate/reset", None),
            ("POST", "/meta/mode", {"mode": "cached"}),
            ("GET", "/admin/fleet", None),
            ("PATCH", "/admin/fleet/veh-nh6-01/stream", {"vdoStreamId": "abc123"}),
            ("GET", "/kpis", None),
            ("GET", "/drivers", None),
            ("GET", "/reports", None),
            ("POST", "/reports", {"hazard_type": "landslide", "severity": 2, "blocks_road": False}),
            ("POST", "/voice/query", {"audio_base64": "AAAA"}),
        ]
        for method, path, body in protected:
            resp = client.request(method, path, json=body)
            assert resp.status_code == 401, f"{method} {path} returned {resp.status_code}"

        # General corridor/weather/route endpoints remain accessible
        assert client.get("/health").status_code == 200
        assert client.get("/places").status_code == 200
        assert client.get("/segments").status_code == 200
        assert client.get("/weather").status_code == 200
        assert (
            client.post("/route", json={"origin": "guwahati", "destination": "silchar"}).status_code
            == 200
        )


def test_registration_role_escalation_blocked_and_password_hashed(tmp_path: Path) -> None:
    with _make_auth_client(tmp_path, invite_code="invite-999") as client:
        # 1. Cannot escalate to admin on driver registration endpoint
        esc = client.post(
            "/auth/register/driver",
            json={
                "email": "sneaky@test.local",
                "password": "Password123!",
                "full_name": "Sneaky User",
                "role": "admin",
            },
        )
        assert esc.status_code == 422

        # 2. Cannot register admin with invalid invite code
        bad_admin = client.post(
            "/auth/register/admin",
            json={
                "email": "fakeadmin@test.local",
                "password": "Password123!",
                "full_name": "Fake Admin",
                "invite_code": "wrong-code",
            },
        )
        assert bad_admin.status_code == 403

        # 3. Valid driver registration creates hashed password and unassigned vehicle
        drv = client.post(
            "/auth/register/driver",
            json={
                "email": "driver1@test.local",
                "password": "DriverPassword!99",
                "full_name": "Ramesh Driver",
            },
        )
        assert drv.status_code == 201
        drv_body = drv.json()
        assert drv_body["user"]["role"] == "driver"
        assert drv_body["user"]["assigned_vehicle_id"] is None
        assert "password_hash" not in drv_body["user"]

        # Verify SQLite stores Argon2 hash, never plaintext
        conn = sqlite3.connect(str(tmp_path / "test_auth.db"))
        row = conn.execute(
            "SELECT password_hash, role FROM users WHERE email = ?;",
            ("driver1@test.local",),
        ).fetchone()
        conn.close()
        assert row is not None
        assert row[0].startswith("$argon2")
        assert "DriverPassword!99" not in row[0]
        assert row[1] == "driver"


def test_driver_cannot_call_admin_endpoints_and_admin_cannot_view_unassigned_driver_vehicle(
    tmp_path: Path,
) -> None:
    with _make_auth_client(
        tmp_path,
        invite_code="admin-code-42",
        seed_admin_email="seedadmin@disha.test",
        seed_admin_password="SeededAdminPassword!1",
    ) as client:
        # Driver registers (unassigned)
        drv_reg = client.post(
            "/auth/register/driver",
            json={
                "email": "driver@disha.test",
                "password": "DriverPass!123",
                "full_name": "Driver One",
            },
        )
        assert drv_reg.status_code == 201
        drv_token = drv_reg.json()["access_token"]
        drv_headers = {"Authorization": f"Bearer {drv_token}"}

        # Unassigned driver gets pending_assignment (never another vehicle) on /driver/vehicle
        pending = client.get("/driver/vehicle", headers=drv_headers)
        assert pending.status_code == 200
        assert pending.json()["assigned"] is False
        assert pending.json()["status"] == "pending_assignment"
        assert pending.json()["vehicle"] is None

        # Driver cannot call admin-only endpoints (403)
        admin_calls = [
            ("GET", "/fleet", None),
            ("POST", "/fleet/step", {"steps": 1}),
            ("POST", "/simulate", {"scenario": "detour_demo"}),
            ("POST", "/simulate/reset", None),
            ("POST", "/meta/mode", {"mode": "cached"}),
            ("GET", "/admin/fleet", None),
            ("PATCH", "/admin/fleet/veh-nh6-01/stream", {"vdoStreamId": "hijack"}),
            ("GET", "/kpis", None),
            ("GET", "/drivers", None),
            ("GET", "/reports", None),
            ("GET", "/auth/drivers", None),
            ("PATCH", f"/auth/users/{drv_reg.json()['user']['id']}/vehicle", {"vehicle_id": "veh-nh6-01"}),
        ]
        for method, path, body in admin_calls:
            resp = client.request(method, path, json=body, headers=drv_headers)
            assert resp.status_code == 403, f"Driver allowed on {method} {path}: {resp.status_code}"

        # Unassigned driver cannot read veh-nh6-01 directly
        assert client.get("/fleet/veh-nh6-01", headers=drv_headers).status_code == 403

        # Seeded admin logs in via /auth/login/admin
        adm_login = client.post(
            "/auth/login/admin",
            json={"email": "seedadmin@disha.test", "password": "SeededAdminPassword!1"},
        )
        assert adm_login.status_code == 200
        adm_headers = {"Authorization": f"Bearer {adm_login.json()['access_token']}"}

        # Admin cannot read an unassigned driver's personal vehicle endpoint (403)
        assert client.get("/driver/vehicle", headers=adm_headers).status_code == 403

        # Admin CAN use fleet-wide controls
        assert client.get("/fleet", headers=adm_headers).status_code == 200
        assert client.get("/admin/fleet", headers=adm_headers).status_code == 200
        assert client.get("/kpis", headers=adm_headers).status_code == 200
        assert client.post("/fleet/step", json={"steps": 1}, headers=adm_headers).status_code == 200
        assert client.post("/simulate", json={"scenario": "detour_demo"}, headers=adm_headers).status_code == 200
        assert client.post("/simulate/reset", headers=adm_headers).status_code == 200
        assert client.post("/meta/mode", json={"mode": "cached"}, headers=adm_headers).status_code == 200


def test_driver_ownership_enforced_after_vehicle_assignment(tmp_path: Path) -> None:
    with _make_auth_client(tmp_path, invite_code="invite-assign") as client:
        adm = client.post(
            "/auth/register/admin",
            json={
                "email": "admin@assign.test",
                "password": "AdminPassword!1",
                "full_name": "Fleet Admin",
                "invite_code": "invite-assign",
            },
        )
        assert adm.status_code == 201
        adm_headers = {"Authorization": f"Bearer {adm.json()['access_token']}"}

        drv = client.post(
            "/auth/register/driver",
            json={
                "email": "driver2@assign.test",
                "password": "DriverPassword!2",
                "full_name": "Assigned Driver",
            },
        )
        assert drv.status_code == 201
        drv_id = drv.json()["user"]["id"]
        drv_headers = {"Authorization": f"Bearer {drv.json()['access_token']}"}

        # Admin lists drivers and assigns veh-nh6-01
        drivers_list = client.get("/auth/drivers", headers=adm_headers)
        assert drivers_list.status_code == 200
        assert any(d["id"] == drv_id for d in drivers_list.json()["drivers"])

        assign_resp = client.patch(
            f"/auth/users/{drv_id}/vehicle",
            json={"vehicle_id": "veh-nh6-01"},
            headers=adm_headers,
        )
        assert assign_resp.status_code == 200
        assert assign_resp.json()["assigned_vehicle_id"] == "veh-nh6-01"

        # Driver can read ONLY their assigned vehicle
        my_veh = client.get("/driver/vehicle", headers=drv_headers)
        assert my_veh.status_code == 200
        assert my_veh.json()["assigned"] is True
        assert my_veh.json()["vehicle"]["id"] == "veh-nh6-01"

        own_detail = client.get("/fleet/veh-nh6-01", headers=drv_headers)
        assert own_detail.status_code == 200
        assert own_detail.json()["id"] == "veh-nh6-01"

        # Driver cannot read another driver's vehicle
        other_detail = client.get("/fleet/veh-nh6-02", headers=drv_headers)
        assert other_detail.status_code == 403

        # Driver cannot ask Sarathi/Agent about another vehicle
        voice_other = client.post(
            "/voice/query",
            json={"audio_base64": "AAAA", "vehicle_id": "veh-nh6-02"},
            headers=drv_headers,
        )
        assert voice_other.status_code == 403
        assert (
            client.post(
                "/agent/ask",
                json={"question": "Where is veh-nh6-02?", "vehicle_id": "veh-nh6-02"},
                headers=drv_headers,
            ).status_code
            == 403
        )


def test_invalid_credentials_role_login_mismatch_expiry_and_logout(tmp_path: Path) -> None:
    with _make_auth_client(tmp_path, invite_code="invite-exp") as client:
        drv = client.post(
            "/auth/register/driver",
            json={
                "email": "drv@login.test",
                "password": "CorrectPassword!1",
                "full_name": "Login Driver",
            },
        )
        assert drv.status_code == 201
        drv_token = drv.json()["access_token"]
        drv_id = drv.json()["user"]["id"]

        # Invalid credentials -> 401
        assert (
            client.post(
                "/auth/login",
                json={"email": "drv@login.test", "password": "WrongPassword"},
            ).status_code
            == 401
        )
        assert (
            client.post(
                "/auth/login",
                json={"email": "nobody@login.test", "password": "CorrectPassword!1"},
            ).status_code
            == 401
        )

        # Wrong role login portal -> 403
        assert (
            client.post(
                "/auth/login/admin",
                json={"email": "drv@login.test", "password": "CorrectPassword!1"},
            ).status_code
            == 403
        )

        # Valid /auth/me -> 200
        me = client.get("/auth/me", headers={"Authorization": f"Bearer {drv_token}"})
        assert me.status_code == 200
        assert me.json()["email"] == "drv@login.test"

        # Logout revokes session -> subsequent /auth/me returns 401
        logout = client.post("/auth/logout", headers={"Authorization": f"Bearer {drv_token}"})
        assert logout.status_code == 200
        assert client.get("/auth/me", headers={"Authorization": f"Bearer {drv_token}"}).status_code == 401

        # Expired token -> 401
        expired_token = jwt.encode(
            {
                "sub": drv_id,
                "role": "driver",
                "jti": "expired-jti-1",
                "iat": int((datetime.now(timezone.utc) - timedelta(hours=2)).timestamp()),
                "exp": int((datetime.now(timezone.utc) - timedelta(minutes=1)).timestamp()),
            },
            "test-signing-secret-must-be-long-and-random",
            algorithm="HS256",
        )
        assert (
            client.get("/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code
            == 401
        )
