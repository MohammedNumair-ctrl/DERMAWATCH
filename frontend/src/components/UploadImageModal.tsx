import React, { useEffect, useState } from "react";
import { UploadCloud, X, Image as ImageIcon } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { ClinicalImage, GraftProcedure } from "../types";
import { useToast } from "./ToastProvider";

interface Props {
  open: boolean;
  onClose: () => void;
  onUploaded: (img: ClinicalImage) => void;
  patientId: number;
  grafts: GraftProcedure[];
  defaultGraftId?: number;
}

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

export function UploadImageModal({
  open,
  onClose,
  onUploaded,
  patientId,
  grafts,
  defaultGraftId,
}: Props) {
  const { showToast } = useToast();
  const [graftId, setGraftId] = useState<string>("");
  const [captureDate, setCaptureDate] = useState(new Date().toISOString().slice(0, 10));
  const [visitLabel, setVisitLabel] = useState("Follow-up Visit");
  const [description, setDescription] = useState("");
  const [isDemoSample, setIsDemoSample] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setGraftId(defaultGraftId ? String(defaultGraftId) : grafts[0] ? String(grafts[0].id) : "");
      setCaptureDate(new Date().toISOString().slice(0, 10));
      setVisitLabel("Follow-up Visit");
      setDescription("");
      setIsDemoSample(true);
      setFile(null);
      setPreviewUrl(null);
      setError("");
    }
  }, [open, defaultGraftId, grafts]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleFileChange = (selected: File | null) => {
    setError("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!selected) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError("Unsupported file format. Please select a PNG, JPG/JPEG, or WEBP image.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("File exceeds maximum allowed size of 10 MB.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!graftId) {
      setError("Please select a graft procedure.");
      return;
    }
    if (!file) {
      setError("Please select an image file to upload.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("patient_id", String(patientId));
      formData.append("graft_id", graftId);
      formData.append("capture_date", captureDate);
      formData.append("visit_label", visitLabel.trim() || "Clinical Visit");
      if (description.trim()) formData.append("description", description.trim());
      formData.append("is_demo_sample", String(isDemoSample));
      formData.append("file", file);

      const uploaded = await apiRequest<ClinicalImage>("/api/images/upload", {
        method: "POST",
        body: formData,
      });
      showToast("Clinical image uploaded securely.");
      onUploaded(uploaded);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-elevated border border-slate-200 my-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#142D42]">Upload Clinical Image</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Allowed formats: PNG, JPG, WEBP up to 10 MB. Verified server-side.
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
              <label className="dw-label">Associated Graft Procedure *</label>
              <select
                value={graftId}
                onChange={(e) => setGraftId(e.target.value)}
                required
                className="dw-input"
              >
                {grafts.length === 0 && <option value="">No graft procedures available</option>}
                {grafts.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.procedure_code} — {g.graft_location} ({g.graft_type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="dw-label">Capture Date *</label>
              <input
                type="date"
                required
                value={captureDate}
                onChange={(e) => setCaptureDate(e.target.value)}
                className="dw-input"
              />
            </div>

            <div>
              <label className="dw-label">Visit Label *</label>
              <input
                type="text"
                required
                value={visitLabel}
                onChange={(e) => setVisitLabel(e.target.value)}
                placeholder="e.g. Day 7 Post-Op"
                className="dw-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="dw-label">Image File *</label>
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#F6F9FA] p-5 cursor-pointer hover:border-[#087F8C] transition">
                {previewUrl ? (
                  <div className="w-full space-y-2 text-center">
                    <img
                      src={previewUrl}
                      alt="Upload preview"
                      className="mx-auto max-h-48 rounded-lg object-contain border border-slate-200 bg-white"
                    />
                    <div className="text-xs font-medium text-slate-600">
                      {file?.name} ({((file?.size || 0) / 1024).toFixed(1)} KB)
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <UploadCloud className="h-8 w-8 text-[#087F8C] mb-2" />
                    <span className="text-sm font-medium text-slate-700">
                      Click to select a clinical photograph or schematic
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      PNG, JPG, or WEBP (Max 10 MB)
                    </span>
                  </div>
                )}
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="dw-label">Description / Framing Notes</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Lighting, dressing status, or anatomical reference..."
                className="dw-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDemoSample}
                  onChange={(e) => setIsDemoSample(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#087F8C] focus:ring-[#087F8C]"
                />
                <span>
                  Label as <strong>demonstration / schematic sample</strong> (recommended for non-patient test imagery)
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="dw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting || grafts.length === 0} className="dw-btn-primary">
              <ImageIcon className="h-4 w-4" />
              {submitting ? "Uploading..." : "Upload Image"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
