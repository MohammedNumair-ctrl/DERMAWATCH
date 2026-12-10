from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import GraftProcedure, MonitoringObservation, Notification, Patient, User
from app.schemas.schemas import ObservationCreate, ObservationOut

router = APIRouter(prefix="/api/observations", tags=["Monitoring Observations"])


def serialize_observation(obs: MonitoringObservation) -> ObservationOut:
    return ObservationOut(
        id=obs.id,
        patient_id=obs.patient_id,
        graft_id=obs.graft_id,
        image_id=obs.image_id,
        author_id=obs.author_id,
        author_name=obs.author.full_name if obs.author else None,
        observation_date=obs.observation_date,
        visit_number=obs.visit_number,
        graft_appearance=obs.graft_appearance,
        color_changes=obs.color_changes,
        swelling=obs.swelling,
        wound_exudate=obs.wound_exudate,
        surrounding_skin=obs.surrounding_skin,
        pain_level=obs.pain_level,
        demo_progress_index=obs.demo_progress_index,
        clinical_notes=obs.clinical_notes,
        flagged_for_review=obs.flagged_for_review,
        monitoring_status_at_visit=obs.monitoring_status_at_visit,
        created_at=obs.created_at,
    )


@router.get("", response_model=List[ObservationOut])
def list_observations(
    patient_id: Optional[int] = Query(None),
    graft_id: Optional[int] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MonitoringObservation)
    if patient_id is not None:
        query = query.filter(MonitoringObservation.patient_id == patient_id)
    if graft_id is not None:
        query = query.filter(MonitoringObservation.graft_id == graft_id)
    rows = (
        query.order_by(MonitoringObservation.observation_date.desc(), MonitoringObservation.id.desc())
        .limit(limit)
        .all()
    )
    return [serialize_observation(r) for r in rows]


@router.post("", response_model=ObservationOut, status_code=status.HTTP_201_CREATED)
def create_observation(
    payload: ObservationCreate,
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

    obs = MonitoringObservation(
        patient_id=payload.patient_id,
        graft_id=payload.graft_id,
        image_id=payload.image_id,
        author_id=current_user.id,
        observation_date=payload.observation_date or datetime.now(timezone.utc),
        visit_number=payload.visit_number,
        graft_appearance=sanitize_text(payload.graft_appearance, 128) or payload.graft_appearance,
        color_changes=sanitize_text(payload.color_changes, 128) or payload.color_changes,
        swelling=sanitize_text(payload.swelling, 128) or payload.swelling,
        wound_exudate=sanitize_text(payload.wound_exudate, 128) or payload.wound_exudate,
        surrounding_skin=sanitize_text(payload.surrounding_skin, 128) or payload.surrounding_skin,
        pain_level=payload.pain_level,
        demo_progress_index=payload.demo_progress_index,
        clinical_notes=sanitize_text(payload.clinical_notes, 2000),
        flagged_for_review=payload.flagged_for_review,
        monitoring_status_at_visit=payload.monitoring_status_at_visit,
    )
    db.add(obs)

    # Sync graft monitoring status
    effective_status = (
        "Review Required"
        if payload.flagged_for_review and payload.monitoring_status_at_visit != "Monitoring Completed"
        else payload.monitoring_status_at_visit
    )
    graft.monitoring_status = effective_status

    # Generate real application notification
    if payload.flagged_for_review or effective_status == "Review Required":
        db.add(
            Notification(
                patient_id=patient.id,
                title=f"Clinical Review Flagged — {patient.full_name}",
                message=f"Visit #{payload.visit_number} observation on {graft.graft_location} was flagged for clinician review.",
                category="review_required",
                priority="high",
            )
        )
    else:
        db.add(
            Notification(
                patient_id=patient.id,
                title=f"New Monitoring Observation — {patient.full_name}",
                message=f"{current_user.full_name} logged Visit #{payload.visit_number} ({payload.graft_appearance}).",
                category="observation_new",
                priority="low",
            )
        )

    db.flush()
    record_audit_log(
        db,
        user=current_user,
        action="OBSERVATION_RECORDED",
        resource_type="observation",
        resource_id=str(obs.id),
        details=f"Logged Visit #{obs.visit_number} for {patient.patient_uid} (status: {effective_status}).",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(obs)
    return serialize_observation(obs)
