import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Info,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "../lib/api";
import type { DashboardData } from "../types";
import { StatusBadge } from "../components/StatusBadge";

const PIE_COLORS = ["#087F8C", "#142D42", "#DC2626", "#94A3B8"];

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<DashboardData>("/api/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-white border border-slate-200" />
          <div className="h-72 rounded-xl bg-white border border-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="dw-card p-6 text-sm text-rose-700 bg-rose-50 border-rose-200">
        {error || "Dashboard data unavailable."}
      </div>
    );
  }

  const { kpis, charts, upcoming_appointments, recent_observations, recent_activity } = data;

  const kpiCards = [
    {
      label: "Total Registered Patients",
      value: kpis.total_patients,
      icon: Users,
      accent: "text-[#087F8C] bg-[#E6F4F5]",
      to: "/app/patients",
    },
    {
      label: "Active Graft Monitoring",
      value: kpis.active_monitoring_cases,
      icon: Activity,
      accent: "text-[#142D42] bg-slate-100",
      to: "/app/graft-monitoring",
    },
    {
      label: "Follow-ups Due",
      value: kpis.followups_due,
      icon: CalendarClock,
      accent: "text-[#087F8C] bg-[#DDF4EC]",
      to: "/app/followups",
    },
    {
      label: "Overdue Follow-ups",
      value: kpis.overdue_followups,
      icon: Clock,
      accent: kpis.overdue_followups > 0 ? "text-rose-700 bg-rose-50" : "text-slate-600 bg-slate-100",
      to: "/app/followups",
    },
    {
      label: "Cases Requiring Review",
      value: kpis.review_required_cases,
      icon: AlertTriangle,
      accent: kpis.review_required_cases > 0 ? "text-amber-700 bg-amber-50" : "text-emerald-700 bg-[#DDF4EC]",
      to: "/app/graft-monitoring",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">
            Clinical Monitoring Overview
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Live summary computed from registered patients, graft procedures, observations, and follow-up schedules.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/app/patients" className="dw-btn-secondary">
            Manage Patients
          </Link>
          <Link to="/app/image-analysis" className="dw-btn-primary">
            Image Comparison
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="dw-card p-4 hover:border-[#087F8C]/40 transition group"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.accent}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#087F8C] transition" />
              </div>
              <div className="mt-3 text-2xl font-bold text-[#142D42]">{card.value}</div>
              <div className="mt-0.5 text-xs font-medium text-slate-500">{card.label}</div>
            </Link>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 dw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#142D42]">Patient Monitoring Trends</h2>
              <p className="text-xs text-slate-500">
                Observations logged and follow-ups completed over the past 14 days
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monitoring_trends} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="obsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#087F8C" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#087F8C" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="observations"
                  name="Observations"
                  stroke="#087F8C"
                  strokeWidth={2}
                  fill="url(#obsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="completed_followups"
                  name="Completed Follow-ups"
                  stroke="#142D42"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 dw-card p-5">
          <h2 className="text-base font-semibold text-[#142D42]">Case Distribution by Status</h2>
          <p className="text-xs text-slate-500 mb-4">Current graft procedures across monitoring stages</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.status_distribution}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={125}
                  tick={{ fontSize: 11, fill: "#334155" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
                <Bar dataKey="count" name="Cases" fill="#087F8C" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 dw-card p-5">
          <h2 className="text-base font-semibold text-[#142D42]">Follow-Up Completion</h2>
          <p className="text-xs text-slate-500 mb-2">Appointment adherence across scheduled visits</p>
          <div className="h-56 w-full flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.followup_breakdown.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {charts.followup_breakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
            {charts.followup_breakdown.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between px-2 py-1">
                <span className="flex items-center gap-2 text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold text-[#142D42]">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 dw-card p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#142D42]">
                Healing Progress Overview (Demonstration Index)
              </h2>
              <p className="text-xs text-slate-500">
                Average clinician-entered visit index across sequential monitoring visits
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 self-start">
              <Info className="h-3 w-3" />
              Illustrative Demo Metric
            </span>
          </div>
          <div className="h-56 w-full">
            {charts.healing_progress_series.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No visit index entries recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.healing_progress_series} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="visit" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="demo_index"
                    name="Demo Index (Illustrative)"
                    stroke="#087F8C"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#087F8C" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">{charts.healing_metric_notice}</p>
        </div>
      </div>

      {/* Bottom Operational Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming & Overdue Appointments */}
        <div className="lg:col-span-5 dw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#142D42]">Upcoming &amp; Overdue Follow-Ups</h2>
            <Link to="/app/followups" className="text-xs font-semibold text-[#087F8C] hover:underline">
              Calendar →
            </Link>
          </div>
          {upcoming_appointments.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No pending follow-ups scheduled.</p>
          ) : (
            <div className="space-y-3">
              {upcoming_appointments.map((fu) => (
                <Link
                  key={fu.id}
                  to={`/app/patients/${fu.patient_id}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-[#F6F9FA] p-3 hover:border-[#087F8C]/40 transition"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#142D42] truncate">
                      {fu.patient_name}
                    </div>
                    <div className="text-xs text-slate-600 truncate">{fu.visit_type}</div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {new Date(fu.scheduled_at).toLocaleString()} • {fu.graft_location}
                    </div>
                  </div>
                  <StatusBadge status={fu.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Observations */}
        <div className="lg:col-span-4 dw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#142D42]">Recent Observations</h2>
            <Link to="/app/graft-monitoring" className="text-xs font-semibold text-[#087F8C] hover:underline">
              All Cases →
            </Link>
          </div>
          {recent_observations.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No observations logged yet.</p>
          ) : (
            <div className="space-y-3">
              {recent_observations.map((obs) => (
                <Link
                  key={obs.id}
                  to={`/app/patients/${obs.patient_id}`}
                  className="block rounded-xl border border-slate-100 bg-[#F6F9FA] p-3 hover:border-[#087F8C]/40 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#142D42] truncate">
                      {obs.patient_name} (V{obs.visit_number})
                    </span>
                    <StatusBadge status={obs.monitoring_status_at_visit} />
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {obs.graft_appearance} • {obs.color_changes} • Pain {obs.pain_level}/10
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {obs.author_name || "Clinician"} • {new Date(obs.observation_date).toLocaleDateString()}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-3 dw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#142D42]">Recent Activity</h2>
            <ClipboardCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-3">
            {recent_activity.map((act) => (
              <div key={act.id} className="border-l-2 border-[#087F8C]/40 pl-3 py-0.5">
                <div className="text-xs font-semibold text-slate-800">{act.action.replace(/_/g, " ")}</div>
                <p className="text-[11px] text-slate-600 line-clamp-2">{act.details}</p>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {new Date(act.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
