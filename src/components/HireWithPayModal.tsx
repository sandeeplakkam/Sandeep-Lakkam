import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Film,
  Headphones,
  IndianRupee,
  KeyRound,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type {
  JobApplicationWithJob,
  JobListingRecord,
  WorkspaceBootstrap,
} from '../types/kaamnear.ts';

interface HireWithPayResult {
  roleTitle: string;
  workerName: string;
  workerUpiId: string;
  otpCode: string;
  upiReference: string | null;
  workerPayoutInr: number;
  platformFeeInr: number;
  totalEmployerCommitmentInr: number;
  paymentMode: 'escrow' | 'instant_upi';
  trainingMaterials?: { id: number; title: string; mediaType: string }[];
}

interface StagedTrainingUpload {
  id: string;
  title: string;
  description: string;
  mediaType: 'video' | 'pdf' | 'audio';
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
  dataUrl: string;
  languageCode: string;
}

const MAX_HIRE_TRAINING_BYTES = 13 * 1024 * 1024;

interface HireWithPayModalProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceBootstrap;
  initialJobId?: number | null;
  initialApplication?: JobApplicationWithJob | null;
  onSuccess: (summaryText: string) => Promise<void> | void;
}

type CandidateMode = 'applicant' | 'worker' | 'direct';

function defaultPayUnitForJob(job: JobListingRecord | null): 'day' | 'shift' | 'slot' | 'month' {
  if (!job) return 'day';
  if (job.salaryPeriod === 'month') return 'month';
  if (job.salaryPeriod === 'slot') return 'slot';
  return 'day';
}

