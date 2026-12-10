from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


MONITORING_STATUSES = (
    "Initial Assessment",
    "Monitoring",
    "Review Required",
    "Follow-up Scheduled",
    "Monitoring Completed",
)


class UserBase(BaseModel):
    email: str = Field(..., min_length=4, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=255)
    role: Literal["admin", "clinician", "staff"] = "clinician"
    department: Optional[str] = "Plastic & Reconstructive Surgery"
    phone: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return v


class UserRegister(BaseModel):
    email: str = Field(..., min_length=4, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    role: Literal["clinician", "staff"] = "clinician"
    department: Optional[str] = "Plastic & Reconstructive Surgery"
    phone: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return v


class UserCreateByAdmin(UserBase):
    password: str = Field(..., min_length=8, max_length=128)


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    role: Optional[Literal["admin", "clinician", "staff"]] = None
    department: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
    notification_prefs: Optional[Dict[str, bool]] = None


class PasswordChange(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    department: Optional[str]
    phone: Optional[str]
    is_active: bool
    notification_prefs: Dict[str, bool] = Field(default_factory=dict)
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ClinicSettingsOut(BaseModel):
    id: int
    hospital_name: str
    department_name: str
    address: Optional[str]
    contact_email: Optional[str]
    contact_phone: Optional[str]
    default_followup_days: int
    reminder_lead_hours: int
    require_dual_review: bool
    updated_at: datetime

    model_config = {"from_attributes": True}


class ClinicSettingsUpdate(BaseModel):
    hospital_name: Optional[str] = Field(None, min_length=2, max_length=255)
    department_name: Optional[str] = Field(None, min_length=2, max_length=255)
    address: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    default_followup_days: Optional[int] = Field(None, ge=1, le=90)
    reminder_lead_hours: Optional[int] = Field(None, ge=1, le=168)
    require_dual_review: Optional[bool] = None


class PatientCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    date_of_birth: date
    sex: Literal["Female", "Male", "Other", "Unspecified"] = "Unspecified"
    phone: str = Field(..., min_length=5, max_length=64)
    email: Optional[str] = None
    emergency_contact: Optional[str] = None
    allergies: Optional[str] = None
    comorbidities: Optional[str] = None
    medical_notes: Optional[str] = None
    primary_clinician_id: Optional[int] = None


class PatientUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    date_of_birth: Optional[date] = None
    sex: Optional[Literal["Female", "Male", "Other", "Unspecified"]] = None
    phone: Optional[str] = Field(None, min_length=5, max_length=64)
    email: Optional[str] = None
    emergency_contact: Optional[str] = None
    allergies: Optional[str] = None
    comorbidities: Optional[str] = None
    medical_notes: Optional[str] = None
    primary_clinician_id: Optional[int] = None


class GraftCreate(BaseModel):
    patient_id: int
    graft_type: str = Field(..., min_length=2, max_length=128)
    graft_location: str = Field(..., min_length=2, max_length=255)
    donor_site: Optional[str] = None
    surgery_date: date
    surgeon_id: Optional[int] = None
    monitoring_status: Literal[
        "Initial Assessment",
        "Monitoring",
        "Review Required",
        "Follow-up Scheduled",
        "Monitoring Completed",
    ] = "Initial Assessment"
    target_heal_notes: Optional[str] = None
    clinical_summary: Optional[str] = None


class GraftUpdate(BaseModel):
    graft_type: Optional[str] = Field(None, min_length=2, max_length=128)
    graft_location: Optional[str] = Field(None, min_length=2, max_length=255)
    donor_site: Optional[str] = None
    surgery_date: Optional[date] = None
    surgeon_id: Optional[int] = None
    monitoring_status: Optional[
        Literal[
            "Initial Assessment",
            "Monitoring",
            "Review Required",
            "Follow-up Scheduled",
            "Monitoring Completed",
        ]
    ] = None
    target_heal_notes: Optional[str] = None
    clinical_summary: Optional[str] = None


class GraftOut(BaseModel):
    id: int
    patient_id: int
    procedure_code: str
    graft_type: str
    graft_location: str
    donor_site: Optional[str]
    surgery_date: date
    surgeon_id: Optional[int]
    surgeon_name: Optional[str] = None
    monitoring_status: str
    target_heal_notes: Optional[str]
    clinical_summary: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PatientSummaryOut(BaseModel):
    id: int
    patient_uid: str
    full_name: str
    date_of_birth: date
    age: int
    sex: str
    phone: str
    email: Optional[str]
    emergency_contact: Optional[str]
    allergies: Optional[str]
    comorbidities: Optional[str]
    medical_notes: Optional[str]
    primary_clinician_id: Optional[int]
    primary_clinician_name: Optional[str] = None
    latest_monitoring_status: str = "Initial Assessment"
    active_graft_location: Optional[str] = None
    active_graft_type: Optional[str] = None
    latest_surgery_date: Optional[date] = None
    next_followup_at: Optional[datetime] = None
    observation_count: int = 0
    image_count: int = 0
    created_at: datetime
    updated_at: datetime


class ImageUpdate(BaseModel):
    visit_label: Optional[str] = Field(None, min_length=2, max_length=128)
    capture_date: Optional[date] = None
    description: Optional[str] = None
    annotations: Optional[List[Dict[str, Any]]] = None


class ImageOut(BaseModel):
    id: int
    patient_id: int
    graft_id: int
    uploaded_by_id: Optional[int]
    uploaded_by_name: Optional[str] = None
    filename: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    width: Optional[int]
    height: Optional[int]
    capture_date: date
    visit_label: str
    description: Optional[str]
    annotations: List[Dict[str, Any]] = Field(default_factory=list)
    is_demo_sample: bool
    file_url: str
    created_at: datetime


class ObservationCreate(BaseModel):
    patient_id: int
    graft_id: int
    image_id: Optional[int] = None
    observation_date: Optional[datetime] = None
    visit_number: int = Field(1, ge=1, le=200)
    graft_appearance: str = Field(..., min_length=2, max_length=128)
    color_changes: str = Field(..., min_length=2, max_length=128)
    swelling: str = Field(..., min_length=2, max_length=128)
    wound_exudate: str = Field(..., min_length=2, max_length=128)
    surrounding_skin: str = Field(..., min_length=2, max_length=128)
    pain_level: int = Field(0, ge=0, le=10)
    demo_progress_index: Optional[int] = Field(None, ge=0, le=100)
    clinical_notes: Optional[str] = None
    flagged_for_review: bool = False
    monitoring_status_at_visit: Literal[
        "Initial Assessment",
        "Monitoring",
        "Review Required",
        "Follow-up Scheduled",
        "Monitoring Completed",
    ] = "Monitoring"


class ObservationOut(BaseModel):
    id: int
    patient_id: int
    graft_id: int
    image_id: Optional[int]
    author_id: Optional[int]
    author_name: Optional[str] = None
    observation_date: datetime
    visit_number: int
    graft_appearance: str
    color_changes: str
    swelling: str
    wound_exudate: str
    surrounding_skin: str
    pain_level: int
    demo_progress_index: Optional[int]
    clinical_notes: Optional[str]
    flagged_for_review: bool
    monitoring_status_at_visit: str
    created_at: datetime


class AIReviewRequest(BaseModel):
    image_id: int
    context_notes: Optional[str] = None


class AIReviewDecision(BaseModel):
    clinician_decision: Literal["approved", "rejected"]
    clinician_notes: Optional[str] = None


class AIReviewOut(BaseModel):
    id: int
    image_id: int
    patient_id: int
    graft_id: int
    requested_by_id: Optional[int]
    requested_by_name: Optional[str] = None
    mode: str
    model_label: str
    findings: List[Dict[str, str]]
    warning_indicators: List[str]
    explanation: str
    confidence_score: Optional[float]
    disclaimer: str
    clinician_decision: str
    clinician_notes: Optional[str]
    reviewed_by_id: Optional[int]
    reviewed_by_name: Optional[str] = None
    reviewed_at: Optional[datetime]
    created_at: datetime


class FollowUpCreate(BaseModel):
    patient_id: int
    graft_id: int
    assigned_clinician_id: Optional[int] = None
    scheduled_at: datetime
    visit_type: str = Field("Routine Graft Dressing & Inspection", min_length=2, max_length=128)
    notes: Optional[str] = None


class FollowUpUpdate(BaseModel):
    scheduled_at: Optional[datetime] = None
    assigned_clinician_id: Optional[int] = None
    visit_type: Optional[str] = Field(None, min_length=2, max_length=128)
    status: Optional[Literal["scheduled", "completed", "overdue", "cancelled"]] = None
    notes: Optional[str] = None


class FollowUpOut(BaseModel):
    id: int
    patient_id: int
    patient_name: Optional[str] = None
    patient_uid: Optional[str] = None
    graft_id: int
    graft_location: Optional[str] = None
    assigned_clinician_id: Optional[int]
    assigned_clinician_name: Optional[str] = None
    scheduled_at: datetime
    visit_type: str
    status: str
    notes: Optional[str]
    completed_at: Optional[datetime]
    created_at: datetime


class NotificationOut(BaseModel):
    id: int
    user_id: Optional[int]
    patient_id: Optional[int]
    patient_name: Optional[str] = None
    title: str
    message: str
    category: str
    priority: str
    is_read: bool
    created_at: datetime


class ReportCreate(BaseModel):
    patient_id: int
    graft_id: Optional[int] = None
    title: Optional[str] = None
    summary_notes: Optional[str] = None


class ReportOut(BaseModel):
    id: int
    report_uid: str
    patient_id: int
    patient_name: Optional[str] = None
    patient_uid: Optional[str] = None
    graft_id: Optional[int]
    generated_by_id: Optional[int]
    generated_by_name: Optional[str] = None
    title: str
    summary_notes: Optional[str]
    download_url: str
    created_at: datetime


class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int]
    user_email: str
    user_role: str
    action: str
    resource_type: str
    resource_id: Optional[str]
    details: Optional[str]
    ip_address: Optional[str]
    created_at: datetime
