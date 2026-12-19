import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  IndianRupee,
  KeyRound,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Scale,
  ShieldCheck,
  Star,
  Store,
  Users,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { HYPERLOCAL_ROLES } from '../lib/hyperlocalTaxonomy.ts';
import type { JobApplicationWithJob, WorkspaceBootstrap } from '../types/kaamnear.ts';
import { HyperlocalMapPanel } from './HyperlocalMapPanel.tsx';
import { LegalComplianceModal, type LegalTab } from './LegalComplianceModal.tsx';
import { HireWithPayModal } from './HireWithPayModal.tsx';
import { WorkFeedbackModal, type FeedbackTargetContext } from './WorkFeedbackModal.tsx';
import { UpiEscrowQrCard } from './UpiEscrowQrCard.tsx';
import { VerifiedShiftReviewsCard } from './VerifiedShiftReviewsCard.tsx';

export const EmployerApplicantsView: React.FC<{
  workspace: WorkspaceBootstrap;
  initialJobId?: number | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'success' | 'error'; text: string }) => void;
  onOpenEkyc?: (reason?: string) => void;
}> = ({ workspace, initialJobId = null, onRefresh, onNotify, onOpenEkyc }) => {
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
  const [filterJobId, setFilterJobId] = useState<number | 'all'>(initialJobId ?? 'all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedShiftId, setSelectedShiftId] = useState<number>(workspace.shifts[0]?.id ?? 0);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<number, string>>({});
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [hireModalApp, setHireModalApp] = useState<JobApplicationWithJob | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<FeedbackTargetContext | null>(null);
  const [standbyShieldActive, setStandbyShieldActive] = useState<boolean>(true);
  const [disputeTargetAssignId, setDisputeTargetAssignId] = useState<number | null>(null);
  const [disputeNotesByAssign, setDisputeNotesByAssign] = useState<Record<number, string>>({});
  const [disputedAssignments, setDisputedAssignments] = useState<
    Record<number, { reason: string; lockedAt: string }>
  >({});

  const hasRatedWork = (workType: FeedbackTargetContext['workType'], workRefId: number) =>
    (workspace.workReviews ?? []).some(
      (r) =>
        r.workType === workType &&
        r.workRefId === workRefId &&
        r.reviewerUid === workspace.user.uid
    );

  const visibleApps = useMemo(() => {
    if (filterJobId === 'all') return workspace.employerApplications;
    return workspace.employerApplications.filter((a) => a.jobId === filterJobId);
  }, [workspace.employerApplications, filterJobId]);

  const activeShift =
    workspace.shifts.find((s) => s.id === selectedShiftId) ?? workspace.shifts[0] ?? null;

  const updateAppStatus = async (
    app: JobApplicationWithJob,
    status: JobApplicationWithJob['status']
  ) => {
    setBusyId(`app-${app.id}`);
    try {
      await apiFetch(`/api/applications/${app.id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await onRefresh();
      onNotify({
        type: 'success',
        text: `${app.applicantName} marked as ${status}. Lock UPI escrow to begin shift.`,
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not update applicant.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyOtp = async (assignmentId: number) => {
    const otp = (otpInputs[assignmentId] || '').trim();
    if (!/^\d{4}$/.test(otp)) {
      onNotify({ type: 'error', text: 'Enter the 4-digit check-in OTP shown on the worker phone.' });
      return;
    }
    setBusyId(`otp-${assignmentId}`);
    try {
      await apiFetch(`/api/assignments/${assignmentId}/verify-otp`, {
        method: 'POST',
        body: { otp },
      });
      await onRefresh();
      onNotify({ type: 'success', text: 'Attendance verified via 4-digit OTP! Shift timer started.' });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'OTP verification failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleReleaseUpi = async (assignmentId: number) => {
    setBusyId(`upi-${assignmentId}`);
    try {
      const res = await apiFetch<{ amountInr?: number; upiReference?: string }>(
        `/api/assignments/${assignmentId}/release-upi`,
        { method: 'POST' }
      );
      await onRefresh();
      onNotify({
        type: 'success',
        text: `Instant UPI escrow payout of ₹${res.amountInr ?? ''} released (Ref ${res.upiReference ?? 'Settled'}).`,
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not release UPI payout.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live 5km Shift Attendance OTP & Instant UPI Escrow Payouts (TOP PRIORITY) */}
      {activeShift && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F7B58] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>50m–150m GPS Geofence · 4-Digit OTP · Pre-Funded UPI Escrow</span>
              </div>
              <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">
                Live Shift Check-In OTP &amp; Instant Escrow Release
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Workers lock shifts in 1 tap, arrive inside your GPS perimeter, and hand you their
                4-digit OTP to start the shift timer.
              </p>
            </div>
            {workspace.shifts.length > 1 && (
              <select
                value={activeShift.id}
                onChange={(e) => setSelectedShiftId(Number(e.target.value))}
                className="px-3 py-2 text-xs font-medium border border-[#CBD5E1] rounded-lg bg-white min-h-[40px]"
              >
                {workspace.shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Automated Hot Standby Backup Shield (Zero No-Show Protection) */}
          <div className="rounded-xl bg-amber-50/75 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2 text-amber-950">
              <Users className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="font-bold">Zero No-Show Hot Standby Pool:</span>{' '}
                {Math.max(1, Math.ceil(activeShift.headcountRequired / 5))} paid backup worker on
                standby (₹75 standby fee) · Auto-reassigns if any primary worker misses 25-min ETA
                check-in.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setStandbyShieldActive((v) => !v);
                onNotify({
                  type: 'success',
                  text: !standbyShieldActive
                    ? 'Hot Standby Auto-Backup Pool activated (1 backup per 5 workers @ ₹75).'
                    : 'Hot Standby Backup paused for this shift.',
                });
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer shrink-0 min-h-[34px] ${
                standbyShieldActive
                  ? 'bg-amber-700 text-white border-amber-700'
                  : 'bg-white text-amber-900 border-amber-300'
              }`}
            >
              {standbyShieldActive ? 'Standby Shield ON' : 'Enable Standby Shield'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-3">
              {activeShift.assignments.map((assign) => (
                <div
                  key={assign.id}
                  onClick={() => setSelectedAssignmentId(assign.id)}
                  className="border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5 cursor-pointer hover:border-[#CBD5E1]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">
                        {assign.worker.fullName}
                      </div>
                      <div className="text-xs text-[#475569] font-mono tabular-nums">
                        {assign.distanceKm} km · {assign.worker.attendancePct}% attendance ·{' '}
                        {assign.worker.upiId}
                      </div>
                    </div>
                    <span className="text-xs font-semibold capitalize text-[#0F7B58]">
                      {assign.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {assign.status === 'arrived_geofence' && (
                    <div className="flex items-center gap-2 pt-1">
                      <div className="relative flex items-center flex-1">
                        <KeyRound className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5" />
                        <input
                          type="text"
                          maxLength={4}
                          value={otpInputs[assign.id] ?? ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [assign.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          placeholder={`Enter 4-digit OTP (${assign.otpCode})`}
                          className="w-full pl-8 pr-2.5 py-2 text-xs font-mono border border-[#CBD5E1] rounded-lg min-h-[40px]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busyId === `otp-${assign.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleVerifyOtp(assign.id);
                        }}
                        className="px-3.5 py-2 text-xs font-bold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] cursor-pointer min-h-[40px]"
                      >
                        Verify OTP
                      </button>
                    </div>
                  )}

                  {(assign.status === 'checked_in' || assign.status === 'arrived_geofence') && (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[#475569] font-mono tabular-nums">
                          {disputedAssignments[assign.id]
                            ? '24-Hr Escrow Dispute Hold Active'
                            : `Escrow: ₹${activeShift.dailyWageInr.toLocaleString('en-IN')} · Auto-releases 2h post-shift`}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDisputeTargetAssignId((prev) =>
                                prev === assign.id ? null : assign.id
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer min-h-[38px]"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                            <span>Flag / 24h Hold</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              busyId === `upi-${assign.id}` || Boolean(disputedAssignments[assign.id])
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleReleaseUpi(assign.id);
                            }}
                            className="px-3.5 py-1.5 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[38px]"
                          >
                            Complete &amp; Release ₹{activeShift.dailyWageInr} UPI
                          </button>
                        </div>
                      </div>

                      {disputeTargetAssignId === assign.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-2 text-xs"
                        >
                          <div className="font-bold text-amber-950">
                            In-App 24-Hr Escrow Dispute Lock (No Unmonitored Off-Platform Calls)
                          </div>
                          <textarea
                            rows={2}
                            value={disputeNotesByAssign[assign.id] || ''}
                            onChange={(e) =>
                              setDisputeNotesByAssign((prev) => ({
                                ...prev,
                                [assign.id]: e.target.value,
                              }))
                            }
                            placeholder="Attach shift issue details (e.g. left site early before 6 PM, missing delivery handover)…"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setDisputeTargetAssignId(null)}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const note =
                                  (disputeNotesByAssign[assign.id] || '').trim() ||
                                  'Attendance / shift completion review requested';
                                setDisputedAssignments((prev) => ({
                                  ...prev,
                                  [assign.id]: {
                                    reason: note,
                                    lockedAt: new Date().toLocaleTimeString('en-IN'),
                                  },
                                }));
                                setDisputeTargetAssignId(null);
                                onNotify({
                                  type: 'success',
                                  text: `Escrow paused for 24 hours for ${assign.worker.fullName}. Dispute evidence logged in-app.`,
                                });
                              }}
                              className="px-3 py-1 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
                            >
                              Pause Escrow 24 Hrs
                            </button>
                          </div>
                        </div>
                      )}

                      {disputedAssignments[assign.id] && (
                        <div className="text-[11px] font-medium text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                          <span>
                            Dispute Logged ({disputedAssignments[assign.id].lockedAt}):{' '}
                            {disputedAssignments[assign.id].reason}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDisputedAssignments((prev) => {
                                const next = { ...prev };
                                delete next[assign.id];
                                return next;
                              });
                              onNotify({
                                type: 'success',
                                text: 'Dispute hold lifted — escrow ready for instant UPI release.',
                              });
                            }}
                            className="font-bold text-emerald-800 hover:underline shrink-0 cursor-pointer"
                          >
                            Resolve Hold
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {assign.status === 'verified_completed' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-xs font-semibold text-[#0F7B58] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Paid via UPI Escrow
                      </div>
                      {hasRatedWork('shift_assignment', assign.id) ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          <span>Worker Rated</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFeedbackTarget({
                              workType: 'shift_assignment',
                              workRefId: assign.id,
                              workTitle: activeShift.title,
                              reviewerRole: 'employer',
                              targetWorkerId: assign.workerId,
                              targetUid: assign.worker.userUid,
                              targetName: assign.worker.fullName,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                          <span>Rate Worker</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="lg:col-span-6">
              <HyperlocalMapPanel
                worksite={activeShift.worksite}
                assignments={activeShift.assignments}
                selectedAssignmentId={selectedAssignmentId}
                onSelectAssignment={setSelectedAssignmentId}
                heightClass="h-[340px]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Job Applicants Triage — In-App Escrow Only (No Off-Platform Phone Leakage) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Shift Requests &amp; Applicants</h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Personal phone numbers stay masked inside the platform · Lock UPI Escrow to hire
              instantly
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!isEkycVerified) {
                  onOpenEkyc?.(
                    'Complete Employer eKYC (Aadhaar OTP, PAN Card & Live Face Verification) before hiring and paying workers.'
                  );
                  return;
                }
                setHireModalApp(null);
                setHireModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] cursor-pointer min-h-[40px]"
            >
              <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hire &amp; Fund Escrow</span>
            </button>
            <select
              value={filterJobId}
              onChange={(e) =>
                setFilterJobId(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="px-3 py-2 text-xs font-medium border border-[#CBD5E1] rounded-lg bg-white min-h-[40px]"
            >
              <option value="all">All My Shifts ({workspace.employerApplications.length})</option>
              {workspace.myEmployerJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.city})
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleApps.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#475569]">
            No pending shift applicants right now. Broadcast a 5 km shift for instant 15-minute
            worker lock-in.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {visibleApps.map((app) => {
              const isBusy = busyId === `app-${app.id}`;
              const maskedPhone = app.applicantPhone
                ? `${app.applicantPhone.slice(0, 6)}••••${app.applicantPhone.slice(-2)}`
                : 'Masked In-App';

              return (
                <div
                  key={app.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#0F172A]">
                        {app.applicantName}
                      </span>
                      <span className="text-xs font-semibold uppercase text-[#0F7B58]">
                        {app.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#475569] flex flex-wrap items-center gap-1.5">
                      <span>{app.applicantLocation}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {app.applicantGender}, {app.applicantAge} yrs
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-emerald-800">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        Masked: {maskedPhone}
                      </span>
                    </div>
                    {app.job && (
                      <div className="text-xs text-[#64748B]">
                        Shift: <span className="font-medium text-[#0F172A]">{app.job.title}</span>
                      </div>
                    )}
                    {app.hrNote && (
                      <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1 inline-block mt-1">
                        {app.hrNote}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void updateAppStatus(app, 'shortlisted')}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#ECFDF5] text-[#0F7B58] border border-[#A7F3D0] rounded-lg hover:bg-[#D1FAE5] disabled:opacity-50 cursor-pointer min-h-[40px]"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!isEkycVerified) {
                          onOpenEkyc?.(
                            'Complete Employer eKYC (Aadhaar OTP, PAN Card & Live Face Verification) before hiring and paying workers.'
                          );
                          return;
                        }
                        setHireModalApp(app);
                        setHireModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[40px]"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Lock Escrow &amp; Hire</span>
                    </button>
                    {app.status === 'hired' &&
                      (hasRatedWork('job_application', app.id) ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg min-h-[40px]">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          <span>Rated</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setFeedbackTarget({
                              workType: 'job_application',
                              workRefId: app.id,
                              workTitle: app.job?.title || 'Hired Role',
                              reviewerRole: 'employer',
                              targetUid: app.applicantUid,
                              targetName: app.applicantName,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg cursor-pointer min-h-[40px]"
                        >
                          <Star className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                          <span>Rate Worker</span>
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <VerifiedShiftReviewsCard
        mode="employer"
        workspace={workspace}
        onRate={(target) => setFeedbackTarget(target)}
      />

      <HireWithPayModal
        open={hireModalOpen}
        onClose={() => setHireModalOpen(false)}
        workspace={workspace}
        initialJobId={filterJobId === 'all' ? null : filterJobId}
        initialApplication={hireModalApp}
        onSuccess={async (summaryText) => {
          await onRefresh();
          onNotify({ type: 'success', text: summaryText });
        }}
      />

      <WorkFeedbackModal
        open={feedbackTarget !== null}
        target={feedbackTarget}
        onClose={() => setFeedbackTarget(null)}
        onSubmitted={async (review) => {
          await onRefresh();
          onNotify({
            type: 'success',
            text: `Submitted ${review.rating}★ rating for ${review.targetName} (+${review.pointsAwarded} reward pts awarded!).`,
          });
        }}
      />
    </div>
  );
};

export const EmployerPlansEscrowView: React.FC<{
  workspace: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'success' | 'error'; text: string }) => void;
  onOpenSmallShopEnroll?: () => void;
}> = ({ workspace, onRefresh, onNotify, onOpenSmallShopEnroll }) => {
  const primaryWorksite = workspace.worksites[0] ?? null;

  // Interactive Pay-Per-Shift Escrow Broadcast Calculator
  const [selectedRoleId, setSelectedRoleId] = useState<string>(HYPERLOCAL_ROLES[3].id); // Kirana Store Helper
  const [workersCount, setWorkersCount] = useState<number>(2);
  const [wagePerWorkerInr, setWagePerWorkerInr] = useState<number>(500);
  const [priorityFeeInr, setPriorityFeeInr] = useState<0 | 50 | 75>(50);
  const [includeHotStandby, setIncludeHotStandby] = useState<boolean>(true);
  const [whatsappSimLockedOtp, setWhatsappSimLockedOtp] = useState<string | null>(null);
  const [shiftWindow, setShiftWindow] = useState<string>('Today: 4:00 PM – 8:00 PM (4 hrs)');
  const [broadcasting, setBroadcasting] = useState(false);

  const [businessName, setBusinessName] = useState(
    primaryWorksite?.businessName || `${workspace.user.displayName} Enterprises`
  );
  const [gstNumber, setGstNumber] = useState(primaryWorksite?.gstNumber || 'NO-GST | KIRANA');
  const [siteManagerName, setSiteManagerName] = useState(
    primaryWorksite?.siteManagerName || workspace.user.displayName
  );
  const [officeAddress, setOfficeAddress] = useState(
    primaryWorksite?.address || 'HITEC City, Madhapur, Hyderabad, Telangana 500081'
  );
  const [savingBusiness, setSavingBusiness] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);

  const selectedRole =
    HYPERLOCAL_ROLES.find((r) => r.id === selectedRoleId) ?? HYPERLOCAL_ROLES[0];

  const totalEscrowLocked = useMemo(
    () =>
      workspace.escrowEntries
        .filter((e) => e.status === 'locked')
        .reduce((acc, e) => acc + e.amountInr, 0),
    [workspace.escrowEntries]
  );

  const totalEscrowReleased = useMemo(
    () =>
      workspace.escrowEntries
        .filter((e) => e.status === 'released')
        .reduce((acc, e) => acc + e.amountInr, 0),
    [workspace.escrowEntries]
  );

  const handleBroadcastEmergencyEscrowShift = async () => {
    setBroadcasting(true);
    try {
      let worksiteId = primaryWorksite?.id;
      if (!worksiteId) {
        const created = await apiFetch<{ worksite: { id: number } }>('/api/worksites', {
          method: 'POST',
          body: {
            businessName: businessName.trim() || `${workspace.user.displayName} Shop`,
            gstNumber: gstNumber.trim().toUpperCase() || 'NO-GST',
            siteManagerName: siteManagerName.trim() || workspace.user.displayName,
            address: officeAddress.trim() || 'Madhapur, Hyderabad',
            lat: 17.4483,
            lng: 78.3915,
            geofenceRadiusMeters: 80,
          },
        });
        worksiteId = created.worksite.id;
      }

      const res = await apiFetch<{
        shift: { id: number; title: string };
        escrow: { amountInr: number; platformFeeInr: number };
        matchedCount: number;
      }>('/api/shifts', {
        method: 'POST',
        body: {
          worksiteId,
          title: `${selectedRole.title} (${shiftWindow})`,
          category: selectedRole.categoryKey,
          headcountRequired: workersCount,
          dailyWageInr: wagePerWorkerInr,
          priorityBroadcastFeeInr: priorityFeeInr,
          shiftDate: new Date().toISOString().slice(0, 10),
          shiftTime: shiftWindow,
          rawPrompt: `Emergency 5km broadcast: ${workersCount} ${selectedRole.title} @ ₹${wagePerWorkerInr}`,
        },
      });

      await onRefresh();
      onNotify({
        type: 'success',
        text: `UPI Escrow funded (₹${res.escrow.amountInr.toLocaleString('en-IN')} + ₹${res.escrow.platformFeeInr.toLocaleString('en-IN')} platform fee)! Broadcasted to ${res.matchedCount} nearby verified workers within 5 km.`,
      });
    } catch (err: any) {
      onNotify({
        type: 'error',
        text: err?.message || 'Could not fund escrow and broadcast shift.',
      });
    } finally {
      setBroadcasting(false);
    }
  };

  const handleSaveBusinessVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBusiness(true);
    try {
      await apiFetch('/api/worksites', {
        method: 'POST',
        body: {
          businessName: businessName.trim(),
          gstNumber: gstNumber.trim().toUpperCase(),
          siteManagerName: siteManagerName.trim(),
          address: officeAddress.trim(),
          lat: primaryWorksite?.lat ?? 17.4401,
          lng: primaryWorksite?.lng ?? 78.3489,
          geofenceRadiusMeters: 80,
        },
      });
      await onRefresh();
      onNotify({
        type: 'success',
        text: 'Employer shop & 80m GPS geofence verification saved.',
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not save business details.' });
    } finally {
      setSavingBusiness(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Zero Subscription Banner — Pure Transactional Take-Rate Model */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#1E2A4A] to-[#0F7B58] text-white rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="max-w-xl">
          <div className="text-xs font-semibold text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Zero Monthly Subscriptions · Zero Resume Unlock Credits</span>
          </div>
          <h2 className="text-xl font-bold text-white mt-0.5">
            Free Shift Posting · 12% Take-Rate Only When Shift Completes
          </h2>
          <p className="text-xs text-white/85 mt-1">
            Built for local kirana stores, restaurants, salons &amp; warehouses: post emergency
            shifts for ₹0 upfront, pre-fund worker wages into UPI Escrow, and pay a flat 12% fee
            only after 50m GPS + OTP verified work.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] text-white/75">Listing Fee</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-300">
              ₹0
            </div>
          </div>
          <div>
            <div className="text-[11px] text-white/75">Locked in Escrow</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-300">
              ₹{totalEscrowLocked.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-white/75">Paid to Workers</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-white">
              ₹{totalEscrowReleased.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* 3 Transparent Pricing Pillars (No Monthly Plans / No Credits) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            01 · Standard 5 km Shift Post
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900">
            ₹0 Upfront
          </div>
          <p className="text-xs text-slate-600">
            Post unlimited 2-hr, 4-hr, or full-day shifts for free. No monthly SaaS subscription or
            database unlock charges.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wide text-indigo-700">
            02 · Performance Commission
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900">
            12% Take-Rate
          </div>
          <p className="text-xs text-slate-600">
            Deducted automatically from pre-funded UPI escrow only upon verified GPS + 4-digit OTP
            shift completion.
          </p>
        </div>
        <div className="bg-white border border-amber-200 bg-amber-50/40 rounded-2xl p-5 space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-800">
            03 · Urgent 15-Min Emergency Radar
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-900">
            +₹50 or ₹75
          </div>
          <p className="text-xs text-slate-700">
            Optional surcharge to blast a high-priority voice &amp; push alert to all Aadhaar-KYC
            verified workers within 2 km.
          </p>
        </div>
      </div>

      {/* Interactive UPI Escrow Pre-Funding & 15-Minute Emergency Broadcast Calculator */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Instant UPI Escrow Pre-Funding &amp; 5 km Shift Broadcast</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Select role, workers, and priority speed — scan the dynamic UPI QR or tap to pre-fund
              escrow and match workers under 15 minutes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Shift Role (5 km Taxonomy)
            </label>
            <select
              value={selectedRoleId}
              onChange={(e) => {
                const next = HYPERLOCAL_ROLES.find((r) => r.id === e.target.value);
                setSelectedRoleId(e.target.value);
                if (next) setWagePerWorkerInr(next.suggestedWageInr);
              }}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white min-h-[42px]"
            >
              {HYPERLOCAL_ROLES.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.title} (₹{role.suggestedWageInr})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot</label>
            <select
              value={shiftWindow}
              onChange={(e) => setShiftWindow(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white min-h-[42px]"
            >
              <option value="Instant Urgent: Next 30 Mins (4 hrs)">
                Instant Urgent: Next 30 Mins (4 hrs)
              </option>
              <option value="Today: 2:00 PM – 4:00 PM (2 hrs)">
                Today: 2:00 PM – 4:00 PM (2 hrs)
              </option>
              <option value="Today: 4:00 PM – 8:00 PM (4 hrs)">
                Today: 4:00 PM – 8:00 PM (4 hrs)
              </option>
              <option value="Tomorrow: 9:00 AM – 5:00 PM (8 hrs)">
                Tomorrow: 9:00 AM – 5:00 PM (8 hrs)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Workers Needed
            </label>
            <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden min-h-[42px] bg-white">
              <button
                type="button"
                onClick={() => setWorkersCount((c) => Math.max(1, c - 1))}
                aria-label="Decrease workers"
                className="px-3 py-2 text-slate-700 hover:bg-slate-100 cursor-pointer min-h-[40px]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="flex-1 text-center font-mono tabular-nums font-bold text-sm text-slate-900">
                {workersCount}
              </span>
              <button
                type="button"
                onClick={() => setWorkersCount((c) => Math.min(20, c + 1))}
                aria-label="Increase workers"
                className="px-3 py-2 text-slate-700 hover:bg-slate-100 cursor-pointer min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Wage per Worker (₹)
            </label>
            <input
              type="number"
              min={150}
              max={5000}
              step={25}
              value={wagePerWorkerInr}
              onChange={(e) => setWagePerWorkerInr(Math.max(150, Number(e.target.value) || 150))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums font-bold border border-slate-300 rounded-lg min-h-[42px]"
            />
          </div>
        </div>

        {/* Priority Broadcast Tier Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              { fee: 0 as const, label: 'Standard 5 km Radar', sub: 'Free listing · Match ~30 mins' },
              {
                fee: 50 as const,
                label: 'Priority 15-Min Broadcast (+₹50)',
                sub: 'Top push alert within 3 km',
              },
              {
                fee: 75 as const,
                label: 'Urgent 2 km Surge Alert (+₹75)',
                sub: 'Voice + instant lock blast within 2 km',
              },
            ] as const
          ).map((tier) => (
            <button
              key={tier.fee}
              type="button"
              onClick={() => setPriorityFeeInr(tier.fee)}
              className={`text-left px-3.5 py-2.5 rounded-xl border cursor-pointer transition-colors min-h-[54px] ${
                priorityFeeInr === tier.fee
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="text-xs font-bold">{tier.label}</div>
              <div
                className={`text-[11px] ${
                  priorityFeeInr === tier.fee ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {tier.sub}
              </div>
            </button>
          ))}
        </div>

        {/* Automated Hot Standby Backup Pool Toggle */}
        <div className="rounded-xl bg-amber-50/75 border border-amber-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs text-amber-950">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-700" aria-hidden="true" />
              <span>
                Automated Hot Standby Backup Pool (+₹{Math.max(1, Math.ceil(workersCount / 5)) * 75})
              </span>
            </div>
            <p className="text-[11px] text-amber-900">
              Assigns {Math.max(1, Math.ceil(workersCount / 5))} nearby verified standby worker
              (₹75/standby per 5 workers). Auto-dispatches if any primary worker misses 25-min ETA.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={includeHotStandby}
            onClick={() => setIncludeHotStandby((v) => !v)}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl border cursor-pointer min-h-[38px] ${
              includeHotStandby
                ? 'bg-amber-700 text-white border-amber-700'
                : 'bg-white text-amber-900 border-amber-300'
            }`}
          >
            {includeHotStandby ? 'Standby Shield Active' : 'Add Standby Backup'}
          </button>
        </div>

        {/* Multi-Channel WhatsApp & Voice Dispatch Card (Zero App-Download Layer) */}
        {(() => {
          const waMessage = `Namaste Raju! Aaj ${shiftWindow} par ${businessName} (0.8 km) ke liye ${selectedRole.title} chahiye. Payout: ₹${wagePerWorkerInr} (Instant UPI Escrow). Accept karne ke liye 'YES' bhejein.`;
          return (
            <div className="rounded-xl bg-emerald-50/75 border border-emerald-200 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <MessageCircle className="w-4 h-4 text-[#0F7B58]" aria-hidden="true" />
                  <span>Multi-Channel WhatsApp / SMS / IVR Voice Dispatch (Zero App-Download)</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-800">
                  1-Tap &lsquo;YES&rsquo; Reply Locks Shift + Sends 4-Digit OTP
                </span>
              </div>
              <div className="bg-white border border-emerald-200 rounded-lg p-3 text-xs text-slate-800 font-medium leading-relaxed">
                &ldquo;{waMessage}&rdquo;
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(waMessage);
                      }
                      onNotify({
                        type: 'success',
                        text: 'Hinglish WhatsApp/SMS shift dispatch message copied to clipboard.',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-50 cursor-pointer min-h-[36px]"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy WhatsApp Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const simOtp = String(Math.floor(1000 + Math.random() * 9000));
                      setWhatsappSimLockedOtp(simOtp);
                      onNotify({
                        type: 'success',
                        text: `Simulated Worker Reply "YES": Shift locked via WhatsApp Bot! Site OTP ${simOtp} & navigation pin delivered.`,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-lg cursor-pointer min-h-[36px]"
                  >
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Simulate Worker &lsquo;YES&rsquo; Instant Lock</span>
                  </button>
                </div>
                {whatsappSimLockedOtp && (
                  <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-lg">
                    Locked via WA · Site OTP: {whatsappSimLockedOtp}
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        <UpiEscrowQrCard
          shiftLabel={selectedRole.title}
          workersCount={workersCount}
          wagePerWorkerInr={wagePerWorkerInr}
          priorityFeeInr={priorityFeeInr + (includeHotStandby ? Math.max(1, Math.ceil(workersCount / 5)) * 75 : 0)}
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={broadcasting}
            onClick={() => void handleBroadcastEmergencyEscrowShift()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold bg-[#0F7B58] hover:bg-[#0B6346] text-white rounded-xl disabled:opacity-50 cursor-pointer min-h-[46px]"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>
              {broadcasting
                ? 'Locking Escrow & Broadcasting…'
                : 'Pre-Fund UPI Escrow & Broadcast 5 km Shift Live'}
            </span>
          </button>
        </div>
      </div>

      {/* Employer Business Verification & India Compliance */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              Business / Small Shop Verification &amp; India Compliance
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Save your GSTIN, Udyam MSME, Shop Act, FSSAI Basic, or No-GST Kirana / Paan Shop
              proof to activate your 80 m GPS worksite geofence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenSmallShopEnroll && (
              <button
                type="button"
                onClick={onOpenSmallShopEnroll}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-lg cursor-pointer min-h-[38px]"
              >
                <Store className="w-3.5 h-3.5" />
                Enroll Small Shop (No GST)
              </button>
            )}
            <button
              type="button"
              onClick={() => setLegalModalTab('employer')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer min-h-[38px]"
            >
              <Scale className="w-3.5 h-3.5" />
              Employer Terms
            </button>
            <button
              type="button"
              onClick={() => setLegalModalTab('compliance')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer min-h-[38px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              India Compliance Guide
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveBusinessVerification} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business / Kirana / Small Shop Name
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Sharma Kirana Store / Sri Sai Logistics"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GSTIN / Udyam MSME / Shop Act / FSSAI / No-GST Shop Proof
            </label>
            <input
              type="text"
              required
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
              placeholder="e.g. NO-GST | UDYAM-TS-02-0014829 or 36AAACD1234F1Z5"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Authorized Manager / Shop Owner Name
            </label>
            <input
              type="text"
              required
              value={siteManagerName}
              onChange={(e) => setSiteManagerName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Shop / Worksite Address (GPS Geofence Anchor)
            </label>
            <input
              type="text"
              required
              value={officeAddress}
              onChange={(e) => setOfficeAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              Domestic Indian hiring only · Zero upfront fees charged to workers
            </span>
            <button
              type="submit"
              disabled={savingBusiness}
              className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] disabled:opacity-50 cursor-pointer min-h-[40px]"
            >
              {savingBusiness ? 'Saving…' : 'Save Shop Verification'}
            </button>
          </div>
        </form>
      </div>

      <LegalComplianceModal
        open={legalModalTab !== null}
        initialTab={legalModalTab ?? 'employer'}
        onClose={() => setLegalModalTab(null)}
      />

      {/* Pre-Funded Escrow & UPI Settlement Ledger */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#0F7B58]" />
              Daily Wage UPI Escrow &amp; 12% Take-Rate Settlement Ledger
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Every rupee locked upfront in escrow and released to worker UPI upon verified shift
              clock-out
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                <th className="py-2.5 pr-4 font-semibold">Shift</th>
                <th className="py-2.5 pr-4 font-semibold">Worker</th>
                <th className="py-2.5 pr-4 font-semibold">Worker Wage</th>
                <th className="py-2.5 pr-4 font-semibold">Platform Fee (12%)</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 font-semibold">UPI Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {workspace.escrowEntries.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-3 pr-4 font-medium text-[#0F172A]">
                    {entry.shiftTitle || `Shift #${entry.shiftId}`}
                  </td>
                  <td className="py-3 pr-4 text-[#475569]">
                    {entry.workerName || 'Shift Pool'}
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums font-semibold text-[#0F172A]">
                    <span className="inline-flex items-center">
                      <IndianRupee className="w-3 h-3" />
                      {entry.amountInr.toLocaleString('en-IN')}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums text-[#475569]">
                    ₹{(entry.platformFeeInr ?? Math.round(entry.amountInr * 0.12)).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`font-semibold capitalize ${
                        entry.status === 'released' ? 'text-[#0F7B58]' : 'text-[#D97706]'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </td>
                  <td className="py-3 font-mono tabular-nums text-[#64748B]">
                    {entry.upiReference || 'Held in Escrow'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
