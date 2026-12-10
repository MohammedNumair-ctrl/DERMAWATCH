from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.models import (
    AIAssistedReview,
    AuditLog,
    ClinicSettings,
    ClinicalImage,
    FollowUp,
    GraftProcedure,
    MonitoringObservation,
    Notification,
    Patient,
    User,
)
from app.services.ai_assistant import MANDATORY_DISCLAIMER
from app.services.demo_samples import generate_synthetic_graft_diagram


def seed_demo_data(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    now = datetime.now(timezone.utc)
    today = date.today()

    # 1. Clinic Settings
    clinic = ClinicSettings(
        hospital_name="St. Jude Reconstructive & Graft Center (Demo)",
        department_name="Plastic Surgery & Post-Op Graft Monitoring Unit",
        address="420 Medical Innovation Blvd, Suite 400",
        contact_email="graft-monitoring@dermawatch.demo",
        contact_phone="+1 (555) 310-4820",
        default_followup_days=5,
        reminder_lead_hours=24,
        require_dual_review=False,
    )
    db.add(clinic)

    # 2. Demo Users (Admin, Clinicians, Staff)
    admin = User(
        email="admin@dermawatch.org",
        full_name="Elena Rostova, MHA",
        password_hash=hash_password("DermaAdmin!2026"),
        role="admin",
        department="Clinical Operations & Governance",
        phone="+1 (555) 201-0010",
    )
    clinician1 = User(
        email="dr.patel@dermawatch.org",
        full_name="Dr. Aarav Patel, MD",
        password_hash=hash_password("Clinician!2026"),
        role="clinician",
        department="Plastic & Reconstructive Surgery",
        phone="+1 (555) 201-0021",
    )
    clinician2 = User(
        email="dr.chen@dermawatch.org",
        full_name="Dr. Maya Chen, MD",
        password_hash=hash_password("Clinician!2026"),
        role="clinician",
        department="Burn & Microvascular Reconstruction",
        phone="+1 (555) 201-0022",
    )
    staff1 = User(
        email="nurse.adams@dermawatch.org",
        full_name="Jordan Adams, RN",
        password_hash=hash_password("StaffMonitor!2026"),
        role="staff",
        department="Outpatient Wound & Graft Clinic",
        phone="+1 (555) 201-0035",
    )
    db.add_all([admin, clinician1, clinician2, staff1])
    db.flush()

    # 3. Synthetic Demo Patients + Grafts
    demo_patients = [
        {
            "uid": "DW-2026-0101",
            "full_name": "Marcus Vance",
            "dob": date(1978, 4, 19),
            "sex": "Male",
            "phone": "+1 (555) 412-9081",
            "email": "m.vance@demo-patient.example",
            "emergency": "Claire Vance — +1 (555) 412-9082",
            "allergies": "Penicillin (rash)",
            "comorbidities": "Type 2 Diabetes (controlled)",
            "notes": "Synthetic demo case: Split-thickness graft following traumatic forearm debridement.",
            "clinician": clinician1,
            "graft": {
                "code": "GP-2026-101",
                "type": "Split-Thickness Skin Graft (STSG)",
                "location": "Left Volar Forearm",
                "donor": "Left Anterior Thigh",
                "surgery_days_ago": 14,
                "status": "Monitoring",
                "target": "Monitor 100% epithelial stability at week 3; maintain moist non-adherent dressing.",
                "summary": "Meshed 1.5:1 STSG secured with absorbable sutures and bolster removed Day 5.",
            },
        },
        {
            "uid": "DW-2026-0102",
            "full_name": "Sophia Lindqvist",
            "dob": date(1989, 9, 3),
            "sex": "Female",
            "phone": "+1 (555) 418-2214",
            "email": "s.lindqvist@demo-patient.example",
            "emergency": "Henrik Lindqvist — +1 (555) 418-2215",
            "allergies": "No known drug allergies",
            "comorbidities": "None documented",
            "notes": "Synthetic demo case: Full-thickness graft post basal cell carcinoma excision.",
            "clinician": clinician2,
            "graft": {
                "code": "GP-2026-102",
                "type": "Full-Thickness Skin Graft (FTSG)",
                "location": "Right Nasal Ala",
                "donor": "Right Preauricular",
                "surgery_days_ago": 7,
                "status": "Review Required",
                "target": "Evaluate minor lateral border duskiness noted at Day 6 dressing change.",
                "summary": "FTSG contoured to nasal subunit defect; tie-over bolster removed Day 6.",
            },
        },
        {
            "uid": "DW-2026-0103",
            "full_name": "David Morales",
            "dob": date(1964, 1, 27),
            "sex": "Male",
            "phone": "+1 (555) 432-7741",
            "email": "d.morales@demo-patient.example",
            "emergency": "Rosa Morales — +1 (555) 432-7749",
            "allergies": "Latex sensitivity",
            "comorbidities": "Hypertension, Venous insufficiency",
            "notes": "Synthetic demo case: Lower extremity venous ulcer resurfacing.",
            "clinician": clinician1,
            "graft": {
                "code": "GP-2026-103",
                "type": "Split-Thickness Skin Graft (STSG)",
                "location": "Right Medial Malleolus",
                "donor": "Right Lateral Thigh",
                "surgery_days_ago": 10,
                "status": "Follow-up Scheduled",
                "target": "Compression therapy initiation once graft adherence exceeds Day 14 check.",
                "summary": "Sheet STSG applied after negative-pressure wound bed preparation.",
            },
        },
        {
            "uid": "DW-2026-0104",
            "full_name": "Amara Okafor",
            "dob": date(1995, 6, 12),
            "sex": "Female",
            "phone": "+1 (555) 451-3390",
            "email": "a.okafor@demo-patient.example",
            "emergency": "Chidi Okafor — +1 (555) 451-3391",
            "allergies": "Sulfa medications",
            "comorbidities": "None documented",
            "notes": "Synthetic demo case: Dorsal hand thermal injury reconstruction.",
            "clinician": clinician2,
            "graft": {
                "code": "GP-2026-104",
                "type": "Sheet Split-Thickness Graft",
                "location": "Left Dorsal Hand",
                "donor": "Left Proximal Thigh",
                "surgery_days_ago": 24,
                "status": "Monitoring Completed",
                "target": "Transitioned to scar massage & occupational therapy.",
                "summary": "Uncomplicated graft take; full range of MCP flexion preserved.",
            },
        },
        {
            "uid": "DW-2026-0105",
            "full_name": "Arthur Pendelton",
            "dob": date(1956, 11, 8),
            "sex": "Male",
            "phone": "+1 (555) 479-6102",
            "email": "a.pendelton@demo-patient.example",
            "emergency": "Margaret Pendelton — +1 (555) 479-6103",
            "allergies": "Adhesive tape sensitivity",
            "comorbidities": "Peripheral arterial disease (mild)",
            "notes": "Synthetic demo case: Scalp defect closure post Mohs micrographic surgery.",
            "clinician": clinician1,
            "graft": {
                "code": "GP-2026-105",
                "type": "Full-Thickness Skin Graft (FTSG)",
                "location": "Left Temporal Scalp",
                "donor": "Left Supraclavicular",
                "surgery_days_ago": 2,
                "status": "Initial Assessment",
                "target": "Initial bolster check scheduled at Day 5.",
                "summary": "Primary bolster dressing intact; baseline post-op documentation completed.",
            },
        },
        {
            "uid": "DW-2026-0106",
            "full_name": "Priya Nair",
            "dob": date(1983, 3, 15),
            "sex": "Female",
            "phone": "+1 (555) 488-1920",
            "email": "p.nair@demo-patient.example",
            "emergency": "Rohan Nair — +1 (555) 488-1921",
            "allergies": "None known",
            "comorbidities": "Hypothyroidism",
            "notes": "Synthetic demo case: Anterior tibial graft monitoring.",
            "clinician": clinician2,
            "graft": {
                "code": "GP-2026-106",
                "type": "Split-Thickness Skin Graft (STSG)",
                "location": "Left Anterior Tibia",
                "donor": "Left Thigh",
                "surgery_days_ago": 12,
                "status": "Review Required",
                "target": "Assess mild peri-graft erythema and serous exudate increase.",
                "summary": "NPWT removed Day 5; outpatient dressing review flagged for clinician inspection.",
            },
        },
    ]

    created_patients = []
    created_grafts = []
    created_images = []

    for idx, p_data in enumerate(demo_patients):
        patient = Patient(
            patient_uid=p_data["uid"],
            full_name=p_data["full_name"],
            date_of_birth=p_data["dob"],
            sex=p_data["sex"],
            phone=p_data["phone"],
            email=p_data["email"],
            emergency_contact=p_data["emergency"],
            allergies=p_data["allergies"],
            comorbidities=p_data["comorbidities"],
            medical_notes=p_data["notes"],
            primary_clinician_id=p_data["clinician"].id,
            created_by_id=admin.id,
        )
        db.add(patient)
        db.flush()
        created_patients.append(patient)

        g_info = p_data["graft"]
        surg_date = today - timedelta(days=g_info["surgery_days_ago"])
        graft = GraftProcedure(
            patient_id=patient.id,
            procedure_code=g_info["code"],
            graft_type=g_info["type"],
            graft_location=g_info["location"],
            donor_site=g_info["donor"],
            surgery_date=surg_date,
            surgeon_id=p_data["clinician"].id,
            monitoring_status=g_info["status"],
            target_heal_notes=g_info["target"],
            clinical_summary=g_info["summary"],
        )
        db.add(graft)
        db.flush()
        created_grafts.append(graft)

        # Generate synthetic demo schematic images (early & recent visits for comparison!)
        stages = [
            ("Day 3 Post-Op", surg_date + timedelta(days=3), "early"),
            ("Day 10 Follow-up", surg_date + timedelta(days=min(10, g_info["surgery_days_ago"])), "progress"),
        ]
        if g_info["surgery_days_ago"] >= 14:
            stages.append(
                ("Day 14+ Maturation", surg_date + timedelta(days=g_info["surgery_days_ago"]), "maturing")
            )
        if g_info["surgery_days_ago"] < 4:
            stages = [("Day 1 Baseline", surg_date + timedelta(days=1), "early")]

        patient_imgs = []
        for s_idx, (visit_label, cap_date, stage_key) in enumerate(stages):
            fname = f"demo_{patient.patient_uid.lower()}_v{s_idx + 1}.png"
            fpath = Path(settings.UPLOAD_DIR) / fname
            w, h = generate_synthetic_graft_diagram(
                fpath,
                patient_uid=patient.patient_uid,
                graft_location=graft.graft_location,
                visit_label=visit_label,
                capture_date=str(cap_date),
                stage=stage_key,
            )
            img_row = ClinicalImage(
                patient_id=patient.id,
                graft_id=graft.id,
                uploaded_by_id=staff1.id if s_idx > 0 else p_data["clinician"].id,
                filename=fname,
                stored_path=str(fpath),
                original_filename=fname,
                mime_type="image/png",
                file_size_bytes=fpath.stat().st_size,
                width=w,
                height=h,
                capture_date=cap_date,
                visit_label=visit_label,
                description=f"Synthetic demonstration schematic for {visit_label} at {graft.graft_location}.",
                annotations_json=json.dumps(
                    [
                        {
                            "id": f"ann-{idx}-{s_idx}",
                            "label": "Graft Margin Reference",
                            "note": "Baseline schematic boundary marker",
                        }
                    ]
                ),
                is_demo_sample=True,
            )
            db.add(img_row)
            db.flush()
            patient_imgs.append(img_row)
            created_images.append(img_row)

        # Observations across visits
        obs_templates = [
            {
                "visit": 1,
                "days_offset": min(3, g_info["surgery_days_ago"]),
                "appearance": "Intact & Adherent",
                "color": "Uniform Pink",
                "swelling": "Mild",
                "exudate": "Minimal Serous",
                "skin": "Clean / Intact",
                "pain": 4,
                "demo_idx": 58,
                "flagged": False,
                "status": "Initial Assessment",
                "notes": "Initial post-operative dressing evaluation; graft margins approximated cleanly.",
            },
            {
                "visit": 2,
                "days_offset": g_info["surgery_days_ago"],
                "appearance": "Mild Edge Lifting" if g_info["status"] == "Review Required" else "Well-Vascularized",
                "color": "Focal Duskiness" if g_info["status"] == "Review Required" else "Healthy Pink",
                "swelling": "Moderate" if g_info["status"] == "Review Required" else "Minimal",
                "exudate": "Moderate Serous" if g_info["status"] == "Review Required" else "None / Dry",
                "skin": "Mild Erythema" if g_info["status"] == "Review Required" else "Normal",
                "pain": 6 if g_info["status"] == "Review Required" else 2,
                "demo_idx": 64 if g_info["status"] == "Review Required" else (94 if g_info["status"] == "Monitoring Completed" else 81),
                "flagged": g_info["status"] == "Review Required",
                "status": g_info["status"],
                "notes": (
                    "Flagged for senior clinician review due to localized edge color change and mild exudate."
                    if g_info["status"] == "Review Required"
                    else "Steady epithelial progression noted on scheduled dressing inspection."
                ),
            },
        ]
        if g_info["surgery_days_ago"] < 4:
            obs_templates = [obs_templates[0]]

        for o_idx, ot in enumerate(obs_templates):
            obs = MonitoringObservation(
                patient_id=patient.id,
                graft_id=graft.id,
                image_id=patient_imgs[min(o_idx, len(patient_imgs) - 1)].id,
                author_id=p_data["clinician"].id if o_idx == 0 else staff1.id,
                observation_date=now - timedelta(days=max(g_info["surgery_days_ago"] - ot["days_offset"], 0)),
                visit_number=ot["visit"],
                graft_appearance=ot["appearance"],
                color_changes=ot["color"],
                swelling=ot["swelling"],
                wound_exudate=ot["exudate"],
                surrounding_skin=ot["skin"],
                pain_level=ot["pain"],
                demo_progress_index=ot["demo_idx"],
                clinical_notes=ot["notes"],
                flagged_for_review=ot["flagged"],
                monitoring_status_at_visit=ot["status"],
            )
            db.add(obs)

    db.flush()

    # 4. Seed one AI-assisted demo review for Sophia Lindqvist's latest image
    sample_img = created_images[3] if len(created_images) > 3 else created_images[0]
    ai_demo = AIAssistedReview(
        image_id=sample_img.id,
        patient_id=sample_img.patient_id,
        graft_id=sample_img.graft_id,
        requested_by_id=clinician2.id,
        mode="demo_simulation",
        model_label="DERMAWATCH Demonstration Checklist Assistant (Simulated — No Active Diagnostic ML Model)",
        findings_json=json.dumps(
            [
                {
                    "category": "Post-Operative Timeline Context",
                    "observation": "[Simulated Demo Summary] Follow-up review structured for Day 7 post-operative inspection.",
                    "status": "Informational",
                },
                {
                    "category": "Margin & Adherence Inspection Prompt",
                    "observation": "[Simulated Demo Summary] Clinician review prompt: inspect lateral margin apposition and compare color uniformity with Day 3 baseline.",
                    "status": "Clinician Review",
                },
            ]
        ),
        warning_indicators_json=json.dumps(
            [
                "Case is currently marked 'Review Required' — prioritize direct physician evaluation."
            ]
        ),
        explanation=(
            "TRANSPARENT DEMONSTRATION MODE: No validated diagnostic computer-vision model is connected in this environment. "
            "No automated diagnosis or confidence score is generated."
        ),
        confidence_score=None,
        disclaimer=MANDATORY_DISCLAIMER,
        clinician_decision="pending",
    )
    db.add(ai_demo)

    # 5. Follow-up Appointments (Past completed, Overdue, Upcoming)
    followups = [
        FollowUp(
            patient_id=created_patients[0].id,
            graft_id=created_grafts[0].id,
            assigned_clinician_id=clinician1.id,
            scheduled_at=now - timedelta(days=5),
            visit_type="Bolster Removal & Initial Inspection",
            status="completed",
            notes="Bolster removed without graft shear. Dressing changed to Xeroform.",
            completed_at=now - timedelta(days=5),
            created_by_id=clinician1.id,
        ),
        FollowUp(
            patient_id=created_patients[0].id,
            graft_id=created_grafts[0].id,
            assigned_clinician_id=clinician1.id,
            scheduled_at=now + timedelta(days=2, hours=3),
            visit_type="Week 2 Epithelialization Check",
            status="scheduled",
            notes="Capture standardized follow-up photo for side-by-side comparison.",
            created_by_id=staff1.id,
        ),
        FollowUp(
            patient_id=created_patients[1].id,
            graft_id=created_grafts[1].id,
            assigned_clinician_id=clinician2.id,
            scheduled_at=now + timedelta(hours=6),
            visit_type="Priority Clinician Graft Review",
            status="scheduled",
            notes="Review lateral border duskiness noted by nursing staff.",
            created_by_id=staff1.id,
        ),
        FollowUp(
            patient_id=created_patients[2].id,
            graft_id=created_grafts[2].id,
            assigned_clinician_id=clinician1.id,
            scheduled_at=now - timedelta(days=1, hours=4),
            visit_type="Dressing & Compression Readiness Check",
            status="overdue",
            notes="Patient requested afternoon slot; awaiting rescheduling confirmation.",
            created_by_id=staff1.id,
        ),
        FollowUp(
            patient_id=created_patients[4].id,
            graft_id=created_grafts[4].id,
            assigned_clinician_id=clinician1.id,
            scheduled_at=now + timedelta(days=3),
            visit_type="Day 5 Tie-Over Bolster Removal",
            status="scheduled",
            notes="First post-op bolster takedown.",
            created_by_id=clinician1.id,
        ),
        FollowUp(
            patient_id=created_patients[5].id,
            graft_id=created_grafts[5].id,
            assigned_clinician_id=clinician2.id,
            scheduled_at=now - timedelta(hours=18),
            visit_type="Exudate & Margin Re-Evaluation",
            status="overdue",
            notes="Follow-up flagged from recent observation.",
            created_by_id=clinician2.id,
        ),
    ]
    db.add_all(followups)

    # 6. Notifications
    notifications = [
        Notification(
            user_id=None,
            patient_id=created_patients[1].id,
            title="Clinical Review Requested — Sophia Lindqvist",
            message="Graft GP-2026-102 (Right Nasal Ala) was marked 'Review Required' following Day 7 observation.",
            category="review_required",
            priority="high",
            is_read=False,
        ),
        Notification(
            user_id=None,
            patient_id=created_patients[2].id,
            title="Overdue Follow-Up — David Morales",
            message="Scheduled 'Dressing & Compression Readiness Check' is past due by more than 24 hours.",
            category="followup_overdue",
            priority="high",
            is_read=False,
        ),
        Notification(
            user_id=None,
            patient_id=created_patients[5].id,
            title="Overdue Follow-Up — Priya Nair",
            message="Scheduled 'Exudate & Margin Re-Evaluation' for Left Anterior Tibia graft requires attention.",
            category="followup_overdue",
            priority="high",
            is_read=False,
        ),
        Notification(
            user_id=None,
            patient_id=created_patients[0].id,
            title="Upcoming Follow-Up — Marcus Vance",
            message="Week 2 Epithelialization Check scheduled in 2 days with Dr. Aarav Patel.",
            category="followup_upcoming",
            priority="medium",
            is_read=False,
        ),
        Notification(
            user_id=None,
            patient_id=created_patients[3].id,
            title="Monitoring Completed — Amara Okafor",
            message="Left Dorsal Hand graft monitoring status transitioned to 'Monitoring Completed'.",
            category="status_change",
            priority="low",
            is_read=True,
        ),
    ]
    db.add_all(notifications)

    # 7. Audit Logs
    audit_entries = [
        AuditLog(
            user_id=admin.id,
            user_email=admin.email,
            user_role=admin.role,
            action="DEMO_WORKSPACE_SEEDED",
            resource_type="system",
            resource_id="seed",
            details="Initialized synthetic demonstration patients, schematic imagery, observations, and follow-ups.",
        ),
        AuditLog(
            user_id=clinician2.id,
            user_email=clinician2.email,
            user_role=clinician2.role,
            action="STATUS_UPDATED",
            resource_type="graft",
            resource_id=str(created_grafts[1].id),
            details="Updated GP-2026-102 monitoring status to Review Required.",
        ),
    ]
    db.add_all(audit_entries)
    db.commit()
