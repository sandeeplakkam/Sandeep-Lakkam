import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  Lock,
  Navigation,
  ShieldCheck,
  Star,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { INDIA_CITIES, JOB_CATEGORIES } from '../db/panIndiaJobsSeed.ts';
import { HERO_IMAGES } from '../lib/jobVisuals.ts';
import { ValidatedImage } from './ValidatedImage.tsx';
import { ComplianceKycCenter } from './ComplianceKycCenter.tsx';
import { WorkerComplianceVault } from './ComplianceVaultPanel.tsx';
import type { FeedbackTargetContext } from './WorkFeedbackModal.tsx';
import { DailyPayslipModal, type DailyPayslipItem } from './DailyPayslipModal.tsx';
import type { JobApplicationWithJob, WorkspaceBootstrap } from '../types/kaamnear.ts';

const APP_LANGUAGES = [
  'English',
  'हिन्दी (Hindi)',
  'తెలుగు (Telugu)',
  'தமிழ் (Tamil)',
  'ಕನ್ನಡ (Kannada)',
  'मराठी (Marathi)',
  'বাংলা (Bengali)',
  'ગુજરાતી (Gujarati)',
];

function formatApplicationStatus(status: JobApplicationWithJob['status']): {
  label: string;
  colorClass: string;
} {
  switch (status) {
    case 'shortlisted':
      return { label: 'Shortlisted', colorClass: 'text-[#0F7B58]' };
    case 'interview':
      return { label: 'Interview Scheduled', colorClass: 'text-[#0284C7]' };
    case 'hired':
      return { label: 'Hired', colorClass: 'text-[#15803D]' };
    case 'rejected':
      return { label: 'Not Selected', colorClass: 'text-[#DC2626]' };
    default:
      return { label: 'Applied', colorClass: 'text-[#475569]' };
  }
}

