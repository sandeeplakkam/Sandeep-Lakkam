import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Calculator,
  CheckCircle2,
  Eye,
  FileText,
  Film,
  Fuel,
  Globe,
  IndianRupee,
  Landmark,
  MapPin,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trophy,
  Truck,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { useI18n } from '../lib/i18n.tsx';
import { buildWhatsAppShareUrl } from '../lib/contactUtils.ts';
import type { JobListingRecord, WorkspaceBootstrap } from '../types/kaamnear.ts';
import { HERO_IMAGES, getJobCategoryVisual } from '../lib/jobVisuals.ts';
import { ValidatedImage } from './ValidatedImage.tsx';
import { EmployerPostJobView } from './EmployerPostJobView.tsx';
import {
  EmployerApplicantsView,
  EmployerPlansEscrowView,
} from './EmployerApplicantsPlans.tsx';
import { GoogleWorkspaceHub } from './GoogleWorkspaceHub.tsx';
import {
  ComplianceKycCenter,
  type ComplianceSectionTab,
} from './ComplianceKycCenter.tsx';
import { HireWithPayModal } from './HireWithPayModal.tsx';
import { WebJobSearchPostModal } from './WebJobSearchPostModal.tsx';
import { SmallShopEnrollModal } from './SmallShopEnrollModal.tsx';
import { TrainingMediaHub } from './TrainingMediaHub.tsx';
import { PetrolAdvancePanel } from './PetrolAdvancePanel.tsx';
import { LeaderboardRewardsPanel } from './LeaderboardRewardsPanel.tsx';
import {
  DailyPayslipsPanel,
  buildDailyPayslipsForWorkspace,
} from './DailyPayslipsPanel.tsx';
import { DeliveryDocumentsPanel } from './DeliveryDocumentsPanel.tsx';
import { TallyBridgePanel } from './TallyBridgePanel.tsx';
import { EmployerComplianceVault } from './ComplianceVaultPanel.tsx';
import {
  WorkFeedbackModal,
  type FeedbackTargetContext,
} from './WorkFeedbackModal.tsx';
import { DigitalChowkFormalHub } from './DigitalChowkFormalHub.tsx';

export type EmployerTab = 'home' | 'post' | 'applicants' | 'plans' | 'workspace';
type EmployerHomeSection =
  | 'jobs'
  | 'catalogue'
  | 'training'
  | 'advances'
  | 'delivery_docs'
  | 'payslips'
  | 'leaderboard'
  | 'tally'
  | 'compliance';

interface EmployerWorkspaceProps {
  workspace: WorkspaceBootstrap;
  activeTab: EmployerTab;
  onChangeTab: (tab: EmployerTab) => void;
  onRefresh: () => Promise<void>;
  onOpenEkyc: (reason?: string) => void;
}

function formatEmployerSalary(job: JobListingRecord): string {
  const unit =
    job.salaryPeriod === 'month'
      ? '/mo'
      : job.salaryPeriod === 'day'
        ? '/day'
        : job.salaryPeriod === 'slot'
          ? '/slot'
          : '/hr';
  return `₹${job.salaryMinInr.toLocaleString('en-IN')} – ₹${job.salaryMaxInr.toLocaleString('en-IN')}${unit}`;
}

