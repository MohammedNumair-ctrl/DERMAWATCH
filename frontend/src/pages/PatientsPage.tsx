import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, Edit3, Eye, Plus, Search, Users } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { MonitoringStatus, PatientSummary, User } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { PatientFormModal } from "../components/PatientFormModal";

const STATUS_OPTIONS: ("All" | MonitoringStatus)[] = [
  "All",
  "Initial Assessment",
  "Monitoring",
  "Review Required",
  "Follow-up Scheduled",
  "Monitoring Completed",
];

export function PatientsPage() {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [clinicianFilter, setClinicianFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("updated_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<PatientSummary | null>(null);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "All") params.set("status_filter", statusFilter);
      if (clinicianFilter) params.set("clinician_id", clinicianFilter);
      params.set("sort_by", sortBy);
      params.set("sort_dir", sortDir);
      const res = await apiRequest<PatientSummary[]>(`/api/patients?${params.toString()}`);
      setPatients(res);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, clinicianFilter, sortBy, sortDir]);

  useEffect(() => {
    apiRequest<User[]>("/api/users").then(setUsers).catch(() => setUsers([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadPatients();
    }, 180);
    return () => clearTimeout(t);
  }, [loadPatients]);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("asc");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">Patient Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Register patients, inspect graft procedures, and track follow-up schedules.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingPatient(null);
            setModalOpen(true);
          }}
          className="dw-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Add New Patient
        </button>
      </div>

      {/* Filters Bar */}
      <div className="dw-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, patient ID, phone..."
            className="dw-input pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="dw-input"
          aria-label="Filter by monitoring status"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === "All" ? "All Monitoring Statuses" : s}
            </option>
          ))}
        </select>

        <select
          value={clinicianFilter}
          onChange={(e) => setClinicianFilter(e.target.value)}
          className="dw-input"
          aria-label="Filter by clinician"
        >
          <option value="">All Treating Clinicians</option>
          {users
            .filter((u) => u.role === "clinician" || u.role === "admin")
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.full_name}
              </option>
            ))}
        </select>

        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [by, dir] = e.target.value.split(":");
            setSortBy(by);
            setSortDir(dir as "asc" | "desc");
          }}
          className="dw-input"
          aria-label="Sort patients"
        >
          <option value="updated_at:desc">Recently Updated</option>
          <option value="name:asc">Name (A → Z)</option>
          <option value="name:desc">Name (Z → A)</option>
          <option value="patient_uid:asc">Patient ID (Ascending)</option>
          <option value="surgery_date:desc">Procedure Date (Newest)</option>
          <option value="status:asc">Monitoring Status</option>
        </select>
      </div>

      {/* Patient Table (Desktop) & Cards (Mobile) */}
      <div className="dw-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading patient records...</div>
        ) : patients.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="mx-auto h-9 w-9 text-slate-300" />
            <div className="text-sm font-semibold text-slate-700">No matching patients found</div>
            <p className="text-xs text-slate-500">
              Try clearing search filters or register a new patient record.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F6F9FA] border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("patient_uid")}
                        className="inline-flex items-center gap-1 hover:text-[#142D42]"
                      >
                        Patient ID
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("name")}
                        className="inline-flex items-center gap-1 hover:text-[#142D42]"
                      >
                        Patient
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Active Graft</th>
                    <th className="px-4 py-3">Treating Clinician</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Next Follow-Up</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#087F8C]">
                        {p.patient_uid}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/app/patients/${p.id}`}
                          className="font-semibold text-[#142D42] hover:text-[#087F8C]"
                        >
                          {p.full_name}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {p.age} yrs • {p.sex} • {p.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {p.active_graft_location ? (
                          <div>
                            <div className="font-medium text-slate-800">{p.active_graft_location}</div>
                            <div className="text-xs text-slate-500">
                              {p.active_graft_type} ({p.latest_surgery_date})
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No graft logged</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {p.primary_clinician_name || "Unassigned"}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={p.latest_monitoring_status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {p.next_followup_at
                          ? new Date(p.next_followup_at).toLocaleDateString()
                          : "Not scheduled"}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/app/patients/${p.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142D42] hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Profile
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPatient(p);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Edit patient"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {patients.map((p) => (
                <div key={p.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-semibold text-[#087F8C]">
                        {p.patient_uid}
                      </div>
                      <Link
                        to={`/app/patients/${p.id}`}
                        className="text-base font-semibold text-[#142D42]"
                      >
                        {p.full_name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {p.age} yrs • {p.sex} • {p.phone}
                      </div>
                    </div>
                    <StatusBadge status={p.latest_monitoring_status} />
                  </div>
                  <div className="text-xs text-slate-600">
                    Graft: {p.active_graft_location || "Not recorded"} • Clinician:{" "}
                    {p.primary_clinician_name || "Unassigned"}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Link to={`/app/patients/${p.id}`} className="dw-btn-primary py-1.5 px-3 text-xs">
                      View Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPatient(p);
                        setModalOpen(true);
                      }}
                      className="dw-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <PatientFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => void loadPatients()}
        patient={editingPatient}
        clinicians={users}
      />
    </div>
  );
}
