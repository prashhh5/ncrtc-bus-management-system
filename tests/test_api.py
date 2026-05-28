"""
Core tests for NCRTC BMS backend.
Runs against SQLite in-memory for speed.
"""
import pytest
from app.models import Depot, User, Incident, Notice
from app.core.security import hash_password
from datetime import datetime


class TestAuth:
    def test_login_success(self, client, admin_user):
        res = client.post("/auth/login", json={"username": "testadmin", "password": "testpass"})
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["user"]["role"] == "admin"

    def test_login_wrong_password(self, client, admin_user):
        res = client.post("/auth/login", json={"username": "testadmin", "password": "wrongpass"})
        assert res.status_code == 401

    def test_login_unknown_user(self, client):
        res = client.post("/auth/login", json={"username": "nobody", "password": "test"})
        assert res.status_code == 401

    def test_me_returns_current_user(self, client, auth_headers):
        res = client.get("/auth/me", headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["username"] == "testadmin"

    def test_protected_route_requires_token(self, client):
        res = client.get("/auth/me")
        assert res.status_code == 403  # HTTPBearer returns 403 when no credentials


class TestDepots:
    def test_create_depot(self, client, auth_headers):
        res = client.post("/depots", json={"code": "TEST1", "name": "Test Depot", "lat": 28.5, "lng": 77.3}, headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["code"] == "TEST1"

    def test_list_depots(self, client, auth_headers, db):
        db.add(Depot(code="D1", name="Depot One", lat=28.5, lng=77.3))
        db.commit()
        res = client.get("/depots", headers=auth_headers)
        assert res.status_code == 200
        assert len(res.json()) >= 1

    def test_duplicate_depot_code_rejected(self, client, auth_headers):
        client.post("/depots", json={"code": "DUP", "name": "First", "lat": 28.5, "lng": 77.3}, headers=auth_headers)
        res = client.post("/depots", json={"code": "DUP", "name": "Second", "lat": 28.6, "lng": 77.4}, headers=auth_headers)
        assert res.status_code == 400

    def test_non_admin_cannot_create_depot(self, client, db):
        driver = User(username="drv", password_hash=hash_password("pass"), full_name="Driver", role="driver", is_active=True)
        db.add(driver)
        db.commit()
        login = client.post("/auth/login", json={"username": "drv", "password": "pass"})
        token = login.json()["access_token"]
        res = client.post("/depots", json={"code": "X", "name": "X", "lat": 0, "lng": 0}, headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 403


class TestIncidents:
    def setup_depot_and_user(self, db):
        depot = Depot(code="INC1", name="INC Depot", lat=28.5, lng=77.3)
        db.add(depot)
        db.flush()
        user = User(
            username="incmgr", password_hash=hash_password("pass"),
            full_name="Inc Manager", role="depot_manager",
            depot_id=depot.id, is_active=True,
        )
        db.add(user)
        db.commit()
        return depot, user

    def test_create_incident(self, client, db):
        depot, user = self.setup_depot_and_user(db)
        login = client.post("/auth/login", json={"username": "incmgr", "password": "pass"})
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        res = client.post("/incidents", json={
            "type": "breakdown",
            "severity": "P2",
            "description": "Engine failure on route",
            "depot_id": depot.id,
        }, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "open"
        assert data["severity"] == "P2"
        assert len(data["events"]) == 1

    def test_incident_status_transition(self, client, db):
        depot, user = self.setup_depot_and_user(db)
        login = client.post("/auth/login", json={"username": "incmgr", "password": "pass"})
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        inc_res = client.post("/incidents", json={
            "type": "accident", "severity": "P1",
            "description": "Accident at intersection", "depot_id": depot.id,
        }, headers=headers)
        inc_id = inc_res.json()["id"]

        res = client.post(f"/incidents/{inc_id}/status", json={"new_status": "acknowledged", "note": "Received"}, headers=headers)
        assert res.status_code == 200
        assert res.json()["status"] == "acknowledged"

    def test_invalid_status_transition_rejected(self, client, db):
        depot, user = self.setup_depot_and_user(db)
        login = client.post("/auth/login", json={"username": "incmgr", "password": "pass"})
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        inc_res = client.post("/incidents", json={
            "type": "complaint", "severity": "P3",
            "description": "Test", "depot_id": depot.id,
        }, headers=headers)
        inc_id = inc_res.json()["id"]

        # Cannot jump from open to resolved directly
        res = client.post(f"/incidents/{inc_id}/status", json={"new_status": "resolved", "note": "Skipping steps"}, headers=headers)
        assert res.status_code == 400

    def test_panic_creates_p1_incident(self, client, db):
        from app.models import Vehicle
        depot, user = self.setup_depot_and_user(db)
        vehicle = Vehicle(reg_no="TEST001", depot_id=depot.id)
        db.add(vehicle)
        db.commit()

        # Make user a driver for panic
        user.role = "driver"
        db.commit()
        login = client.post("/auth/login", json={"username": "incmgr", "password": "pass"})
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        res = client.post("/incidents/panic", json={"vehicle_id": vehicle.id, "depot_id": depot.id}, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["severity"] == "P1"
        assert data["type"] == "panic"
        assert data["status"] == "open"


class TestNotices:
    def test_create_and_read_notice(self, client, auth_headers):
        res = client.post("/notices", json={
            "title": "Test Notice",
            "body": "This is a test.",
            "audience_json": {"type": "all"},
            "publish_at": "2024-01-01T00:00:00",
        }, headers=auth_headers)
        assert res.status_code == 200
        notice_id = res.json()["id"]

        # Mark as read
        read_res = client.post(f"/notices/{notice_id}/read", headers=auth_headers)
        assert read_res.status_code == 200

        # Check receipts
        receipts_res = client.get(f"/notices/{notice_id}/receipts", headers=auth_headers)
        assert receipts_res.status_code == 200
        assert len(receipts_res.json()) == 1

    def test_driver_cannot_create_notice(self, client, db):
        user = User(username="drv2", password_hash=hash_password("pass"), full_name="Driver 2", role="driver", is_active=True)
        db.add(user)
        db.commit()
        login = client.post("/auth/login", json={"username": "drv2", "password": "pass"})
        token = login.json()["access_token"]
        res = client.post("/notices", json={
            "title": "Hack", "body": "nope",
            "audience_json": {"type": "all"},
            "publish_at": "2024-01-01T00:00:00",
        }, headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 403

    def test_unpublished_notice_not_visible(self, client, auth_headers):
        # Publish date far in future
        res = client.post("/notices", json={
            "title": "Future Notice",
            "body": "Not yet.",
            "audience_json": {"type": "all"},
            "publish_at": "2099-12-31T00:00:00",
        }, headers=auth_headers)
        assert res.status_code == 200

        list_res = client.get("/notices", headers=auth_headers)
        titles = [n["title"] for n in list_res.json()]
        assert "Future Notice" not in titles


class TestDuties:
    def test_acknowledge_duty(self, client, db):
        from app.models import Vehicle, Route, Duty
        from datetime import date

        depot = Depot(code="DTEST", name="Duty Test Depot", lat=28.5, lng=77.3)
        db.add(depot)
        db.flush()

        vehicle = Vehicle(reg_no="DV001", depot_id=depot.id)
        route = Route(code="DT-001", name="Test Route", depot_id=depot.id)
        db.add(vehicle)
        db.add(route)
        db.flush()

        driver = User(
            username="testdriver", password_hash=hash_password("pass"),
            full_name="Test Driver", role="driver", depot_id=depot.id, is_active=True,
        )
        db.add(driver)
        db.flush()

        duty = Duty(
            date=date.today(), vehicle_id=vehicle.id, driver_id=driver.id,
            route_id=route.id, start_time="06:00", end_time="14:00",
            status="published", depot_id=depot.id,
        )
        db.add(duty)
        db.commit()

        login = client.post("/auth/login", json={"username": "testdriver", "password": "pass"})
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        res = client.post(f"/duties/{duty.id}/acknowledge", headers=headers)
        assert res.status_code == 200
        assert res.json()["status"] == "acknowledged"
        assert res.json()["ack_at"] is not None
