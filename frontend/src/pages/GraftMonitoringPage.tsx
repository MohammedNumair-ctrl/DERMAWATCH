import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Eye, Filter } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { GraftProcedure, MonitoringStatus, PatientSummary } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { ObservationModal } from "../components/ObservationModal";
import { useToast } from "../components/ToastProvider";

const STATUSES: MonitoringStatus[] = [
  "Initial Assessment",
  "Monitoring",
  "Review Required",
  "Follow-up Scheduled",
  "Monitoring Completed",
];

export function GraftMonitoringPage() {
  const { showToast } = useToast();
  const [grafts, setGrafts] = useState<GraftProcedure[]>([]);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [obsTarget, setObsTarget] = useState<GraftProcedure | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, pRes] = await Promise.all([
        apiRequest<GraftProcedure[]>(
          statusFilter === "All"
            ? "/api/grafts"
            : `/api/grafts?status_filter=${encodeURIComponent(statusFilter)}`
        ),
        apiRequest<PatientSummary[]>("/api/patients"),
      ]);
      setGrafts(gRes);
      setPatients(pRes);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const patientMap = new Map(patients.map((p) => [p.id, p]));

  const handleStatusChange = async (graftId: number, newStatus: MonitoringStatus) => {
    try {
      await apiRequest(`/api/grafts/${graftId}`, {
        method: "PATCH",
        body: JSON.stringify({ monitoring_status: newStatus }),
      });
      showToast(`Monitoring status updated to "${newStatus}".`);
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update status.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">
            Graft Monitoring Workspace
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track post-operative graft procedures, update monitoring statuses, and record bedside observations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="dw-input w-auto"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="dw-card p-8 text-center text-sm text-slate-500">Loading graft cases...</div>
      ) : grafts.length === 0 ? (
        <div className="dw-card p-10 text-center text-sm text-slate-500">
          No graft procedures match the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {grafts.map((g) => {
            const pt = patientMap.get(g.patient_id);
            return (
              <div key={g.id} className="dw-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#087F8C]">
                        {g.procedure_code}
                      </span>
                      {pt && (
                        <span className="text-xs text-slate-400">• {pt.patient_uid}</span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-[#142D42] mt-0.5">
                      {pt ? pt.full_name : `Patient #${g.patient_id}`}
                    </h2>
                    <div className="text-xs font-medium text-slate-600">
                      {g.graft_location} — {g.graft_type}
                    </div>
                  </div>
                  <StatusBadge status={g.monitoring_status} />
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F6F9FA] p-3 text-xs">
                  <div>
                    <span className="text-slate-400 block">Surgery Date</span>
                    <span className="font-semibold text-slate-800">{g.surgery_date}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Donor Site</span>
                    <span className="font-semibold text-slate-800">{g.donor_site || "—"}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 block">Monitoring Plan</span>
                    <span className="text-slate-700">{g.target_heal_notes || g.clinical_summary || "Routine post-op tracking"}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <select
                    value={g.monitoring_status}
                    onChange={(e) =>
                      void handleStatusChange(g.id, e.target.value as MonitoringStatus)
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#087F8C] focus:outline-none"
                    aria-label="Update monitoring status"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setObsTarget(g)}
                      className="dw-btn-primary py-1.5 px-3 text-xs"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Log Observation
                    </button>
                    <Link
                      to={`/app/patients/${g.patient_id}`}
                      className="dw-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Profile
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {obsTarget && (
        <ObservationModal
          open={Boolean(obsTarget)}
          onClose={() => setObsTarget(null)}
          onSaved={() => void loadData()}
          patientId={obsTarget.patient_id}
          grafts={[obsTarget]}
          defaultGraftId={obsTarget.id}
        />
      )}
    </div>
  );
}
