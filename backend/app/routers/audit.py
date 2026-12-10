from typing import List
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import AuditLog, ClinicSettings, User
from app.schemas.schemas import AuditLogOut, ClinicSettingsOut, ClinicSettingsUpdate

router = APIRouter(tags=["Audit & Settings"])


@router.get("/api/audit", response_model=List[AuditLogOut])
def list_audit_logs(
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(require_roles("admin", "clinician")),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(AuditLog)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
        .all()
    )
    return logs


@router.get("/api/settings", response_model=ClinicSettingsOut)
def get_clinic_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clinic = db.query(ClinicSettings).first()
    if not clinic:
        clinic = ClinicSettings()
        db.add(clinic)
        db.commit()
        db.refresh(clinic)
    return clinic


@router.put("/api/settings", response_model=ClinicSettingsOut)
def update_clinic_settings(
    payload: ClinicSettingsUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    clinic = db.query(ClinicSettings).first()
    if not clinic:
        clinic = ClinicSettings()
        db.add(clinic)
        db.flush()

    if payload.hospital_name is not None:
        clinic.hospital_name = sanitize_text(payload.hospital_name, 255) or clinic.hospital_name
    if payload.department_name is not None:
        clinic.department_name = sanitize_text(payload.department_name, 255) or clinic.department_name
    if payload.address is not None:
        clinic.address = sanitize_text(payload.address, 500)
    if payload.contact_email is not None:
        clinic.contact_email = sanitize_text(payload.contact_email, 255)
    if payload.contact_phone is not None:
        clinic.contact_phone = sanitize_text(payload.contact_phone, 64)
    if payload.default_followup_days is not None:
        clinic.default_followup_days = payload.default_followup_days
    if payload.reminder_lead_hours is not None:
        clinic.reminder_lead_hours = payload.reminder_lead_hours
    if payload.require_dual_review is not None:
        clinic.require_dual_review = payload.require_dual_review

    record_audit_log(
        db,
        user=current_user,
        action="CLINIC_SETTINGS_UPDATED",
        resource_type="settings",
        resource_id=str(clinic.id),
        details="Administrator updated clinic & monitoring configuration.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(clinic)
    return clinic
