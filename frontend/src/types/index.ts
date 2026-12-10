export type UserRole = "admin" | "clinician" | "staff";

export type MonitoringStatus =
  | "Initial Assessment"
  | "Monitoring"
  | "Review Required"
  | "Follow-up Scheduled"
  | "Monitoring Completed";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  department?: string | null;
  phone?: string | null;
  is_active: boolean;
  notification_prefs: Record<string, boolean>;
  created_at: string;
}

export interface ClinicSettings {
  id: number;
  hospital_name: string;
  department_name: string;
  address?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  default_followup_days: number;
  reminder_lead_hours: number;
  require_dual_review: boolean;
  updated_at: string;
}

export interface PatientSummary {
  id: number;
  patient_uid: string;
  full_name: string;
  date_of_birth: string;
  age: number;
  sex: string;
  phone: string;
  email?: string | null;
  emergency_contact?: string | null;
  allergies?: string | null;
  comorbidities?: string | null;
  medical_notes?: string | null;
  primary_clinician_id?: number | null;
  primary_clinician_name?: string | null;
  latest_monitoring_status: MonitoringStatus | string;
  active_graft_location?: string | null;
  active_graft_type?: string | null;
  latest_surgery_date?: string | null;
  next_followup_at?: string | null;
  observation_count: number;
  image_count: number;
  created_at: string;
  updated_at: string;
}

export interface GraftProcedure {
  id: number;
  patient_id: number;
  procedure_code: string;
  graft_type: string;
  graft_location: string;
  donor_site?: string | null;
  surgery_date: string;
  surgeon_id?: number | null;
  surgeon_name?: string | null;
  monitoring_status: MonitoringStatus;
  target_heal_notes?: string | null;
  clinical_summary?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImageAnnotation {
  id: string;
  label: string;
  note: string;
}

export interface ClinicalImage {
  id: number;
  patient_id: number;
  graft_id: number;
  uploaded_by_id?: number | null;
  uploaded_by_name?: string | null;
  filename: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  width?: number | null;
  height?: number | null;
  capture_date: string;
  visit_label: string;
  description?: string | null;
  annotations: ImageAnnotation[];
  is_demo_sample: boolean;
  file_url: string;
  created_at: string;
}

export interface MonitoringObservation {
  id: number;
  patient_id: number;
  graft_id: number;
  image_id?: number | null;
  author_id?: number | null;
  author_name?: string | null;
  observation_date: string;
  visit_number: number;
  graft_appearance: string;
  color_changes: string;
  swelling: string;
  wound_exudate: string;
  surrounding_skin: string;
  pain_level: number;
  demo_progress_index?: number | null;
  clinical_notes?: string | null;
  flagged_for_review: boolean;
  monitoring_status_at_visit: MonitoringStatus;
  created_at: string;
  patient_name?: string;
  patient_uid?: string;
  graft_location?: string;
}

export interface AIFindingItem {
  category: string;
  observation: string;
  status: string;
}

export interface AIAssistedReview {
  id: number;
  image_id: number;
  patient_id: number;
  graft_id: number;
  requested_by_id?: number | null;
  requested_by_name?: string | null;
  mode: "demo_simulation" | "external_model" | string;
  model_label: string;
  findings: AIFindingItem[];
  warning_indicators: string[];
  explanation: string;
  confidence_score?: number | null;
  disclaimer: string;
  clinician_decision: "pending" | "approved" | "rejected";
  clinician_notes?: string | null;
  reviewed_by_id?: number | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface FollowUp {
  id: number;
  patient_id: number;
  patient_name?: string | null;
  patient_uid?: string | null;
  graft_id: number;
  graft_location?: string | null;
  assigned_clinician_id?: number | null;
  assigned_clinician_name?: string | null;
  scheduled_at: string;
  visit_type: string;
  status: "scheduled" | "completed" | "overdue" | "cancelled";
  notes?: string | null;
  completed_at?: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id?: number | null;
  patient_id?: number | null;
  patient_name?: string | null;
  title: string;
  message: string;
  category: string;
  priority: "low" | "medium" | "high";
  is_read: boolean;
  created_at: string;
}

export interface ClinicalReport {
  id: number;
  report_uid: string;
  patient_id: number;
  patient_name?: string | null;
  patient_uid?: string | null;
  graft_id?: number | null;
  generated_by_id?: number | null;
  generated_by_name?: string | null;
  title: string;
  summary_notes?: string | null;
  download_url: string;
  created_at: string;
}

export interface AuditLogEntry {
  id: number;
  user_id?: number | null;
  user_email: string;
  user_role: string;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  details?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export interface TimelineEvent {
  id: string;
  type: "graft" | "image" | "observation" | "followup";
  timestamp: string;
  title: string;
  subtitle: string;
  status: string;
  flagged?: boolean;
}

export interface PatientFullProfile {
  patient: PatientSummary;
  grafts: GraftProcedure[];
  images: ClinicalImage[];
  observations: MonitoringObservation[];
  followups: FollowUp[];
  reports: ClinicalReport[];
  timeline: TimelineEvent[];
}

export interface DashboardData {
  kpis: {
    total_patients: number;
    active_monitoring_cases: number;
    followups_due: number;
    overdue_followups: number;
    review_required_cases: number;
    total_images: number;
    total_observations: number;
  };
  charts: {
    monitoring_trends: { date: string; observations: number; completed_followups: number }[];
    followup_breakdown: { name: string; value: number }[];
    status_distribution: { status: string; count: number }[];
    healing_progress_series: { visit: string; demo_index: number; observations: number }[];
    healing_metric_notice: string;
  };
  upcoming_appointments: FollowUp[];
  recent_observations: MonitoringObservation[];
  recent_activity: {
    id: number;
    action: string;
    resource_type: string;
    details?: string | null;
    user_email: string;
    created_at: string;
  }[];
}
