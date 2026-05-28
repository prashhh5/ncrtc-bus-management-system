from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import Depot
from app.schemas import DepotOut, DepotCreate, DepotUpdate
from app.core.deps import get_current_user, admin_only
from app.models import User

router = APIRouter(prefix="/depots", tags=["depots"])


@router.get("", response_model=List[DepotOut])
def list_depots(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Depot).all()


@router.post("", response_model=DepotOut)
def create_depot(data: DepotCreate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    if db.query(Depot).filter(Depot.code == data.code).first():
        raise HTTPException(400, detail=f"Depot code '{data.code}' already exists")
    depot = Depot(**data.model_dump())
    db.add(depot)
    db.commit()
    db.refresh(depot)
    return depot


@router.get("/{depot_id}", response_model=DepotOut)
def get_depot(depot_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    depot = db.query(Depot).filter(Depot.id == depot_id).first()
    if not depot:
        raise HTTPException(404, "Depot not found")
    return depot


@router.put("/{depot_id}", response_model=DepotOut)
def update_depot(depot_id: int, data: DepotUpdate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    depot = db.query(Depot).filter(Depot.id == depot_id).first()
    if not depot:
        raise HTTPException(404, "Depot not found")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(depot, field, val)
    db.commit()
    db.refresh(depot)
    return depot
