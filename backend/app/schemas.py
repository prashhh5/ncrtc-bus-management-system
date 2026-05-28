from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Any
from datetime import datetime, date


# ─── Auth ────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str
    role: str
    depot_id: Optional[int] = None
    phone: Optional[str] = None
    is_active: bool = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ─── Depot ───────────────────────────────────────────────────────────────────

class DepotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    lat: float
    lng: float


class DepotCreate(BaseModel):
    code: str
    name: str
    lat: float
    lng: float


class DepotUpdate(BaseModel):
    name: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


# ─── Vehicle ─────────────────────────────────────────────────────────────────

class VehicleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reg_no: str
    depot_id: int
    status: str
    depot: Optional[DepotOut] = None


class VehicleCreate(BaseModel):
    reg_no: str
    depot_id: int
    status: str = "active"


class VehicleUpdate(BaseModel):
    status: Optional[str] = None
    depot_id: Optional[int] = None


# ─── User ─────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    username: str
    password: str
    full_name: str
    role: str
    depot_id: Optional[int] = None
    phone: Optional[str] = None


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
    depot_id: Optional[int] = None


# ─── Stop ────────────────────────────────────────────────────────────────────

class StopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    lat: float
    lng: float


class StopCreate(BaseModel):
    name: str
    lat: float
    lng: float


# ─── Route ───────────────────────────────────────────────────────────────────

class RouteStopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    stop_id: int
    sequence: int
    planned_offset_min: int
    stop: StopOut


class RouteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    depot_id: int
    stops: List[RouteStopOut] = []


class RouteStopInput(BaseModel):
    stop_id: int
    sequence: int
    planned_offset_min: int = 0


class RouteCreate(BaseModel):
    code: str
    name: str
    depot_id: int
    stops: List[RouteStopInput] = []


class RouteUpdate(BaseModel):
    name: Optional[str] = None
    stops: Optional[List[RouteStopInput]] = None


# ─── Duty ────────────────────────────────────────────────────────────────────

class DutyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    date: date
    vehicle_id: int
    driver_id: int
    conductor_id: Optional[int] = None
    route_id: int
    start_time: str
    end_time: str
    status: str
    ack_at: Optional[datetime] = None
    depot_id: int
    vehicle: Optional[VehicleOut] = None
    route: Optional[RouteOut] = None
    driver: Optional[UserOut] = None
    conductor: Optional[UserOut] = None


class DutyCreate(BaseModel):
    date: date
    vehicle_id: int
    driver_id: int
    conductor_id: Optional[int] = None
    route_id: int
    start_time: str
    end_time: str
    depot_id: int


class DutyUpdate(BaseModel):
    vehicle_id: Optional[int] = None
    driver_id: Optional[int] = None
    conductor_id: Optional[int] = None
    route_id: Optional[int] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None


# ─── GPS ─────────────────────────────────────────────────────────────────────

class GpsPingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_id: int
    ts: datetime
    lat: float
    lng: float
    speed_kmh: float
    ignition_on: bool


class LiveVehicleOut(BaseModel):
    vehicle_id: int
    reg_no: str
    depot_id: int
    depot_name: str
    lat: float
    lng: float
    speed_kmh: float
    ts: datetime
    driver_name: Optional[str] = None
    route_name: Optional[str] = None
    status: str


# ─── Incident ────────────────────────────────────────────────────────────────

class IncidentEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incident_id: int
    ts: datetime
    actor_id: int
    from_status: Optional[str] = None
    to_status: Optional[str] = None
    note: str
    actor: Optional[UserOut] = None


class IncidentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    severity: str
    status: str
    raised_by: int
    assigned_to: Optional[int] = None
    vehicle_id: Optional[int] = None
    depot_id: int
    description: str
    created_at: datetime
    resolved_at: Optional[datetime] = None
    raiser: Optional[UserOut] = None
    assignee: Optional[UserOut] = None
    events: List[IncidentEventOut] = []


class IncidentCreate(BaseModel):
    type: str
    severity: str
    description: str
    vehicle_id: Optional[int] = None
    depot_id: int


class PanicCreate(BaseModel):
    vehicle_id: int
    depot_id: int
    lat: Optional[float] = None
    lng: Optional[float] = None


class IncidentStatusUpdate(BaseModel):
    new_status: str
    note: str


class IncidentAssign(BaseModel):
    user_id: int
    note: str = "Incident assigned"


# ─── Notice ──────────────────────────────────────────────────────────────────

class NoticeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    body: str
    audience_json: dict
    publish_at: datetime
    created_by: int
    created_at: datetime
    is_read: Optional[bool] = None


class NoticeCreate(BaseModel):
    title: str
    body: str
    audience_json: dict
    publish_at: datetime


class NoticeReadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    read_at: datetime
    user: Optional[UserOut] = None
