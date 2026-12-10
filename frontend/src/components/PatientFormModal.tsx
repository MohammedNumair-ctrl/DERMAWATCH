import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { PatientSummary, User } from "../types";
import { useToast } from "./ToastProvider";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (patient: PatientSummary) => void;
  patient?: PatientSummary | null;
  clinicians: User[];
}

export function PatientFormModal({ open, onClose, onSaved, patient, clinicians }: Props) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("1985-01-15");
  const [sex, setSex] = useState<"Female" | "Male" | "Other" | "Unspecified">("Unspecified");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [allergies, setAllergies] = useState("");
  const [comorbidities, setComorbidities] = useState("");
  const [medicalNotes, setMedicalNotes] = useState("");
  const [clinicianId, setClinicianId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (patient) {
      setFullName(patient.full_name);
      setDob(patient.date_of_birth);
      setSex((patient.sex as "Female" | "Male" | "Other" | "Unspecified") || "Unspecified");
      setPhone(patient.phone);
      setEmail(patient.email || "");
      setEmergencyContact(patient.emergency_contact || "");
      setAllergies(patient.allergies || "");
      setComorbidities(patient.comorbidities || "");
      setMedicalNotes(patient.medical_notes || "");
      setClinicianId(patient.primary_clinician_id ? String(patient.primary_clinician_id) : "");
    } else {
      setFullName("");
      setDob("1985-01-15");
      setSex("Unspecified");
      setPhone("");
      setEmail("");
      setEmergencyContact("");
      setAllergies("");
      setComorbidities("");
      setMedicalNotes("");
      const firstDoc = clinicians.find((c) => c.role === "clinician");
      setClinicianId(firstDoc ? String(firstDoc.id) : "");
    }
    setError("");
  }, [patient, open, clinicians]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (fullName.trim().length < 2) {
      setError("Please enter the patient's full name.");
      return;
    }
    if (phone.trim().length < 5) {
      setError("Please enter a valid contact phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const body = {
        full_name: fullName.trim(),
        date_of_birth: dob,
        sex,
        phone: phone.trim(),
        email: email.trim() || null,
        emergency_contact: emergencyContact.trim() || null,
        allergies: allergies.trim() || null,
        comorbidities: comorbidities.trim() || null,
        medical_notes: medicalNotes.trim() || null,
        primary_clinician_id: clinicianId ? Number(clinicianId) : null,
      };
      const saved = patient
        ? await apiRequest<PatientSummary>(`/api/patients/${patient.id}`, {
            method: "PUT",
            body: JSON.stringify(body),
          })
        : await apiRequest<PatientSummary>("/api/patients", {
            method: "POST",
            body: JSON.stringify(body),
          });
      showToast(patient ? "Patient profile updated." : `Patient ${saved.patient_uid} registered.`);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save patient.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-elevated border border-slate-200 my-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#142D42]">
              {patient ? `Edit Patient — ${patient.patient_uid}` : "Register New Patient"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Collect only essential demographic and clinical monitoring information.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="dw-label">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Jordan Mercer"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Date of Birth *</label>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Sex</label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as "Female" | "Male" | "Other" | "Unspecified")}
                className="dw-input"
              >
                <option value="Unspecified">Unspecified</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Contact Phone *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 234-5678"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Treating Clinician</label>
              <select
                value={clinicianId}
                onChange={(e) => setClinicianId(e.target.value)}
                className="dw-input"
              >
                <option value="">Unassigned</option>
                {clinicians
                  .filter((u) => u.role === "clinician" || u.role === "admin")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="dw-label">Emergency Contact</label>
              <input
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Name & phone"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Known Allergies</label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Latex"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Relevant Comorbidities</label>
              <input
                type="text"
                value={comorbidities}
                onChange={(e) => setComorbidities(e.target.value)}
                placeholder="e.g. Type 2 Diabetes"
                className="dw-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="dw-label">Clinical Monitoring Context</label>
              <textarea
                rows={3}
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                placeholder="Relevant surgical background or dressing precautions..."
                className="dw-input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="dw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="dw-btn-primary">
              {submitting ? "Saving..." : patient ? "Save Changes" : "Register Patient"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
