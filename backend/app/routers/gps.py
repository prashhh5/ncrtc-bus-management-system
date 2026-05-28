from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date, datetime, timedelta
from app.database import get_db
from app.models import GpsPing, Vehicle, Depot, Duty, User, Route
from app.schemas import GpsPingOut, LiveVehicleOut
from app.core.deps import get_current_user

router = APIRouter(prefix="/gps", tags=["gps"])


@router.get("/live", response_model=List[LiveVehicleOut])
def get_live_vehicles(
    depot_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()

    q = db.query(Vehicle).filter(Vehicle.status == "active")

    if depot_id:
        q = q.filter(Vehicle.depot_id == depot_id)
    elif current_user.role in ("depot_manager",) and current_user.depot_id:
        q = q.filter(Vehicle.depot_id == current_user.depot_id)

    vehicles = q.all()
    result = []

    for v in vehicles:
        ping = (
            db.query(GpsPing)
            .filter(GpsPing.vehicle_id == v.id)
            .order_by(GpsPing.ts.desc())
            .first()
        )
        if not ping:
            continue

        depot = db.query(Depot).filter(Depot.id == v.depot_id).first()
        duty = (
            db.query(Duty)
            .filter(
                Duty.vehicle_id == v.id,
                Duty.date == today,
                Duty.status.in_(["published", "acknowledged", "completed"]),
            )
            .first()
        )

        driver_name = None
        route_name = None
        if duty:
            driver = db.query(User).filter(User.id == duty.driver_id).first()
            driver_name = driver.full_name if driver else None
            route = db.query(Route).filter(Route.id == duty.route_id).first()
            route_name = route.name if route else None

        result.append(
            LiveVehicleOut(
                vehicle_id=v.id,
                reg_no=v.reg_no,
                depot_id=v.depot_id,
                depot_name=depot.name if depot else "",
                lat=ping.lat,
                lng=ping.lng,
                speed_kmh=ping.speed_kmh,
                ts=ping.ts,
                driver_name=driver_name,
                route_name=route_name,
                status=v.status,
            )
        )

    return result


@router.get("/vehicles/{vehicle_id}/latest", response_model=GpsPingOut)
def get_latest_ping(vehicle_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    ping = (
        db.query(GpsPing)
        .filter(GpsPing.vehicle_id == vehicle_id)
        .order_by(GpsPing.ts.desc())
        .first()
    )
    if not ping:
        raise HTTPException(404, "No GPS data for this vehicle")
    return ping


@router.get("/vehicles/{vehicle_id}/history", response_model=List[GpsPingOut])
def get_vehicle_history(
    vehicle_id: int,
    date_str: str = Query(..., description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    try:
        target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(400, "Invalid date format. Use YYYY-MM-DD")

    start = datetime.combine(target_date, datetime.min.time())
    end = start + timedelta(days=1)

    pings = (
        db.query(GpsPing)
        .filter(
            GpsPing.vehicle_id == vehicle_id,
            GpsPing.ts >= start,
            GpsPing.ts < end,
        )
        .order_by(GpsPing.ts.asc())
        .all()
    )
    return pings


@router.get("/vehicles/{vehicle_id}/recent", response_model=List[GpsPingOut])
def get_recent_pings(
    vehicle_id: int,
    minutes: int = Query(30, le=120),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    since = datetime.utcnow() - timedelta(minutes=minutes)
    pings = (
        db.query(GpsPing)
        .filter(GpsPing.vehicle_id == vehicle_id, GpsPing.ts >= since)
        .order_by(GpsPing.ts.asc())
        .all()
    )
    return pings
