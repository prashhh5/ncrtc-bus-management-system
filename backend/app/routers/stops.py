from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import Stop, User
from app.schemas import StopOut, StopCreate
from app.core.deps import get_current_user, admin_only

router = APIRouter(prefix="/stops", tags=["stops"])


@router.get("", response_model=List[StopOut])
def list_stops(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Stop).all()


@router.post("", response_model=StopOut)
def create_stop(data: StopCreate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    stop = Stop(**data.model_dump())
    db.add(stop)
    db.commit()
    db.refresh(stop)
    return stop
