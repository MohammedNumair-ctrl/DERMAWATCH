import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { GraftProcedure, MonitoringStatus, User } from "../types";
import { useToast } from "./ToastProvider";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (graft: GraftProcedure) => void;
  patientId: number;
  graft?: GraftProcedure | null;
  clinicians: User[];
}

const STATUSES: MonitoringStatus[] = [
  "Initial Assessment",
  "Monitoring",
  "Review Required",
  "Follow-up Scheduled",
  "Monitoring Completed",
];

export function GraftFormModal({
  open,
  onClose,
  onSaved,
  patientId,
  graft,
  clinicians,
}: Props) {
  const { showToast } = useToast();
  const [graftType, setGraftType] = useState("Split-Thickness Skin Graft (STSG)");
  const [graftLocation, setGraftLocation] = useState("");
  const [donorSite, setDonorSite] = useState("");
  const [surgeryDate, setSurgeryDate] = useState(new Date().toISOString().slice(0, 10));
  const [surgeonId, setSurgeonId] = useState("");
  const [status, setStatus] = useState<MonitoringStatus>("Initial Assessment");
  const [targetNotes, setTargetNotes] = useState("");
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (graft) {
      setGraftType(graft.graft_type);
      setGraftLocation(graft.graft_location);
      setDonorSite(graft.donor_site || "");
      setSurgeryDate(graft.surgery_date);
      setSurgeonId(graft.surgeon_id ? String(graft.surgeon_id) : "");
      setStatus(graft.monitoring_status);
      setTargetNotes(graft.target_heal_notes || "");
      setSummary(graft.clinical_summary || "");
    } else {
      setGraftType("Split-Thickness Skin Graft (STSG)");
      setGraftLocation("");
      setDonorSite("");
      setSurgeryDate(new Date().toISOString().slice(0, 10));
      const doc = clinicians.find((c) => c.role === "clinician");
      setSurgeonId(doc ? String(doc.id) : "");
      setStatus("Initial Assessment");
      setTargetNotes("");
      setSummary("");
    }
    setError("");
  }, [graft, open, clinicians]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (graftLocation.trim().length < 2) {
      setError("Please specify the anatomical graft location.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        patient_id: patientId,
        graft_type: graftType.trim(),
        graft_location: graftLocation.trim(),
        donor_site: donorSite.trim() || null,
        surgery_date: surgeryDate,
        surgeon_id: surgeonId ? Number(surgeonId) : null,
        monitoring_status: status,
        target_heal_notes: targetNotes.trim() || null,
        clinical_summary: summary.trim() || null,
      };
      const saved = graft
        ? await apiRequest<GraftProcedure>(`/api/grafts/${graft.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiRequest<GraftProcedure>("/api/grafts", {
            method: "POST",
            body: JSON.stringify(payload),
          });
      showToast(graft ? "Graft procedure updated." : `Graft ${saved.procedure_code} recorded.`);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save graft procedure.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-elevated border border-slate-200 my-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-[#142D42]">
            {graft ? `Edit Graft — ${graft.procedure_code}` : "Record Skin Graft Procedure"}
          </h2>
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
              <label className="dw-label">Graft Type *</label>
              <select
                value={graftType}
                onChange={(e) => setGraftType(e.target.value)}
                className="dw-input"
              >
                <option value="Split-Thickness Skin Graft (STSG)">Split-Thickness Skin Graft (STSG)</option>
                <option value="Full-Thickness Skin Graft (FTSG)">Full-Thickness Skin Graft (FTSG)</option>
                <option value="Sheet Split-Thickness Graft">Sheet Split-Thickness Graft</option>
                <option value="Composite Graft">Composite Graft</option>
                <option value="Dermal Substitute + STSG">Dermal Substitute + STSG</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Recipient Graft Location *</label>
              <input
                type="text"
                required
                value={graftLocation}
                onChange={(e) => setGraftLocation(e.target.value)}
                placeholder="e.g. Left Volar Forearm"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Donor Site</label>
              <input
                type="text"
                value={donorSite}
                onChange={(e) => setDonorSite(e.target.value)}
                placeholder="e.g. Left Anterior Thigh"
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Procedure Date *</label>
              <input
                type="date"
                required
                value={surgeryDate}
                onChange={(e) => setSurgeryDate(e.target.value)}
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Monitoring Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MonitoringStatus)}
                className="dw-input"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="dw-label">Responsible Surgeon / Clinician</label>
              <select
                value={surgeonId}
                onChange={(e) => setSurgeonId(e.target.value)}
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

            <div className="sm:col-span-2">
              <label className="dw-label">Monitoring Plan / Target Notes</label>
              <input
                type="text"
                value={targetNotes}
                onChange={(e) => setTargetNotes(e.target.value)}
                placeholder="e.g. Bolster check Day 5; photographic tracking weekly"
                className="dw-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="dw-label">Operative Summary</label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Fixation method, dressing protocol, perioperative notes..."
                className="dw-input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="dw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="dw-btn-primary">
              {submitting ? "Saving..." : graft ? "Save Graft" : "Record Procedure"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
