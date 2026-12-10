from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import FollowUp, GraftProcedure, Notification, Patient, User
from app.schemas.schemas import FollowUpCreate, FollowUpOut, FollowUpUpdate

router = APIRouter(prefix="/api/followups", tags=["Follow-Ups"])


def sync_overdue_followups(db: Session) -> None:
    now = datetime.now(timezone.utc)
    scheduled = db.query(FollowUp).filter(FollowUp.status == "scheduled").all()
    changed = False
    for fu in scheduled:
        sched = fu.scheduled_at
        if sched.tzinfo is None:
            sched = sched.replace(tzinfo=timezone.utc)
        if sched < now:
            fu.status = "overdue"
            changed = True
    if changed:
        db.flush()


def serialize_followup(fu: FollowUp) -> FollowUpOut:
    return FollowUpOut(
        id=fu.id,
        patient_id=fu.patient_id,
        patient_name=fu.patient.full_name if fu.patient else None,
        patient_uid=fu.patient.patient_uid if fu.patient else None,
        graft_id=fu.graft_id,
        graft_location=fu.graft.graft_location if fu.graft else None,
        assigned_clinician_id=fu.assigned_clinician_id,
        assigned_clinician_name=fu.assigned_clinician.full_name if fu.assigned_clinician else None,
        scheduled_at=fu.scheduled_at,
        visit_type=fu.visit_type,
        status=fu.status,
        notes=fu.notes,
        completed_at=fu.completed_at,
        created_at=fu.created_at,
    )


@router.get("", response_model=List[FollowUpOut])
def list_followups(
    patient_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sync_overdue_followups(db)
    db.commit()

    query = db.query(FollowUp)
    if patient_id is not None:
        query = query.filter(FollowUp.patient_id == patient_id)
    if status_filter and status_filter != "All":
        query = query.filter(FollowUp.status == status_filter)
    rows = query.order_by(FollowUp.scheduled_at.asc()).all()
    return [serialize_followup(f) for f in rows]


@router.post("", response_model=FollowUpOut, status_code=status.HTTP_201_CREATED)
def create_followup(
    payload: FollowUpCreate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    graft = db.query(GraftProcedure).filter(
        GraftProcedure.id == payload.graft_id, GraftProcedure.patient_id == payload.patient_id
    ).first()
    if not graft:
        raise HTTPException(status_code=404, detail="Graft procedure not found for this patient.")

    sched_dt = payload.scheduled_at
    if sched_dt.tzinfo is None:
        sched_dt = sched_dt.replace(tzinfo=timezone.utc)
    initial_status = "overdue" if sched_dt < datetime.now(timezone.utc) else "scheduled"

    fu = FollowUp(
        patient_id=payload.patient_id,
        graft_id=payload.graft_id,
        assigned_clinician_id=payload.assigned_clinician_id or patient.primary_clinician_id or current_user.id,
        scheduled_at=sched_dt,
        visit_type=sanitize_text(payload.visit_type, 128) or payload.visit_type,
        status=initial_status,
        notes=sanitize_text(payload.notes, 1500),
        created_by_id=current_user.id,
    )
    db.add(fu)

    if graft.monitoring_status in ("Initial Assessment", "Monitoring"):
        graft.monitoring_status = "Follow-up Scheduled"

    db.add(
        Notification(
            patient_id=patient.id,
            title=f"Follow-Up Scheduled — {patient.full_name}",
            message=f"{fu.visit_type} scheduled for {sched_dt.strftime('%Y-%m-%d %H:%M UTC')}.",
            category="followup_upcoming",
            priority="medium",
        )
    )
    db.flush()
    record_audit_log(
        db,
        user=current_user,
        action="FOLLOWUP_CREATED",
        resource_type="followup",
        resource_id=str(fu.id),
        details=f"Scheduled '{fu.visit_type}' for {patient.patient_uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(fu)
    return serialize_followup(fu)


@router.patch("/{followup_id}", response_model=FollowUpOut)
def update_followup(
    followup_id: int,
    payload: FollowUpUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    fu = db.query(FollowUp).filter(FollowUp.id == followup_id).first()
    if not fu:
        raise HTTPException(status_code=404, detail="Follow-up appointment not found.")

    if payload.scheduled_at is not None:
        sched_dt = payload.scheduled_at
        if sched_dt.tzinfo is None:
            sched_dt = sched_dt.replace(tzinfo=timezone.utc)
        fu.scheduled_at = sched_dt
    if payload.assigned_clinician_id is not None:
        fu.assigned_clinician_id = payload.assigned_clinician_id
    if payload.visit_type is not None:
        fu.visit_type = sanitize_text(payload.visit_type, 128) or fu.visit_type
    if payload.notes is not None:
        fu.notes = sanitize_text(payload.notes, 1500)
    if payload.status is not None:
        fu.status = payload.status
        if payload.status == "completed":
            fu.completed_at = datetime.now(timezone.utc)

    record_audit_log(
        db,
        user=current_user,
        action="FOLLOWUP_UPDATED",
        resource_type="followup",
        resource_id=str(fu.id),
        details=f"Updated follow-up #{fu.id} (status: {fu.status}).",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(fu)
    return serialize_followup(fu)


@router.delete("/{followup_id}")
def delete_followup(
    followup_id: int,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician")),
    db: Session = Depends(get_db),
):
    fu = db.query(FollowUp).filter(FollowUp.id == followup_id).first()
    if not fu:
        raise HTTPException(status_code=404, detail="Follow-up not found.")
    db.delete(fu)
    record_audit_log(
        db,
        user=current_user,
        action="FOLLOWUP_DELETED",
        resource_type="followup",
        resource_id=str(followup_id),
        details=f"Removed follow-up #{followup_id}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Follow-up removed."}
