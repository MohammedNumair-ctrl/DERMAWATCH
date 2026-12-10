import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileText,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { NotificationItem, PatientSummary } from "../types";

const NAV_ITEMS = [
  { to: "/app/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/app/patients", label: "Patients", icon: Users },
  { to: "/app/graft-monitoring", label: "Graft Monitoring", icon: Activity },
  { to: "/app/image-analysis", label: "Image Analysis", icon: Images },
  { to: "/app/followups", label: "Follow-ups", icon: CalendarClock },
  { to: "/app/alerts", label: "Alerts", icon: Bell },
  { to: "/app/reports", label: "Reports", icon: FileText },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  clinician: "Doctor / Clinician",
  staff: "Monitoring Staff",
};

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<NotificationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PatientSummary[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  const loadNotifications = async () => {
    try {
      const [countRes, listRes] = await Promise.all([
        apiRequest<{ unread_count: number }>("/api/notifications/unread-count"),
        apiRequest<NotificationItem[]>("/api/notifications"),
      ]);
      setUnreadCount(countRes.unread_count);
      setRecentNotifs(listRes.slice(0, 5));
    } catch {
      // ignore transient errors
    }
  };

  useEffect(() => {
    void loadNotifications();
    const interval = setInterval(() => {
      void loadNotifications();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<PatientSummary[]>(
          `/api/patients?search=${encodeURIComponent(q)}`
        );
        setSearchResults(res.slice(0, 6));
      } catch {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleMarkRead = async (id: number) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: "PATCH" });
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col bg-[#142D42] text-slate-100">
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
        <NavLink
          to="/app/dashboard"
          onClick={() => isMobile && setMobileOpen(false)}
          className="focus:outline-none"
        >
          <BrandLogo light compact={!isMobile && collapsed} />
        </NavLink>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 transition"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-2.5 py-4 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-[#087F8C] text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
              title={!isMobile && collapsed ? item.label : undefined}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
              {item.to === "/app/alerts" && unreadCount > 0 && (isMobile || !collapsed) && (
                <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {(isMobile || !collapsed) && (
          <div className="mb-3 rounded-lg bg-white/5 px-3 py-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-[#DDF4EC]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Decision-Support Only
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300/80">
              Synthetic demo data active. Verify all observations clinically.
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition"
          title="Sign Out"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {(isMobile || !collapsed) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F9FA]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent isMobile />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Patient Search */}
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search patients by name, ID (DW-...), or phone..."
                className="w-full rounded-lg border border-slate-200 bg-[#F6F9FA] pl-9 pr-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#087F8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F8C]/15"
              />
              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-slate-200 bg-white shadow-elevated overflow-hidden z-40">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      No matching patients found.
                    </div>
                  ) : (
                    searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={() => {
                          setSearchQuery("");
                          setSearchOpen(false);
                          navigate(`/app/patients/${p.id}`);
                        }}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#142D42]">
                            {p.full_name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.patient_uid} • {p.active_graft_location || "No graft recorded"}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#087F8C]">
                          Open →
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  void loadNotifications();
                }}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 transition"
                aria-label="Notifications"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-elevated z-40 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-[#142D42]">
                      Clinical Alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/app/alerts");
                      }}
                      className="text-xs font-semibold text-[#087F8C] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {recentNotifs.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No alerts at this time.
                      </div>
                    ) : (
                      recentNotifs.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs ${
                            n.is_read ? "bg-white" : "bg-[#E6F4F5]/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-800">{n.title}</span>
                            {!n.is_read && (
                              <button
                                type="button"
                                onClick={() => void handleMarkRead(n.id)}
                                className="shrink-0 text-[11px] font-medium text-[#087F8C] hover:underline"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-slate-600 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            {user && (
              <button
                type="button"
                onClick={() => navigate("/app/settings")}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 hover:bg-slate-50 transition text-left"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#142D42] text-xs font-bold text-white">
                  {user.full_name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-[#142D42] max-w-[140px] truncate">
                    {user.full_name}
                  </div>
                  <div className="text-[11px] text-[#087F8C] font-medium">
                    {ROLE_LABELS[user.role] || user.role}
                  </div>
                </div>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
