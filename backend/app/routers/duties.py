from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import date, datetime
from app.database import get_db
from app.models import Duty, Vehicle, User, Route, RouteStop
from app.schemas import DutyOut, DutyCreate, DutyUpdate
from app.core.deps import get_current_user, manager_or_above

router = APIRouter(prefix="/duties", tags=["duties"])


def _load_duty(db: Session, duty_id: int) -> Duty:
    d = (
        db.query(Duty)
        .options(
            joinedload(Duty.vehicle).joinedload(Vehicle.depot),
            joinedload(Duty.driver),
            joinedload(Duty.conductor),
            joinedload(Duty.route).joinedload(Route.stops).joinedload(RouteStop.stop),
        )
        .filter(Duty.id == duty_id)
        .first()
    )
    if not d:
        raise HTTPException(404, "Duty not found")
    return d


@router.get("", response_model=List[DutyOut])
def list_duties(
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    depot_id: Optional[int] = Query(None),
    driver_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Duty).options(
        joinedload(Duty.vehicle).joinedload(Vehicle.depot),
        joinedload(Duty.driver),
        joinedload(Duty.conductor),
        joinedload(Duty.route),
    )

    if date_from:
        q = q.filter(Duty.date >= date_from)
    if date_to:
        q = q.filter(Duty.date <= date_to)
    if status:
        q = q.filter(Duty.status == status)

    if current_user.role == "driver":
        q = q.filter(Duty.driver_id == current_user.id)
    elif current_user.role == "conductor":
        q = q.filter(Duty.conductor_id == current_user.id)
    else:
        if depot_id:
            q = q.filter(Duty.depot_id == depot_id)
        elif current_user.role == "depot_manager" and current_user.depot_id:
            q = q.filter(Duty.depot_id == current_user.depot_id)
        if driver_id:
            q = q.filter(Duty.driver_id == driver_id)

    return q.order_by(Duty.date.asc()).all()


@router.post("", response_model=DutyOut)
def create_duty(data: DutyCreate, db: Session = Depends(get_db), _: User = Depends(manager_or_above)):
    duty = Duty(**data.model_dump())
    db.add(duty)
    db.commit()
    return _load_duty(db, duty.id)


@router.get("/{duty_id}", response_model=DutyOut)
def get_duty(duty_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return _load_duty(db, duty_id)


@router.put("/{duty_id}", response_model=DutyOut)
def update_duty(duty_id: int, data: DutyUpdate, db: Session = Depends(get_db), _: User = Depends(manager_or_above)):
    duty = db.query(Duty).filter(Duty.id == duty_id).first()
    if not duty:
        raise HTTPException(404, "Duty not found")
    if duty.status not in ("draft",):
        raise HTTPException(400, "Can only edit duties in draft status")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(duty, field, val)
    db.commit()
    return _load_duty(db, duty_id)


@router.post("/{duty_id}/publish", response_model=DutyOut)
def publish_duty(duty_id: int, db: Session = Depends(get_db), _: User = Depends(manager_or_above)):
    duty = db.query(Duty).filter(Duty.id == duty_id).first()
    if not duty:
        raise HTTPException(404, "Duty not found")
    if duty.status != "draft":
        raise HTTPException(400, f"Duty is already {duty.status}")
    duty.status = "published"
    db.commit()
    return _load_duty(db, duty_id)


@router.post("/publish-batch")
def publish_batch(
    duty_ids: List[int],
    db: Session = Depends(get_db),
    _: User = Depends(manager_or_above),
):
    updated = (
        db.query(Duty)
        .filter(Duty.id.in_(duty_ids), Duty.status == "draft")
        .all()
    )
    for d in updated:
        d.status = "published"
    db.commit()
    return {"published": len(updated)}


@router.post("/{duty_id}/acknowledge", response_model=DutyOut)
def acknowledge_duty(duty_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    duty = db.query(Duty).filter(Duty.id == duty_id).first()
    if not duty:
        raise HTTPException(404, "Duty not found")
    if duty.driver_id != current_user.id:
        raise HTTPException(403, "This is not your duty")
    if duty.status != "published":
        raise HTTPException(400, f"Duty cannot be acknowledged in status '{duty.status}'")
    duty.status = "acknowledged"
    duty.ack_at = datetime.utcnow()
    db.commit()
    return _load_duty(db, duty_id)
