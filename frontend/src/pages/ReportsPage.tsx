import React, { useCallback, useEffect, useState } from "react";
import { Download, FileText, Plus } from "lucide-react";
import { apiRequest, downloadProtectedFile } from "../lib/api";
import type { ClinicalReport, GraftProcedure, PatientSummary } from "../types";
import { useToast } from "../components/ToastProvider";

export function ReportsPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState<ClinicalReport[]>([]);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [grafts, setGrafts] = useState<GraftProcedure[]>([]);
  const [selectedGraftId, setSelectedGraftId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [summaryNotes, setSummaryNotes] = useState("");
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, pRes] = await Promise.all([
        apiRequest<ClinicalReport[]>("/api/reports"),
        apiRequest<PatientSummary[]>("/api/patients"),
      ]);
      setReports(rRes);
      setPatients(pRes);
      if (pRes.length > 0 && !selectedPatientId) {
        setSelectedPatientId(String(pRes[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (!selectedPatientId) return;
    apiRequest<GraftProcedure[]>(`/api/grafts?patient_id=${selectedPatientId}`)
      .then((res) => {
        setGrafts(res);
        setSelectedGraftId("");
      })
      .catch(() => setGrafts([]));
  }, [selectedPatientId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return;
    setGenerating(true);
    try {
      const created = await apiRequest<ClinicalReport>("/api/reports/generate", {
        method: "POST",
        body: JSON.stringify({
          patient_id: Number(selectedPatientId),
          graft_id: selectedGraftId ? Number(selectedGraftId) : null,
          title: title.trim() || null,
          summary_notes: summaryNotes.trim() || null,
        }),
      });
      setTitle("");
      setSummaryNotes("");
      showToast(`Generated clinical report ${created.report_uid}.`);
      void loadReports();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate report.", "error");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#142D42]">Clinical Reports</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Generate structured DERMAWATCH PDF progress reports with patient details, observations, and confidentiality notices.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Generate Form */}
        <form onSubmit={handleGenerate} className="lg:col-span-5 dw-card p-5 space-y-4 self-start">
          <div className="flex items-center gap-2 text-base font-semibold text-[#142D42]">
            <Plus className="h-4 w-4 text-[#087F8C]" />
            Generate New PDF Report
          </div>

          <div>
            <label className="dw-label">Patient *</label>
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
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

          <div>
            <label className="dw-label">Scope (Optional Graft Filter)</label>
            <select
              value={selectedGraftId}
              onChange={(e) => setSelectedGraftId(e.target.value)}
              className="dw-input"
            >
              <option value="">All Graft Procedures for Patient</option>
              {grafts.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.procedure_code} — {g.graft_location}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="dw-label">Report Title (Optional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Week 2 Post-Operative Graft Review"
              className="dw-input"
            />
          </div>

          <div>
            <label className="dw-label">Clinician Summary Notes</label>
            <textarea
              rows={3}
              value={summaryNotes}
              onChange={(e) => setSummaryNotes(e.target.value)}
              placeholder="Key clinical takeaways or discharge/follow-up instructions..."
              className="dw-input"
            />
          </div>

          <button type="submit" disabled={generating || !selectedPatientId} className="dw-btn-primary w-full">
            <FileText className="h-4 w-4" />
            {generating ? "Building PDF..." : "Generate PDF Report"}
          </button>
        </form>

        {/* Report History */}
        <div className="lg:col-span-7 dw-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-[#142D42]">
            Generated Clinical Reports ({reports.length})
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading reports...</div>
          ) : reports.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No PDF reports generated yet. Use the form on the left to generate your first report.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.map((r) => (
                <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#087F8C]">
                        {r.report_uid}
                      </span>
                      <span className="text-xs text-slate-400">• {r.patient_uid}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#142D42] mt-0.5">{r.title}</div>
                    <div className="text-xs text-slate-500">
                      Patient: {r.patient_name} • Prepared by {r.generated_by_name || "Clinician"} on{" "}
                      {new Date(r.created_at).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void downloadProtectedFile(r.download_url, `${r.report_uid}.pdf`)}
                    className="dw-btn-secondary py-1.5 px-3 text-xs shrink-0"
                  >
                    <Download className="h-3.5 w-3.5 text-[#087F8C]" />
                    Download PDF
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
