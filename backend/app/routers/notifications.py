from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import FollowUp, Notification, User
from app.routers.followups import sync_overdue_followups
from app.schemas.schemas import NotificationOut

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def serialize_notification(n: Notification) -> NotificationOut:
    return NotificationOut(
        id=n.id,
        user_id=n.user_id,
        patient_id=n.patient_id,
        patient_name=n.patient.full_name if n.patient else None,
        title=n.title,
        message=n.message,
        category=n.category,
        priority=n.priority,
        is_read=n.is_read,
        created_at=n.created_at,
    )


@router.get("", response_model=List[NotificationOut])
def list_notifications(
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    unread_only: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sync_overdue_followups(db)
    db.commit()

    query = db.query(Notification).filter(
        (Notification.user_id.is_(None)) | (Notification.user_id == current_user.id)
    )
    if category and category != "All":
        query = query.filter(Notification.category == category)
    if priority and priority != "All":
        query = query.filter(Notification.priority == priority)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))

    rows = query.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(100).all()
    return [serialize_notification(n) for n in rows]


@router.get("/unread-count")
def get_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    count = (
        db.query(Notification)
        .filter(
            (Notification.user_id.is_(None)) | (Notification.user_id == current_user.id),
            Notification.is_read.is_(False),
        )
        .count()
    )
    return {"unread_count": count}


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return serialize_notification(notif)


@router.post("/mark-all-read")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(
        (Notification.user_id.is_(None)) | (Notification.user_id == current_user.id),
        Notification.is_read.is_(False),
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"message": "All notifications marked as read."}
