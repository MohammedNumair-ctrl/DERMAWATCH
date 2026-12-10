from datetime import date
import json
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import settings
from app.models.models import ClinicalImage, GraftProcedure, MonitoringObservation


MANDATORY_DISCLAIMER = (
    "AI-assisted observations are informational only and must not replace "
    "clinical assessment or professional medical judgment."
)


def run_ai_assisted_review(
    *,
    image: ClinicalImage,
    graft: GraftProcedure,
    recent_observations: List[MonitoringObservation],
    context_notes: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Execute an AI-assisted observation review.
    - If AI_MODEL_ENDPOINT is configured, forwards image metadata/bytes to the configured external model.
    - Otherwise, runs in explicit 'demo_simulation' mode with NO fabricated confidence scores
      and NO autonomous diagnostic claims (never diagnoses infection, necrosis, or graft failure).
    """
    if settings.AI_MODEL_ENDPOINT.strip():
        try:
            with httpx.Client(timeout=15.0) as client:
                with open(image.stored_path, "rb") as f:
                    resp = client.post(
                        settings.AI_MODEL_ENDPOINT.strip(),
                        files={"file": (image.original_filename, f, image.mime_type)},
                        data={
                            "graft_type": graft.graft_type,
                            "graft_location": graft.graft_location,
                            "visit_label": image.visit_label,
                            "context_notes": context_notes or "",
                        },
                    )
                resp.raise_for_status()
                payload = resp.json()
                return {
                    "mode": "external_model",
                    "model_label": settings.AI_MODEL_NAME or "Configured External Vision Model",
                    "findings": payload.get("findings", []),
                    "warning_indicators": payload.get("warning_indicators", []),
                    "explanation": payload.get(
                        "explanation",
                        "Preliminary observations supplied by configured external model.",
                    ),
                    "confidence_score": payload.get("confidence_score"),
                    "disclaimer": MANDATORY_DISCLAIMER,
                }
        except Exception as exc:
            # Fall back transparently and clearly disclose endpoint unavailability
            return _build_demo_simulation_output(
                image=image,
                graft=graft,
                recent_observations=recent_observations,
                context_notes=context_notes,
                fallback_reason=f"Configured model endpoint unavailable ({type(exc).__name__}); using demonstration checklist mode.",
            )

    return _build_demo_simulation_output(
        image=image,
        graft=graft,
        recent_observations=recent_observations,
        context_notes=context_notes,
    )


def _build_demo_simulation_output(
    *,
    image: ClinicalImage,
    graft: GraftProcedure,
    recent_observations: List[MonitoringObservation],
    context_notes: Optional[str] = None,
    fallback_reason: Optional[str] = None,
) -> Dict[str, Any]:
    days_post_op = max((image.capture_date - graft.surgery_date).days, 0)
    latest_obs = recent_observations[0] if recent_observations else None

    findings: List[Dict[str, str]] = [
        {
            "category": "Post-Operative Timeline Context",
            "observation": (
                f"[Simulated Demo Summary] Image recorded at post-operative Day {days_post_op} "
                f"({image.visit_label}) for {graft.graft_type} at {graft.graft_location}."
            ),
            "status": "Informational",
        },
        {
            "category": "Image Quality & Documentation Check",
            "observation": (
                f"[Simulated Demo Summary] Resolution {image.width or 'N/A'}x{image.height or 'N/A'} px, "
                f"format {image.mime_type}. Verify uniform clinical lighting and perpendicular framing when comparing with prior visits."
            ),
            "status": "Check Recommended",
        },
        {
            "category": "Margin & Adherence Inspection Prompt",
            "observation": (
                "[Simulated Demo Summary] Clinician review prompt: inspect graft perimeter contact, suture/staple site integrity, "
                "and central graft adherence against baseline visit imagery."
            ),
            "status": "Clinician Review",
        },
    ]

    warning_indicators: List[str] = []
    if latest_obs:
        findings.append(
            {
                "category": "Prior Observation Context",
                "observation": (
                    f"[Simulated Demo Summary] Latest recorded visit noted appearance '{latest_obs.graft_appearance}', "
                    f"color '{latest_obs.color_changes}', exudate '{latest_obs.wound_exudate}', pain {latest_obs.pain_level}/10."
                ),
                "status": "Context",
            }
        )
        if latest_obs.flagged_for_review or graft.monitoring_status == "Review Required":
            warning_indicators.append(
                "Case is currently marked 'Review Required' or flagged in clinician observations — prioritize direct physician evaluation."
            )
        if latest_obs.pain_level >= 6:
            warning_indicators.append(
                f"Elevated patient-reported pain score ({latest_obs.pain_level}/10) logged in recent observation — assess bedside comfort and graft bed."
            )
    else:
        warning_indicators.append(
            "No structured clinician observation has been linked to this graft yet — pair visual review with a formal observation entry."
        )

    if context_notes:
        findings.append(
            {
                "category": "Clinician Context Provided",
                "observation": f"Context note included for review: {context_notes[:240]}",
                "status": "Context",
            }
        )

    explanation_parts = [
        "TRANSPARENT DEMONSTRATION MODE: No validated diagnostic computer-vision model is connected in this environment.",
        "The structured prompts above are simulated clinical review reminders derived strictly from procedure metadata, image capture properties, and clinician-entered observations.",
        "No automated diagnosis (such as infection, necrosis, or graft failure) is inferred, and no fabricated confidence percentage is generated.",
    ]
    if fallback_reason:
        explanation_parts.insert(0, fallback_reason)

    return {
        "mode": "demo_simulation",
        "model_label": "DERMAWATCH Demonstration Checklist Assistant (Simulated — No Active Diagnostic ML Model)",
        "findings": findings,
        "warning_indicators": warning_indicators,
        "explanation": " ".join(explanation_parts),
        "confidence_score": None,
        "disclaimer": MANDATORY_DISCLAIMER,
    }
