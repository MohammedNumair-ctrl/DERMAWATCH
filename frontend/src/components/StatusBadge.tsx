import type { MonitoringStatus } from "../types";

const STATUS_STYLES: Record<string, string> = {
  "Initial Assessment": "bg-slate-100 text-slate-700 border-slate-200",
  Monitoring: "bg-[#E6F4F5] text-[#087F8C] border-[#087F8C]/20",
  "Review Required": "bg-rose-50 text-rose-700 border-rose-200",
  "Follow-up Scheduled": "bg-amber-50 text-amber-700 border-amber-200",
  "Monitoring Completed": "bg-[#DDF4EC] text-emerald-800 border-emerald-200",
  scheduled: "bg-[#E6F4F5] text-[#087F8C] border-[#087F8C]/20",
  completed: "bg-[#DDF4EC] text-emerald-800 border-emerald-200",
  overdue: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-slate-100 text-slate-500 border-slate-200",
  high: "bg-rose-50 text-rose-700 border-rose-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
  approved: "bg-[#DDF4EC] text-emerald-800 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
};

const DOT_STYLES: Record<string, string> = {
  "Initial Assessment": "bg-slate-500",
  Monitoring: "bg-[#087F8C]",
  "Review Required": "bg-rose-600",
  "Follow-up Scheduled": "bg-amber-500",
  "Monitoring Completed": "bg-emerald-600",
  scheduled: "bg-[#087F8C]",
  completed: "bg-emerald-600",
  overdue: "bg-rose-600",
  cancelled: "bg-slate-400",
};

export function StatusBadge({
  status,
  className = "",
}: {
  status: MonitoringStatus | string;
  className?: string;
}) {
  const style = STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  const dot = DOT_STYLES[status];
  const label = status.length <= 10 && status === status.toLowerCase()
    ? status.charAt(0).toUpperCase() + status.slice(1)
    : status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
      {label}
    </span>
  );
}
