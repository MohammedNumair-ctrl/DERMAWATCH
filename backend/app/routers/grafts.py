from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import GraftProcedure, Notification, Patient, User
from app.schemas.schemas import GraftCreate, GraftOut, GraftUpdate

router = APIRouter(prefix="/api/grafts", tags=["Graft Procedures"])


def serialize_graft(graft: GraftProcedure) -> GraftOut:
    return GraftOut(
        id=graft.id,
        patient_id=graft.patient_id,
        procedure_code=graft.procedure_code,
        graft_type=graft.graft_type,
        graft_location=graft.graft_location,
        donor_site=graft.donor_site,
        surgery_date=graft.surgery_date,
        surgeon_id=graft.surgeon_id,
        surgeon_name=graft.surgeon.full_name if graft.surgeon else None,
        monitoring_status=graft.monitoring_status,
        target_heal_notes=graft.target_heal_notes,
        clinical_summary=graft.clinical_summary,
        created_at=graft.created_at,
        updated_at=graft.updated_at,
    )


@router.get("", response_model=List[GraftOut])
def list_grafts(
    patient_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(GraftProcedure)
    if patient_id is not None:
        query = query.filter(GraftProcedure.patient_id == patient_id)
    if status_filter and status_filter != "All":
        query = query.filter(GraftProcedure.monitoring_status == status_filter)
    grafts = query.order_by(GraftProcedure.surgery_date.desc()).all()
    return [serialize_graft(g) for g in grafts]


@router.post("", response_model=GraftOut, status_code=status.HTTP_201_CREATED)
def create_graft(
    payload: GraftCreate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    last_graft = db.query(GraftProcedure).order_by(GraftProcedure.id.desc()).first()
    next_num = (last_graft.id + 101) if last_graft else 101
    code = f"GP-{date.today().year}-{next_num:03d}"
    while db.query(GraftProcedure).filter(GraftProcedure.procedure_code == code).first():
        next_num += 1
        code = f"GP-{date.today().year}-{next_num:03d}"

    graft = GraftProcedure(
        patient_id=payload.patient_id,
        procedure_code=code,
        graft_type=sanitize_text(payload.graft_type, 128) or payload.graft_type,
        graft_location=sanitize_text(payload.graft_location, 255) or payload.graft_location,
        donor_site=sanitize_text(payload.donor_site, 255),
        surgery_date=payload.surgery_date,
        surgeon_id=payload.surgeon_id or patient.primary_clinician_id or current_user.id,
        monitoring_status=payload.monitoring_status,
        target_heal_notes=sanitize_text(payload.target_heal_notes, 2000),
        clinical_summary=sanitize_text(payload.clinical_summary, 2000),
    )
    db.add(graft)
    db.flush()

    record_audit_log(
        db,
        user=current_user,
        action="GRAFT_CREATED",
        resource_type="graft",
        resource_id=str(graft.id),
        details=f"Recorded {graft.procedure_code} ({graft.graft_location}) for {patient.patient_uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(graft)
    return serialize_graft(graft)


@router.patch("/{graft_id}", response_model=GraftOut)
def update_graft(
    graft_id: int,
    payload: GraftUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    graft = db.query(GraftProcedure).filter(GraftProcedure.id == graft_id).first()
    if not graft:
        raise HTTPException(status_code=404, detail="Graft procedure not found.")

    old_status = graft.monitoring_status

    if payload.graft_type is not None:
        graft.graft_type = sanitize_text(payload.graft_type, 128) or graft.graft_type
    if payload.graft_location is not None:
        graft.graft_location = sanitize_text(payload.graft_location, 255) or graft.graft_location
    if payload.donor_site is not None:
        graft.donor_site = sanitize_text(payload.donor_site, 255)
    if payload.surgery_date is not None:
        graft.surgery_date = payload.surgery_date
    if payload.surgeon_id is not None:
        graft.surgeon_id = payload.surgeon_id
    if payload.monitoring_status is not None:
        graft.monitoring_status = payload.monitoring_status
    if payload.target_heal_notes is not None:
        graft.target_heal_notes = sanitize_text(payload.target_heal_notes, 2000)
    if payload.clinical_summary is not None:
        graft.clinical_summary = sanitize_text(payload.clinical_summary, 2000)

    if payload.monitoring_status and payload.monitoring_status != old_status:
        patient = db.query(Patient).filter(Patient.id == graft.patient_id).first()
        priority = "high" if payload.monitoring_status == "Review Required" else "low"
        category = "review_required" if payload.monitoring_status == "Review Required" else "status_change"
        notif = Notification(
            patient_id=graft.patient_id,
            title=f"Status Updated — {patient.full_name if patient else graft.procedure_code}",
            message=f"Graft {graft.procedure_code} ({graft.graft_location}) changed from '{old_status}' to '{payload.monitoring_status}'.",
            category=category,
            priority=priority,
        )
        db.add(notif)

    record_audit_log(
        db,
        user=current_user,
        action="GRAFT_UPDATED",
        resource_type="graft",
        resource_id=str(graft.id),
        details=f"Updated {graft.procedure_code} (status: {graft.monitoring_status}).",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(graft)
    return serialize_graft(graft)
