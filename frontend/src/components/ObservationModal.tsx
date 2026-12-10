import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { ClinicalImage, GraftProcedure, MonitoringObservation, MonitoringStatus } from "../types";
import { useToast } from "./ToastProvider";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (obs: MonitoringObservation) => void;
  patientId: number;
  grafts: GraftProcedure[];
  images?: ClinicalImage[];
  defaultGraftId?: number;
  nextVisitNumber?: number;
}

const STATUSES: MonitoringStatus[] = [
  "Initial Assessment",
  "Monitoring",
  "Review Required",
  "Follow-up Scheduled",
  "Monitoring Completed",
];

export function ObservationModal({
  open,
  onClose,
  onSaved,
  patientId,
  grafts,
  images = [],
  defaultGraftId,
  nextVisitNumber = 1,
}: Props) {
  const { showToast } = useToast();
  const [graftId, setGraftId] = useState("");
  const [imageId, setImageId] = useState("");
  const [visitNumber, setVisitNumber] = useState(nextVisitNumber);
  const [appearance, setAppearance] = useState("Intact & Adherent");
  const [colorChanges, setColorChanges] = useState("Uniform Pink");
  const [swelling, setSwelling] = useState("Mild");
  const [exudate, setExudate] = useState("Minimal Serous");
  const [surroundingSkin, setSurroundingSkin] = useState("Normal");
  const [painLevel, setPainLevel] = useState(2);
  const [demoProgress, setDemoProgress] = useState<string>("");
  const [statusAtVisit, setStatusAtVisit] = useState<MonitoringStatus>("Monitoring");
  const [flagged, setFlagged] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      const selectedGraft =
        grafts.find((g) => g.id === defaultGraftId) || grafts[0];
      setGraftId(selectedGraft ? String(selectedGraft.id) : "");
      setImageId("");
      setVisitNumber(nextVisitNumber);
      setAppearance("Intact & Adherent");
      setColorChanges("Uniform Pink");
      setSwelling("Mild");
      setExudate("Minimal Serous");
      setSurroundingSkin("Normal");
      setPainLevel(2);
      setDemoProgress("");
      setStatusAtVisit(selectedGraft?.monitoring_status || "Monitoring");
      setFlagged(false);
      setNotes("");
      setError("");
    }
  }, [open, grafts, defaultGraftId, nextVisitNumber]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!graftId) {
      setError("Please select a graft procedure.");
      return;
    }

    setSubmitting(true);
    try {
      const saved = await apiRequest<MonitoringObservation>("/api/observations", {
        method: "POST",
        body: JSON.stringify({
          patient_id: patientId,
          graft_id: Number(graftId),
          image_id: imageId ? Number(imageId) : null,
          visit_number: Number(visitNumber),
          graft_appearance: appearance,
          color_changes: colorChanges,
          swelling,
          wound_exudate: exudate,
          surrounding_skin: surroundingSkin,
          pain_level: painLevel,
          demo_progress_index: demoProgress !== "" ? Number(demoProgress) : null,
          clinical_notes: notes.trim() || null,
          flagged_for_review: flagged,
          monitoring_status_at_visit: flagged && statusAtVisit !== "Monitoring Completed" ? "Review Required" : statusAtVisit,
        }),
      });
      showToast("Clinical monitoring observation recorded.");
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save observation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-elevated border border-slate-200 my-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#142D42]">Record Clinical Observation</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Structured assessment log verified by clinical staff.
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
            <div>
              <label className="dw-label">Graft Procedure *</label>
              <select
                value={graftId}
                onChange={(e) => setGraftId(e.target.value)}
                required
                className="dw-input"
              >
                {grafts.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.procedure_code} — {g.graft_location}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="dw-label">Visit Number *</label>
              <input
                type="number"
                min={1}
                max={200}
                value={visitNumber}
                onChange={(e) => setVisitNumber(Number(e.target.value))}
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Graft Appearance</label>
              <select
                value={appearance}
                onChange={(e) => setAppearance(e.target.value)}
                className="dw-input"
              >
                <option value="Intact & Adherent">Intact & Adherent</option>
                <option value="Well-Vascularized">Well-Vascularized</option>
                <option value="Mild Edge Lifting">Mild Edge Lifting</option>
                <option value="Partial Separation Noted">Partial Separation Noted</option>
                <option value="Requires Dressing Re-evaluation">Requires Dressing Re-evaluation</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Color Changes</label>
              <select
                value={colorChanges}
                onChange={(e) => setColorChanges(e.target.value)}
                className="dw-input"
              >
                <option value="Uniform Pink">Uniform Pink</option>
                <option value="Healthy Pink">Healthy Pink</option>
                <option value="Pale / Blanched">Pale / Blanched</option>
                <option value="Focal Duskiness">Focal Duskiness</option>
                <option value="Hyperemic">Hyperemic</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Swelling / Edema</label>
              <select
                value={swelling}
                onChange={(e) => setSwelling(e.target.value)}
                className="dw-input"
              >
                <option value="None">None</option>
                <option value="Minimal">Minimal</option>
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate</option>
                <option value="Marked">Marked</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Wound Exudate</label>
              <select
                value={exudate}
                onChange={(e) => setExudate(e.target.value)}
                className="dw-input"
              >
                <option value="None / Dry">None / Dry</option>
                <option value="Minimal Serous">Minimal Serous</option>
                <option value="Moderate Serous">Moderate Serous</option>
                <option value="Serosanguinous">Serosanguinous</option>
                <option value="Purulent / Cloudy">Purulent / Cloudy</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Surrounding Skin Condition</label>
              <select
                value={surroundingSkin}
                onChange={(e) => setSurroundingSkin(e.target.value)}
                className="dw-input"
              >
                <option value="Normal">Normal</option>
                <option value="Clean / Intact">Clean / Intact</option>
                <option value="Mild Erythema">Mild Erythema</option>
                <option value="Dry / Scaling">Dry / Scaling</option>
                <option value="Induration / Warmth">Induration / Warmth</option>
              </select>
            </div>

            <div>
              <label className="dw-label">Pain Reported (0–10): {painLevel}/10</label>
              <input
                type="range"
                min={0}
                max={10}
                value={painLevel}
                onChange={(e) => setPainLevel(Number(e.target.value))}
                className="w-full accent-[#087F8C] mt-2"
              />
            </div>

            <div>
              <label className="dw-label">Update Monitoring Status</label>
              <select
                value={statusAtVisit}
                onChange={(e) => setStatusAtVisit(e.target.value as MonitoringStatus)}
                className="dw-input"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="dw-label">
                Demo Progress Index (Optional, Illustrative Only)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={demoProgress}
                onChange={(e) => setDemoProgress(e.target.value)}
                placeholder="0–100 (demo visualization only)"
                className="dw-input"
              />
            </div>

            {images.length > 0 && (
              <div className="sm:col-span-2">
                <label className="dw-label">Link Clinical Image (Optional)</label>
                <select
                  value={imageId}
                  onChange={(e) => setImageId(e.target.value)}
                  className="dw-input"
                >
                  <option value="">None linked</option>
                  {images.map((im) => (
                    <option key={im.id} value={im.id}>
                      {im.visit_label} ({im.capture_date})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="dw-label">Clinical Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Dressing status, patient comfort, margin adherence observations..."
                className="dw-input"
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <label className="flex items-center gap-2.5 text-xs font-medium text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={flagged}
                  onChange={(e) => setFlagged(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-400 text-rose-600 focus:ring-rose-500"
                />
                <span>
                  Flag this case for priority clinician review (updates status to &ldquo;Review Required&rdquo; &amp; raises an alert)
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="dw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting || grafts.length === 0} className="dw-btn-primary">
              {submitting ? "Saving..." : "Save Observation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
