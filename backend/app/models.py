from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime,
    Date, ForeignKey, Text, JSON, UniqueConstraint, Index
)
from sqlalchemy.orm import relationship, DeclarativeBase
from datetime import datetime


class Base(DeclarativeBase):
    pass


class Depot(Base):
    __tablename__ = "depots"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    polygon_json = Column(Text, nullable=True)

    vehicles = relationship("Vehicle", back_populates="depot")
    users = relationship("User", back_populates="depot")
    routes = relationship("Route", back_populates="depot")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    reg_no = Column(String(20), unique=True, nullable=False)
    depot_id = Column(Integer, ForeignKey("depots.id"), nullable=False)
    status = Column(String(20), default="active")  # active, inactive, maintenance

    depot = relationship("Depot", back_populates="vehicles")
    duties = relationship("Duty", back_populates="vehicle")
    pings = relationship("GpsPing", back_populates="vehicle")
    incidents = relationship("Incident", back_populates="vehicle")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(200), nullable=False)
    full_name = Column(String(100), nullable=False)
    role = Column(String(30), nullable=False)  # admin, depot_manager, control_operator, driver, conductor
    depot_id = Column(Integer, ForeignKey("depots.id"), nullable=True)
    phone = Column(String(20), nullable=True)
    is_active = Column(Boolean, default=True)

    depot = relationship("Depot", back_populates="users")


class Stop(Base):
    __tablename__ = "stops"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)

    route_stops = relationship("RouteStop", back_populates="stop")


class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    depot_id = Column(Integer, ForeignKey("depots.id"), nullable=False)

    depot = relationship("Depot", back_populates="routes")
    stops = relationship("RouteStop", back_populates="route", order_by="RouteStop.sequence")
    duties = relationship("Duty", back_populates="route")


class RouteStop(Base):
    __tablename__ = "route_stops"

    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=False)
    stop_id = Column(Integer, ForeignKey("stops.id"), nullable=False)
    sequence = Column(Integer, nullable=False)
    planned_offset_min = Column(Integer, default=0)

    route = relationship("Route", back_populates="stops")
    stop = relationship("Stop", back_populates="route_stops")


class Duty(Base):
    __tablename__ = "duties"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False, index=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id"), nullable=False)
    driver_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    conductor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=False)
    start_time = Column(String(10), nullable=False)
    end_time = Column(String(10), nullable=False)
    status = Column(String(20), default="draft")  # draft, published, acknowledged, completed
    ack_at = Column(DateTime, nullable=True)
    depot_id = Column(Integer, ForeignKey("depots.id"), nullable=False)

    vehicle = relationship("Vehicle", back_populates="duties")
    driver = relationship("User", foreign_keys=[driver_id])
    conductor = relationship("User", foreign_keys=[conductor_id])
    route = relationship("Route", back_populates="duties")
    depot = relationship("Depot")

    __table_args__ = (
        Index("ix_duties_date_depot", "date", "depot_id"),
    )


class GpsPing(Base):
    __tablename__ = "gps_pings"

    id = Column(Integer, primary_key=True, index=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id"), nullable=False)
    ts = Column(DateTime, nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    speed_kmh = Column(Float, default=0.0)
    ignition_on = Column(Boolean, default=True)

    vehicle = relationship("Vehicle", back_populates="pings")

    __table_args__ = (
        Index("ix_gps_vehicle_ts", "vehicle_id", "ts"),
    )


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String(30), nullable=False)  # breakdown, accident, complaint, panic, other
    severity = Column(String(5), nullable=False)  # P1, P2, P3
    status = Column(String(20), default="open")  # open, acknowledged, in_progress, resolved, closed
    raised_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id"), nullable=True)
    depot_id = Column(Integer, ForeignKey("depots.id"), nullable=False)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)

    raiser = relationship("User", foreign_keys=[raised_by])
    assignee = relationship("User", foreign_keys=[assigned_to])
    vehicle = relationship("Vehicle", back_populates="incidents")
    depot = relationship("Depot")
    events = relationship("IncidentEvent", back_populates="incident", order_by="IncidentEvent.ts")

    __table_args__ = (
        Index("ix_incidents_status_depot", "status", "depot_id"),
    )


class IncidentEvent(Base):
    __tablename__ = "incident_events"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"), nullable=False)
    ts = Column(DateTime, default=datetime.utcnow)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    from_status = Column(String(20), nullable=True)
    to_status = Column(String(20), nullable=True)
    note = Column(Text, nullable=False)

    incident = relationship("Incident", back_populates="events")
    actor = relationship("User", foreign_keys=[actor_id])


class Notice(Base):
    __tablename__ = "notices"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    # audience_json: {"type": "all"} | {"type": "depot", "depot_id": 1} | {"type": "role", "role": "driver"}
    audience_json = Column(JSON, nullable=False)
    publish_at = Column(DateTime, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    creator = relationship("User", foreign_keys=[created_by])
    reads = relationship("NoticeRead", back_populates="notice")


class NoticeRead(Base):
    __tablename__ = "notice_reads"

    notice_id = Column(Integer, ForeignKey("notices.id"), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    read_at = Column(DateTime, default=datetime.utcnow)

    notice = relationship("Notice", back_populates="reads")
    user = relationship("User", foreign_keys=[user_id])
