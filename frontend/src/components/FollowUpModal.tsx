import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { FollowUp, GraftProcedure, PatientSummary, User } from "../types";
import { useToast } from "./ToastProvider";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (fu: FollowUp) => void;
  patients?: PatientSummary[];
  fixedPatientId?: number;
  grafts?: GraftProcedure[];
  clinicians: User[];
}

export function FollowUpModal({
  open,
  onClose,
  onSaved,
  patients = [],
  fixedPatientId,
  grafts = [],
  clinicians,
}: Props) {
  const { showToast } = useToast();
  const [patientId, setPatientId] = useState<string>("");
  const [patientGrafts, setPatientGrafts] = useState<GraftProcedure[]>(grafts);
  const [graftId, setGraftId] = useState<string>("");
  const [clinicianId, setClinicianId] = useState<string>("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("10:00");
  const [visitType, setVisitType] = useState("Routine Graft Dressing & Inspection");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const tomorrow = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10);
    setScheduledDate(tomorrow);
    setScheduledTime("10:00");
    setVisitType("Routine Graft Dressing & Inspection");
    setNotes("");
    setError("");
    const doc = clinicians.find((c) => c.role === "clinician");
    setClinicianId(doc ? String(doc.id) : "");

    if (fixedPatientId) {
      setPatientId(String(fixedPatientId));
      setPatientGrafts(grafts);
      setGraftId(grafts[0] ? String(grafts[0].id) : "");
    } else if (patients.length > 0) {
      setPatientId(String(patients[0].id));
    }
  }, [open, fixedPatientId, grafts, patients, clinicians]);

  useEffect(() => {
    if (!open || fixedPatientId || !patientId) return;
    apiRequest<GraftProcedure[]>(`/api/grafts?patient_id=${patientId}`)
      .then((res) => {
        setPatientGrafts(res);
        setGraftId(res[0] ? String(res[0].id) : "");
      })
      .catch(() => setPatientGrafts([]));
  }, [open, fixedPatientId, patientId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!patientId || !graftId) {
      setError("Please select a patient and graft procedure.");
      return;
    }

    setSubmitting(true);
    try {
      const isoString = new Date(`${scheduledDate}T${scheduledTime}:00`).toISOString();
      const saved = await apiRequest<FollowUp>("/api/followups", {
        method: "POST",
        body: JSON.stringify({
          patient_id: Number(patientId),
          graft_id: Number(graftId),
          assigned_clinician_id: clinicianId ? Number(clinicianId) : null,
          scheduled_at: isoString,
          visit_type: visitType.trim(),
          notes: notes.trim() || null,
        }),
      });
      showToast("Follow-up appointment scheduled.");
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule follow-up.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-elevated border border-slate-200 my-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-[#142D42]">Schedule Follow-Up Visit</h2>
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

          {!fixedPatientId && (
            <div>
              <label className="dw-label">Patient *</label>
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                required
                className="dw-input"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.patient_uid})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="dw-label">Graft Procedure *</label>
            <select
              value={graftId}
              onChange={(e) => setGraftId(e.target.value)}
              required
              className="dw-input"
            >
              {patientGrafts.length === 0 && (
                <option value="">No graft procedure recorded for this patient</option>
              )}
              {patientGrafts.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.procedure_code} — {g.graft_location}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="dw-label">Date *</label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="dw-input"
              />
            </div>
            <div>
              <label className="dw-label">Time *</label>
              <input
                type="time"
                required
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="dw-input"
              />
            </div>
          </div>

          <div>
            <label className="dw-label">Visit Type *</label>
            <input
              type="text"
              required
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              placeholder="e.g. Week 2 Epithelialization Check"
              className="dw-input"
            />
          </div>

          <div>
            <label className="dw-label">Assigned Clinician</label>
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
            <label className="dw-label">Visit Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preparation instructions or focus areas..."
              className="dw-input"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="dw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting || !graftId} className="dw-btn-primary">
              {submitting ? "Scheduling..." : "Schedule Follow-Up"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
