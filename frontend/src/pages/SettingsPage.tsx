import React, { useCallback, useEffect, useState } from "react";
import { Building2, KeyRound, Shield, UserCheck, UserPlus } from "lucide-react";
import { apiRequest } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { AuditLogEntry, ClinicSettings, User, UserRole } from "../types";
import { useToast } from "../components/ToastProvider";

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"profile" | "clinic" | "users" | "audit">("profile");

  // Profile state
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [notifPrefs, setNotifPrefs] = useState<Record<string, boolean>>(
    user?.notification_prefs || {
      followup_reminders: true,
      overdue_alerts: true,
      review_flags: true,
      observation_updates: true,
    }
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Clinic settings
  const [clinic, setClinic] = useState<ClinicSettings | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // New user modal/inline form for Admin
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserRole>("clinician");
  const [newUserPass, setNewUserPass] = useState("");

  const isAdmin = user?.role === "admin";
  const canViewAudit = user?.role === "admin" || user?.role === "clinician";

  const loadAdminData = useCallback(async () => {
    try {
      const cRes = await apiRequest<ClinicSettings>("/api/settings");
      setClinic(cRes);
    } catch {
      // ignore
    }
    if (isAdmin) {
      apiRequest<User[]>("/api/users").then(setAllUsers).catch(() => setAllUsers([]));
    }
    if (canViewAudit) {
      apiRequest<AuditLogEntry[]>("/api/audit?limit=50")
        .then(setAuditLogs)
        .catch(() => setAuditLogs([]));
    }
  }, [isAdmin, canViewAudit]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/users/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: fullName.trim(),
          department: department.trim(),
          phone: phone.trim() || null,
          notification_prefs: notifPrefs,
        }),
      });
      await refreshUser();
      showToast("Profile and notification preferences updated.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save profile.", "error");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast("New password must be at least 8 characters.", "error");
      return;
    }
    try {
      await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      showToast("Password changed successfully.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Password change failed.", "error");
    }
  };

  const handleSaveClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinic) return;
    try {
      const updated = await apiRequest<ClinicSettings>("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          hospital_name: clinic.hospital_name,
          department_name: clinic.department_name,
          address: clinic.address,
          contact_email: clinic.contact_email,
          contact_phone: clinic.contact_phone,
          default_followup_days: clinic.default_followup_days,
          reminder_lead_hours: clinic.reminder_lead_hours,
          require_dual_review: clinic.require_dual_review,
        }),
      });
      setClinic(updated);
      showToast("Hospital & monitoring preferences saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update settings.", "error");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/users", {
        method: "POST",
        body: JSON.stringify({
          email: newUserEmail.trim(),
          full_name: newUserName.trim(),
          role: newUserRole,
          password: newUserPass,
        }),
      });
      setNewUserEmail("");
      setNewUserName("");
      setNewUserPass("");
      showToast("User account created.");
      void loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "User creation failed.", "error");
    }
  };

  const handleUpdateUserRoleOrStatus = async (
    targetId: number,
    patch: { role?: UserRole; is_active?: boolean }
  ) => {
    try {
      await apiRequest(`/api/users/${targetId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      showToast("User permissions updated.");
      void loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">
          Settings &amp; Administration
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage your profile, notification preferences, security, clinic configuration, and audit history.
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab("profile")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
            tab === "profile" ? "border-[#087F8C] text-[#087F8C]" : "border-transparent text-slate-500"
          }`}
        >
          Account &amp; Notifications
        </button>
        <button
          type="button"
          onClick={() => setTab("clinic")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
            tab === "clinic" ? "border-[#087F8C] text-[#087F8C]" : "border-transparent text-slate-500"
          }`}
        >
          Clinic &amp; Monitoring Rules
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
              tab === "users" ? "border-[#087F8C] text-[#087F8C]" : "border-transparent text-slate-500"
            }`}
          >
            Role &amp; User Management
          </button>
        )}
        {canViewAudit && (
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${
              tab === "audit" ? "border-[#087F8C] text-[#087F8C]" : "border-transparent text-slate-500"
            }`}
          >
            Audit History
          </button>
        )}
      </div>

      {tab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveProfile} className="lg:col-span-7 dw-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-[#142D42]">
              <UserCheck className="h-5 w-5 text-[#087F8C]" />
              User Profile &amp; Notification Preferences
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="dw-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="dw-input"
                />
              </div>
              <div>
                <label className="dw-label">Assigned Role</label>
                <input
                  type="text"
                  disabled
                  value={user?.role.toUpperCase() || ""}
                  className="dw-input bg-slate-50 text-slate-500"
                />
              </div>
              <div>
                <label className="dw-label">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="dw-input"
                />
              </div>
              <div>
                <label className="dw-label">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="dw-input"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Notification Preferences
              </div>
              {[
                { key: "followup_reminders", label: "Upcoming follow-up appointment reminders" },
                { key: "overdue_alerts", label: "Overdue follow-up escalation alerts" },
                { key: "review_flags", label: "Cases flagged as Review Required" },
                { key: "observation_updates", label: "New clinical observation notifications" },
              ].map((pref) => (
                <label key={pref.key} className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(notifPrefs[pref.key])}
                    onChange={(e) =>
                      setNotifPrefs((p) => ({ ...p, [pref.key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#087F8C]"
                  />
                  {pref.label}
                </label>
              ))}
            </div>

            <button type="submit" className="dw-btn-primary">
              Save Profile Settings
            </button>
          </form>

          <form onSubmit={handleChangePassword} className="lg:col-span-5 dw-card p-6 space-y-4 self-start">
            <div className="flex items-center gap-2 text-base font-semibold text-[#142D42]">
              <KeyRound className="h-5 w-5 text-[#087F8C]" />
              Security &amp; Password
            </div>
            <div>
              <label className="dw-label">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="dw-input"
              />
            </div>
            <div>
              <label className="dw-label">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="dw-input"
              />
            </div>
            <button type="submit" className="dw-btn-navy w-full">
              Update Password
            </button>
          </form>
        </div>
      )}

      {tab === "clinic" && clinic && (
        <form onSubmit={handleSaveClinic} className="dw-card p-6 space-y-4 max-w-3xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-semibold text-[#142D42]">
              <Building2 className="h-5 w-5 text-[#087F8C]" />
              Hospital &amp; Monitoring Configuration
            </div>
            {!isAdmin && (
              <span className="text-xs text-slate-500">Read-only (Administrator required to edit)</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="dw-label">Hospital / Clinic Name</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={clinic.hospital_name}
                onChange={(e) => setClinic({ ...clinic, hospital_name: e.target.value })}
                className="dw-input disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="dw-label">Department</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={clinic.department_name}
                onChange={(e) => setClinic({ ...clinic, department_name: e.target.value })}
                className="dw-input disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="dw-label">Contact Email</label>
              <input
                type="email"
                disabled={!isAdmin}
                value={clinic.contact_email || ""}
                onChange={(e) => setClinic({ ...clinic, contact_email: e.target.value })}
                className="dw-input disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="dw-label">Contact Phone</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={clinic.contact_phone || ""}
                onChange={(e) => setClinic({ ...clinic, contact_phone: e.target.value })}
                className="dw-input disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="dw-label">Default Follow-Up Interval (Days)</label>
              <input
                type="number"
                min={1}
                max={90}
                disabled={!isAdmin}
                value={clinic.default_followup_days}
                onChange={(e) =>
                  setClinic({ ...clinic, default_followup_days: Number(e.target.value) })
                }
                className="dw-input disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="dw-label">Reminder Lead Time (Hours)</label>
              <input
                type="number"
                min={1}
                max={168}
                disabled={!isAdmin}
                value={clinic.reminder_lead_hours}
                onChange={(e) =>
                  setClinic({ ...clinic, reminder_lead_hours: Number(e.target.value) })
                }
                className="dw-input disabled:bg-slate-50"
              />
            </div>
          </div>

          {isAdmin && (
            <button type="submit" className="dw-btn-primary">
              Save Clinic Settings
            </button>
          )}
        </form>
      )}

      {tab === "users" && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateUser} className="lg:col-span-4 dw-card p-5 space-y-4 self-start">
            <div className="flex items-center gap-2 text-base font-semibold text-[#142D42]">
              <UserPlus className="h-4 w-4 text-[#087F8C]" />
              Add Clinical User
            </div>
            <div>
              <label className="dw-label">Full Name *</label>
              <input
                type="text"
                required
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="dw-input"
              />
            </div>
            <div>
              <label className="dw-label">Email *</label>
              <input
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="dw-input"
              />
            </div>
            <div>
              <label className="dw-label">Role *</label>
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                className="dw-input"
              >
                <option value="clinician">Doctor / Clinician</option>
                <option value="staff">Monitoring Staff</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label className="dw-label">Initial Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                className="dw-input"
              />
            </div>
            <button type="submit" className="dw-btn-primary w-full">
              Create User
            </button>
          </form>

          <div className="lg:col-span-8 dw-card overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-[#142D42]">
              Registered Accounts ({allUsers.length})
            </div>
            <div className="divide-y divide-slate-100">
              {allUsers.map((u) => (
                <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#142D42]">{u.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {u.email} • {u.department || "General"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={u.role}
                      disabled={u.id === user?.id}
                      onChange={(e) =>
                        void handleUpdateUserRoleOrStatus(u.id, { role: e.target.value as UserRole })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      <option value="admin">Admin</option>
                      <option value="clinician">Clinician</option>
                      <option value="staff">Staff</option>
                    </select>
                    <button
                      type="button"
                      disabled={u.id === user?.id}
                      onClick={() =>
                        void handleUpdateUserRoleOrStatus(u.id, { is_active: !u.is_active })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        u.is_active
                          ? "border-emerald-200 bg-[#DDF4EC] text-emerald-800"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      } disabled:opacity-50`}
                    >
                      {u.is_active ? "Active" : "Disabled"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "audit" && canViewAudit && (
        <div className="dw-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-[#142D42]">
            <Shield className="h-4 w-4 text-[#087F8C]" />
            System Audit Log (Latest 50 Events)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F9FA] border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Resource</th>
                  <th className="px-4 py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {log.user_email} ({log.user_role})
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#087F8C]">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {log.resource_type} {log.resource_id ? `#${log.resource_id}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