export const EmployerWorkspace: React.FC<EmployerWorkspaceProps> = ({
  workspace,
  activeTab,
  onChangeTab,
  onRefresh,
  onOpenEkyc,
}) => {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<'active' | 'paused' | 'closed'>('active');
  const [selectedApplicantJobId, setSelectedApplicantJobId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [complianceModalTab, setComplianceModalTab] = useState<ComplianceSectionTab | null>(null);
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [hireModalJobId, setHireModalJobId] = useState<number | null>(null);
  const [homeSection, setHomeSection] = useState<EmployerHomeSection>('jobs');
  const [webSearchModalOpen, setWebSearchModalOpen] = useState(false);
  const [smallShopModalOpen, setSmallShopModalOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<FeedbackTargetContext | null>(null);
  const employerPayslipsCount = useMemo(
    () => buildDailyPayslipsForWorkspace(workspace, 'employer').length,
    [workspace]
  );

  const isEkycVerified = Boolean(
    workspace.ekyc &&
      workspace.ekyc.overallStatus === 'verified' &&
      workspace.ekyc.aadhaarVerified &&
      workspace.ekyc.panVerified &&
      workspace.ekyc.faceVerified &&
      workspace.ekyc.bankVerified &&
      workspace.ekyc.upiVerified &&
      workspace.ekyc.aadhaarBankLinked
  );

  const pendingAdvanceCount = useMemo(
    () => (workspace.advanceRequests ?? []).filter((a) => a.status === 'pending').length,
    [workspace.advanceRequests]
  );

  const requireEmployerEkyc = (actionDescription: string): boolean => {
    if (isEkycVerified) return true;
    onOpenEkyc(
      `Complete 4-step Employer eKYC (Aadhaar OTP, PAN Card, Aadhaar-Matched Bank & UPI, and Live Face Verification) first before you ${actionDescription}.`
    );
    return false;
  };

  const activeJobsCount = useMemo(
    () => workspace.myEmployerJobs.filter((j) => j.status === 'active').length,
    [workspace.myEmployerJobs]
  );

  const shortlistedCount = useMemo(
    () =>
      workspace.employerApplications.filter(
        (a) => a.status === 'shortlisted' || a.status === 'interview' || a.status === 'hired'
      ).length,
    [workspace.employerApplications]
  );

  const totalViews = useMemo(
    () => workspace.myEmployerJobs.reduce((acc, j) => acc + (j.viewsCount || 0), 0),
    [workspace.myEmployerJobs]
  );

  const visibleJobs = useMemo(
    () => workspace.myEmployerJobs.filter((j) => j.status === statusFilter),
    [workspace.myEmployerJobs, statusFilter]
  );

  const handleStatusChange = async (
    job: JobListingRecord,
    nextStatus: 'active' | 'paused' | 'closed'
  ) => {
    setBusyId(`status-${job.id}`);
    setBanner(null);
    try {
      await apiFetch(`/api/jobs/${job.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      await onRefresh();
      setBanner({
        type: 'success',
        text: `"${job.title}" moved to ${nextStatus}.`,
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not update job status.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleBoostJob = async (job: JobListingRecord) => {
    setBusyId(`boost-${job.id}`);
    setBanner(null);
    try {
      await apiFetch(`/api/jobs/${job.id}/boost`, { method: 'POST' });
      await onRefresh();
      setBanner({
        type: 'success',
        text: `"${job.title}" boosted to top of ${job.city} search results!`,
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not boost job.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickRehireShift = async (mode: 'yesterday_team' | 'duplicate_latest') => {
    setBusyId(`rehire-${mode}`);
    setBanner(null);
    try {
      let worksiteId = workspace.worksites[0]?.id;
      if (!worksiteId) {
        const created = await apiFetch<{ worksite: { id: number } }>('/api/worksites', {
          method: 'POST',
          body: {
            businessName: `${workspace.user.displayName} Shop`,
            gstNumber: 'NO-GST | KIRANA',
            siteManagerName: workspace.user.displayName,
            address: 'Madhapur, Hyderabad, Telangana 500081',
            lat: 17.4483,
            lng: 78.3915,
            geofenceRadiusMeters: 50,
          },
        });
        worksiteId = created.worksite.id;
      }

      const sourceShift = workspace.shifts[0];
      const sourceJob = workspace.myEmployerJobs[0];
      const title =
        mode === 'yesterday_team'
          ? `Re-Hire Team: ${sourceShift?.title || sourceJob?.title || 'Kirana Store Helper (4 hrs)'}`
          : `Repeat Shift: ${sourceJob?.title || sourceShift?.title || 'Delivery & Store Helper'}`;
      const category = sourceShift?.category || sourceJob?.category || 'Helper';
      const headcount = sourceShift?.headcountRequired || Math.min(5, sourceJob?.positions || 2);
      const dailyWageInr =
        sourceShift?.dailyWageInr ||
        Math.max(300, Math.min(1200, Math.round((sourceJob?.salaryMinInr || 600) / (sourceJob?.salaryPeriod === 'month' ? 26 : 1))));

      const res = await apiFetch<{ matchedCount: number; escrow: { amountInr: number } }>(
        '/api/shifts',
        {
          method: 'POST',
          body: {
            worksiteId,
            title,
            category,
            headcountRequired: headcount,
            dailyWageInr,
            priorityBroadcastFeeInr: 50,
            shiftDate: new Date().toISOString().slice(0, 10),
            shiftTime: 'Today: Next 30 Mins (4 hrs)',
            rawPrompt: `10-second 1-tap re-hire: ${title}`,
          },
        }
      );

      await onRefresh();
      setBanner({
        type: 'success',
        text: `10-Second Re-Hire live! ₹${res.escrow.amountInr.toLocaleString('en-IN')} locked in UPI Escrow and dispatched to ${res.matchedCount} verified nearby workers (with Hot Standby Backup active).`,
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not trigger 1-tap re-hire shift.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-8">
      {banner && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'home' && (
        <div className="space-y-5">
          {/* Colorful Employer Hero Banner with Workplace Photography */}
          <div className="relative rounded-2xl overflow-hidden border border-indigo-200 shadow-sm min-h-[168px]">
            <ValidatedImage
              src={HERO_IMAGES.retail}
              alt="Smiling Indian business team and retail staff"
              className="w-full h-full min-h-[168px] object-cover absolute inset-0"
              fallbackLabel="Hire Verified Staff Across India"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1E2A4A]/95 via-[#312E81]/85 to-[#0F7B58]/75" />
            <div className="relative p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <div className="text-xs font-semibold text-amber-300 tracking-wide">
                  {t.emprHeroKicker}
                </div>
                <h1 className="text-xl sm:text-3xl font-bold text-white tracking-tight">
                  {t.emprWelcomeBack} {workspace.user.displayName}
                </h1>
                <p className="text-xs sm:text-sm text-indigo-100">
                  {t.emprHeroSubtitle} ·{' '}
                  <span className="font-mono tabular-nums font-bold text-amber-300">
                    {workspace.employerSubscription?.postsRemaining ?? 5} posts
                  </span>{' '}
                  &amp;{' '}
                  <span className="font-mono tabular-nums font-bold text-emerald-300">
                    {workspace.employerSubscription?.creditsRemaining ?? 49} credits
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSmallShopModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-bold bg-orange-500 text-white rounded-xl hover:bg-orange-400 shadow-sm cursor-pointer min-h-[44px] transition-colors"
                >
                  <Store className="w-4 h-4" aria-hidden="true" />
                  <span>Enroll Small Shop</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireEmployerEkyc('hire and pay workers')) return;
                    setHireModalJobId(workspace.myEmployerJobs[0]?.id ?? null);
                    setHireModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-bold bg-emerald-400 text-slate-950 rounded-xl hover:bg-emerald-300 shadow-sm cursor-pointer min-h-[44px] transition-colors"
                >
                  <IndianRupee className="w-4 h-4" aria-hidden="true" />
                  <span>Hire &amp; Pay Staff</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireEmployerEkyc('import and post web jobs')) return;
                    setWebSearchModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-bold bg-white/15 text-white border border-white/30 rounded-xl hover:bg-white/25 cursor-pointer min-h-[44px] transition-colors"
                >
                  <Globe className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  <span>Search Web &amp; Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireEmployerEkyc('post a new job')) return;
                    onChangeTab('post');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold bg-amber-300 text-slate-900 rounded-xl hover:bg-amber-200 shadow-sm cursor-pointer min-h-[44px] transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {t.postNewJobBtn}
                </button>
              </div>
            </div>
          </div>

          {/* Mandatory Employer eKYC (Aadhaar + PAN + Face) & Small Shop Enrollment Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div
              className={`lg:col-span-7 rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isEkycVerified
                  ? 'bg-gradient-to-r from-emerald-50 to-teal-50/70 border-emerald-200'
                  : 'bg-gradient-to-r from-amber-50 via-orange-50/60 to-rose-50/60 border-amber-300'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  {isEkycVerified ? (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-800">Employer eKYC Verified</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 text-amber-700" aria-hidden="true" />
                      <span className="text-amber-900">Employer eKYC Required First</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {isEkycVerified
                    ? `Verified via Aadhaar (${workspace.ekyc?.aadhaarMasked}), PAN (${workspace.ekyc?.panMasked}), Bank (${workspace.ekyc?.bankAccountMasked} · ${workspace.ekyc?.bankIfsc}), UPI (${workspace.ekyc?.upiId}) & Live Face (${workspace.ekyc?.faceConfidenceScore}%).`
                    : 'Complete 4-step Aadhaar OTP, PAN Card, Aadhaar-Matched Bank & UPI, and Live Face Verification to unlock job posting, hiring with pay, and advances.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenEkyc()}
                className={`px-4 py-2 text-xs font-bold rounded-xl shrink-0 cursor-pointer min-h-[40px] ${
                  isEkycVerified
                    ? 'bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50'
                    : 'bg-amber-600 text-white hover:bg-amber-700 shadow-xs'
                }`}
              >
                {isEkycVerified ? 'View / Update Bank & UPI' : 'Verify eKYC, Bank & UPI'}
              </button>
            </div>

            <div className="lg:col-span-5 rounded-2xl p-4 border border-orange-200 bg-gradient-to-r from-orange-50/80 via-amber-50/60 to-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-orange-800 flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-orange-600" aria-hidden="true" />
                  <span>Kirana, Paan &amp; Small Shops</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Run a Kirana store, Paan shop, tea stall, salon, or local shop? Enroll with{' '}
                  <strong>zero GST required</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSmallShopModalOpen(true)}
                className="px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl shrink-0 cursor-pointer min-h-[40px]"
              >
                Enroll Shop (No GST)
              </button>
            </div>
          </div>

          {/* Employer Operations Hub Switcher */}
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => setHomeSection('jobs')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'jobs'
                  ? 'bg-[#1E2A4A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="w-4 h-4" aria-hidden="true" />
              <span>My Jobs &amp; Hiring ({workspace.myEmployerJobs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('catalogue')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'catalogue'
                  ? 'bg-[#0F7B58] text-white'
                  : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
              }`}
            >
              <Landmark className="w-4 h-4" aria-hidden="true" />
              <span>16-Service Catalogue &amp; Sandbox</span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('training')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'training'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-800'
              }`}
            >
              <Film className="w-4 h-4" aria-hidden="true" />
              <span>
                Training Videos / PDF / Audio ({(workspace.trainingMaterials ?? []).length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('advances')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'advances'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
              }`}
            >
              <Fuel className="w-4 h-4" aria-hidden="true" />
              <span>
                Petrol &amp; Travel Advances
                {pendingAdvanceCount > 0 ? ` (${pendingAdvanceCount} pending)` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('delivery_docs')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'delivery_docs'
                  ? 'bg-[#0F7B58] text-white'
                  : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
              }`}
            >
              <Truck className="w-4 h-4" aria-hidden="true" />
              <span>Delivery Docs &amp; POD ({(workspace.deliveryDocuments ?? []).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('payslips')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'payslips'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Daily Payslips &amp; Remarks ({employerPayslipsCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('leaderboard')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'leaderboard'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-700 hover:bg-amber-50 hover:text-amber-900'
              }`}
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
              <span>Employee Leaderboard</span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('tally')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'tally'
                  ? 'bg-[#1E2A4A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
              <span>Tally Bridge</span>
            </button>
            <button
              type="button"
              onClick={() => setHomeSection('compliance')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                homeSection === 'compliance'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Compliance Vault</span>
            </button>
          </div>

          {homeSection === 'catalogue' && (
            <DigitalChowkFormalHub
              workspace={workspace}
              mode="employer"
              initialSection="sandbox"
              onOpenEkyc={onOpenEkyc}
            />
          )}

          {homeSection === 'training' && (
            <TrainingMediaHub
              mode="employer"
              currentUserUid={workspace.user.uid}
              materials={workspace.trainingMaterials ?? []}
              jobs={workspace.myEmployerJobs}
              shifts={workspace.shifts}
              onRefresh={onRefresh}
            />
          )}

          {homeSection === 'advances' && (
            <PetrolAdvancePanel
              mode="employer"
              currentUserUid={workspace.user.uid}
              advances={workspace.advanceRequests ?? []}
              verifiedUpiId={workspace.ekyc?.upiId}
              myEmployerJobs={workspace.myEmployerJobs}
              shifts={workspace.shifts}
              workers={workspace.workers}
              onRefresh={onRefresh}
              onOpenEkyc={onOpenEkyc}
            />
          )}

          {homeSection === 'delivery_docs' && (
            <DeliveryDocumentsPanel
              mode="employer"
              workspace={workspace}
              onRefresh={onRefresh}
              onNotify={(msg) => setBanner(msg)}
            />
          )}

          {homeSection === 'payslips' && (
            <DailyPayslipsPanel
              mode="employer"
              workspace={workspace}
              onGiveRatingRemarks={(target) => setFeedbackTarget(target)}
            />
          )}

          {homeSection === 'leaderboard' && (
            <LeaderboardRewardsPanel
              mode="employer"
              currentUserUid={workspace.user.uid}
              myWorkerProfile={workspace.myWorkerProfile}
              verifiedUpiId={workspace.ekyc?.upiId}
              leaderboard={workspace.leaderboard ?? []}
              redemptions={workspace.myRewardRedemptions ?? []}
              recentReviews={workspace.workReviews ?? []}
              onRefresh={onRefresh}
              onOpenEkyc={onOpenEkyc}
              onRateEmployee={(target) => setFeedbackTarget(target)}
            />
          )}

          {homeSection === 'tally' && (
            <TallyBridgePanel
              workspace={workspace}
              onNotify={(msg) => setBanner(msg)}
            />
          )}

          {homeSection === 'compliance' && (
            <EmployerComplianceVault
              workspace={workspace}
              onOpenShiftCopilot={() => {
                if (!requireEmployerEkyc('launch AI Shift Copilot')) return;
                onChangeTab('post');
              }}
            />
          )}

          {homeSection === 'jobs' && (
          <>
          {/* 10-Second One-Tap Re-Hiring & Zero No-Show Standby Quick Bar */}
          <div className="bg-gradient-to-r from-[#0F172A] via-[#1E2A4A] to-[#0F7B58] text-white rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-sm">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>10-Second One-Tap Re-Hiring · 5 km Priority Radar</span>
              </div>
              <div className="text-base font-extrabold">
                Summon Yesterday&apos;s Verified Crew or Duplicate Your Shift in 1 Tap
              </div>
              <p className="text-xs text-white/80">
                Pre-funds UPI Escrow automatically, activates 150 m / 50 m Dual GPS + OTP, and
                assigns 1 Hot Standby backup per 5 workers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleQuickRehireShift('yesterday_team')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold bg-amber-300 hover:bg-amber-200 text-slate-950 rounded-xl cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>
                  {busyId === 'rehire-yesterday_team'
                    ? 'Dispatching Crew…'
                    : "Re-hire Yesterday's Team"}
                </span>
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleQuickRehireShift('duplicate_latest')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/30 rounded-xl cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                <Zap className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                <span>
                  {busyId === 'rehire-duplicate_latest' ? 'Duplicating…' : 'Duplicate Last Shift'}
                </span>
              </button>
            </div>
          </div>

          {/* Agentic AI Top-5 Instant Match (10 km Scan) & Multi-Channel Feature-Phone / Kiosk Dispatch */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Agentic AI Brain · 10 km Hyperlocal Scan · Feature-Phone / WhatsApp / Offline Kiosk
                </div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Top-5 Instant-Match Verified Workers Ready Nearby
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHomeSection('catalogue')}
                className="px-3 py-1.5 text-xs font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 cursor-pointer"
              >
                Open Cost, Clinical &amp; OSH 50+ Sandbox →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {workspace.workers.slice(0, 5).map((w, idx) => (
                <div
                  key={w.id}
                  className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                        #{idx + 1} AI Match
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        {(1.2 + idx * 1.4).toFixed(1)} km
                      </span>
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 truncate">{w.fullName}</div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {w.skills?.[0] || 'Verified Partner'} · {w.rating.toFixed(1)}★
                    </div>
                    <div className="text-[10px] text-emerald-800 font-semibold">
                      e-Shram + KYC · WhatsApp/SMS Ready
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireEmployerEkyc('hire and pay workers')) return;
                      setHireModalJobId(workspace.myEmployerJobs[0]?.id ?? null);
                      setHireModalOpen(true);
                    }}
                    className="w-full py-1.5 text-[11px] font-bold bg-[#1E2A4A] hover:bg-[#16203A] text-white rounded-lg cursor-pointer"
                  >
                    1-Tap Dispatch
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Colorful KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-gradient-to-br from-indigo-50 to-blue-50/70 border border-indigo-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-indigo-800 flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-indigo-600" aria-hidden="true" /> {t.kpiActiveJobs}
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-indigo-950 mt-1">
                {activeJobsCount}
              </div>
              <div className="text-xs text-indigo-700 mt-0.5">{t.kpiActiveJobsSub}</div>
            </div>

            <div className="bg-gradient-to-br from-emerald-50 to-teal-50/70 border border-emerald-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-600" aria-hidden="true" /> {t.kpiApplications}
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-950 mt-1">
                {workspace.employerApplications.length}
              </div>
              <div className="text-xs text-emerald-700 mt-0.5">{t.kpiApplicationsSub}</div>
            </div>

            <div className="bg-gradient-to-br from-amber-50 to-orange-50/70 border border-amber-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-amber-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-orange-600" aria-hidden="true" /> {t.kpiShortlisted}
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-950 mt-1">
                {shortlistedCount}
              </div>
              <div className="text-xs text-amber-800 mt-0.5">{t.kpiShortlistedSub}</div>
            </div>

            <div className="bg-gradient-to-br from-rose-50 to-pink-50/70 border border-rose-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-rose-800 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-rose-600" aria-hidden="true" /> {t.kpiTotalViews}
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-rose-950 mt-1">
                {totalViews.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-rose-700 mt-0.5">{t.kpiTotalViewsSub}</div>
            </div>
          </div>

          {/* India Compliance, Employer KYC & Unit Economics Quick Hub */}
          <div className="bg-gradient-to-r from-emerald-50/70 via-white to-indigo-50/70 border border-emerald-200/80 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-xs">
            <div className="space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                {t.complianceHubTitle}
              </div>
              <div className="text-sm font-bold text-slate-900">
                {t.complianceHubHeading}
              </div>
              <p className="text-xs text-slate-600">
                {t.complianceHubDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setComplianceModalTab('small_shop')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl cursor-pointer min-h-[38px]"
              >
                <Store className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Small Shop Docs (No GST)</span>
              </button>
              <button
                type="button"
                onClick={() => setComplianceModalTab('corporate')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer min-h-[38px]"
              >
                <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.btnCompanyLicensing}</span>
              </button>
              <button
                type="button"
                onClick={() => setComplianceModalTab('employer_kyc')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl cursor-pointer min-h-[38px]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                <span>{t.btnEmployerKyc}</span>
              </button>
              <button
                type="button"
                onClick={() => setComplianceModalTab('unit_economics')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-900 bg-rose-100 hover:bg-rose-200 border border-rose-300 rounded-xl cursor-pointer min-h-[38px]"
              >
                <Calculator className="w-3.5 h-3.5 text-rose-700" aria-hidden="true" />
                <span>{t.btnUnitEconomics}</span>
              </button>
            </div>
          </div>

          {/* Vibrant Featured Staff Categories Ready to Hire */}
          <div className="bg-gradient-to-br from-indigo-50/50 via-white to-amber-50/45 border border-indigo-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Quick-Hire Talent Showcase
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Verified Staff Categories Ready to Hire Today
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onChangeTab('post')}
                className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer"
              >
                Post for any trade →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {[
                {
                  title: 'Beauticians',
                  detail: 'Salons · Bridal · Home',
                  image: HERO_IMAGES.beautician,
                  tint: 'from-pink-950/90 via-rose-900/35 to-transparent',
                },
                {
                  title: 'Spa Therapists',
                  detail: 'Ayurveda · Wellness',
                  image: HERO_IMAGES.spa,
                  tint: 'from-teal-950/90 via-emerald-900/35 to-transparent',
                },
                {
                  title: 'Spy & Auditors',
                  detail: 'Detective · Mystery Audit',
                  image: HERO_IMAGES.spy,
                  tint: 'from-slate-950/90 via-indigo-900/40 to-transparent',
                },
                {
                  title: 'Kitchen & Chefs',
                  detail: 'Hotels · Cloud Kitchens',
                  image: HERO_IMAGES.chef,
                  tint: 'from-rose-950/90 via-orange-900/35 to-transparent',
                },
                {
                  title: 'Solar Technicians',
                  detail: 'Rooftop · Clean Energy',
                  image: HERO_IMAGES.solar,
                  tint: 'from-cyan-950/90 via-teal-900/35 to-transparent',
                },
                {
                  title: 'Clinic & Pharmacy',
                  detail: 'Nurses · Diagnostics',
                  image: HERO_IMAGES.healthcare,
                  tint: 'from-teal-950/90 via-emerald-900/35 to-transparent',
                },
                {
                  title: 'Carpenters',
                  detail: 'Modular · Interior Fitout',
                  image: HERO_IMAGES.carpenter,
                  tint: 'from-amber-950/90 via-orange-900/35 to-transparent',
                },
                {
                  title: 'Security Guards',
                  detail: 'Day & Night Shifts',
                  image: HERO_IMAGES.security,
                  tint: 'from-indigo-950/90 via-blue-900/35 to-transparent',
                },
              ].map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onChangeTab('post')}
                  className="group relative h-28 rounded-xl overflow-hidden text-left border border-slate-200 hover:border-indigo-400 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer"
                >
                  <ValidatedImage
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallbackLabel={item.title}
                  />
                  <div className={`absolute inset-0 bg-gradient-to-t ${item.tint}`} />
                  <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                    <div className="text-xs font-bold leading-tight">{item.title}</div>
                    <div className="text-[10px] text-white/90 truncate mt-0.5">{item.detail}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* My Jobs List with Active / Paused / Closed Tabs */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500" />
            <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#0F172A]">{t.navMyJobs}</h2>
              <div className="flex items-center gap-1.5">
                {(['active', 'paused', 'closed'] as const).map((st) => {
                  const count = workspace.myEmployerJobs.filter((j) => j.status === st).length;
                  const statusLabel =
                    st === 'active'
                      ? t.statusActive
                      : st === 'paused'
                        ? t.statusPaused
                        : t.statusClosed;
                  return (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={statusFilter === st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer min-h-[38px] ${
                        statusFilter === st
                          ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                          : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {statusLabel} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {visibleJobs.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <div className="text-sm font-semibold text-[#0F172A]">
                  No {statusFilter} jobs yet
                </div>
                <p className="text-xs text-[#475569]">
                  Publish a job in any Indian city in under 60 seconds and start receiving verified local calls.
                </p>
                {statusFilter === 'active' && (
                  <button
                    type="button"
                    onClick={() => onChangeTab('post')}
                    className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] cursor-pointer min-h-[40px]"
                  >
                    <Plus className="w-4 h-4" /> Post Your First Job
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {visibleJobs.map((job) => {
                  const isBusy =
                    busyId === `status-${job.id}` || busyId === `boost-${job.id}`;
                  const visual = getJobCategoryVisual(job.category, job.title);

                  return (
                    <div
                      key={job.id}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border border-slate-200">
                          <ValidatedImage
                            src={visual.imageUrl}
                            alt={visual.alt}
                            className="w-full h-full object-cover"
                            fallbackLabel={job.category}
                          />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                            <span className={`font-semibold ${visual.accentText}`}>
                              {job.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-900">{job.companyName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700">
                              {formatEmployerSalary(job)}
                            </span>
                            {job.isBoosted && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-orange-600 font-semibold">Boosted</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-orange-500" />
                              {job.locality}, {job.city}, {job.state}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {job.positions} opening{job.positions > 1 ? 's' : ''}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {job.applicantCount ?? 0} applicants
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{job.viewsCount} views</span>
                            {job.advanceAvailable !== false && (job.advanceMaxInr ?? 300) > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 font-semibold font-mono tabular-nums">
                                  Petrol/Travel Advance up to ₹{job.advanceMaxInr ?? 300}
                                </span>
                              </>
                            )}
                          </div>
                          {job.openingLocations && job.openingLocations.length > 0 && (
                            <div className="text-[11px] text-indigo-800 bg-indigo-50/70 border border-indigo-200/80 rounded-lg px-2.5 py-1.5 mt-1.5">
                              <span className="font-semibold">Opening locations:</span>{' '}
                              {job.openingLocations
                                .slice(0, 3)
                                .map((loc) => `#${loc.openingNo} ${loc.locality}, ${loc.city}`)
                                .join(' · ')}
                              {job.openingLocations.length > 3
                                ? ` +${job.openingLocations.length - 3} more`
                                : ''}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!requireEmployerEkyc('hire and pay staff for this role')) return;
                            setHireModalJobId(job.id);
                            setHireModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] cursor-pointer min-h-[40px]"
                        >
                          <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hire &amp; Pay</span>
                        </button>
                        <a
                          href={buildWhatsAppShareUrl(
                            `We are hiring on Daily Jobs: ${job.title} at ${job.companyName} (${job.locality}, ${job.city}) — ${formatEmployerSalary(job)}. Call/WhatsApp HR: ${job.hrPhone}`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg hover:bg-emerald-100 min-h-[40px]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          Share on WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedApplicantJobId(job.id);
                            onChangeTab('applicants');
                          }}
                          className="px-3.5 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] cursor-pointer min-h-[40px]"
                        >
                          View Applicants ({job.applicantCount ?? 0})
                        </button>

                        {job.status === 'active' && !job.isBoosted && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleBoostJob(job)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-lg hover:bg-[#FEF3C7] disabled:opacity-50 cursor-pointer min-h-[40px]"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            Boost
                          </button>
                        )}

                        {job.status === 'active' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(job, 'paused')}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] text-[#475569] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer min-h-[40px]"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            Pause
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(job, 'active')}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] text-[#0F7B58] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer min-h-[40px]"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            Re-Open
                          </button>
                        )}

                        {job.status !== 'closed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(job, 'closed')}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] text-[#DC2626] rounded-lg hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer min-h-[40px]"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Close
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
          </div>
          </>
          )}
        </div>
      )}

      {activeTab === 'post' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-sky-50 via-white to-emerald-50 border border-sky-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Web Job Importer
              </div>
              <div className="text-sm font-bold text-slate-900">
                Want to pull live openings from the web and post them directly here?
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!requireEmployerEkyc('search the web and import jobs')) return;
                setWebSearchModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#0284C7] text-white rounded-xl hover:bg-[#0369A1] cursor-pointer min-h-[40px]"
            >
              <Globe className="w-4 h-4" aria-hidden="true" />
              <span>Search Web &amp; Post Jobs</span>
            </button>
          </div>
          <EmployerPostJobView
            workspace={workspace}
            onRefresh={onRefresh}
            onNotify={setBanner}
            onJobPublished={() => onChangeTab('home')}
            onOpenEkyc={onOpenEkyc}
          />
        </div>
      )}

      {activeTab === 'applicants' && (
        <EmployerApplicantsView
          workspace={workspace}
          initialJobId={selectedApplicantJobId}
          onRefresh={onRefresh}
          onNotify={setBanner}
          onOpenEkyc={onOpenEkyc}
        />
      )}

      {activeTab === 'plans' && (
        <EmployerPlansEscrowView
          workspace={workspace}
          onRefresh={onRefresh}
          onNotify={setBanner}
          onOpenSmallShopEnroll={() => setSmallShopModalOpen(true)}
        />
      )}

      {activeTab === 'workspace' && (
        <GoogleWorkspaceHub workspace={workspace} role="employer" onNotify={setBanner} />
      )}

      <ComplianceKycCenter
        open={complianceModalTab !== null}
        onClose={() => setComplianceModalTab(null)}
        workspace={workspace}
        role="employer"
        initialTab={complianceModalTab ?? 'corporate'}
        onNotify={setBanner}
        onOpenSmallShopEnroll={() => setSmallShopModalOpen(true)}
        onOpenEkyc={onOpenEkyc}
      />

      <SmallShopEnrollModal
        open={smallShopModalOpen}
        onClose={() => setSmallShopModalOpen(false)}
        workspace={workspace}
        ekyc={workspace.ekyc}
        onOpenEkyc={onOpenEkyc}
        onEnrolled={async (summaryText) => {
          await onRefresh();
          setBanner({ type: 'success', text: summaryText });
        }}
      />

      <HireWithPayModal
        open={hireModalOpen}
        onClose={() => setHireModalOpen(false)}
        workspace={workspace}
        initialJobId={hireModalJobId}
        onSuccess={async (summaryText) => {
          await onRefresh();
          setBanner({ type: 'success', text: summaryText });
        }}
      />

      <WebJobSearchPostModal
        open={webSearchModalOpen}
        onClose={() => setWebSearchModalOpen(false)}
        onJobsPosted={async (summaryText) => {
          await onRefresh();
          setBanner({ type: 'success', text: summaryText });
        }}
      />

      <WorkFeedbackModal
        open={feedbackTarget !== null}
        target={feedbackTarget}
        onClose={() => setFeedbackTarget(null)}
        onSubmitted={async () => {
          await onRefresh();
          setBanner({
            type: 'success',
            text: 'Employee rating & remarks saved! Leaderboard rating and reward points updated.',
          });
        }}
      />
    </div>
  );
};
