import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ToastProvider";

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"clinician" | "staff">("clinician");
  const [department, setDepartment] = useState("Plastic & Reconstructive Surgery");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        role,
        department: department.trim() || undefined,
        phone: phone.trim() || undefined,
        password,
      });
      showToast(`Account created. Welcome, ${user.full_name}.`);
      navigate("/app/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F9FA] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg dw-card p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link to="/login" className="text-xs font-semibold text-[#087F8C] hover:underline">
            Sign In instead
          </Link>
        </div>

        <h1 className="text-2xl font-bold text-[#142D42]">Create Clinical Account</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Register as a Doctor / Clinician or Monitoring Staff member. Administrator elevation is managed by existing Admins.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="dw-label">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Dr. Clara Bennett, MD"
              className="dw-input"
            />
          </div>

          <div>
            <label className="dw-label">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="c.bennett@hospital.org"
              className="dw-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="dw-label">Clinical Role *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "clinician" | "staff")}
                className="dw-input"
              >
                <option value="clinician">Doctor / Clinician</option>
                <option value="staff">Monitoring Staff</option>
              </select>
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
          </div>

          <div>
            <label className="dw-label">Contact Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (555) 200-3400"
              className="dw-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="dw-label">Password (min 8 chars) *</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="dw-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="dw-label">Confirm Password *</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="dw-input"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="dw-btn-primary w-full py-2.5">
            <UserPlus className="h-4 w-4" />
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
