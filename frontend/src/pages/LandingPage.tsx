import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Images,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Users,
    title: "Structured Patient & Graft Registry",
    desc: "Maintain longitudinal graft procedure records, anatomical locations, donor sites, and treating clinicians in one unified clinical workspace.",
  },
  {
    icon: Images,
    title: "Side-by-Side Visit Image Comparison",
    desc: "Compare chronological clinical imagery across follow-up dates with zoom controls, visit labels, and clinical annotation notes.",
  },
  {
    icon: ClipboardList,
    title: "Standardized Clinical Observations",
    desc: "Log graft appearance, color changes, swelling, wound exudate, surrounding skin status, and patient-reported pain scores.",
  },
  {
    icon: Sparkles,
    title: "Transparent AI-Assisted Prompts",
    desc: "Optional preliminary review checklists designed strictly as clinician decision-support, requiring explicit physician approval.",
  },
  {
    icon: CalendarCheck2,
    title: "Follow-Up Scheduling & Reminders",
    desc: "Track upcoming post-operative dressing changes and surface overdue follow-ups automatically before care gaps occur.",
  },
  {
    icon: FileSpreadsheet,
    title: "Structured PDF Clinical Reports",
    desc: "Export formatted patient monitoring summaries with procedure metadata, observation logs, and confidentiality notices.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Register Patient & Graft",
    detail: "Document patient demographics, surgical date, graft type (STSG/FTSG), recipient site, and donor site.",
  },
  {
    step: "02",
    title: "Capture & Organize Imagery",
    detail: "Upload standardized clinical photographs or schematic records tagged by visit date and post-op milestone.",
  },
  {
    step: "03",
    title: "Record Bedside Observations",
    detail: "Capture structured appearance, color, exudate, and pain assessments; flag cases requiring senior review.",
  },
  {
    step: "04",
    title: "Compare, Schedule & Report",
    detail: "Evaluate visual progression side-by-side, schedule next follow-ups, and export structured PDF reports.",
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F6F9FA] text-slate-800">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-[#087F8C] transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#087F8C] transition">
              How It Works
            </a>
            <a href="#benefits" className="hover:text-[#087F8C] transition">
              Clinical Benefits
            </a>
            <a href="#security" className="hover:text-[#087F8C] transition">
              Security &amp; Governance
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/app/dashboard" className="dw-btn-primary">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-[#142D42] hover:text-[#087F8C] px-3 py-2 transition"
                >
                  Sign In
                </Link>
                <Link to="/login" className="dw-btn-primary">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#087F8C]/20 bg-[#DDF4EC]/60 px-3.5 py-1.5 text-xs font-semibold text-[#142D42]">
                <Stethoscope className="h-3.5 w-3.5 text-[#087F8C]" />
                Post-Operative Clinical Monitoring &amp; Decision-Support
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#142D42] sm:text-4xl lg:text-[44px] lg:leading-[1.15]">
                Smarter Monitoring. Better Skin Graft Recovery.
              </h1>

              <p className="text-base leading-relaxed text-slate-600 sm:text-lg max-w-xl">
                DERMAWATCH empowers surgical teams, reconstructive clinicians, and wound care nurses
                to monitor post-operative skin graft recovery through organized longitudinal records,
                side-by-side visit image comparisons, and structured clinical workflows.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link to={user ? "/app/dashboard" : "/login"} className="dw-btn-primary px-6 py-3 text-base">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a href="#features" className="dw-btn-secondary px-6 py-3 text-base">
                  Explore Platform
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-lg">
                <div>
                  <div className="text-sm font-bold text-[#142D42]">Role-Based</div>
                  <div className="text-xs text-slate-500">Admin, Clinician &amp; Staff</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#142D42]">Chronological</div>
                  <div className="text-xs text-slate-500">Visit-to-visit comparisons</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#142D42]">Clinician-Led</div>
                  <div className="text-xs text-slate-500">Decision-support only</div>
                </div>
              </div>
            </motion.div>

            {/* Modern Clinical Workstation Visual */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <div className="rounded-2xl border border-slate-200 bg-[#F6F9FA] p-4 sm:p-5 shadow-elevated">
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  {/* Mockup Top Bar */}
                  <div className="flex items-center justify-between border-b border-slate-100 bg-[#142D42] px-4 py-3 text-white">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <Activity className="h-4 w-4 text-[#DDF4EC]" />
                      Clinical Monitoring Preview — Case DW-2026-0101
                    </div>
                    <span className="rounded-full bg-[#087F8C] px-2.5 py-0.5 text-[11px] font-medium">
                      Monitoring Active
                    </span>
                  </div>

                  {/* Mockup Content */}
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-lg border border-slate-100 bg-[#F6F9FA] p-3">
                        <div className="text-[11px] font-medium text-slate-500">Graft Site</div>
                        <div className="mt-1 text-xs font-bold text-[#142D42]">Left Volar Forearm</div>
                      </div>
                      <div className="rounded-lg border border-slate-100 bg-[#F6F9FA] p-3">
                        <div className="text-[11px] font-medium text-slate-500">Procedure</div>
                        <div className="mt-1 text-xs font-bold text-[#142D42]">STSG (1.5:1 Mesh)</div>
                      </div>
                      <div className="rounded-lg border border-emerald-100 bg-[#DDF4EC]/60 p-3">
                        <div className="text-[11px] font-medium text-emerald-800">Next Follow-Up</div>
                        <div className="mt-1 text-xs font-bold text-emerald-900">Day 14 Scheduled</div>
                      </div>
                    </div>

                    {/* Side-by-Side Schematic Comparison Preview */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-[#F6F9FA] p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-2">
                          <span>Day 3 Post-Op</span>
                          <span className="text-[#087F8C]">Baseline</span>
                        </div>
                        <svg viewBox="0 0 220 115" className="w-full rounded-lg bg-white border border-slate-200">
                          <rect x="0" y="0" width="220" height="115" fill="#F8FAFC" />
                          <ellipse cx="110" cy="58" rx="68" ry="38" fill="#FBE8E7" stroke="#C36E68" strokeWidth="1.5" />
                          <ellipse cx="110" cy="58" rx="44" ry="24" fill="#EFC5C5" stroke="#A84E4E" strokeWidth="1.8" />
                          <line x1="20" y1="98" x2="72" y2="98" stroke="#142D42" strokeWidth="2" />
                          <text x="20" y="93" fontSize="8" fill="#475569">20 mm scale</text>
                        </svg>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-[#F6F9FA] p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-2">
                          <span>Day 14 Follow-Up</span>
                          <span className="text-emerald-700">Maturing</span>
                        </div>
                        <svg viewBox="0 0 220 115" className="w-full rounded-lg bg-white border border-slate-200">
                          <rect x="0" y="0" width="220" height="115" fill="#F8FAFC" />
                          <ellipse cx="110" cy="58" rx="68" ry="38" fill="#E6F4F5" stroke="#087F8C" strokeWidth="1.5" />
                          <ellipse cx="110" cy="58" rx="44" ry="24" fill="#CDEAE1" stroke="#0F766E" strokeWidth="1.8" />
                          <line x1="20" y1="98" x2="72" y2="98" stroke="#142D42" strokeWidth="2" />
                          <text x="20" y="93" fontSize="8" fill="#475569">20 mm scale</text>
                        </svg>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F6F9FA] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2 text-slate-700 font-medium">
                        <CheckCircle2 className="h-4 w-4 text-[#087F8C]" />
                        Clinician Observation: Uniform pink bed, minimal exudate, pain 2/10
                      </div>
                      <span className="text-[11px] text-slate-400">Demo Schematic</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-wider text-[#087F8C]">
            Platform Capabilities
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#142D42] sm:text-3xl">
            Purpose-built for post-operative skin graft care teams
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600">
            Every workflow connects patients, graft procedures, standardized visit imagery, structured bedside assessments, and follow-up accountability.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="dw-card p-6 hover:border-[#087F8C]/40 transition"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4F5] text-[#087F8C]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#142D42]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works & Monitoring Workflow */}
      <section id="how-it-works" className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-xs font-bold uppercase tracking-wider text-[#087F8C]">
              Clinical Workflow
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#142D42] sm:text-3xl">
              How DERMAWATCH fits into surgical follow-up
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item, idx) => (
              <div key={item.step} className="relative rounded-xl border border-slate-200 bg-[#F6F9FA] p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#142D42] text-xs font-bold text-white">
                    {item.step}
                  </span>
                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <ArrowRight className="hidden lg:block h-4 w-4 text-slate-400" />
                  )}
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#142D42]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits for Healthcare Professionals */}
      <section id="benefits" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#087F8C]">
              Designed With Care Teams In Mind
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#142D42] sm:text-3xl">
              Clear continuity across surgeons, nurses, and outpatient clinics
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              Post-operative graft monitoring frequently spans inpatient surgical rounds and multiple outpatient dressing clinics. DERMAWATCH keeps visual history, clinical notes, and review flags synchronized.
            </p>
            <ul className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#087F8C]" />
                <span>Consistent documentation of graft adherence, exudate, color, and patient pain levels</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#087F8C]" />
                <span>Immediate visibility into cases marked &ldquo;Review Required&rdquo; or overdue follow-ups</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#087F8C]" />
                <span>One-click PDF clinical progress reports ready for multidisciplinary case review</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="dw-card p-5">
              <BellRing className="h-6 w-6 text-[#087F8C]" />
              <h3 className="mt-3 text-sm font-semibold text-[#142D42]">Proactive Alerts</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Real event-driven notifications for overdue appointments and clinician-flagged observations.
              </p>
            </div>
            <div className="dw-card p-5">
              <Images className="h-6 w-6 text-[#087F8C]" />
              <h3 className="mt-3 text-sm font-semibold text-[#142D42]">Side-by-Side Zoom</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Inspect baseline versus follow-up imagery with date stamps and persistent annotation notes.
              </p>
            </div>
            <div className="dw-card p-5">
              <Users className="h-6 w-6 text-[#087F8C]" />
              <h3 className="mt-3 text-sm font-semibold text-[#142D42]">Role Accountability</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Distinct permissions for Administrators, Clinicians, and Monitoring Staff with audit logs.
              </p>
            </div>
            <div className="dw-card p-5">
              <Stethoscope className="h-6 w-6 text-[#087F8C]" />
              <h3 className="mt-3 text-sm font-semibold text-[#142D42]">Honest AI Boundaries</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Explicitly separates clinician-verified findings from informational preliminary prompts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security & Privacy Section */}
      <section id="security" className="border-t border-slate-200/80 bg-[#142D42] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#DDF4EC]">
                <Lock className="h-3.5 w-3.5" />
                Security, Privacy &amp; Clinical Governance
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Engineered with access controls, audit logging, and honest boundaries
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                DERMAWATCH implements bcrypt password hashing, JWT session tokens, role-based authorization, server-side file type &amp; size verification, protected media streaming, and immutable audit trails.
              </p>
            </div>
            <div className="lg:col-span-5 rounded-xl border border-white/15 bg-white/5 p-5 text-xs leading-relaxed text-slate-200 space-y-2.5">
              <div className="flex items-center gap-2 font-semibold text-[#DDF4EC]">
                <ShieldCheck className="h-4 w-4" />
                Clinical &amp; Regulatory Notice
              </div>
              <p>
                This environment uses synthetic demonstration patient records and schematic diagrams. DERMAWATCH is a clinical monitoring and decision-support tool, not an autonomous diagnostic device.
              </p>
              <p className="text-slate-300">
                Production hospital deployment requires formal clinical validation, security assessment, patient consent workflows, and applicable regulatory review.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex flex-col sm:flex-row max-w-7xl items-start sm:items-center justify-between gap-4 px-4 py-8 sm:px-6 lg:px-8">
          <BrandLogo />
          <p className="text-xs text-slate-500 max-w-xl">
            DERMAWATCH Smart Skin Graft Monitoring Platform — Clinical monitoring and decision-support software. AI-assisted observations are informational only and must not replace professional medical judgment.
          </p>
          <div className="flex items-center gap-4 text-xs font-semibold text-[#087F8C]">
            <Link to="/login" className="hover:underline">Sign In</Link>
            <Link to="/register" className="hover:underline">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
