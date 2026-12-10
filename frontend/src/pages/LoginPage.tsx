import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ToastProvider";

const DEMO_ACCOUNTS = [
  {
    role: "Doctor / Clinician",
    email: "dr.patel@dermawatch.org",
    password: "Clinician!2026",
    badge: "Full patient, image, AI review & report workflow",
  },
  {
    role: "Administrator",
    email: "admin@dermawatch.org",
    password: "DermaAdmin!2026",
    badge: "Includes user role management & clinic settings",
  },
  {
    role: "Monitoring Staff",
    email: "nurse.adams@dermawatch.org",
    password: "StaffMonitor!2026",
    badge: "Patient intake, imagery, observations & follow-ups",
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      showToast(`Welcome back, ${user.full_name}`);
      navigate("/app/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#F6F9FA] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Login Card */}
        <div className="lg:col-span-7 dw-card p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <Link to="/">
              <BrandLogo />
            </Link>
            <Link to="/" className="text-xs font-semibold text-[#087F8C] hover:underline">
              ← Back to Home
            </Link>
          </div>

          <h1 className="text-2xl font-bold text-[#142D42]">Sign in to DERMAWATCH</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Access patient graft records, visit image comparisons, and clinical monitoring workflows.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="dw-label">Institutional Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="clinician@dermawatch.org"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="dw-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="dw-btn-primary w-full py-2.5"
            >
              <Lock className="h-4 w-4" />
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            New clinical team member?{" "}
            <Link to="/register" className="font-semibold text-[#087F8C] hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        {/* Documented Demo Accounts */}
        <div className="lg:col-span-5 space-y-4">
          <div className="dw-card p-5 bg-white">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#087F8C]">
              <ShieldCheck className="h-4 w-4" />
              Local Demonstration Accounts
            </div>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Select a role below to populate credentials for local demonstration with synthetic patient records.
            </p>

            <div className="mt-4 space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email, acc.password)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F9FA] p-3 text-left hover:border-[#087F8C] hover:bg-[#E6F4F5]/40 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#142D42]">{acc.role}</span>
                    <span className="text-[11px] font-semibold text-[#087F8C]">Use →</span>
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-700">{acc.email}</div>
                  <div className="text-[11px] font-mono text-slate-500">Pass: {acc.password}</div>
                  <div className="mt-1 text-[11px] text-slate-500">{acc.badge}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
