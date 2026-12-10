from datetime import date, datetime, timezone
import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import (
    ClinicalImage,
    ClinicalReport,
    FollowUp,
    GraftProcedure,
    MonitoringObservation,
    Patient,
    User,
)
from app.schemas.schemas import (
    FollowUpOut,
    GraftOut,
    ImageOut,
    ObservationOut,
    PatientCreate,
    PatientSummaryOut,
    PatientUpdate,
    ReportOut,
)

router = APIRouter(prefix="/api/patients", tags=["Patients"])


def compute_age(dob: date) -> int:
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def serialize_patient_summary(patient: Patient, db: Session) -> PatientSummaryOut:
    grafts = (
        db.query(GraftProcedure)
        .filter(GraftProcedure.patient_id == patient.id)
        .order_by(GraftProcedure.surgery_date.desc())
        .all()
    )
    latest_graft = grafts[0] if grafts else None

    next_fu = (
        db.query(FollowUp)
        .filter(
            FollowUp.patient_id == patient.id,
            FollowUp.status.in_(["scheduled", "overdue"]),
        )
        .order_by(FollowUp.scheduled_at.asc())
        .first()
    )
    obs_count = db.query(MonitoringObservation).filter(MonitoringObservation.patient_id == patient.id).count()
    img_count = db.query(ClinicalImage).filter(ClinicalImage.patient_id == patient.id).count()

    return PatientSummaryOut(
        id=patient.id,
        patient_uid=patient.patient_uid,
        full_name=patient.full_name,
        date_of_birth=patient.date_of_birth,
        age=compute_age(patient.date_of_birth),
        sex=patient.sex,
        phone=patient.phone,
        email=patient.email,
        emergency_contact=patient.emergency_contact,
        allergies=patient.allergies,
        comorbidities=patient.comorbidities,
        medical_notes=patient.medical_notes,
        primary_clinician_id=patient.primary_clinician_id,
        primary_clinician_name=patient.primary_clinician.full_name if patient.primary_clinician else None,
        latest_monitoring_status=latest_graft.monitoring_status if latest_graft else "Initial Assessment",
        active_graft_location=latest_graft.graft_location if latest_graft else None,
        active_graft_type=latest_graft.graft_type if latest_graft else None,
        latest_surgery_date=latest_graft.surgery_date if latest_graft else None,
        next_followup_at=next_fu.scheduled_at if next_fu else None,
        observation_count=obs_count,
        image_count=img_count,
        created_at=patient.created_at,
        updated_at=patient.updated_at,
    )


@router.get("", response_model=List[PatientSummaryOut])
def list_patients(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None),
    clinician_id: Optional[int] = Query(None),
    sort_by: str = Query("updated_at"),
    sort_dir: str = Query("desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Patient)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Patient.full_name.ilike(term))
            | (Patient.patient_uid.ilike(term))
            | (Patient.phone.ilike(term))
        )
    if clinician_id:
        query = query.filter(Patient.primary_clinician_id == clinician_id)

    patients = query.all()
    summaries = [serialize_patient_summary(p, db) for p in patients]

    if status_filter and status_filter != "All":
        summaries = [s for s in summaries if s.latest_monitoring_status == status_filter]

    reverse = sort_dir.lower() != "asc"
    if sort_by == "name":
        summaries.sort(key=lambda s: s.full_name.lower(), reverse=reverse)
    elif sort_by == "patient_uid":
        summaries.sort(key=lambda s: s.patient_uid, reverse=reverse)
    elif sort_by == "surgery_date":
        summaries.sort(key=lambda s: s.latest_surgery_date or date.min, reverse=reverse)
    elif sort_by == "status":
        summaries.sort(key=lambda s: s.latest_monitoring_status, reverse=reverse)
    else:
        summaries.sort(key=lambda s: s.updated_at, reverse=reverse)

    return summaries


