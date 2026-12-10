from datetime import datetime, timezone
import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import (
    AIAssistedReview,
    ClinicalImage,
    GraftProcedure,
    MonitoringObservation,
    User,
)
from app.schemas.schemas import AIReviewDecision, AIReviewOut, AIReviewRequest
from app.services.ai_assistant import run_ai_assisted_review

router = APIRouter(prefix="/api/ai-review", tags=["AI-Assisted Observations"])


def serialize_ai_review(rev: AIAssistedReview) -> AIReviewOut:
    try:
        findings = json.loads(rev.findings_json)
    except Exception:
        findings = []
    try:
        warnings = json.loads(rev.warning_indicators_json)
    except Exception:
        warnings = []

    return AIReviewOut(
        id=rev.id,
        image_id=rev.image_id,
        patient_id=rev.patient_id,
        graft_id=rev.graft_id,
        requested_by_id=rev.requested_by_id,
        requested_by_name=rev.requested_by.full_name if rev.requested_by else None,
        mode=rev.mode,
        model_label=rev.model_label,
        findings=findings,
        warning_indicators=warnings,
        explanation=rev.explanation,
        confidence_score=rev.confidence_score,
        disclaimer=rev.disclaimer,
        clinician_decision=rev.clinician_decision,
        clinician_notes=rev.clinician_notes,
        reviewed_by_id=rev.reviewed_by_id,
        reviewed_by_name=rev.reviewed_by.full_name if rev.reviewed_by else None,
        reviewed_at=rev.reviewed_at,
        created_at=rev.created_at,
    )


@router.get("", response_model=List[AIReviewOut])
def list_ai_reviews(
    image_id: Optional[int] = Query(None),
    patient_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(AIAssistedReview)
    if image_id is not None:
        query = query.filter(AIAssistedReview.image_id == image_id)
    if patient_id is not None:
        query = query.filter(AIAssistedReview.patient_id == patient_id)
    rows = query.order_by(AIAssistedReview.created_at.desc()).all()
    return [serialize_ai_review(r) for r in rows]


@router.post("/analyze", response_model=AIReviewOut, status_code=status.HTTP_201_CREATED)
def generate_ai_assisted_review(
    payload: AIReviewRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    image = db.query(ClinicalImage).filter(ClinicalImage.id == payload.image_id).first()
    if not image:
        raise HTTPException(status_code=404, detail="Clinical image not found.")
    graft = db.query(GraftProcedure).filter(GraftProcedure.id == image.graft_id).first()
    if not graft:
        raise HTTPException(status_code=404, detail="Associated graft procedure not found.")

    recent_obs = (
        db.query(MonitoringObservation)
        .filter(MonitoringObservation.graft_id == graft.id)
        .order_by(MonitoringObservation.observation_date.desc())
        .limit(3)
        .all()
    )

    result = run_ai_assisted_review(
        image=image,
        graft=graft,
        recent_observations=recent_obs,
        context_notes=sanitize_text(payload.context_notes, 1000),
    )

    review = AIAssistedReview(
        image_id=image.id,
        patient_id=image.patient_id,
        graft_id=image.graft_id,
        requested_by_id=current_user.id,
        mode=result["mode"],
        model_label=result["model_label"],
        findings_json=json.dumps(result["findings"]),
        warning_indicators_json=json.dumps(result["warning_indicators"]),
        explanation=result["explanation"],
        confidence_score=result["confidence_score"],
        disclaimer=result["disclaimer"],
        clinician_decision="pending",
    )
    db.add(review)
    db.flush()

    record_audit_log(
        db,
        user=current_user,
        action="AI_REVIEW_GENERATED",
        resource_type="ai_review",
        resource_id=str(review.id),
        details=f"Generated AI-assisted review ({review.mode}) for image #{image.id}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(review)
    return serialize_ai_review(review)


@router.patch("/{review_id}/decision", response_model=AIReviewOut)
def decide_ai_review(
    review_id: int,
    payload: AIReviewDecision,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician")),
    db: Session = Depends(get_db),
):
    review = db.query(AIAssistedReview).filter(AIAssistedReview.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="AI-assisted review record not found.")

    review.clinician_decision = payload.clinician_decision
    review.clinician_notes = sanitize_text(payload.clinician_notes, 1500)
    review.reviewed_by_id = current_user.id
    review.reviewed_at = datetime.now(timezone.utc)

    record_audit_log(
        db,
        user=current_user,
        action=f"AI_REVIEW_{payload.clinician_decision.upper()}",
        resource_type="ai_review",
        resource_id=str(review.id),
        details=f"Clinician {current_user.full_name} marked AI review #{review.id} as {payload.clinician_decision}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(review)
    return serialize_ai_review(review)
