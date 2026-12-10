import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, CheckCircle2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { NotificationItem } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";

const CATEGORY_LABELS: Record<string, string> = {
  All: "All Categories",
  followup_upcoming: "Upcoming Follow-Ups",
  followup_overdue: "Overdue Follow-Ups",
  review_required: "Review Required",
  observation_new: "New Observations",
  status_change: "Status Changes",
};

export function AlertsPage() {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [category, setCategory] = useState("All");
  const [priority, setPriority] = useState("All");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "All") params.set("category", category);
      if (priority !== "All") params.set("priority", priority);
      if (unreadOnly) params.set("unread_only", "true");
      const res = await apiRequest<NotificationItem[]>(
        `/api/notifications?${params.toString()}`
      );
      setNotifications(res);
    } finally {
      setLoading(false);
    }
  }, [category, priority, unreadOnly]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: number) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: "PATCH" });
    void loadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest("/api/notifications/mark-all-read", { method: "POST" });
    showToast("All notifications marked as read.");
    void loadNotifications();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">
            Alerts &amp; Notification Center
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Event-driven follow-up reminders, clinical review flags, and monitoring status updates.
          </p>
        </div>

        <button type="button" onClick={() => void markAllRead()} className="dw-btn-secondary">
          <CheckCheck className="h-4 w-4 text-[#087F8C]" />
          Mark All Read
        </button>
      </div>

      {/* Filters */}
      <div className="dw-card p-4 flex flex-wrap items-center gap-3">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="dw-input w-auto"
        >
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="dw-input w-auto"
        >
          <option value="All">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer ml-auto">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#087F8C]"
          />
          Unread only
        </label>
      </div>

      {/* Notification List */}
      <div className="dw-card divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading alerts...</div>
        ) : notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="mx-auto h-8 w-8 text-slate-300" />
            <div className="text-sm font-semibold text-slate-700">No alerts match your filters</div>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.is_read ? "bg-white" : "bg-[#E6F4F5]/35"
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#087F8C]" />}
                  <span className="text-sm font-semibold text-[#142D42]">{n.title}</span>
                  <StatusBadge status={n.priority} />
                  <span className="text-[11px] font-medium text-slate-500 rounded bg-slate-100 px-2 py-0.5">
                    {CATEGORY_LABELS[n.category] || n.category}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                <div className="text-[11px] text-slate-400">
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.patient_id && (
                  <Link
                    to={`/app/patients/${n.patient_id}`}
                    className="dw-btn-secondary py-1.5 px-3 text-xs"
                  >
                    Open Patient
                  </Link>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => void markRead(n.id)}
                    className="dw-btn-primary py-1.5 px-3 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
