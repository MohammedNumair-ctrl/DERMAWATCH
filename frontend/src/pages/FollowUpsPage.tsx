import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, List, Plus, XCircle } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { FollowUp, PatientSummary, User } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { FollowUpModal } from "../components/FollowUpModal";
import { useToast } from "../components/ToastProvider";

export function FollowUpsPage() {
  const { showToast } = useToast();
  const [followups, setFollowups] = useState<FollowUp[]>([]);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [fuRes, pRes, uRes] = await Promise.all([
        apiRequest<FollowUp[]>(
          statusFilter === "All"
            ? "/api/followups"
            : `/api/followups?status_filter=${encodeURIComponent(statusFilter)}`
        ),
        apiRequest<PatientSummary[]>("/api/patients"),
        apiRequest<User[]>("/api/users"),
      ]);
      setFollowups(fuRes);
      setPatients(pRes);
      setUsers(uRes);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateStatus = async (id: number, status: "completed" | "cancelled") => {
    try {
      await apiRequest(`/api/followups/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      showToast(`Follow-up marked as ${status}.`);
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update follow-up.", "error");
    }
  };

  // Calendar calculation
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = currentMonth.toLocaleString(undefined, { month: "long", year: "numeric" });

  const calendarCells: (number | null)[] = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const getFollowUpsForDay = (day: number) =>
    followups.filter((f) => {
      const d = new Date(f.scheduled_at);
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
    });

  const overdueCount = followups.filter((f) => f.status === "overdue").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">
            Follow-Up Scheduling
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Coordinate post-operative dressing visits, overdue reminders, and clinician assignments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "calendar" ? "bg-[#142D42] text-white" : "text-slate-600"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "list" ? "bg-[#142D42] text-white" : "text-slate-600"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="dw-input w-auto"
          >
            <option value="All">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="overdue">Overdue</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <button type="button" onClick={() => setModalOpen(true)} className="dw-btn-primary">
            <Plus className="h-4 w-4" />
            Schedule Follow-Up
          </button>
        </div>
      </div>

      {overdueCount > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          <strong>{overdueCount}</strong> overdue follow-up visit{overdueCount > 1 ? "s" : ""} require clinician or coordinator rescheduling.
        </div>
      )}

      {loading ? (
        <div className="dw-card p-8 text-center text-sm text-slate-500">Loading schedule...</div>
      ) : viewMode === "calendar" ? (
        <div className="dw-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-semibold text-[#142D42]">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-200 bg-[#F6F9FA] text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {calendarCells.map((day, idx) => {
              const items = day ? getFollowUpsForDay(day) : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[104px] p-1.5 sm:p-2 ${
                    day ? "bg-white" : "bg-slate-50/70"
                  }`}
                >
                  {day && (
                    <>
                      <div className="text-xs font-semibold text-slate-500 mb-1">{day}</div>
                      <div className="space-y-1">
                        {items.map((fu) => (
                          <Link
                            key={fu.id}
                            to={`/app/patients/${fu.patient_id}`}
                            className={`block rounded px-1.5 py-1 text-[11px] font-medium truncate border ${
                              fu.status === "overdue"
                                ? "bg-rose-50 text-rose-800 border-rose-200"
                                : fu.status === "completed"
                                ? "bg-[#DDF4EC] text-emerald-900 border-emerald-200"
                                : "bg-[#E6F4F5] text-[#142D42] border-[#087F8C]/20"
                            }`}
                            title={`${fu.patient_name} — ${fu.visit_type}`}
                          >
                            {fu.patient_name}
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="dw-card divide-y divide-slate-100">
          {followups.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No follow-up appointments found.
            </div>
          ) : (
            followups.map((f) => (
              <div
                key={f.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/patients/${f.patient_id}`}
                      className="text-sm font-bold text-[#142D42] hover:text-[#087F8C]"
                    >
                      {f.patient_name}
                    </Link>
                    <span className="font-mono text-xs text-slate-400">{f.patient_uid}</span>
                    <StatusBadge status={f.status} />
                  </div>
                  <div className="text-xs font-medium text-slate-700 mt-0.5">
                    {f.visit_type} • {f.graft_location}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {new Date(f.scheduled_at).toLocaleString()} • Clinician:{" "}
                    {f.assigned_clinician_name || "Unassigned"}
                  </div>
                  {f.notes && <p className="text-xs text-slate-600 mt-1">{f.notes}</p>}
                </div>

                {(f.status === "scheduled" || f.status === "overdue") && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void updateStatus(f.id, "completed")}
                      className="dw-btn-primary py-1.5 px-3 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateStatus(f.id, "cancelled")}
                      className="dw-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <FollowUpModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => void loadData()}
        patients={patients}
        clinicians={users}
      />
    </div>
  );
}
