from datetime import datetime, date, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="clinician")  # admin, clinician, staff
    department = Column(String(128), default="Plastic & Reconstructive Surgery")
    phone = Column(String(64), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    notification_prefs_json = Column(
        Text,
        default='{"followup_reminders": true, "overdue_alerts": true, "review_flags": true, "observation_updates": true}',
    )
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ClinicSettings(Base):
    __tablename__ = "clinic_settings"

    id = Column(Integer, primary_key=True, index=True)
    hospital_name = Column(String(255), nullable=False, default="Metro Clinical Medical Center")
    department_name = Column(String(255), nullable=False, default="Reconstructive & Burn Graft Unit")
    address = Column(String(500), default="420 Medical Plaza, Suite 300")
    contact_email = Column(String(255), default="graft-unit@dermawatch.example")
    contact_phone = Column(String(64), default="+1 (555) 234-8900")
    default_followup_days = Column(Integer, default=5, nullable=False)
    reminder_lead_hours = Column(Integer, default=24, nullable=False)
    require_dual_review = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    patient_uid = Column(String(64), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False, index=True)
    date_of_birth = Column(Date, nullable=False)
    sex = Column(String(32), nullable=False, default="Unspecified")
    phone = Column(String(64), nullable=False)
    email = Column(String(255), nullable=True)
    emergency_contact = Column(String(255), nullable=True)
    allergies = Column(Text, nullable=True)
    comorbidities = Column(Text, nullable=True)
    medical_notes = Column(Text, nullable=True)
    primary_clinician_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    primary_clinician = relationship("User", foreign_keys=[primary_clinician_id])
    grafts = relationship("GraftProcedure", back_populates="patient", cascade="all, delete-orphan")
    images = relationship("ClinicalImage", back_populates="patient", cascade="all, delete-orphan")
    observations = relationship("MonitoringObservation", back_populates="patient", cascade="all, delete-orphan")
    followups = relationship("FollowUp", back_populates="patient", cascade="all, delete-orphan")
    reports = relationship("ClinicalReport", back_populates="patient", cascade="all, delete-orphan")


class GraftProcedure(Base):
    __tablename__ = "graft_procedures"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    procedure_code = Column(String(64), unique=True, index=True, nullable=False)
    graft_type = Column(String(128), nullable=False)
    graft_location = Column(String(255), nullable=False)
    donor_site = Column(String(255), nullable=True)
    surgery_date = Column(Date, nullable=False)
    surgeon_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    monitoring_status = Column(String(64), nullable=False, default="Initial Assessment", index=True)
    target_heal_notes = Column(Text, nullable=True)
    clinical_summary = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    patient = relationship("Patient", back_populates="grafts")
    surgeon = relationship("User", foreign_keys=[surgeon_id])
    images = relationship("ClinicalImage", back_populates="graft", cascade="all, delete-orphan")
    observations = relationship("MonitoringObservation", back_populates="graft", cascade="all, delete-orphan")
    followups = relationship("FollowUp", back_populates="graft", cascade="all, delete-orphan")


class ClinicalImage(Base):
    __tablename__ = "clinical_images"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    graft_id = Column(Integer, ForeignKey("graft_procedures.id", ondelete="CASCADE"), nullable=False, index=True)
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    filename = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    original_filename = Column(String(255), nullable=False)
    mime_type = Column(String(64), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    capture_date = Column(Date, nullable=False)
    visit_label = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    annotations_json = Column(Text, nullable=True)
    is_demo_sample = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    patient = relationship("Patient", back_populates="images")
    graft = relationship("GraftProcedure", back_populates="images")
    uploaded_by = relationship("User", foreign_keys=[uploaded_by_id])
    ai_reviews = relationship("AIAssistedReview", back_populates="image", cascade="all, delete-orphan")


class MonitoringObservation(Base):
    __tablename__ = "monitoring_observations"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    graft_id = Column(Integer, ForeignKey("graft_procedures.id", ondelete="CASCADE"), nullable=False, index=True)
    image_id = Column(Integer, ForeignKey("clinical_images.id", ondelete="SET NULL"), nullable=True)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    observation_date = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    visit_number = Column(Integer, default=1, nullable=False)
    graft_appearance = Column(String(128), nullable=False)
    color_changes = Column(String(128), nullable=False)
    swelling = Column(String(128), nullable=False)
    wound_exudate = Column(String(128), nullable=False)
    surrounding_skin = Column(String(128), nullable=False)
    pain_level = Column(Integer, default=2, nullable=False)
    demo_progress_index = Column(Integer, nullable=True)  # Explicitly demonstration-only metric
    clinical_notes = Column(Text, nullable=True)
    flagged_for_review = Column(Boolean, default=False, nullable=False)
    monitoring_status_at_visit = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    patient = relationship("Patient", back_populates="observations")
    graft = relationship("GraftProcedure", back_populates="observations")
    author = relationship("User", foreign_keys=[author_id])
    image = relationship("ClinicalImage", foreign_keys=[image_id])


class AIAssistedReview(Base):
    __tablename__ = "ai_assisted_reviews"

    id = Column(Integer, primary_key=True, index=True)
    image_id = Column(Integer, ForeignKey("clinical_images.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    graft_id = Column(Integer, ForeignKey("graft_procedures.id", ondelete="CASCADE"), nullable=False, index=True)
    requested_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    mode = Column(String(64), nullable=False, default="demo_simulation")  # demo_simulation | external_model
    model_label = Column(String(255), nullable=False)
    findings_json = Column(Text, nullable=False)
    warning_indicators_json = Column(Text, nullable=False)
    explanation = Column(Text, nullable=False)
    confidence_score = Column(Float, nullable=True)  # Always null in demo simulation mode
    disclaimer = Column(Text, nullable=False)
    clinician_decision = Column(String(32), default="pending", nullable=False)  # pending, approved, rejected
    clinician_notes = Column(Text, nullable=True)
    reviewed_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    image = relationship("ClinicalImage", back_populates="ai_reviews")
    requested_by = relationship("User", foreign_keys=[requested_by_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id])


class FollowUp(Base):
    __tablename__ = "followups"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    graft_id = Column(Integer, ForeignKey("graft_procedures.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_clinician_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    scheduled_at = Column(DateTime(timezone=True), nullable=False, index=True)
    visit_type = Column(String(128), nullable=False, default="Routine Graft Dressing & Inspection")
    status = Column(String(32), nullable=False, default="scheduled", index=True)  # scheduled, completed, overdue, cancelled
    notes = Column(Text, nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    patient = relationship("Patient", back_populates="followups")
    graft = relationship("GraftProcedure", back_populates="followups")
    assigned_clinician = relationship("User", foreign_keys=[assigned_clinician_id])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(64), nullable=False, index=True)
    priority = Column(String(32), nullable=False, default="medium")  # low, medium, high
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    patient = relationship("Patient", foreign_keys=[patient_id])


class ClinicalReport(Base):
    __tablename__ = "clinical_reports"

    id = Column(Integer, primary_key=True, index=True)
    report_uid = Column(String(64), unique=True, index=True, nullable=False)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    graft_id = Column(Integer, ForeignKey("graft_procedures.id", ondelete="SET NULL"), nullable=True)
    generated_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    title = Column(String(255), nullable=False)
    summary_notes = Column(Text, nullable=True)
    file_path = Column(String(500), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    patient = relationship("Patient", back_populates="reports")
    generated_by = relationship("User", foreign_keys=[generated_by_id])


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_email = Column(String(255), nullable=False)
    user_role = Column(String(32), nullable=False)
    action = Column(String(128), nullable=False, index=True)
    resource_type = Column(String(64), nullable=False)
    resource_id = Column(String(64), nullable=True)
    details = Column(Text, nullable=True)
    ip_address = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
