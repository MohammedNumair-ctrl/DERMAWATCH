from collections import defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import (
    AuditLog,
    ClinicalImage,
    FollowUp,
    GraftProcedure,
    MonitoringObservation,
    Patient,
    User,
)
from app.routers.followups import serialize_followup, sync_overdue_followups
from app.routers.observations import serialize_observation
from app.schemas.schemas import MONITORING_STATUSES

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sync_overdue_followups(db)
    db.commit()

    now = datetime.now(timezone.utc)
    patients = db.query(Patient).all()
    grafts = db.query(GraftProcedure).all()
    followups = db.query(FollowUp).order_by(FollowUp.scheduled_at.asc()).all()
    observations = (
        db.query(MonitoringObservation)
        .order_by(MonitoringObservation.observation_date.desc(), MonitoringObservation.id.desc())
        .all()
    )
    images_count = db.query(ClinicalImage).count()

    total_patients = len(patients)
    active_grafts = [g for g in grafts if g.monitoring_status != "Monitoring Completed"]
    review_required_cases = [g for g in grafts if g.monitoring_status == "Review Required"]
    followups_due = [f for f in followups if f.status == "scheduled"]
    overdue_followups = [f for f in followups if f.status == "overdue"]
    completed_followups = [f for f in followups if f.status == "completed"]

    # Case distribution by monitoring status (calculated from real DB records)
    status_counts = defaultdict(int)
    for st in MONITORING_STATUSES:
        status_counts[st] = 0
    for g in grafts:
        status_counts[g.monitoring_status] += 1

    status_distribution = [
        {"status": st, "count": status_counts[st]} for st in MONITORING_STATUSES
    ]

    # Follow-up completion chart data
    fu_counts = defaultdict(int)
    for f in followups:
        fu_counts[f.status] += 1
    followup_breakdown = [
        {"name": "Completed", "value": fu_counts["completed"]},
        {"name": "Scheduled", "value": fu_counts["scheduled"]},
        {"name": "Overdue", "value": fu_counts["overdue"]},
        {"name": "Cancelled", "value": fu_counts["cancelled"]},
    ]

    # Patient monitoring trends (observations & images logged across last 14 days)
    trend_buckets = {}
    for offset in range(13, -1, -1):
        day = (now - timedelta(days=offset)).date()
        trend_buckets[day.isoformat()] = {
            "date": day.strftime("%b %d"),
            "observations": 0,
            "completed_followups": 0,
        }

    for obs in observations:
        d_key = obs.observation_date.date().isoformat()
        if d_key in trend_buckets:
            trend_buckets[d_key]["observations"] += 1

    for fu in completed_followups:
        dt_ref = fu.completed_at or fu.scheduled_at
        d_key = dt_ref.date().isoformat()
        if d_key in trend_buckets:
            trend_buckets[d_key]["completed_followups"] += 1

    monitoring_trends = list(trend_buckets.values())

    # Illustrative healing progress over time (explicitly labelled demonstration metric)
    # Computed from actual demo_progress_index values entered in observations by visit number
    visit_scores = defaultdict(list)
    for obs in observations:
        if obs.demo_progress_index is not None:
            visit_scores[f"Visit {obs.visit_number}"].append(obs.demo_progress_index)

    healing_progress_series = []
    for visit_label in sorted(visit_scores.keys(), key=lambda x: int(x.split()[-1])):
        vals = visit_scores[visit_label]
        avg_val = round(sum(vals) / len(vals), 1)
        healing_progress_series.append(
            {
                "visit": visit_label,
                "demo_index": avg_val,
                "observations": len(vals),
            }
        )

    # Upcoming appointments (scheduled + overdue, up to 6)
    upcoming_raw = [f for f in followups if f.status in ("scheduled", "overdue")][:6]
    upcoming_appointments = [serialize_followup(f) for f in upcoming_raw]

    # Recent clinical observations (up to 5) with patient info
    patient_map = {p.id: p for p in patients}
    graft_map = {g.id: g for g in grafts}
    recent_observations = []
    for obs in observations[:5]:
        p = patient_map.get(obs.patient_id)
        g = graft_map.get(obs.graft_id)
        serialized = serialize_observation(obs).model_dump()
        serialized["patient_name"] = p.full_name if p else "Unknown"
        serialized["patient_uid"] = p.patient_uid if p else ""
        serialized["graft_location"] = g.graft_location if g else ""
        recent_observations.append(serialized)

    # Recent patient activity from audit logs
    recent_logs = (
        db.query(AuditLog)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(8)
        .all()
    )
    recent_activity = [
        {
            "id": log.id,
            "action": log.action,
            "resource_type": log.resource_type,
            "details": log.details,
            "user_email": log.user_email,
            "created_at": log.created_at,
        }
        for log in recent_logs
    ]

    return {
        "kpis": {
            "total_patients": total_patients,
            "active_monitoring_cases": len(active_grafts),
            "followups_due": len(followups_due),
            "overdue_followups": len(overdue_followups),
            "review_required_cases": len(review_required_cases),
            "total_images": images_count,
            "total_observations": len(observations),
        },
        "charts": {
            "monitoring_trends": monitoring_trends,
            "followup_breakdown": followup_breakdown,
            "status_distribution": status_distribution,
            "healing_progress_series": healing_progress_series,
            "healing_metric_notice": "Illustrative demonstration metric calculated from clinician-entered visit index values — not a validated clinical healing percentage.",
        },
        "upcoming_appointments": upcoming_appointments,
        "recent_observations": recent_observations,
        "recent_activity": recent_activity,
    }
