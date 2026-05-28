from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from app.database import get_db
from app.models import Route, RouteStop, Stop, User
from app.schemas import RouteOut, RouteCreate, RouteUpdate
from app.core.deps import get_current_user, manager_or_above

router = APIRouter(prefix="/routes", tags=["routes"])


def _load_route(db: Session, route_id: int) -> Route:
    r = (
        db.query(Route)
        .options(joinedload(Route.stops).joinedload(RouteStop.stop))
        .filter(Route.id == route_id)
        .first()
    )
    if not r:
        raise HTTPException(404, "Route not found")
    return r


@router.get("", response_model=List[RouteOut])
def list_routes(
    depot_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Route).options(joinedload(Route.stops).joinedload(RouteStop.stop))
    if depot_id:
        q = q.filter(Route.depot_id == depot_id)
    elif current_user.role in ("depot_manager",) and current_user.depot_id:
        q = q.filter(Route.depot_id == current_user.depot_id)
    return q.all()


@router.post("", response_model=RouteOut)
def create_route(data: RouteCreate, db: Session = Depends(get_db), _: User = Depends(manager_or_above)):
    if db.query(Route).filter(Route.code == data.code).first():
        raise HTTPException(400, f"Route code '{data.code}' already exists")

    route = Route(code=data.code, name=data.name, depot_id=data.depot_id)
    db.add(route)
    db.flush()

    for s in data.stops:
        stop = db.query(Stop).filter(Stop.id == s.stop_id).first()
        if not stop:
            raise HTTPException(400, f"Stop {s.stop_id} not found")
        rs = RouteStop(
            route_id=route.id,
            stop_id=s.stop_id,
            sequence=s.sequence,
            planned_offset_min=s.planned_offset_min,
        )
        db.add(rs)

    db.commit()
    return _load_route(db, route.id)


@router.get("/{route_id}", response_model=RouteOut)
def get_route(route_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return _load_route(db, route_id)


@router.put("/{route_id}", response_model=RouteOut)
def update_route(route_id: int, data: RouteUpdate, db: Session = Depends(get_db), _: User = Depends(manager_or_above)):
    route = _load_route(db, route_id)

    if data.name is not None:
        route.name = data.name

    if data.stops is not None:
        db.query(RouteStop).filter(RouteStop.route_id == route_id).delete()
        db.flush()
        for s in data.stops:
            rs = RouteStop(
                route_id=route_id,
                stop_id=s.stop_id,
                sequence=s.sequence,
                planned_offset_min=s.planned_offset_min,
            )
            db.add(rs)

    db.commit()
    return _load_route(db, route_id)


@router.delete("/{route_id}")
def delete_route(route_id: int, db: Session = Depends(get_db), _: User = Depends(manager_or_above)):
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(404, "Route not found")
    db.query(RouteStop).filter(RouteStop.route_id == route_id).delete()
    db.delete(route)
    db.commit()
    return {"ok": True}
