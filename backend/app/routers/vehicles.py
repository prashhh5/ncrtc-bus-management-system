from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from app.database import get_db
from app.models import Vehicle, User
from app.schemas import VehicleOut, VehicleCreate, VehicleUpdate
from app.core.deps import get_current_user, admin_only, apply_depot_filter

router = APIRouter(prefix="/vehicles", tags=["vehicles"])


@router.get("", response_model=List[VehicleOut])
def list_vehicles(
    depot_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Vehicle).options(joinedload(Vehicle.depot))
    if depot_id:
        q = q.filter(Vehicle.depot_id == depot_id)
    elif current_user.role in ("depot_manager", "driver", "conductor") and current_user.depot_id:
        q = q.filter(Vehicle.depot_id == current_user.depot_id)
    return q.all()


@router.post("", response_model=VehicleOut)
def create_vehicle(data: VehicleCreate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    if db.query(Vehicle).filter(Vehicle.reg_no == data.reg_no).first():
        raise HTTPException(400, f"Vehicle {data.reg_no} already registered")
    v = Vehicle(**data.model_dump())
    db.add(v)
    db.commit()
    db.refresh(v)
    return db.query(Vehicle).options(joinedload(Vehicle.depot)).filter(Vehicle.id == v.id).first()


@router.get("/{vehicle_id}", response_model=VehicleOut)
def get_vehicle(vehicle_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    v = db.query(Vehicle).options(joinedload(Vehicle.depot)).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    return v


@router.put("/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(vehicle_id: int, data: VehicleUpdate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    v = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(v, field, val)
    db.commit()
    db.refresh(v)
    return db.query(Vehicle).options(joinedload(Vehicle.depot)).filter(Vehicle.id == v.id).first()
