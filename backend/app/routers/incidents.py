from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import datetime
from app.database import get_db
from app.models import Incident, IncidentEvent, User, Vehicle, Duty
from app.schemas import (
    IncidentOut, IncidentCreate, PanicCreate,
    IncidentStatusUpdate, IncidentAssign, IncidentEventOut
)
from app.core.deps import get_current_user, manager_or_above
from datetime import date

router = APIRouter(prefix="/incidents", tags=["incidents"])

VALID_TRANSITIONS = {
    "open": ["acknowledged", "in_progress"],
    "acknowledged": ["in_progress"],
    "in_progress": ["resolved"],
    "resolved": ["closed"],
    "closed": [],
}


def _load_incident(db: Session, incident_id: int) -> Incident:
    inc = (
        db.query(Incident)
        .options(
            joinedload(Incident.raiser),
            joinedload(Incident.assignee),
            joinedload(Incident.vehicle),
            joinedload(Incident.events).joinedload(IncidentEvent.actor),
        )
        .filter(Incident.id == incident_id)
        .first()
    )
    if not inc:
        raise HTTPException(404, "Incident not found")
    return inc


@router.get("", response_model=List[IncidentOut])
def list_incidents(
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    depot_id: Optional[int] = Query(None),
    mine: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Incident).options(
        joinedload(Incident.raiser),
        joinedload(Incident.assignee),
        joinedload(Incident.vehicle),
    )

    if status:
        q = q.filter(Incident.status == status)
    if severity:
        q = q.filter(Incident.severity == severity)

    if mine:
        q = q.filter(Incident.raised_by == current_user.id)
    elif current_user.role in ("depot_manager",) and current_user.depot_id:
        q = q.filter(Incident.depot_id == current_user.depot_id)
    elif depot_id:
        q = q.filter(Incident.depot_id == depot_id)

    return q.order_by(Incident.created_at.desc()).all()


@router.post("", response_model=IncidentOut)
def create_incident(data: IncidentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    inc = Incident(
        **data.model_dump(),
        raised_by=current_user.id,
        status="open",
        created_at=datetime.utcnow(),
    )
    db.add(inc)
    db.flush()

    event = IncidentEvent(
        incident_id=inc.id,
        actor_id=current_user.id,
        from_status=None,
        to_status="open",
        note=f"Incident raised by {current_user.full_name}",
        ts=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    return _load_incident(db, inc.id)


@router.post("/panic", response_model=IncidentOut)
def panic_button(data: PanicCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = date.today()
    duty = db.query(Duty).filter(
        Duty.driver_id == current_user.id,
        Duty.date == today,
    ).first()

    desc = (
        f"PANIC ALERT raised by {current_user.full_name} (Driver). "
        f"Immediate assistance required."
    )
    if data.lat and data.lng:
        desc += f" Last known location: ({data.lat:.4f}, {data.lng:.4f})."

    inc = Incident(
        type="panic",
        severity="P1",
        status="open",
        raised_by=current_user.id,
        vehicle_id=data.vehicle_id,
        depot_id=data.depot_id,
        description=desc,
        created_at=datetime.utcnow(),
    )
    db.add(inc)
    db.flush()

    event = IncidentEvent(
        incident_id=inc.id,
        actor_id=current_user.id,
        from_status=None,
        to_status="open",
        note="Panic button triggered by driver",
        ts=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    return _load_incident(db, inc.id)


@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(incident_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return _load_incident(db, incident_id)


@router.post("/{incident_id}/status", response_model=IncidentOut)
def update_status(
    incident_id: int,
    data: IncidentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(404, "Incident not found")

    allowed = VALID_TRANSITIONS.get(inc.status, [])
    if data.new_status not in allowed:
        raise HTTPException(400, f"Cannot move from '{inc.status}' to '{data.new_status}'")

    old_status = inc.status
    inc.status = data.new_status
    if data.new_status == "resolved":
        inc.resolved_at = datetime.utcnow()

    event = IncidentEvent(
        incident_id=inc.id,
        actor_id=current_user.id,
        from_status=old_status,
        to_status=data.new_status,
        note=data.note,
        ts=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    return _load_incident(db, incident_id)


@router.post("/{incident_id}/assign", response_model=IncidentOut)
def assign_incident(
    incident_id: int,
    data: IncidentAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(manager_or_above),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(404, "Incident not found")
    assignee = db.query(User).filter(User.id == data.user_id).first()
    if not assignee:
        raise HTTPException(400, "Assignee not found")

    inc.assigned_to = data.user_id
    event = IncidentEvent(
        incident_id=inc.id,
        actor_id=current_user.id,
        from_status=inc.status,
        to_status=inc.status,
        note=f"{data.note} (assigned to {assignee.full_name})",
        ts=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    return _load_incident(db, incident_id)
