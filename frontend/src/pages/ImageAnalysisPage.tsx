import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  UploadCloud,
  XCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { apiRequest, getProtectedMediaUrl } from "../lib/api";
import type {
  AIAssistedReview,
  ClinicalImage,
  GraftProcedure,
  PatientSummary,
} from "../types";
import { UploadImageModal } from "../components/UploadImageModal";
import { StatusBadge } from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

export function ImageAnalysisPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [grafts, setGrafts] = useState<GraftProcedure[]>([]);
  const [images, setImages] = useState<ClinicalImage[]>([]);
  const [beforeId, setBeforeId] = useState<number | null>(null);
  const [afterId, setAfterId] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [comparisonNote, setComparisonNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // AI-assisted review state
  const [reviews, setReviews] = useState<AIAssistedReview[]>([]);
  const [contextNotes, setContextNotes] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [decisionNote, setDecisionNote] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  useEffect(() => {
    apiRequest<PatientSummary[]>("/api/patients").then((list) => {
      setPatients(list);
      const paramPid = Number(searchParams.get("patientId"));
      if (paramPid && list.some((p) => p.id === paramPid)) {
        setSelectedPatientId(paramPid);
      } else if (list.length > 0) {
        setSelectedPatientId(list[0].id);
      }
    });
  }, [searchParams]);

  const loadPatientAssets = useCallback(async () => {
    if (!selectedPatientId) return;
    const [gRes, imgRes] = await Promise.all([
      apiRequest<GraftProcedure[]>(`/api/grafts?patient_id=${selectedPatientId}`),
      apiRequest<ClinicalImage[]>(`/api/images?patient_id=${selectedPatientId}`),
    ]);
    setGrafts(gRes);
    const chronological = [...imgRes].sort((a, b) =>
      a.capture_date.localeCompare(b.capture_date)
    );
    setImages(chronological);

    const paramImgId = Number(searchParams.get("imageId"));
    if (chronological.length > 0) {
      setBeforeId(chronological[0].id);
      if (paramImgId && chronological.some((i) => i.id === paramImgId)) {
        setAfterId(paramImgId);
      } else {
        setAfterId(chronological[chronological.length - 1].id);
      }
    } else {
      setBeforeId(null);
      setAfterId(null);
    }
  }, [selectedPatientId, searchParams]);

  useEffect(() => {
    void loadPatientAssets();
  }, [loadPatientAssets]);

  const loadReviews = useCallback(async () => {
    if (!afterId) {
      setReviews([]);
      return;
    }
    const res = await apiRequest<AIAssistedReview[]>(`/api/ai-review?image_id=${afterId}`);
    setReviews(res);
  }, [afterId]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const beforeImage = images.find((i) => i.id === beforeId) || null;
  const afterImage = images.find((i) => i.id === afterId) || null;

  const handleAddAnnotation = async () => {
    if (!afterImage || !comparisonNote.trim()) return;
    setSavingNote(true);
    try {
      const updatedAnnotations = [
        ...afterImage.annotations,
        {
          id: `note-${Date.now()}`,
          label: `Comparison Note (${new Date().toLocaleDateString()})`,
          note: comparisonNote.trim(),
        },
      ];
      await apiRequest(`/api/images/${afterImage.id}`, {
        method: "PATCH",
        body: JSON.stringify({ annotations: updatedAnnotations }),
      });
      setComparisonNote("");
      showToast("Clinical annotation saved to image record.");
      void loadPatientAssets();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save note.", "error");
    } finally {
      setSavingNote(false);
    }
  };

  const handleRunAIReview = async () => {
    if (!afterImage) return;
    setAnalyzing(true);
    try {
      await apiRequest<AIAssistedReview>("/api/ai-review/analyze", {
        method: "POST",
        body: JSON.stringify({
          image_id: afterImage.id,
          context_notes: contextNotes.trim() || null,
        }),
      });
      setContextNotes("");
      showToast("Preliminary AI-assisted review checklist generated.", "info");
      void loadReviews();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to run review.", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDecision = async (reviewId: number, decision: "approved" | "rejected") => {
    try {
      await apiRequest(`/api/ai-review/${reviewId}/decision`, {
        method: "PATCH",
        body: JSON.stringify({
          clinician_decision: decision,
          clinician_notes: decisionNote.trim() || null,
        }),
      });
      setDecisionNote("");
      showToast(`Review marked as ${decision}.`);
      void loadReviews();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed.", "error");
    }
  };

  const canDecide = user?.role === "admin" || user?.role === "clinician";

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">
            Image Comparison &amp; AI-Assisted Review
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Compare follow-up graft imagery side-by-side, log annotations, and review preliminary decision-support prompts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedPatientId || ""}
            onChange={(e) => setSelectedPatientId(Number(e.target.value))}
            className="dw-input w-auto min-w-[240px]"
            aria-label="Select patient"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} ({p.patient_uid})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedPatientId || grafts.length === 0}
            onClick={() => setUploadOpen(true)}
            className="dw-btn-primary"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Image
          </button>
        </div>
      </div>

      {/* Prominent Mandatory AI Notice */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
        <div className="text-xs leading-relaxed text-amber-950">
          <strong>Clinical Decision-Support Notice:</strong> AI-assisted observations are informational only and must not replace clinical assessment or professional medical judgment. Synthetic schematic diagrams are used for demonstration when real clinical imagery is not uploaded.
        </div>
      </div>

      {/* Side-by-Side Comparison Workspace */}
      <div className="dw-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#142D42]">Side-by-Side Visit Comparison</h2>
            <p className="text-xs text-slate-500">
              Synchronized zoom controls for evaluating margin adherence and visual changes between dates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              className="dw-btn-secondary py-1.5 px-2.5 text-xs"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="text-xs font-mono font-semibold text-slate-700 w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              className="dw-btn-secondary py-1.5 px-2.5 text-xs"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="dw-btn-secondary py-1.5 px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {images.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No clinical images uploaded for this patient yet. Click &ldquo;Upload Image&rdquo; above to begin.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Before Panel */}
            <div className="rounded-xl border border-slate-200 bg-[#F6F9FA] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Baseline / Earlier Visit
                </span>
                <select
                  value={beforeId || ""}
                  onChange={(e) => setBeforeId(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                >
                  {images.map((im) => (
                    <option key={im.id} value={im.id}>
                      {im.capture_date} — {im.visit_label}
                    </option>
                  ))}
                </select>
              </div>
              {beforeImage && (
                <>
                  <div className="overflow-auto rounded-lg border border-slate-200 bg-white aspect-[3/2] flex items-center justify-center">
                    <img
                      src={getProtectedMediaUrl(beforeImage.file_url)}
                      alt={beforeImage.visit_label}
                      style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
                      className="max-h-full max-w-full object-contain transition-transform duration-150"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-semibold">{beforeImage.visit_label}</span>
                    <span>Captured: {beforeImage.capture_date}</span>
                  </div>
                </>
              )}
            </div>

            {/* After Panel */}
            <div className="rounded-xl border border-[#087F8C]/30 bg-[#E6F4F5]/30 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#087F8C]">
                  Comparison / Follow-up Visit
                </span>
                <select
                  value={afterId || ""}
                  onChange={(e) => setAfterId(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                >
                  {images.map((im) => (
                    <option key={im.id} value={im.id}>
                      {im.capture_date} — {im.visit_label}
                    </option>
                  ))}
                </select>
              </div>
              {afterImage && (
                <>
                  <div className="overflow-auto rounded-lg border border-slate-200 bg-white aspect-[3/2] flex items-center justify-center">
                    <img
                      src={getProtectedMediaUrl(afterImage.file_url)}
                      alt={afterImage.visit_label}
                      style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
                      className="max-h-full max-w-full object-contain transition-transform duration-150"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-semibold">{afterImage.visit_label}</span>
                    <span>Captured: {afterImage.capture_date}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Comparison Notes & Annotations */}
        {afterImage && (
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={comparisonNote}
                onChange={(e) => setComparisonNote(e.target.value)}
                placeholder="Add clinical comparison or annotation note for the selected follow-up image..."
                className="dw-input flex-1"
              />
              <button
                type="button"
                disabled={savingNote || !comparisonNote.trim()}
                onClick={() => void handleAddAnnotation()}
                className="dw-btn-secondary"
              >
                <MessageSquarePlus className="h-4 w-4 text-[#087F8C]" />
                {savingNote ? "Saving..." : "Save Note"}
              </button>
            </div>
            {afterImage.annotations.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {afterImage.annotations.map((ann) => (
                  <div
                    key={ann.id}
                    className="rounded-lg border border-slate-200 bg-[#F6F9FA] px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-[#142D42]">{ann.label}:</span>{" "}
                    <span className="text-slate-600">{ann.note}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* AI-Assisted Observation Interface */}
      {afterImage && (
        <div className="dw-card p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#087F8C]" />
                <h2 className="text-base font-semibold text-[#142D42]">
                  AI-Assisted Preliminary Observation
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Target image: <strong>{afterImage.visit_label}</strong> ({afterImage.capture_date}). Runs external model if configured, or transparent simulated checklist mode otherwise.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={contextNotes}
                onChange={(e) => setContextNotes(e.target.value)}
                placeholder="Optional bedside context..."
                className="dw-input sm:w-56"
              />
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleRunAIReview()}
                className="dw-btn-navy"
              >
                <Sparkles className="h-4 w-4" />
                {analyzing ? "Generating..." : "Run Preliminary Review"}
              </button>
            </div>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No preliminary AI-assisted reviews generated for this image yet. Click &ldquo;Run Preliminary Review&rdquo; to generate a transparent decision-support checklist.
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-slate-200 bg-[#F6F9FA] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#142D42] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {rev.mode === "demo_simulation"
                          ? "Simulated Demonstration Mode"
                          : "External Model Output"}
                      </span>
                      <span className="text-xs font-medium text-slate-600">{rev.model_label}</span>
                    </div>
                    <StatusBadge status={rev.clinician_decision} />
                  </div>

                  {/* Confidence disclosure */}
                  <div className="text-xs text-slate-600">
                    <strong>Confidence Score:</strong>{" "}
                    {rev.confidence_score !== null && rev.confidence_score !== undefined
                      ? `${Math.round(rev.confidence_score * 100)}% (supplied by external model)`
                      : "Not applicable (no validated diagnostic ML model active — simulated outputs never fabricate confidence scores)"}
                  </div>

                  {/* Findings */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {rev.findings.map((f, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold text-[#142D42]">
                          <span>{f.category}</span>
                          <span className="text-[11px] text-[#087F8C]">{f.status}</span>
                        </div>
                        <p className="mt-1 text-slate-600 leading-relaxed">{f.observation}</p>
                      </div>
                    ))}
                  </div>

                  {/* Warning Indicators */}
                  {rev.warning_indicators.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                      <div className="font-semibold">Potential Review Indicators:</div>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {rev.warning_indicators.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Explanation & Disclaimer */}
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Explanation:</strong> {rev.explanation}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 italic">{rev.disclaimer}</p>

                  {/* Clinician Approval / Rejection */}
                  {rev.clinician_decision === "pending" && canDecide ? (
                    <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={decisionNote}
                        onChange={(e) => setDecisionNote(e.target.value)}
                        placeholder="Clinician verification notes..."
                        className="dw-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => void handleDecision(rev.id, "approved")}
                        className="dw-btn-primary py-2 px-3 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Checklist
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDecision(rev.id, "rejected")}
                        className="dw-btn-secondary py-2 px-3 text-xs text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  ) : (
                    rev.reviewed_by_name && (
                      <div className="text-xs text-slate-600 pt-1 border-t border-slate-200">
                        Clinician Review: <strong>{rev.clinician_decision.toUpperCase()}</strong> by{" "}
                        {rev.reviewed_by_name}
                        {rev.clinician_notes ? ` — "${rev.clinician_notes}"` : ""}
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedPatientId && (
        <UploadImageModal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onUploaded={() => void loadPatientAssets()}
          patientId={selectedPatientId}
          grafts={grafts}
        />
      )}
    </div>
  );
}