export const EmployeeApplicationsView: React.FC<{
  workspace: WorkspaceBootstrap;
  onBrowseJobs: () => void;
  onRateEmployer?: (target: FeedbackTargetContext) => void;
}> = ({ workspace, onBrowseJobs, onRateEmployer }) => {
  const myWorker = workspace.myWorkerProfile;
  const [payoutMode, setPayoutMode] = useState<'instant' | 'weekly'>('instant');
  const [activeSlip, setActiveSlip] = useState<DailyPayslipItem | null>(null);
  const attendancePct = myWorker?.attendancePct ?? 98;
  const isTopPro = attendancePct >= 95;
  const releasedPayouts = useMemo(
    () => workspace.escrowEntries.filter((e) => e.status === 'released'),
    [workspace.escrowEntries]
  );

  return (
    <div className="space-y-6">
      {/* Top Pro Algorithmic Trust Score & Micro-Fintech Payout Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center shadow-xs">
        <div className="lg:col-span-6 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F7B58]">
            <Award className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>
              {isTopPro
                ? 'Top Pro Tier Unlocked (>95% Attendance)'
                : 'Standard Tier · Reach 95% for Top Pro'}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            Algorithmic Trust Score:{' '}
            <span className="font-mono tabular-nums text-[#0F7B58]">{attendancePct}%</span> ·{' '}
            <span className="font-mono tabular-nums text-amber-700">
              {myWorker?.rating ?? 4.8}★
            </span>
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isTopPro
              ? 'Your reliability unlocks 0% instant withdrawal fees, first access to ₹1,000+ brand promoter shifts, and priority OT surge slots.'
              : 'Complete 3 consecutive on-time GPS-verified shifts to reach >95% attendance and unlock 0% instant UPI payout fees.'}
          </p>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>OT Surge Window Open · 2× Overtime Micro-Slots closing in 01:42:00</span>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setPayoutMode('instant')}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer transition-colors min-h-[82px] ${
              payoutMode === 'instant'
                ? 'bg-emerald-50/80 border-[#0F7B58]'
                : 'bg-white border-slate-200 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-[#0F7B58]" aria-hidden="true" />
                Same-Day Instant UPI
              </span>
              <span className="font-mono tabular-nums text-xs font-bold text-[#0F7B58]">
                {isTopPro ? '0% Fee' : '1.5% Fee'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              {isTopPro
                ? 'Top Pro waiver active — instant transfer to UPI at shift sign-off.'
                : 'Immediate credit to UPI within 60 seconds after shift sign-off.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setPayoutMode('weekly')}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer transition-colors min-h-[82px] ${
              payoutMode === 'weekly'
                ? 'bg-indigo-50/80 border-[#1E2A4A]'
                : 'bg-white border-slate-200 hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900">Weekly Auto-Payout</span>
              <span className="font-mono tabular-nums text-xs font-bold text-[#1E2A4A]">
                0% Fee
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Consolidated bank/UPI settlement every Monday morning with zero withdrawal charges.
            </p>
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50/70 border border-emerald-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-emerald-600" /> Total Earnings
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-950 mt-1">
            ₹{(myWorker?.totalEarningsInr ?? 0).toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-emerald-700 mt-1">UPI: {myWorker?.upiId || 'Not set'}</div>
        </div>

        <div className="bg-gradient-to-br from-indigo-50 to-sky-50/70 border border-indigo-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-indigo-800 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-indigo-600" /> Jobs Applied
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-950 mt-1">
            {workspace.myApplications.length}
          </div>
          <div className="text-xs text-indigo-700 mt-1">Across India</div>
        </div>

        <div className="bg-gradient-to-br from-orange-50 to-amber-50/70 border border-orange-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-orange-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-orange-600" /> Completed Shifts
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-orange-950 mt-1">
            {myWorker?.completedShifts ?? 0}
          </div>
          <div className="text-xs text-orange-700 mt-1">
            Streak: {myWorker?.streakCount ?? 0} on-time shifts
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-yellow-50/70 border border-amber-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-600" /> Reliability Score
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-950 mt-1">
            {myWorker?.attendancePct ?? 98}%
          </div>
          <div className="text-xs text-amber-800 mt-1">
            Rating {myWorker?.rating ?? 4.8} / 5.0
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Shift Requests &amp; Applications</h2>
            <p className="text-xs text-[#475569] mt-0.5">
              All employer payouts stay locked in in-app UPI Escrow — never pay cash or transact
              off-platform
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseJobs}
            className="px-3.5 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] cursor-pointer min-h-[40px]"
          >
            Find 5 km Shifts
          </button>
        </div>

        {workspace.myApplications.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <div className="text-sm font-semibold text-[#0F172A]">
              No shift requests yet
            </div>
            <p className="text-xs text-[#475569]">
              Tap Accept Shift on any nearby 5 km opening for instant lock-in and same-day UPI pay.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {workspace.myApplications.map((app) => {
              const statusMeta = formatApplicationStatus(app.status);
              const mapsDestination = app.job
                ? `${app.job.lat},${app.job.lng}`
                : app.applicantLocation;
              const mapsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                mapsDestination
              )}&travelmode=driving`;

              return (
                <div
                  key={app.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs flex flex-wrap items-center gap-1.5">
                      <span className={`font-semibold ${statusMeta.colorClass}`}>
                        {statusMeta.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#475569]">{app.job?.companyName || 'Employer'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#64748B]">
                        {app.job ? `${app.job.locality}, ${app.job.city}` : app.applicantLocation}
                      </span>
                    </div>
                    <div className="text-base font-bold text-[#0F172A]">
                      {app.job?.title || `Job #${app.jobId}`}
                    </div>
                    {app.hrNote && (
                      <div
                        className={`text-xs font-medium rounded-lg px-2.5 py-1.5 inline-block mt-1 ${
                          app.status === 'hired'
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                            : 'bg-slate-50 border border-slate-200 text-slate-700'
                        }`}
                      >
                        {app.status === 'hired' ? 'Confirmed Hire & Pay: ' : 'HR Note: '}
                        {app.hrNote}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {app.status === 'hired' && onRateEmployer && (
                      <button
                        type="button"
                        onClick={() =>
                          onRateEmployer({
                            workType: 'job_application',
                            workRefId: app.id,
                            workTitle: app.job?.title || `Job #${app.jobId}`,
                            reviewerRole: 'worker',
                            targetUid: app.job?.employerUid || null,
                            targetName: app.job?.companyName || 'Employer',
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer min-h-[40px]"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>Rate &amp; Remarks</span>
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg min-h-[40px]">
                      <Lock className="w-3.5 h-3.5 text-[#0F7B58]" aria-hidden="true" />
                      <span>Masked In-App · UPI Escrow</span>
                    </span>
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] min-h-[40px]"
                    >
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Navigate to Site</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {releasedPayouts.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[#0F7B58]" />
            Recent UPI Settlement Receipts
          </h3>
          <div className="divide-y divide-[#E2E8F0] text-sm">
            {releasedPayouts.map((entry) => (
              <div
                key={entry.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">
                    {entry.shiftTitle || `Shift #${entry.shiftId}`}
                  </div>
                  <div className="text-xs text-[#64748B] font-mono tabular-nums">
                    Ref: {entry.upiReference || 'Settled'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-bold font-mono tabular-nums text-[#0F7B58] mr-1">
                    +₹{entry.amountInr.toLocaleString('en-IN')}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSlip({
                        slipNumber: `DJ-UPI-${new Date().getFullYear()}-${String(entry.id).padStart(4, '0')}`,
                        workType: 'daily_payslip',
                        workRefId: entry.id,
                        shiftDate: (entry.releasedAt || entry.createdAt).slice(0, 10),
                        workTitle: entry.shiftTitle || `Shift #${entry.shiftId}`,
                        category: 'Verified Daily Shift',
                        employeeName: myWorker?.fullName || workspace.user.displayName,
                        employeeWorkerId: myWorker?.id ?? null,
                        employeeUid: workspace.user.uid,
                        employeeUpiId: workspace.ekyc?.upiId || myWorker?.upiId || 'verified@upi',
                        aadhaarLast4: myWorker?.aadhaarLast4 || '5492',
                        employerName: 'Verified Daily Jobs Employer',
                        employerUid: entry.employerUid,
                        worksiteAddress: myWorker?.baseArea || 'India',
                        shiftWindow: 'Full Day Shift',
                        baseWageInr: entry.amountInr,
                        overtimeBonusInr: 0,
                        advanceDeductedInr: 0,
                        workerFeeInr: 0,
                        netPayableInr: entry.amountInr,
                        upiReference: entry.upiReference || `UPI-ESC-${entry.id}`,
                        status: 'paid',
                        paidAt: entry.releasedAt || entry.createdAt,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Daily Payslip</span>
                  </button>
                  {onRateEmployer && (
                    <button
                      type="button"
                      onClick={() =>
                        onRateEmployer({
                          workType: 'daily_payslip',
                          workRefId: entry.id,
                          workTitle: entry.shiftTitle || `Shift #${entry.shiftId}`,
                          reviewerRole: 'worker',
                          targetUid: entry.employerUid,
                          targetName: 'Verified Daily Jobs Employer',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                      <span>Rate &amp; Remarks</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <DailyPayslipModal
        slip={activeSlip}
        viewerRole="worker"
        existingReviews={workspace.workReviews ?? []}
        onClose={() => setActiveSlip(null)}
        onGiveRatingRemarks={
          onRateEmployer
            ? (target) => {
                setActiveSlip(null);
                onRateEmployer(target);
              }
            : undefined
        }
      />
    </div>
  );
};

export const EmployeeProfileView: React.FC<{
  workspace: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'success' | 'error'; text: string }) => void;
}> = ({ workspace, onRefresh, onNotify }) => {
  const myWorker = workspace.myWorkerProfile;
  const [profileName, setProfileName] = useState(
    myWorker?.fullName || workspace.user.displayName
  );
  const [profilePhone, setProfilePhone] = useState(myWorker?.phone || '+91 98200 61500');
  const [profileCity, setProfileCity] = useState(myWorker?.baseArea || 'Hyderabad, Telangana');
  const [profileUpi, setProfileUpi] = useState(myWorker?.upiId || 'worker@okaxis');
  const [profileAadhaar, setProfileAadhaar] = useState(myWorker?.aadhaarLast4 || '5492');
  const [profileSkills, setProfileSkills] = useState<string[]>(
    myWorker?.skills ?? ['Delivery Boy', 'Warehouse', 'Helper']
  );
  const [profileLanguage, setProfileLanguage] = useState('English');
  const [savingProfile, setSavingProfile] = useState(false);

  const kycStorageKey = `dailyjobs_role_kyc_${workspace.user.uid}`;
  const [kycPersona, setKycPersona] = useState<'driver' | 'rider' | 'promoter' | 'daily_labour'>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return ['driver', 'rider', 'promoter', 'daily_labour'].includes(saved.persona)
        ? saved.persona
        : 'rider';
    } catch {
      return 'rider';
    }
  });
  const [drivingLicenceNo, setDrivingLicenceNo] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.dl === 'string' ? saved.dl : '';
    } catch {
      return '';
    }
  });
  const [vehicleRegNo, setVehicleRegNo] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.vehicle === 'string' ? saved.vehicle : '';
    } catch {
      return '';
    }
  });
  const [vehicleInsuranceNo, setVehicleInsuranceNo] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.insurance === 'string' ? saved.insurance : '';
    } catch {
      return '';
    }
  });
  const [pucCertNo, setPucCertNo] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.puc === 'string' ? saved.puc : '';
    } catch {
      return '';
    }
  });
  const [promoterPortfolio, setPromoterPortfolio] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.portfolio === 'string' ? saved.portfolio : '';
    } catch {
      return '';
    }
  });
  const [promoterIntroVideo, setPromoterIntroVideo] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.introVideo === 'string' ? saved.introVideo : '';
    } catch {
      return '';
    }
  });
  const [payoutBackupRef, setPayoutBackupRef] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(kycStorageKey) || '{}');
      return typeof saved.payoutBackup === 'string' ? saved.payoutBackup : '';
    } catch {
      return '';
    }
  });
  const [showComplianceCenter, setShowComplianceCenter] = useState(false);

  useEffect(() => {
    if (myWorker) {
      setProfileName(myWorker.fullName);
      setProfilePhone(myWorker.phone);
      setProfileCity(myWorker.baseArea);
      setProfileUpi(myWorker.upiId);
      setProfileAadhaar(myWorker.aadhaarLast4);
      setProfileSkills(myWorker.skills);
    }
  }, [myWorker?.id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      try {
        localStorage.setItem(
          kycStorageKey,
          JSON.stringify({
            persona: kycPersona,
            dl: drivingLicenceNo.trim(),
            vehicle: vehicleRegNo.trim(),
            insurance: vehicleInsuranceNo.trim(),
            puc: pucCertNo.trim(),
            portfolio: promoterPortfolio.trim(),
            introVideo: promoterIntroVideo.trim(),
            payoutBackup: payoutBackupRef.trim(),
          })
        );
      } catch {
        // Ignore storage quota errors
      }
      const matchedCity = INDIA_CITIES.find((c) =>
        profileCity.toLowerCase().includes(c.city.toLowerCase())
      );
      await apiFetch('/api/worker/profile', {
        method: 'PUT',
        body: {
          fullName: profileName,
          phone: profilePhone,
          aadhaarLast4: profileAadhaar,
          selfieUrl: myWorker?.selfieUrl || HERO_IMAGES.workerArjun,
          skills: profileSkills.length > 0 ? profileSkills : ['Helper'],
          baseArea: profileCity,
          baseLat: matchedCity?.lat ?? myWorker?.baseLat ?? 17.4401,
          baseLng: matchedCity?.lng ?? myWorker?.baseLng ?? 78.3489,
          upiId: profileUpi,
        },
      });
      await onRefresh();
      onNotify({ type: 'success', text: 'Your profile, KYC, and UPI payout details are saved.' });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not save profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-3xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Vibrant Worker Header Banner */}
      <div className="bg-gradient-to-r from-[#0F7B58] via-[#0D9488] to-[#0284C7] p-5 sm:p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/80 shrink-0 shadow-sm">
            <ValidatedImage
              src={myWorker?.selfieUrl || HERO_IMAGES.workerArjun}
              alt={profileName}
              className="w-full h-full object-cover"
              fallbackLabel={profileName}
            />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">{profileName}</h2>
            <div className="text-xs text-emerald-100 font-medium flex flex-wrap items-center gap-1.5 mt-0.5">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Aadhaar KYC Verified (•••• {profileAadhaar})</span>
              <span aria-hidden="true">·</span>
              <span>{myWorker?.attendancePct ?? 98}% Attendance</span>
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right text-xs text-white/90">
          <div className="font-semibold text-white flex items-center gap-1 sm:justify-end">
            <UserCheck className="w-4 h-4 text-amber-300" />
            Ready for 1-Tap Apply
          </div>
          <div>Auto-fills your applications across India</div>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-5">

      <form onSubmit={handleSaveProfile} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              required
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Preferred City / Area in India
            </label>
            <input
              type="text"
              list="profile-cities-list"
              value={profileCity}
              onChange={(e) => setProfileCity(e.target.value)}
              placeholder="e.g. Hyderabad, Mumbai, Bengaluru"
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
            <datalist id="profile-cities-list">
              {INDIA_CITIES.map((c) => (
                <option key={c.city} value={`${c.city}, ${c.state}`} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              UPI ID (Instant Daily Payouts)
            </label>
            <input
              type="text"
              required
              value={profileUpi}
              onChange={(e) => setProfileUpi(e.target.value)}
              placeholder="yourname@okaxis"
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Aadhaar Last 4 Digits
            </label>
            <input
              type="text"
              maxLength={4}
              value={profileAadhaar}
              onChange={(e) => setProfileAadhaar(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Preferred App Language
            </label>
            <select
              value={profileLanguage}
              onChange={(e) => setProfileLanguage(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white min-h-[44px]"
            >
              {APP_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-2">
            Select Your Job Skills
          </label>
          <div className="flex flex-wrap gap-2">
            {JOB_CATEGORIES.map((skill) => {
              const selected = profileSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() =>
                    setProfileSkills((prev) =>
                      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
                    )
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer min-h-[38px] ${
                    selected
                      ? 'bg-[#0F7B58] text-white border-[#0F7B58]'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        </div>

          {/* Persona-Specific Frontline Worker KYC */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-sky-50/80 via-white to-emerald-50/70 border border-sky-200 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-sky-950">
                  Role-Specific Frontline KYC Verification (By Persona)
                </div>
                <p className="text-xs text-sky-800 mt-0.5">
                  Select your work persona to add the matching verification details (Drivers:
                  Commercial DL/RC/Insurance/PUC; Riders: 2W DL/RC/Insurance; Promoters:
                  Portfolio/Self-Intro; Daily Labour: Aadhaar OTP / WhatsApp Voice).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowComplianceCenter(true)}
                className="px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer shrink-0"
              >
                Open Full KYC &amp; Compliance Vault
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'driver' as const, label: 'On-Demand Driver' },
                { id: 'rider' as const, label: 'Delivery Rider' },
                { id: 'promoter' as const, label: 'In-Store Promoter' },
                { id: 'daily_labour' as const, label: 'Daily Labour & Helper' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setKycPersona(p.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    kycPersona === p.id
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {(kycPersona === 'driver' || kycPersona === 'rider') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {kycPersona === 'driver'
                      ? 'Commercial / Transport Driving Licence No.'
                      : 'Two-Wheeler Driving Licence No.'}
                  </label>
                  <input
                    type="text"
                    value={drivingLicenceNo}
                    onChange={(e) => setDrivingLicenceNo(e.target.value.toUpperCase())}
                    placeholder="e.g. TS09 20210045123"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vehicle Registration Certificate (RC) No.
                  </label>
                  <input
                    type="text"
                    value={vehicleRegNo}
                    onChange={(e) => setVehicleRegNo(e.target.value.toUpperCase())}
                    placeholder="e.g. KA03 ER 5432"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Active Vehicle Insurance Policy No.
                  </label>
                  <input
                    type="text"
                    value={vehicleInsuranceNo}
                    onChange={(e) => setVehicleInsuranceNo(e.target.value.toUpperCase())}
                    placeholder="e.g. INS-2026-882910"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono min-h-[42px]"
                  />
                </div>
                {kycPersona === 'driver' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pollution Under Control (PUC) Cert No.
                    </label>
                    <input
                      type="text"
                      value={pucCertNo}
                      onChange={(e) => setPucCertNo(e.target.value.toUpperCase())}
                      placeholder="e.g. PUC-MH-2026-4412"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono min-h-[42px]"
                    />
                  </div>
                )}
              </div>
            )}

            {kycPersona === 'promoter' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Digital Portfolio / Photo Link
                  </label>
                  <input
                    type="url"
                    value={promoterPortfolio}
                    onChange={(e) => setPromoterPortfolio(e.target.value)}
                    placeholder="https://drive.google.com/…"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Self-Intro Video / Screening Note
                  </label>
                  <input
                    type="text"
                    value={promoterIntroVideo}
                    onChange={(e) => setPromoterIntroVideo(e.target.value)}
                    placeholder="e.g. 45-sec retail intro recorded"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-h-[42px]"
                  />
                </div>
              </div>
            )}

            {kycPersona === 'daily_labour' && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                Low-friction onboarding active: Your Aadhaar 18+ OTP (•••• {profileAadhaar}) and
                WhatsApp/Voice screening are sufficient to accept daily-wage shifts immediately.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bank Passbook / Cancelled Cheque Ref (Backup to UPI for Same-Day Payout)
              </label>
              <input
                type="text"
                value={payoutBackupRef}
                onChange={(e) => setPayoutBackupRef(e.target.value)}
                placeholder="e.g. SBI A/c ••••4410 · IFSC SBIN0001234 (Optional)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono min-h-[42px]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-semibold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6145] disabled:opacity-50 cursor-pointer min-h-[44px]"
            >
              {savingProfile ? 'Saving…' : 'Save Profile & KYC'}
            </button>
          </div>
        </form>
      </div>

      <WorkerComplianceVault
        workspace={workspace}
        onOpenEkyc={() => setShowComplianceCenter(true)}
      />

      <ComplianceKycCenter
        open={showComplianceCenter}
        onClose={() => setShowComplianceCenter(false)}
        workspace={workspace}
        role="worker"
        initialTab="worker_kyc"
        onNotify={onNotify}
      />
    </div>
  );
};
