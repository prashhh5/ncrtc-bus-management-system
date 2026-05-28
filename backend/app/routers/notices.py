from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import datetime
from app.database import get_db
from app.models import Notice, NoticeRead, User
from app.schemas import NoticeOut, NoticeCreate, NoticeReadOut
from app.core.deps import get_current_user, admin_only

router = APIRouter(prefix="/notices", tags=["notices"])


def _is_notice_for_user(notice: Notice, user: User) -> bool:
    aud = notice.audience_json
    if aud.get("type") == "all":
        return True
    if aud.get("type") == "role":
        return user.role == aud.get("role")
    if aud.get("type") == "depot":
        return user.depot_id == aud.get("depot_id")
    return False


@router.get("", response_model=List[NoticeOut])
def list_notices(
    unread_only: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.utcnow()
    notices = db.query(Notice).filter(Notice.publish_at <= now).order_by(Notice.publish_at.desc()).all()

    result = []
    for n in notices:
        if current_user.role == "admin" or _is_notice_for_user(n, current_user):
            read_entry = (
                db.query(NoticeRead)
                .filter(NoticeRead.notice_id == n.id, NoticeRead.user_id == current_user.id)
                .first()
            )
            is_read = read_entry is not None
            if unread_only and is_read:
                continue
            out = NoticeOut.model_validate(n)
            out.is_read = is_read
            result.append(out)

    return result


@router.post("", response_model=NoticeOut)
def create_notice(data: NoticeCreate, db: Session = Depends(get_db), current_user: User = Depends(admin_only)):
    n = Notice(
        title=data.title,
        body=data.body,
        audience_json=data.audience_json,
        publish_at=data.publish_at,
        created_by=current_user.id,
        created_at=datetime.utcnow(),
    )
    db.add(n)
    db.commit()
    db.refresh(n)
    return NoticeOut.model_validate(n)


@router.get("/{notice_id}", response_model=NoticeOut)
def get_notice(notice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = db.query(Notice).filter(Notice.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Notice not found")
    read_entry = (
        db.query(NoticeRead)
        .filter(NoticeRead.notice_id == notice_id, NoticeRead.user_id == current_user.id)
        .first()
    )
    out = NoticeOut.model_validate(n)
    out.is_read = read_entry is not None
    return out


@router.post("/{notice_id}/read")
def mark_read(notice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = db.query(Notice).filter(Notice.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Notice not found")

    existing = (
        db.query(NoticeRead)
        .filter(NoticeRead.notice_id == notice_id, NoticeRead.user_id == current_user.id)
        .first()
    )
    if not existing:
        db.add(NoticeRead(notice_id=notice_id, user_id=current_user.id, read_at=datetime.utcnow()))
        db.commit()

    return {"ok": True}


@router.get("/{notice_id}/receipts", response_model=List[NoticeReadOut])
def get_receipts(notice_id: int, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    n = db.query(Notice).filter(Notice.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Notice not found")
    receipts = (
        db.query(NoticeRead)
        .options(joinedload(NoticeRead.user))
        .filter(NoticeRead.notice_id == notice_id)
        .all()
    )
    return receipts
