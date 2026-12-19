import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileText,
  Landmark,
  Loader2,
  MapPin,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Volume2,
  Search,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { useI18n } from '../lib/i18n.tsx';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';

export type GuideTargetAction =
  | 'find_job'
  | 'upload_doc'
  | 'location_map'
  | 'kyc'
  | 'bank_details'
  | 'job_confirm'
  | 'job_complete'
  | 'upi_payment'
  | 'received_pod'
  | 'rate_review';

interface AiEndToEndGuideProps {
  role: UserRole;
  workspace: WorkspaceBootstrap;
  onNavigateAction: (action: GuideTargetAction) => void;
}

interface AiGuideResponse {
  headline: string;
  steps: string[];
  tip: string;
  recommendedStep: string;
}

interface JourneyStepDef {
  key: GuideTargetAction;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  done: boolean;
  cta: string;
}

export const AiEndToEndGuide: React.FC<AiEndToEndGuideProps> = ({
  role,
  workspace,
  onNavigateAction,
}) => {
  const { lang, speakText } = useI18n();
  const [question, setQuestion] = useState('');
  const [activeStep, setActiveStep] = useState<GuideTargetAction>('find_job');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AiGuideResponse | null>(null);

  const docs = workspace.deliveryDocuments ?? [];
  const hasTransitDc = docs.some((d) => d.docType === 'transit_dc' || d.docType === 'weighment_slip');
  const hasReceivedCopy = docs.some((d) => d.docType === 'received_copy');
  const hasAnyApp = workspace.myApplications.length > 0;
  const myWorkerId = workspace.myWorkerProfile?.id ?? null;
  const allAssignments = workspace.shifts.flatMap((s) => s.assignments);
  const hasConfirmedShift = allAssignments.some(
    (a) =>
      (role === 'worker' ? myWorkerId && a.workerId === myWorkerId : true) &&
      ['accepted', 'en_route', 'arrived_geofence', 'checked_in', 'verified_completed'].includes(
        a.status
      )
  );
  const hasCompletedShift = allAssignments.some(
    (a) =>
      (role === 'worker' ? myWorkerId && a.workerId === myWorkerId : true) &&
      a.status === 'verified_completed'
  );
  const hasSiteCoords =
    workspace.worksites.length > 0 || workspace.jobListings.some((j) => Boolean(j.lat && j.lng));
  const kycDone = Boolean(workspace.ekyc?.aadhaarVerified && workspace.ekyc?.panVerified);
  const bankDone = Boolean(workspace.ekyc?.bankVerified);
  const upiDone = Boolean(workspace.ekyc?.upiVerified || workspace.myWorkerProfile?.upiId);
  const reviewDone = (workspace.workReviews ?? []).some((r) => r.reviewerUid === workspace.user.uid);

  const steps: JourneyStepDef[] = useMemo(
    () => [
      {
        key: 'find_job',
        label: role === 'worker' ? '1. Find Job (5 km / India)' : '1. Post Shift / Find Crew',
        shortDesc:
          role === 'worker'
            ? 'Voice or search daily-wage, promoter & micro-slots nearby'
            : 'Use 60s Shift Creator or browse verified workers',
        icon: Search,
        done: role === 'worker' ? workspace.jobListings.length > 0 && hasAnyApp : workspace.myEmployerJobs.length > 0,
        cta: role === 'worker' ? 'Find Jobs' : 'Post Shift',
      },
      {
        key: 'upload_doc',
        label: '2. Upload Docs (AI OCR)',
        shortDesc: 'Transit DC, Weighment Slip & ID scans auto-filled by AI',
        icon: FileText,
        done: hasTransitDc,
        cta: 'Upload Docs',
      },
      {
        key: 'location_map',
        label: '3. Location & Map Direction',
        shortDesc: 'Pin worksite, 50m–150m geofence & turn-by-turn route',
        icon: MapPin,
        done: hasSiteCoords,
        cta: 'Open Maps',
      },
      {
        key: 'kyc',
        label: '4. KYC Update Completion',
        shortDesc: 'Aadhaar 18+, PAN (0% TDS ≤ ₹5L), Face Match & e-Shram UAN',
        icon: ShieldCheck,
        done: kycDone,
        cta: kycDone ? 'View KYC' : 'Complete KYC',
      },
      {
        key: 'bank_details',
        label: '5. Bank Details Upload',
        shortDesc: 'IFSC lookup, account number & Aadhaar name match',
        icon: Building2,
        done: bankDone,
        cta: bankDone ? 'View Bank' : 'Add Bank',
      },
      {
        key: 'job_confirm',
        label: '6. Job Confirmation',
        shortDesc: 'Accept shift, lock slot & get 4-digit OTP handshake',
        icon: ClipboardCheck,
        done: hasConfirmedShift,
        cta: 'Confirm Job',
      },
      {
        key: 'job_complete',
        label: '7. Job Completion',
        shortDesc: 'Dual GPS + selfie + OTP check-in to mark shift completed',
        icon: CheckCircle2,
        done: hasCompletedShift,
        cta: 'Complete Shift',
      },
      {
        key: 'upi_payment',
        label: '8. Add UPI Payment',
        shortDesc: role === 'worker' ? 'Link UPI ID for same-day payout' : 'Pre-fund UPI PA escrow',
        icon: Smartphone,
        done: upiDone,
        cta: upiDone ? 'View UPI' : 'Add UPI',
      },
      {
        key: 'received_pod',
        label: '9. Received / POD & Payout',
        shortDesc: 'Upload signed Received Copy, Daily Payslip & settlement proof',
        icon: Landmark,
        done: hasReceivedCopy || hasCompletedShift,
        cta: 'Open Received',
      },
      {
        key: 'rate_review',
        label: '10. Star Rating & Review',
        shortDesc: 'Verified 1–5★ feedback for completed shifts (+reward pts)',
        icon: Star,
        done: reviewDone,
        cta: 'Rate Shift',
      },
    ],
    [
      role,
      workspace.jobListings.length,
      workspace.myEmployerJobs.length,
      hasAnyApp,
      hasTransitDc,
      hasSiteCoords,
      kycDone,
      bankDone,
      hasConfirmedShift,
      hasCompletedShift,
      upiDone,
      hasReceivedCopy,
      reviewDone,
    ]
  );

  const completedCount = steps.filter((s) => s.done).length;
  const pctDone = Math.round((completedCount / steps.length) * 100);
  const progressSummary = steps
    .map((s) => `${s.label}: ${s.done ? 'DONE' : 'PENDING'}`)
    .join('\n');

  const askAi = async (stepKey: GuideTargetAction, customPrompt?: string) => {
    setActiveStep(stepKey);
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<AiGuideResponse>('/api/ai/journey-assist', {
        method: 'POST',
        body: {
          role,
          stepKey,
          question: customPrompt ?? question.trim(),
          progressSummary,
          language: lang,
        },
      });
      setResponse(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'AI guide is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Progress Header & Quick Ask Box */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI End-to-End Concierge · {role === 'employer' ? 'Employer' : 'Employee'}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Guided 10-Step Workflow: Find Job → Docs → Map → KYC → Bank → UPI → Received → Rating
            </h3>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono tabular-nums text-lg font-extrabold text-emerald-700">
              {completedCount} / {steps.length} done ({pctDone}%)
            </div>
            <div className="w-40 h-2 bg-slate-100 rounded-full overflow-hidden mt-1 ml-auto">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-emerald-600 rounded-full transition-all"
                style={{ width: `${pctDone}%` }}
              />
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askAi(activeStep, question.trim() || `Explain my next best step right now.`);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask AI anything: e.g. How to add UPI, get map directions, upload weighment slip, or complete KYC…"
            className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-emerald-600 hover:opacity-95 disabled:opacity-60 rounded-xl cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{loading ? 'Thinking…' : 'Ask AI Guide'}</span>
          </button>
        </form>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        {response && (
          <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50/70 to-emerald-50/70 border border-indigo-200 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="font-bold text-sm text-slate-900">{response.headline}</div>
              <button
                type="button"
                onClick={() =>
                  speakText(`${response.headline}. ${response.steps.join(' ')}. ${response.tip}`)
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 bg-white border border-indigo-200 rounded-lg cursor-pointer shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Listen</span>
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-slate-800 leading-relaxed">
              {response.steps.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ol>
            <div className="text-[11px] text-emerald-900 bg-white/80 border border-emerald-200 rounded-lg px-3 py-1.5">
              <strong>Tip:</strong> {response.tip}
            </div>
          </div>
        )}
      </div>

      {/* Interactive 10-Step Checklist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.key}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                step.done
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-white border-slate-200 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    step.done ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 truncate">{step.label}</div>
                    {step.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{step.shortDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => void askAi(step.key, `Guide me step-by-step to complete: ${step.label}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Ask AI How</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAction(step.key)}
                  className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <span>{step.cta}</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
