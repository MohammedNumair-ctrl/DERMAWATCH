import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileText,
  Images,
  Info,
  Plus,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest, downloadProtectedFile, getProtectedMediaUrl } from "../lib/api";
import type { GraftProcedure, PatientFullProfile, User } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { PatientFormModal } from "../components/PatientFormModal";
import { GraftFormModal } from "../components/GraftFormModal";
import { UploadImageModal } from "../components/UploadImageModal";
import { ObservationModal } from "../components/ObservationModal";
import { FollowUpModal } from "../components/FollowUpModal";
import { useToast } from "../components/ToastProvider";

type TabId =
  | "overview"
  | "grafts"
  | "images"
  | "timeline"
  | "observations"
  | "followups"
  | "reports";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "grafts", label: "Graft Details" },
  { id: "images", label: "Clinical Images" },
  { id: "timeline", label: "Healing Timeline" },
  { id: "observations", label: "Observations" },
  { id: "followups", label: "Follow-ups" },
  { id: "reports", label: "Reports" },
];

export function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<PatientFullProfile | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modals
  const [editPatientOpen, setEditPatientOpen] = useState(false);
  const [graftModalOpen, setGraftModalOpen] = useState(false);
  const [editingGraft, setEditingGraft] = useState<GraftProcedure | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [obsOpen, setObsOpen] = useState(false);
  const [fuOpen, setFuOpen] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportNotes, setReportNotes] = useState("");
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await apiRequest<PatientFullProfile>(`/api/patients/${id}/profile`);
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load patient profile.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProfile();
    apiRequest<User[]>("/api/users").then(setUsers).catch(() => setUsers([]));
  }, [loadProfile]);

  const handleCompleteFollowUp = async (fuId: number) => {
    try {
      await apiRequest(`/api/followups/${fuId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "completed" }),
      });
      showToast("Follow-up marked as completed.");
      void loadProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  };

  const handleGenerateReport = async () => {
    if (!profile) return;
    setGeneratingReport(true);
    try {
      await apiRequest("/api/reports/generate", {
        method: "POST",
        body: JSON.stringify({
          patient_id: profile.patient.id,
          graft_id: profile.grafts[0]?.id ?? null,
          summary_notes: reportNotes.trim() || null,
        }),
      });
      setReportNotes("");
      showToast("Structured PDF clinical report generated.");
      void loadProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Report generation failed.", "error");
    } finally {
      setGeneratingReport(false);
    }
  };

  if (loading) {
    return <div className="dw-card p-8 text-sm text-slate-500">Loading patient profile...</div>;
  }

  if (error || !profile) {
    return (
      <div className="dw-card p-6 text-sm text-rose-700 bg-rose-50 border-rose-200">
        {error || "Patient profile not found."}
      </div>
    );
  }

  const { patient, grafts, images, observations, followups, reports, timeline } = profile;

  const progressChartData = [...observations]
    .filter((o) => o.demo_progress_index !== null && o.demo_progress_index !== undefined)
    .reverse()
    .map((o) => ({
      visit: `Visit ${o.visit_number}`,
      demo_index: o.demo_progress_index,
      pain: o.pain_level,
    }));

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Header Card */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          to="/app/patients"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#087F8C]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Patients
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditPatientOpen(true)}
            className="dw-btn-secondary py-2 px-3 text-xs"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Patient
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingGraft(null);
              setGraftModalOpen(true);
            }}
            className="dw-btn-secondary py-2 px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Graft
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            disabled={grafts.length === 0}
            className="dw-btn-secondary py-2 px-3 text-xs"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => setObsOpen(true)}
            disabled={grafts.length === 0}
            className="dw-btn-primary py-2 px-3 text-xs"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Record Observation
          </button>
        </div>
      </div>

      {/* Patient Banner */}
      <div className="dw-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#142D42] text-lg font-bold text-white">
              {patient.full_name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-[#142D42]">{patient.full_name}</h1>
                <span className="font-mono text-xs font-semibold rounded-md bg-[#E6F4F5] px-2 py-0.5 text-[#087F8C]">
                  {patient.patient_uid}
                </span>
                <StatusBadge status={patient.latest_monitoring_status} />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                <span>DOB: {patient.date_of_birth} ({patient.age} yrs)</span>
                <span>Sex: {patient.sex}</span>
                <span>Phone: {patient.phone}</span>
                <span>Clinician: {patient.primary_clinician_name || "Unassigned"}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-slate-100 bg-[#F6F9FA] px-4 py-2.5">
              <div className="text-lg font-bold text-[#142D42]">{grafts.length}</div>
              <div className="text-[11px] text-slate-500">Grafts</div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-[#F6F9FA] px-4 py-2.5">
              <div className="text-lg font-bold text-[#142D42]">{images.length}</div>
              <div className="text-[11px] text-slate-500">Images</div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-[#F6F9FA] px-4 py-2.5">
              <div className="text-lg font-bold text-[#142D42]">{observations.length}</div>
              <div className="text-[11px] text-slate-500">Observations</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 overflow-x-auto">
        <div className="flex gap-1 min-w-max">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition whitespace-nowrap ${
                activeTab === t.id
                  ? "border-[#087F8C] text-[#087F8C]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 dw-card p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#142D42]">Clinical Context &amp; Contact</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-800">{patient.email || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Emergency Contact</dt>
                <dd className="font-medium text-slate-800">{patient.emergency_contact || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Allergies</dt>
                <dd className="font-medium text-rose-700">{patient.allergies || "None recorded"}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Comorbidities</dt>
                <dd className="font-medium text-slate-800">{patient.comorbidities || "None recorded"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 mb-1">Clinician Notes</dt>
                <dd className="rounded-lg bg-[#F6F9FA] p-3 text-xs leading-relaxed text-slate-700">
                  {patient.medical_notes || "No clinical background notes recorded."}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="dw-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[#142D42]">Latest Graft Procedure</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("grafts")}
                  className="text-xs font-semibold text-[#087F8C] hover:underline"
                >
                  All Grafts →
                </button>
              </div>
              {grafts[0] ? (
                <div className="rounded-xl border border-slate-100 bg-[#F6F9FA] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#142D42]">
                      {grafts[0].procedure_code} — {grafts[0].graft_location}
                    </span>
                    <StatusBadge status={grafts[0].monitoring_status} />
                  </div>
                  <div className="text-xs text-slate-600">
                    Type: {grafts[0].graft_type} • Donor: {grafts[0].donor_site || "—"} • Surgery:{" "}
                    {grafts[0].surgery_date}
                  </div>
                  {grafts[0].clinical_summary && (
                    <p className="text-xs text-slate-700 pt-1">{grafts[0].clinical_summary}</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No graft procedure recorded yet.</p>
              )}
            </div>

            <div className="dw-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[#142D42]">Recent Observations</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("observations")}
                  className="text-xs font-semibold text-[#087F8C] hover:underline"
                >
                  View All →
                </button>
              </div>
              {observations.length === 0 ? (
                <p className="text-xs text-slate-500">No monitoring observations recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {observations.slice(0, 3).map((obs) => (
                    <div key={obs.id} className="rounded-xl border border-slate-100 bg-[#F6F9FA] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#142D42]">
                          Visit #{obs.visit_number} — {obs.graft_appearance}
                        </span>
                        <StatusBadge status={obs.monitoring_status_at_visit} />
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        Color: {obs.color_changes} • Exudate: {obs.wound_exudate} • Pain: {obs.pain_level}/10
                      </div>
                      {obs.clinical_notes && (
                        <p className="mt-1 text-xs text-slate-700">{obs.clinical_notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "grafts" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-semibold text-[#142D42]">Recorded Graft Procedures</h2>
            <button
              type="button"
              onClick={() => {
                setEditingGraft(null);
                setGraftModalOpen(true);
              }}
              className="dw-btn-primary py-2 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              New Graft Procedure
            </button>
          </div>
          {grafts.length === 0 ? (
            <div className="dw-card p-8 text-center text-sm text-slate-500">
              No graft procedures recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {grafts.map((g) => (
                <div key={g.id} className="dw-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#087F8C]">
                        {g.procedure_code}
                      </span>
                      <h3 className="text-base font-semibold text-[#142D42]">{g.graft_location}</h3>
                      <div className="text-xs text-slate-500">{g.graft_type}</div>
                    </div>
                    <StatusBadge status={g.monitoring_status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-[#F6F9FA] rounded-lg p-3">
                    <div>
                      <span className="text-slate-400 block">Surgery Date</span>
                      <span className="font-medium text-slate-800">{g.surgery_date}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Donor Site</span>
                      <span className="font-medium text-slate-800">{g.donor_site || "—"}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Surgeon / Lead Clinician</span>
                      <span className="font-medium text-slate-800">{g.surgeon_name || "Unassigned"}</span>
                    </div>
                  </div>
                  {g.target_heal_notes && (
                    <p className="text-xs text-slate-600">
                      <strong>Monitoring Plan:</strong> {g.target_heal_notes}
                    </p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGraft(g);
                        setGraftModalOpen(true);
                      }}
                      className="dw-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Update Procedure
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "images" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#142D42]">Clinical Image History</h2>
              <p className="text-xs text-slate-500">
                Chronological photographs and clearly labelled synthetic demonstration schematics.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate(`/app/image-analysis?patientId=${patient.id}`)}
                className="dw-btn-secondary py-2 px-3 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#087F8C]" />
                Compare &amp; AI Review
              </button>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                disabled={grafts.length === 0}
                className="dw-btn-primary py-2 px-3 text-xs"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Upload Image
              </button>
            </div>
          </div>

          {images.length === 0 ? (
            <div className="dw-card p-8 text-center text-sm text-slate-500">
              No clinical images uploaded for this patient yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {images.map((im) => {
                const mediaSrc = getProtectedMediaUrl(im.file_url);
                return (
                  <div key={im.id} className="dw-card overflow-hidden flex flex-col">
                    <button
                      type="button"
                      onClick={() => setPreviewImgUrl(mediaSrc)}
                      className="relative bg-slate-100 aspect-[3/2] overflow-hidden group"
                    >
                      <img
                        src={mediaSrc}
                        alt={im.visit_label}
                        className="h-full w-full object-cover group-hover:scale-[1.02] transition"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-[#142D42]/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {im.visit_label}
                      </span>
                      {im.is_demo_sample && (
                        <span className="absolute bottom-2 right-2 rounded bg-amber-100/95 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                          Demo Schematic
                        </span>
                      )}
                    </button>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                      <div>
                        <div className="text-xs font-semibold text-[#087F8C]">
                          Capture Date: {im.capture_date}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                          {im.description || im.original_filename}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                        <span>{im.width}×{im.height} px</span>
                        <button
                          type="button"
                          onClick={() => navigate(`/app/image-analysis?patientId=${patient.id}&imageId=${im.id}`)}
                          className="font-semibold text-[#087F8C] hover:underline"
                        >
                          Inspect in Studio →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "timeline" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 dw-card p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#142D42]">Chronological Monitoring Timeline</h2>
            {timeline.length === 0 ? (
              <p className="text-xs text-slate-500">No timeline events yet.</p>
            ) : (
              <div className="space-y-4 border-l-2 border-[#087F8C]/30 pl-4 ml-2">
                {timeline.map((ev) => (
                  <div key={ev.id} className="relative">
                    <span className="absolute -left-[23px] top-1.5 h-3 w-3 rounded-full bg-[#087F8C] ring-4 ring-white" />
                    <div className="rounded-xl border border-slate-100 bg-[#F6F9FA] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#142D42]">{ev.title}</span>
                        <StatusBadge status={ev.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{ev.subtitle}</p>
                      <div className="mt-1.5 text-[11px] text-slate-400">
                        {new Date(ev.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 dw-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#142D42]">Visit Progression (Demo Metric)</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                <Info className="h-3 w-3" />
                Demo Only
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Clinician-entered demonstration index alongside pain scores. Not an automated clinical percentage.
            </p>
            <div className="h-64 w-full">
              {progressChartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No demonstration index scores recorded in observations.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progressChartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="visit" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="demo_index"
                      name="Demo Index"
                      stroke="#087F8C"
                      strokeWidth={2.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "observations" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#142D42]">Structured Clinical Observations</h2>
            <button
              type="button"
              onClick={() => setObsOpen(true)}
              disabled={grafts.length === 0}
              className="dw-btn-primary py-2 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Record Observation
            </button>
          </div>
          {observations.length === 0 ? (
            <div className="dw-card p-8 text-center text-sm text-slate-500">
              No clinical observations recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {observations.map((o) => (
                <div key={o.id} className="dw-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-[#142D42]">
                        Visit #{o.visit_number} — {o.graft_appearance}
                      </span>
                      <div className="text-xs text-slate-500">
                        Logged by {o.author_name || "Clinician"} on{" "}
                        {new Date(o.observation_date).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {o.flagged_for_review && (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          Flagged for Review
                        </span>
                      )}
                      <StatusBadge status={o.monitoring_status_at_visit} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-xl bg-[#F6F9FA] p-3 text-xs">
                    <div>
                      <span className="text-slate-400 block">Color</span>
                      <span className="font-semibold text-slate-800">{o.color_changes}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Swelling</span>
                      <span className="font-semibold text-slate-800">{o.swelling}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Exudate</span>
                      <span className="font-semibold text-slate-800">{o.wound_exudate}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Surrounding Skin</span>
                      <span className="font-semibold text-slate-800">{o.surrounding_skin}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Pain Score</span>
                      <span className="font-semibold text-slate-800">{o.pain_level} / 10</span>
                    </div>
                  </div>
                  {o.clinical_notes && (
                    <p className="text-xs text-slate-700 leading-relaxed">{o.clinical_notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "followups" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#142D42]">Scheduled &amp; Past Follow-Ups</h2>
            <button
              type="button"
              onClick={() => setFuOpen(true)}
              disabled={grafts.length === 0}
              className="dw-btn-primary py-2 px-3 text-xs"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Schedule Follow-Up
            </button>
          </div>
          {followups.length === 0 ? (
            <div className="dw-card p-8 text-center text-sm text-slate-500">
              No follow-up visits scheduled for this patient.
            </div>
          ) : (
            <div className="dw-card divide-y divide-slate-100">
              {followups.map((f) => (
                <div key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#142D42]">{f.visit_type}</span>
                      <StatusBadge status={f.status} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {new Date(f.scheduled_at).toLocaleString()} • Assigned:{" "}
                      {f.assigned_clinician_name || "Unassigned"}
                    </div>
                    {f.notes && <p className="text-xs text-slate-600 mt-1">{f.notes}</p>}
                  </div>
                  {(f.status === "scheduled" || f.status === "overdue") && (
                    <button
                      type="button"
                      onClick={() => void handleCompleteFollowUp(f.id)}
                      className="dw-btn-secondary py-1.5 px-3 text-xs self-start sm:self-center"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Mark Completed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "reports" && (
        <div className="space-y-6">
          <div className="dw-card p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#142D42]">Generate Clinical Monitoring Report (PDF)</h2>
            <p className="text-xs text-slate-600">
              Creates a formatted DERMAWATCH PDF report containing patient reference info, graft details, observation history, image index, and confidentiality disclaimer.
            </p>
            <textarea
              rows={2}
              value={reportNotes}
              onChange={(e) => setReportNotes(e.target.value)}
              placeholder="Optional clinician summary notes to include in this PDF report..."
              className="dw-input"
            />
            <button
              type="button"
              disabled={generatingReport}
              onClick={() => void handleGenerateReport()}
              className="dw-btn-primary"
            >
              <FileText className="h-4 w-4" />
              {generatingReport ? "Generating PDF..." : "Generate PDF Report"}
            </button>
          </div>

          <div className="dw-card divide-y divide-slate-100">
            <div className="px-5 py-3.5 text-sm font-semibold text-[#142D42]">
              Generated Report History
            </div>
            {reports.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No PDF reports generated for this patient yet.
              </div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#142D42]">{r.title}</div>
                    <div className="text-xs text-slate-500">
                      {r.report_uid} • Generated by {r.generated_by_name || "Clinician"} on{" "}
                      {new Date(r.created_at).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void downloadProtectedFile(r.download_url, `${r.report_uid}.pdf`)}
                    className="dw-btn-secondary py-1.5 px-3 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {previewImgUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setPreviewImgUrl(null)}
        >
          <img
            src={previewImgUrl}
            alt="Clinical preview"
            className="max-h-[90vh] max-w-[92vw] rounded-xl bg-white shadow-2xl"
          />
        </div>
      )}

      {/* Modals */}
      <PatientFormModal
        open={editPatientOpen}
        onClose={() => setEditPatientOpen(false)}
        onSaved={() => void loadProfile()}
        patient={patient}
        clinicians={users}
      />
      <GraftFormModal
        open={graftModalOpen}
        onClose={() => setGraftModalOpen(false)}
        onSaved={() => void loadProfile()}
        patientId={patient.id}
        graft={editingGraft}
        clinicians={users}
      />
      <UploadImageModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => void loadProfile()}
        patientId={patient.id}
        grafts={grafts}
      />
      <ObservationModal
        open={obsOpen}
        onClose={() => setObsOpen(false)}
        onSaved={() => void loadProfile()}
        patientId={patient.id}
        grafts={grafts}
        images={images}
        nextVisitNumber={observations.length + 1}
      />
      <FollowUpModal
        open={fuOpen}
        onClose={() => setFuOpen(false)}
        onSaved={() => void loadProfile()}
        fixedPatientId={patient.id}
        grafts={grafts}
        clinicians={users}
      />
    </div>
  );
}
