from datetime import date
from pathlib import Path
from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import (
    ClinicSettings,
    ClinicalImage,
    ClinicalReport,
    FollowUp,
    GraftProcedure,
    MonitoringObservation,
    Patient,
    User,
)
from app.schemas.schemas import ReportCreate, ReportOut
from app.services.pdf_report import generate_clinical_report_pdf

router = APIRouter(prefix="/api/reports", tags=["Clinical Reports"])


def serialize_report(rep: ClinicalReport) -> ReportOut:
    return ReportOut(
        id=rep.id,
        report_uid=rep.report_uid,
        patient_id=rep.patient_id,
        patient_name=rep.patient.full_name if rep.patient else None,
        patient_uid=rep.patient.patient_uid if rep.patient else None,
        graft_id=rep.graft_id,
        generated_by_id=rep.generated_by_id,
        generated_by_name=rep.generated_by.full_name if rep.generated_by else None,
        title=rep.title,
        summary_notes=rep.summary_notes,
        download_url=f"/api/reports/{rep.id}/download",
        created_at=rep.created_at,
    )


@router.get("", response_model=List[ReportOut])
def list_reports(
    patient_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(ClinicalReport)
    if patient_id is not None:
        query = query.filter(ClinicalReport.patient_id == patient_id)
    rows = query.order_by(ClinicalReport.created_at.desc(), ClinicalReport.id.desc()).all()
    return [serialize_report(r) for r in rows]


@router.post("/generate", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def generate_report(
    payload: ReportCreate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    graft_query = db.query(GraftProcedure).filter(GraftProcedure.patient_id == patient.id)
    obs_query = db.query(MonitoringObservation).filter(MonitoringObservation.patient_id == patient.id)
    img_query = db.query(ClinicalImage).filter(ClinicalImage.patient_id == patient.id)
    fu_query = db.query(FollowUp).filter(FollowUp.patient_id == patient.id)

    if payload.graft_id is not None:
        graft = graft_query.filter(GraftProcedure.id == payload.graft_id).first()
        if not graft:
            raise HTTPException(status_code=404, detail="Graft procedure not found for patient.")
        grafts = [graft]
        obs_query = obs_query.filter(MonitoringObservation.graft_id == payload.graft_id)
        img_query = img_query.filter(ClinicalImage.graft_id == payload.graft_id)
        fu_query = fu_query.filter(FollowUp.graft_id == payload.graft_id)
    else:
        grafts = graft_query.order_by(GraftProcedure.surgery_date.desc()).all()

    observations = obs_query.order_by(MonitoringObservation.observation_date.desc()).all()
    images = img_query.order_by(ClinicalImage.capture_date.asc()).all()
    followups = fu_query.order_by(FollowUp.scheduled_at.asc()).all()
    clinic = db.query(ClinicSettings).first()

    report_uid = f"RPT-{date.today().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    title = sanitize_text(payload.title, 255) or f"Skin Graft Monitoring Report — {patient.full_name}"
    summary_notes = sanitize_text(payload.summary_notes, 2000)

    filename = f"{report_uid}.pdf"
    output_path = Path(settings.REPORT_DIR) / filename

    generate_clinical_report_pdf(
        output_path=output_path,
        report_uid=report_uid,
        title=title,
        patient=patient,
        grafts=grafts,
        observations=observations,
        images=images,
        followups=followups,
        generated_by=current_user,
        clinic_settings=clinic,
        summary_notes=summary_notes,
    )

    rep = ClinicalReport(
        report_uid=report_uid,
        patient_id=patient.id,
        graft_id=payload.graft_id,
        generated_by_id=current_user.id,
        title=title,
        summary_notes=summary_notes,
        file_path=str(output_path),
    )
    db.add(rep)
    db.flush()

    record_audit_log(
        db,
        user=current_user,
        action="REPORT_GENERATED",
        resource_type="report",
        resource_id=str(rep.id),
        details=f"Generated clinical PDF report {report_uid} for {patient.patient_uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(rep)
    return serialize_report(rep)


@router.get("/{report_id}/download")
def download_report_pdf(
    report_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rep = db.query(ClinicalReport).filter(ClinicalReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Clinical report not found.")
    path = Path(rep.file_path).resolve()
    report_root = Path(settings.REPORT_DIR).resolve()
    if report_root not in path.parents or not path.exists():
        raise HTTPException(status_code=404, detail="Report PDF file not found on server.")

    record_audit_log(
        db,
        user=current_user,
        action="REPORT_DOWNLOADED",
        resource_type="report",
        resource_id=str(rep.id),
        details=f"Downloaded report {rep.report_uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return FileResponse(path, media_type="application/pdf", filename=f"{rep.report_uid}.pdf")