export const HireWithPayModal: React.FC<HireWithPayModalProps> = ({
  open,
  onClose,
  workspace,
  initialJobId = null,
  initialApplication = null,
  onSuccess,
}) => {
  const employerJobs = workspace.myEmployerJobs;

  const resolveInitialJob = (): JobListingRecord | null => {
    if (initialApplication) {
      const found = employerJobs.find((j) => j.id === initialApplication.jobId);
      if (found) return found;
    }
    if (initialJobId) {
      const found = employerJobs.find((j) => j.id === initialJobId);
      if (found) return found;
    }
    return employerJobs.find((j) => j.status === 'active') ?? employerJobs[0] ?? null;
  };

  const [selectedJobId, setSelectedJobId] = useState<number>(() => resolveInitialJob()?.id ?? 0);
  const [candidateMode, setCandidateMode] = useState<CandidateMode>(() =>
    initialApplication
      ? 'applicant'
      : workspace.employerApplications.length > 0
        ? 'applicant'
        : workspace.workers.length > 0
          ? 'worker'
          : 'direct'
  );
  const [selectedAppId, setSelectedAppId] = useState<number>(initialApplication?.id ?? 0);
  const [selectedWorkerId, setSelectedWorkerId] = useState<number>(workspace.workers[0]?.id ?? 0);

  const [directName, setDirectName] = useState('');
  const [directPhone, setDirectPhone] = useState('+91 ');
  const [directUpi, setDirectUpi] = useState('');

  const [payingAmount, setPayingAmount] = useState<string>(() => {
    const job = resolveInitialJob();
    return String(job?.salaryMinInr || 750);
  });
  const [payUnit, setPayUnit] = useState<'day' | 'shift' | 'slot' | 'month'>(() =>
    defaultPayUnitForJob(resolveInitialJob())
  );
  const [paymentMode, setPaymentMode] = useState<'escrow' | 'instant_upi'>('escrow');
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftTime, setShiftTime] = useState(() => resolveInitialJob()?.shiftTiming || '09:00 AM');
  const [notes, setNotes] = useState('');
  const [stagedTraining, setStagedTraining] = useState<StagedTrainingUpload[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<HireWithPayResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const job = resolveInitialJob();
    setSelectedJobId(job?.id ?? 0);
    setPayingAmount(String(job?.salaryMinInr || 750));
    setPayUnit(defaultPayUnitForJob(job));
    setShiftTime(job?.shiftTiming || '09:00 AM');
    setShiftDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setStagedTraining([]);
    setErrorMsg(null);
    setReceipt(null);

    if (initialApplication) {
      setCandidateMode('applicant');
      setSelectedAppId(initialApplication.id);
    } else {
      const roleApps = workspace.employerApplications.filter((a) => a.jobId === job?.id);
      if (roleApps.length > 0) {
        setCandidateMode('applicant');
        setSelectedAppId(roleApps[0].id);
      } else if (workspace.workers.length > 0) {
        setCandidateMode('worker');
        setSelectedWorkerId(workspace.workers[0].id);
      } else {
        setCandidateMode('direct');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialJobId, initialApplication?.id]);

  const selectedJob = useMemo(
    () => employerJobs.find((j) => j.id === selectedJobId) ?? employerJobs[0] ?? null,
    [employerJobs, selectedJobId]
  );

  const matchingApplicants = useMemo(() => {
    const forJob = workspace.employerApplications.filter((a) => a.jobId === selectedJob?.id);
    return forJob.length > 0 ? forJob : workspace.employerApplications;
  }, [workspace.employerApplications, selectedJob?.id]);

  useEffect(() => {
    if (!open || candidateMode !== 'applicant') return;
    if (
      matchingApplicants.length > 0 &&
      !matchingApplicants.some((a) => a.id === selectedAppId)
    ) {
      setSelectedAppId(matchingApplicants[0].id);
    }
  }, [open, candidateMode, matchingApplicants, selectedAppId]);

  const parsedAmount = Math.max(0, Math.round(Number(payingAmount) || 0));
  const platformFee = Math.round(parsedAmount * 0.1);
  const totalEmployerCost = parsedAmount + platformFee;

  const quickPresets = useMemo(() => {
    if (payUnit === 'month') return [12000, 15000, 18000, 22000, 25000];
    if (payUnit === 'slot') return [250, 350, 450, 600];
    return [550, 700, 850, 1000, 1200];
  }, [payUnit]);

  if (!open) return null;

  const handleJobChange = (nextId: number) => {
    setSelectedJobId(nextId);
    const job = employerJobs.find((j) => j.id === nextId) ?? null;
    if (job) {
      setPayingAmount(String(job.salaryMinInr || 750));
      setPayUnit(defaultPayUnitForJob(job));
      setShiftTime(job.shiftTiming || '09:00 AM');
    }
  };

  const handleAttachTrainingFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 5 - stagedTraining.length);
    if (remainingSlots === 0) {
      setErrorMsg('You can attach up to 5 training files per hire.');
      return;
    }

    for (const file of files.slice(0, remainingSlots)) {
      if (file.size > MAX_HIRE_TRAINING_BYTES) {
        setErrorMsg(`"${file.name}" exceeds 13 MB. Compress or upload a shorter clip/PDF.`);
        continue;
      }
      let mediaType: 'video' | 'pdf' | 'audio' | null = null;
      if (file.type.startsWith('video/')) mediaType = 'video';
      else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) mediaType = 'pdf';
      else if (file.type.startsWith('audio/')) mediaType = 'audio';

      if (!mediaType) {
        setErrorMsg(`"${file.name}" is not a supported Video (MP4/WebM), PDF, or Audio file.`);
        continue;
      }

      const detectedType = mediaType;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        setStagedTraining((prev) => [
          ...prev.slice(0, 4),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: file.name.replace(/\.[^.]+$/, ''),
            description: `Attached during hiring for ${selectedJob?.title || 'this role'}`,
            mediaType: detectedType,
            mimeType: file.type || (detectedType === 'pdf' ? 'application/pdf' : `${detectedType}/mp4`),
            fileName: file.name,
            fileSizeBytes: file.size,
            dataUrl,
            languageCode: 'en',
          },
        ]);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedJob) {
      setErrorMsg('Please post at least one role before hiring.');
      return;
    }
    if (parsedAmount < 100 || parsedAmount > 500000) {
      setErrorMsg('Enter a valid paying amount between ₹100 and ₹5,00,000.');
      return;
    }

    const payload: Record<string, unknown> = {
      jobId: selectedJob.id,
      payingAmountInr: parsedAmount,
      payUnit,
      paymentMode,
      shiftDate,
      shiftTime: shiftTime.trim() || '09:00 AM',
      notes: notes.trim() || null,
      ...(stagedTraining.length > 0
        ? {
            trainingMaterials: stagedTraining.map((item) => ({
              title: item.title.trim() || item.fileName,
              description: item.description,
              mediaType: item.mediaType,
              mimeType: item.mimeType,
              fileName: item.fileName,
              fileSizeBytes: item.fileSizeBytes,
              dataUrl: item.dataUrl,
              languageCode: item.languageCode,
              isRequiredBeforeStart: true,
            })),
          }
        : {}),
    };

    if (candidateMode === 'applicant') {
      const app = matchingApplicants.find((a) => a.id === selectedAppId);
      if (!app) {
        setErrorMsg('Please select an applicant or switch to Verified Worker / Direct Hire.');
        return;
      }
      payload.applicationId = app.id;
      payload.candidateName = app.applicantName;
      payload.candidatePhone = app.applicantPhone;
      if (directUpi.trim()) payload.candidateUpiId = directUpi.trim();
    } else if (candidateMode === 'worker') {
      const worker = workspace.workers.find((w) => w.id === selectedWorkerId);
      if (!worker) {
        setErrorMsg('Please select a verified worker.');
        return;
      }
      payload.workerId = worker.id;
    } else {
      if (!directName.trim() || directPhone.replace(/\D/g, '').length < 10) {
        setErrorMsg('Enter the candidate full name and a valid 10-digit Indian mobile number.');
        return;
      }
      payload.candidateName = directName.trim();
      payload.candidatePhone = directPhone.trim();
      if (directUpi.trim()) payload.candidateUpiId = directUpi.trim();
    }

    setSubmitting(true);
    try {
      const result = await apiFetch<HireWithPayResult>('/api/employer/hire-with-pay', {
        method: 'POST',
        body: payload,
      });
      setReceipt(result);
      const summaryText =
        result.paymentMode === 'instant_upi'
          ? `Hired ${result.workerName} for "${result.roleTitle}" — ₹${result.workerPayoutInr.toLocaleString('en-IN')} paid via UPI (${result.upiReference || 'Settled'}).`
          : `Hired ${result.workerName} for "${result.roleTitle}" — ₹${result.workerPayoutInr.toLocaleString('en-IN')} locked in Escrow (Attendance OTP: ${result.otpCode}).`;
      await onSuccess(summaryText);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not complete hiring and payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hire-with-pay-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1E2A4A] via-[#1E3A8A] to-[#0F7B58] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="hire-with-pay-title" className="text-base sm:text-lg font-bold leading-tight">
                Hire on Your Role with Guaranteed Pay
              </h2>
              <p className="text-xs text-white/80">
                Set exact ₹ INR pay · Lock in Escrow with OTP or pay via Instant UPI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hire with Pay dialog"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 space-y-5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2.5 text-emerald-900">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-base font-bold">
                    {receipt.workerName} Hired for {receipt.roleTitle}
                  </div>
                  <div className="text-xs text-emerald-800">
                    {receipt.paymentMode === 'instant_upi'
                      ? 'Instant UPI payout settled and logged in your Settlement Ledger.'
                      : 'Escrow pre-funded. Verify the 4-digit OTP on-site to release payout.'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-white border border-emerald-200 rounded-lg p-3">
                  <div className="text-[11px] font-semibold text-slate-500">Worker Payout (100%)</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                    ₹{receipt.workerPayoutInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-lg p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {receipt.paymentMode === 'instant_upi' ? 'UPI Reference' : 'Check-in OTP'}
                  </div>
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {receipt.paymentMode === 'instant_upi'
                        ? receipt.upiReference || 'Settled'
                        : receipt.otpCode}
                    </span>
                  </div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-lg p-3">
                  <div className="text-[11px] font-semibold text-slate-500">Worker UPI ID</div>
                  <div className="text-xs font-bold font-mono text-slate-800 mt-1 truncate">
                    {receipt.workerUpiId}
                  </div>
                </div>
              </div>
              {receipt.trainingMaterials && receipt.trainingMaterials.length > 0 && (
                <div className="bg-white border border-indigo-200 rounded-lg p-3 text-xs text-indigo-900">
                  <strong>
                    {receipt.trainingMaterials.length} Remote Training Pack
                    {receipt.trainingMaterials.length > 1 ? 's' : ''} Delivered:
                  </strong>{' '}
                  {receipt.trainingMaterials.map((m) => `${m.title} (${m.mediaType.toUpperCase()})`).join(', ')}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-semibold bg-[#1E2A4A] text-white rounded-xl hover:bg-[#16203A] cursor-pointer min-h-[44px]"
              >
                Done
              </button>
            </div>
          </div>
        ) : employerJobs.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <div className="text-base font-bold text-slate-900">No posted roles yet</div>
            <p className="text-xs text-slate-600">
              Publish a job role first so you can hire and pay workers directly on that role.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-lg cursor-pointer min-h-[40px]"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800"
              >
                {errorMsg}
              </div>
            )}

            {/* Step 1: Select Employer's Posted Role */}
            <div className="space-y-1.5">
              <label
                htmlFor="hire-role-select"
                className="block text-xs font-bold text-slate-800 uppercase tracking-wide"
              >
                1. Choose Your Posted Role
              </label>
              <div className="relative">
                <Briefcase
                  className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="hire-role-select"
                  value={selectedJob?.id ?? 0}
                  onChange={(e) => handleJobChange(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-xl min-h-[44px]"
                >
                  {employerJobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} — {job.city} (₹{job.salaryMinInr.toLocaleString('en-IN')}–₹
                      {job.salaryMaxInr.toLocaleString('en-IN')}/{job.salaryPeriod})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Step 2: Select Candidate */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                2. Select Worker / Candidate to Hire
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCandidateMode('applicant')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer min-h-[40px] ${
                    candidateMode === 'applicant'
                      ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Applicants ({matchingApplicants.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCandidateMode('worker')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer min-h-[40px] ${
                    candidateMode === 'worker'
                      ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Verified ({workspace.workers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCandidateMode('direct')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer min-h-[40px] ${
                    candidateMode === 'direct'
                      ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Direct Hire</span>
                </button>
              </div>

              {candidateMode === 'applicant' && (
                <div className="space-y-2">
                  {matchingApplicants.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      No applicants on your jobs yet. Switch to <strong>Verified</strong> or{' '}
                      <strong>Direct Hire</strong> to hire immediately.
                    </div>
                  ) : (
                    <>
                      <select
                        value={selectedAppId}
                        onChange={(e) => setSelectedAppId(Number(e.target.value))}
                        className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white min-h-[44px]"
                      >
                        {matchingApplicants.map((app) => (
                          <option key={app.id} value={app.id}>
                            {app.applicantName} · {app.applicantPhone} · {app.applicantLocation} (
                            {app.status})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={directUpi}
                        onChange={(e) => setDirectUpi(e.target.value)}
                        placeholder="Optional: Applicant UPI ID (e.g. name@okaxis — auto-generated if blank)"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg min-h-[40px]"
                      />
                    </>
                  )}
                </div>
              )}

              {candidateMode === 'worker' && (
                <select
                  value={selectedWorkerId}
                  onChange={(e) => setSelectedWorkerId(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white min-h-[44px]"
                >
                  {workspace.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName} · {w.skills.slice(0, 2).join(', ')} · {w.attendancePct}% · UPI:{' '}
                      {w.upiId}
                    </option>
                  ))}
                </select>
              )}

              {candidateMode === 'direct' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={directName}
                    onChange={(e) => setDirectName(e.target.value)}
                    placeholder="Candidate Full Name"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg min-h-[42px]"
                  />
                  <input
                    type="tel"
                    required
                    value={directPhone}
                    onChange={(e) => setDirectPhone(e.target.value)}
                    placeholder="+91 98200 11223"
                    className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg min-h-[42px]"
                  />
                  <input
                    type="text"
                    value={directUpi}
                    onChange={(e) => setDirectUpi(e.target.value)}
                    placeholder="UPI ID (e.g. raju@okaxis)"
                    className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg min-h-[42px]"
                  />
                </div>
              )}
            </div>

            {/* Step 3: Paying Amount & Unit */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                3. Set Paying Amount (₹ INR)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-7 relative flex items-center">
                  <IndianRupee
                    className="w-4 h-4 text-emerald-700 absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="number"
                    min={100}
                    max={500000}
                    step={50}
                    required
                    aria-label="Paying amount in INR"
                    value={payingAmount}
                    onChange={(e) => setPayingAmount(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-base font-bold font-mono tabular-nums text-slate-900 border border-slate-300 rounded-xl min-h-[44px]"
                  />
                </div>
                <div className="sm:col-span-5">
                  <select
                    aria-label="Pay unit"
                    value={payUnit}
                    onChange={(e) =>
                      setPayUnit(e.target.value as 'day' | 'shift' | 'slot' | 'month')
                    }
                    className="w-full px-3 py-2.5 text-sm font-semibold border border-slate-300 rounded-xl bg-white min-h-[44px]"
                  >
                    <option value="day">Per Day</option>
                    <option value="shift">Per Shift</option>
                    <option value="slot">Per 2-Hr Slot</option>
                    <option value="month">Per Month</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {quickPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPayingAmount(String(preset))}
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums font-semibold rounded-lg border cursor-pointer ${
                      parsedAmount === preset
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    ₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 4: Payment Mode */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                4. Payment Settlement Method
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMode('escrow')}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    paymentMode === 'escrow'
                      ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>Pre-Fund Escrow + 4-Digit OTP</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Recommended: Lock wage now, release to worker UPI upon OTP attendance check-in.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('instant_upi')}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    paymentMode === 'instant_upi'
                      ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Wallet className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                    <span>Instant UPI Release Now</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Confirm hire &amp; immediately settle ₹{parsedAmount.toLocaleString('en-IN')} to
                    worker UPI with receipt.
                  </p>
                </button>
              </div>
            </div>

            {/* Step 5: Shift Schedule & Note */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={shiftDate}
                  onChange={(e) => setShiftDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg min-h-[40px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Shift Timing
                </label>
                <input
                  type="text"
                  value={shiftTime}
                  onChange={(e) => setShiftTime(e.target.value)}
                  placeholder="09:00 AM"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg min-h-[40px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Reporting Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Gate 2, carry Aadhaar"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg min-h-[40px]"
                />
              </div>
            </div>

            {/* Step 6: Remote Onboarding Training Videos, PDFs & Audio at Hiring Time */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
                    6. Attach Work Training Video / PDF / Audio (Optional)
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Send SOP videos, PDF guides, or voice instructions right at hiring time so
                    remote staff understand the job before starting.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer min-h-[36px]">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Video / PDF / Audio</span>
                  <input
                    type="file"
                    multiple
                    accept="video/*,audio/*,application/pdf,.pdf"
                    onChange={handleAttachTrainingFiles}
                    className="hidden"
                  />
                </label>
              </div>

              {stagedTraining.length > 0 && (
                <div className="space-y-2">
                  {stagedTraining.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-indigo-200 rounded-lg p-2.5 flex flex-wrap items-center gap-2"
                    >
                      {item.mediaType === 'video' ? (
                        <Film className="w-4 h-4 text-indigo-600 shrink-0" />
                      ) : item.mediaType === 'pdf' ? (
                        <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : (
                        <Headphones className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          setStagedTraining((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, title: e.target.value } : x
                            )
                          )
                        }
                        aria-label="Training material title"
                        className="flex-1 min-w-[140px] px-2 py-1 text-xs font-medium border border-slate-200 rounded"
                      />
                      <select
                        aria-label="Training language"
                        value={item.languageCode}
                        onChange={(e) =>
                          setStagedTraining((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, languageCode: e.target.value } : x
                            )
                          )
                        }
                        className="px-2 py-1 text-[11px] border border-slate-200 rounded bg-white"
                      >
                        <option value="en">English</option>
                        <option value="hi">Hindi</option>
                        <option value="te">Telugu</option>
                        <option value="ta">Tamil</option>
                        <option value="kn">Kannada</option>
                        <option value="mr">Marathi</option>
                        <option value="bn">Bengali</option>
                        <option value="gu">Gujarati</option>
                      </select>
                      <span className="text-[11px] font-mono text-slate-500">
                        {(item.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.title}`}
                        onClick={() =>
                          setStagedTraining((prev) => prev.filter((x) => x.id !== item.id))
                        }
                        className="p-1 text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transparent Wage & Platform Fee Breakdown */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-700">
                <span>Worker Receives (100% — Zero Worker Deduction)</span>
                <span className="font-mono tabular-nums font-bold text-emerald-700">
                  ₹{parsedAmount.toLocaleString('en-IN')} / {payUnit}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Platform B2B Escrow &amp; Compliance Fee (10%)</span>
                <span className="font-mono tabular-nums">
                  ₹{platformFee.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-sm font-bold text-slate-900">
                <span>Total Employer Commitment</span>
                <span className="font-mono tabular-nums">
                  ₹{totalEmployerCost.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                <IndianRupee className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Processing…'
                    : paymentMode === 'instant_upi'
                      ? `Confirm Hire & Pay ₹${parsedAmount.toLocaleString('en-IN')} Now`
                      : `Confirm Hire & Lock ₹${parsedAmount.toLocaleString('en-IN')} Escrow`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