@router.post("", response_model=PatientSummaryOut, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    last_patient = db.query(Patient).order_by(Patient.id.desc()).first()
    next_num = (last_patient.id + 101) if last_patient else 101
    patient_uid = f"DW-{date.today().year}-{next_num:04d}"
    while db.query(Patient).filter(Patient.patient_uid == patient_uid).first():
        next_num += 1
        patient_uid = f"DW-{date.today().year}-{next_num:04d}"

    clinician_id = payload.primary_clinician_id
    if clinician_id is None and current_user.role == "clinician":
        clinician_id = current_user.id

    patient = Patient(
        patient_uid=patient_uid,
        full_name=sanitize_text(payload.full_name, 255) or payload.full_name,
        date_of_birth=payload.date_of_birth,
        sex=payload.sex,
        phone=sanitize_text(payload.phone, 64) or payload.phone,
        email=sanitize_text(payload.email, 255),
        emergency_contact=sanitize_text(payload.emergency_contact, 255),
        allergies=sanitize_text(payload.allergies, 500),
        comorbidities=sanitize_text(payload.comorbidities, 500),
        medical_notes=sanitize_text(payload.medical_notes, 2000),
        primary_clinician_id=clinician_id,
        created_by_id=current_user.id,
    )
    db.add(patient)
    db.flush()
    record_audit_log(
        db,
        user=current_user,
        action="PATIENT_CREATED",
        resource_type="patient",
        resource_id=str(patient.id),
        details=f"Registered patient {patient.patient_uid} ({patient.full_name}).",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(patient)
    return serialize_patient_summary(patient, db)


@router.get("/{patient_id}", response_model=PatientSummaryOut)
def get_patient(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    return serialize_patient_summary(patient, db)


@router.get("/{patient_id}/profile")
def get_patient_full_profile(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    summary = serialize_patient_summary(patient, db)
    grafts = (
        db.query(GraftProcedure)
        .filter(GraftProcedure.patient_id == patient.id)
        .order_by(GraftProcedure.surgery_date.desc())
        .all()
    )
    images = (
        db.query(ClinicalImage)
        .filter(ClinicalImage.patient_id == patient.id)
        .order_by(ClinicalImage.capture_date.asc(), ClinicalImage.id.asc())
        .all()
    )
    observations = (
        db.query(MonitoringObservation)
        .filter(MonitoringObservation.patient_id == patient.id)
        .order_by(MonitoringObservation.observation_date.desc(), MonitoringObservation.id.desc())
        .all()
    )
    followups = (
        db.query(FollowUp)
        .filter(FollowUp.patient_id == patient.id)
        .order_by(FollowUp.scheduled_at.asc())
        .all()
    )
    reports = (
        db.query(ClinicalReport)
        .filter(ClinicalReport.patient_id == patient.id)
        .order_by(ClinicalReport.created_at.desc())
        .all()
    )

    graft_out = [
        GraftOut(
            id=g.id,
            patient_id=g.patient_id,
            procedure_code=g.procedure_code,
            graft_type=g.graft_type,
            graft_location=g.graft_location,
            donor_site=g.donor_site,
            surgery_date=g.surgery_date,
            surgeon_id=g.surgeon_id,
            surgeon_name=g.surgeon.full_name if g.surgeon else None,
            monitoring_status=g.monitoring_status,
            target_heal_notes=g.target_heal_notes,
            clinical_summary=g.clinical_summary,
            created_at=g.created_at,
            updated_at=g.updated_at,
        )
        for g in grafts
    ]

    image_out = []
    for im in images:
        anns = []
        if im.annotations_json:
            try:
                anns = json.loads(im.annotations_json)
            except Exception:
                anns = []
        image_out.append(
            ImageOut(
                id=im.id,
                patient_id=im.patient_id,
                graft_id=im.graft_id,
                uploaded_by_id=im.uploaded_by_id,
                uploaded_by_name=im.uploaded_by.full_name if im.uploaded_by else None,
                filename=im.filename,
                original_filename=im.original_filename,
                mime_type=im.mime_type,
                file_size_bytes=im.file_size_bytes,
                width=im.width,
                height=im.height,
                capture_date=im.capture_date,
                visit_label=im.visit_label,
                description=im.description,
                annotations=anns,
                is_demo_sample=im.is_demo_sample,
                file_url=f"/api/images/{im.id}/file",
                created_at=im.created_at,
            )
        )

    obs_out = [
        ObservationOut(
            id=o.id,
            patient_id=o.patient_id,
            graft_id=o.graft_id,
            image_id=o.image_id,
            author_id=o.author_id,
            author_name=o.author.full_name if o.author else None,
            observation_date=o.observation_date,
            visit_number=o.visit_number,
            graft_appearance=o.graft_appearance,
            color_changes=o.color_changes,
            swelling=o.swelling,
            wound_exudate=o.wound_exudate,
            surrounding_skin=o.surrounding_skin,
            pain_level=o.pain_level,
            demo_progress_index=o.demo_progress_index,
            clinical_notes=o.clinical_notes,
            flagged_for_review=o.flagged_for_review,
            monitoring_status_at_visit=o.monitoring_status_at_visit,
            created_at=o.created_at,
        )
        for o in observations
    ]

    fu_out = [
        FollowUpOut(
            id=f.id,
            patient_id=f.patient_id,
            patient_name=patient.full_name,
            patient_uid=patient.patient_uid,
            graft_id=f.graft_id,
            graft_location=f.graft.graft_location if f.graft else None,
            assigned_clinician_id=f.assigned_clinician_id,
            assigned_clinician_name=f.assigned_clinician.full_name if f.assigned_clinician else None,
            scheduled_at=f.scheduled_at,
            visit_type=f.visit_type,
            status=f.status,
            notes=f.notes,
            completed_at=f.completed_at,
            created_at=f.created_at,
        )
        for f in followups
    ]

    rep_out = [
        ReportOut(
            id=r.id,
            report_uid=r.report_uid,
            patient_id=r.patient_id,
            patient_name=patient.full_name,
            patient_uid=patient.patient_uid,
            graft_id=r.graft_id,
            generated_by_id=r.generated_by_id,
            generated_by_name=r.generated_by.full_name if r.generated_by else None,
            title=r.title,
            summary_notes=r.summary_notes,
            download_url=f"/api/reports/{r.id}/download",
            created_at=r.created_at,
        )
        for r in reports
    ]

    # Build chronological timeline events
    timeline = []
    for g in grafts:
        timeline.append(
            {
                "id": f"graft-{g.id}",
                "type": "graft",
                "timestamp": datetime.combine(g.surgery_date, datetime.min.time()).replace(tzinfo=timezone.utc).isoformat(),
                "title": f"Graft Procedure: {g.graft_type}",
                "subtitle": f"Location: {g.graft_location} ({g.procedure_code})",
                "status": g.monitoring_status,
            }
        )
    for im in images:
        timeline.append(
            {
                "id": f"image-{im.id}",
                "type": "image",
                "timestamp": datetime.combine(im.capture_date, datetime.min.time()).replace(tzinfo=timezone.utc).isoformat(),
                "title": f"Clinical Image Captured: {im.visit_label}",
                "subtitle": im.description or im.original_filename,
                "status": "Demo Schematic" if im.is_demo_sample else "Uploaded",
            }
        )
    for o in observations:
        timeline.append(
            {
                "id": f"obs-{o.id}",
                "type": "observation",
                "timestamp": o.observation_date.isoformat(),
                "title": f"Visit #{o.visit_number} Observation — {o.graft_appearance}",
                "subtitle": o.clinical_notes or f"Color: {o.color_changes}, Exudate: {o.wound_exudate}, Pain: {o.pain_level}/10",
                "status": o.monitoring_status_at_visit,
                "flagged": o.flagged_for_review,
            }
        )
    for f in followups:
        timeline.append(
            {
                "id": f"fu-{f.id}",
                "type": "followup",
                "timestamp": f.scheduled_at.isoformat(),
                "title": f"Follow-up: {f.visit_type}",
                "subtitle": f.notes or f"Assigned: {f.assigned_clinician.full_name if f.assigned_clinician else 'Unassigned'}",
                "status": f.status.title(),
            }
        )
    timeline.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "patient": summary,
        "grafts": graft_out,
        "images": image_out,
        "observations": obs_out,
        "followups": fu_out,
        "reports": rep_out,
        "timeline": timeline,
    }


@router.put("/{patient_id}", response_model=PatientSummaryOut)
def update_patient(
    patient_id: int,
    payload: PatientUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    if payload.full_name is not None:
        patient.full_name = sanitize_text(payload.full_name, 255) or patient.full_name
    if payload.date_of_birth is not None:
        patient.date_of_birth = payload.date_of_birth
    if payload.sex is not None:
        patient.sex = payload.sex
    if payload.phone is not None:
        patient.phone = sanitize_text(payload.phone, 64) or patient.phone
    if payload.email is not None:
        patient.email = sanitize_text(payload.email, 255)
    if payload.emergency_contact is not None:
        patient.emergency_contact = sanitize_text(payload.emergency_contact, 255)
    if payload.allergies is not None:
        patient.allergies = sanitize_text(payload.allergies, 500)
    if payload.comorbidities is not None:
        patient.comorbidities = sanitize_text(payload.comorbidities, 500)
    if payload.medical_notes is not None:
        patient.medical_notes = sanitize_text(payload.medical_notes, 2000)
    if payload.primary_clinician_id is not None:
        patient.primary_clinician_id = payload.primary_clinician_id

    record_audit_log(
        db,
        user=current_user,
        action="PATIENT_UPDATED",
        resource_type="patient",
        resource_id=str(patient.id),
        details=f"Updated demographic/clinical profile for {patient.patient_uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(patient)
    return serialize_patient_summary(patient, db)


@router.delete("/{patient_id}", status_code=status.HTTP_200_OK)
def delete_patient(
    patient_id: int,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician")),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    uid = patient.patient_uid
    db.delete(patient)
    record_audit_log(
        db,
        user=current_user,
        action="PATIENT_DELETED",
        resource_type="patient",
        resource_id=str(patient_id),
        details=f"Removed patient record {uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": f"Patient {uid} removed."}
