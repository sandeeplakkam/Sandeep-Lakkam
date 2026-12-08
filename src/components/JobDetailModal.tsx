import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  EkycVerificationRecord,
  JobListingRecord,
  WorkerProfile,
} from '../types/kaamnear.ts';
import { getJobCategoryVisual } from '../lib/jobVisuals.ts';
import { buildGoogleMapsDirectionsUrl } from '../lib/contactUtils.ts';
import { ValidatedImage } from './ValidatedImage.tsx';
import { computeTodayShiftRates } from './InstantShiftLockModal.tsx';
import { VisualDescriptionStory } from './VisualDescriptionStory.tsx';

interface JobDetailModalProps {
  job: JobListingRecord;
  workerProfile: WorkerProfile | null;
  userDisplayName: string;
  alreadyApplied: boolean;
  ekyc?: EkycVerificationRecord | null;
  onOpenEkyc?: (reason?: string) => void;
  onInstantLock?: (job: JobListingRecord) => void;
  onNavigateOnMap?: (job: JobListingRecord) => void;
  onClose: () => void;
  onApply: (payload: {
    jobId: number;
    applicantName: string;
    applicantPhone: string;
    applicantGender: string;
    applicantAge: number;
    preferredRole: string;
    applicantLocation: string;
  }) => Promise<void>;
}

function formatSalaryLabel(job: JobListingRecord): string {
  const unit =
    job.salaryPeriod === 'month'
      ? 'per month'
      : job.salaryPeriod === 'day'
        ? 'per day'
        : job.salaryPeriod === 'slot'
          ? 'per slot'
          : 'per hour';
  return `₹${job.salaryMinInr.toLocaleString('en-IN')} – ₹${job.salaryMaxInr.toLocaleString('en-IN')} ${unit}`;
}

function formatJobTypeLabel(jobType: string): string {
  switch (jobType) {
    case 'full_time':
      return 'Full-Time';
    case 'part_time':
      return 'Part-Time';
    case 'daily_wage':
      return 'Daily Wage';
    case 'micro_slot':
      return '2-Hr Micro-Slots';
    case 'overtime':
      return 'Overtime (OT)';
    default:
      return 'Full-Time';
  }
}

export const JobDetailModal: React.FC<JobDetailModalProps> = ({
  job,
  workerProfile,
  userDisplayName,
  alreadyApplied,
  ekyc = null,
  onOpenEkyc,
  onInstantLock,
  onNavigateOnMap,
  onClose,
  onApply,
}) => {
  const todayRates = computeTodayShiftRates(job);
  const isEkycVerified = Boolean(
    ekyc &&
      ekyc.overallStatus === 'verified' &&
      ekyc.aadhaarVerified &&
      ekyc.panVerified &&
      ekyc.faceVerified &&
      ekyc.bankVerified &&
      ekyc.upiVerified &&
      ekyc.aadhaarBankLinked
  );
  const openingLocs = Array.isArray(job.openingLocations) ? job.openingLocations : [];
  const [selectedOpeningIdx, setSelectedOpeningIdx] = useState<number>(0);
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [applicantName, setApplicantName] = useState(
    workerProfile?.fullName || userDisplayName || ''
  );
  const [applicantPhone, setApplicantPhone] = useState(
    workerProfile?.phone || '+91 '
  );
  const [applicantGender, setApplicantGender] = useState('Any');
  const [applicantAge, setApplicantAge] = useState(25);
  const [applicantLocation, setApplicantLocation] = useState(
    openingLocs.length > 0
      ? `Opening #${openingLocs[0].openingNo}: ${openingLocs[0].label} (${openingLocs[0].locality}, ${openingLocs[0].city})`
      : workerProfile?.baseArea || `${job.locality}, ${job.city}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(alreadyApplied);

  const mapsDirectionsUrl = buildGoogleMapsDirectionsUrl(job.lat, job.lng);

  const handleConfirmApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isEkycVerified) {
      setError('Complete eKYC (Aadhaar OTP, PAN Card & Live Face Verification) before applying.');
      onOpenEkyc?.(
        `Complete Aadhaar OTP, PAN Card & Live Face Verification first to apply for "${job.title}".`
      );
      return;
    }
    if (!applicantName.trim() || applicantPhone.replace(/\D/g, '').length < 10) {
      setError('Please enter your full name and a valid 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      await onApply({
        jobId: job.id,
        applicantName: applicantName.trim(),
        applicantPhone: applicantPhone.trim(),
        applicantGender,
        applicantAge,
        preferredRole: job.category,
        applicantLocation: applicantLocation.trim() || job.city,
      });
      setSubmitted(true);
      setShowQuickForm(false);
    } catch (err: any) {
      setError(err?.message || 'Unable to submit application right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const visual = getJobCategoryVisual(job.category, job.title);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={job.title}
    >
      <div className="bg-white w-full sm:max-w-3xl max-h-[92vh] sm:rounded-2xl rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border border-slate-200">
        {/* Vibrant Photo Banner Header */}
        <div className="relative h-40 sm:h-44 w-full shrink-0 overflow-hidden">
          <ValidatedImage
            src={visual.imageUrl}
            alt={visual.alt}
            className="w-full h-full object-cover"
            fallbackLabel={job.category}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/50 to-slate-900/20" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close job details"
            className="absolute top-3 right-3 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-black/45 text-white hover:bg-black/65 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
            <div className="text-xs font-semibold text-emerald-300 flex flex-wrap items-center gap-1.5">
              <span>{job.companyName}</span>
              {job.isVerified && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Verified Employer</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatJobTypeLabel(job.jobType)}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5 leading-snug">
              {job.title}
            </h2>
            <div className="text-xs text-slate-200 mt-1 flex flex-wrap items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {job.locality}, {job.city}, {job.state}
                {job.pincode ? ` - ${job.pincode}` : ''}
              </span>
              {typeof job.distanceKm === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold text-amber-200">
                    {job.distanceKm} km away
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
          {/* Today's Guaranteed Shift Payout & Escrow Strip */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guaranteed Today&apos;s Shift Payout (Pre-Funded UPI Escrow)</span>
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#0F7B58] mt-0.5">
                ₹{todayRates.fullDay}/day{' '}
                <span className="text-xs font-medium text-slate-600">
                  · 2-hr ₹{todayRates.slot2Hr} · 4-hr ₹{todayRates.slot4Hr}
                </span>
              </div>
              {job.incentives && (
                <div className="text-xs text-[#334155] mt-1">{job.incentives}</div>
              )}
            </div>
            <div className="text-right text-xs text-[#475569] space-y-0.5">
              <div className="font-semibold text-[#0F172A] font-mono tabular-nums">
                {job.positions} Open Slots
              </div>
              <div className="text-emerald-700 font-semibold">100 m GPS + 4-Digit OTP</div>
            </div>
          </div>

          {/* 6-Picture Visual Description Storyboard (Understand Without Reading) */}
          <VisualDescriptionStory job={job} />

          {/* Core Job Details Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="border border-[#E2E8F0] rounded-lg p-3">
              <div className="text-[#64748B] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Shift Timings
              </div>
              <div className="font-semibold text-[#0F172A] mt-1">{job.shiftTiming}</div>
              <div className="text-[#64748B] mt-0.5">{job.workingDays}</div>
            </div>
            <div className="border border-[#E2E8F0] rounded-lg p-3">
              <div className="text-[#64748B] flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" /> Experience
              </div>
              <div className="font-semibold text-[#0F172A] mt-1">{job.experience}</div>
              <div className="text-[#64748B] mt-0.5">{job.education}</div>
            </div>
            <div className="border border-[#E2E8F0] rounded-lg p-3 col-span-2 sm:col-span-1">
              <div className="text-[#64748B] flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Work Mode &amp; Eligibility
              </div>
              <div className="font-semibold text-[#0F172A] mt-1">{job.workMode}</div>
              <div className="text-[#64748B] mt-0.5">Gender: {job.gender}</div>
            </div>
          </div>

          {/* Languages, Benefits & Work Address */}
          <div className="space-y-3 text-sm">
            <div>
              <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                Work Location &amp; HR Contact
              </div>
              <div className="text-[#0F172A] mt-1">{job.address}</div>
              <div className="text-xs text-[#475569] mt-1">
                Contact: <span className="font-medium text-[#0F172A]">{job.hrName}</span> ·{' '}
                <span className="font-mono tabular-nums">{job.hrPhone}</span>
              </div>
            </div>

            {openingLocs.length > 0 && (
              <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
                <div className="text-xs font-bold text-sky-950 uppercase tracking-wide">
                  Individual Job Locations by Opening No. ({openingLocs.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {openingLocs.map((loc, idx) => (
                    <div
                      key={loc.openingNo}
                      className={`p-2.5 rounded-lg border text-xs ${
                        selectedOpeningIdx === idx
                          ? 'bg-white border-sky-500 shadow-xs'
                          : 'bg-white/75 border-sky-200'
                      }`}
                    >
                      <div className="font-bold text-slate-900">
                        Opening #{loc.openingNo} · {loc.label}
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {loc.locality}, {loc.city}
                        {loc.pincode ? ` - ${loc.pincode}` : ''}
                      </div>
                      {loc.address && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {loc.address}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {job.advanceAvailable && (job.advanceMaxInr ?? 300) > 0 && (
              <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-950 font-medium">
                <strong>Petrol &amp; Travel Advance Available:</strong> Request up to{' '}
                <span className="font-mono font-bold">₹{job.advanceMaxInr ?? 300}</span> instant UPI
                advance for bike petrol, bus/auto fare, or work expenses once hired.
              </div>
            )}

            {job.requiredLanguages.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                  Languages Preferred
                </div>
                <div className="text-xs text-[#0F172A] mt-1">
                  {job.requiredLanguages.join(' · ')}
                </div>
              </div>
            )}

            {job.benefits.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                  Job Benefits
                </div>
                <div className="text-xs text-[#0F172A] mt-1">
                  {job.benefits.join(' · ')}
                </div>
              </div>
            )}
          </div>

          {/* eKYC Verification Gate Notice */}
          {!submitted && (
            isEkycVerified ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-900 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  eKYC Verified ({ekyc?.aadhaarMasked} · {ekyc?.panMasked} · Face Verified) — Eligible to apply
                </span>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Mandatory eKYC Required to Apply</div>
                    <p className="mt-0.5 text-amber-900">
                      Complete Aadhaar OTP, PAN Card &amp; Live Face Verification once to apply for this job.
                    </p>
                  </div>
                </div>
                {onOpenEkyc && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenEkyc(
                        `Complete Aadhaar OTP, PAN Card & Live Face Verification to apply for "${job.title}".`
                      )
                    }
                    className="px-3.5 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-md cursor-pointer shrink-0 min-h-[36px]"
                  >
                    Complete eKYC
                  </button>
                )}
              </div>
            )
          )}

          {/* Inline 10-Second Quick Apply Form */}
          {showQuickForm && !submitted && (
            <form
              onSubmit={handleConfirmApply}
              className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg p-4 space-y-3"
            >
              <div className="text-sm font-semibold text-[#0F172A]">
                Quick Apply — No Resume Needed
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Your Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={applicantPhone}
                    onChange={(e) => setApplicantPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {openingLocs.length > 0 ? 'Preferred Opening Location' : 'Current Area / City'}
                  </label>
                  {openingLocs.length > 0 ? (
                    <select
                      value={selectedOpeningIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setSelectedOpeningIdx(idx);
                        const chosen = openingLocs[idx];
                        if (chosen) {
                          setApplicantLocation(
                            `Opening #${chosen.openingNo}: ${chosen.label} (${chosen.locality}, ${chosen.city})`
                          );
                        }
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                    >
                      {openingLocs.map((loc, idx) => (
                        <option key={loc.openingNo} value={idx}>
                          Opening #{loc.openingNo} — {loc.label} ({loc.locality}, {loc.city})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={applicantLocation}
                      onChange={(e) => setApplicantLocation(e.target.value)}
                      placeholder="e.g. Madhapur, Hyderabad"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      Gender
                    </label>
                    <select
                      value={applicantGender}
                      onChange={(e) => setApplicantGender(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                    >
                      <option value="Any">Prefer not to say</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={65}
                      value={applicantAge}
                      onChange={(e) => setApplicantAge(Number(e.target.value))}
                      className="w-full px-2.5 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md font-mono"
                    />
                  </div>
                </div>
              </div>
              {error && <div className="text-xs text-[#DC2626] font-medium">{error}</div>}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQuickForm(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-[#E2E8F0] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-[#0F7B58] text-white rounded-md hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[40px]"
                >
                  {submitting ? 'Submitting…' : 'Confirm & Send Application'}
                </button>
              </div>
            </form>
          )}

          {/* Safety & Police Helpline Notice */}
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#92400E]">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
              <div>
                <span className="font-semibold">Job Seeker Safety Notice:</span> Never pay money,
                registration fees, or deposit charges for a job. In any emergency or fraud attempt,
                call Police 112 or Cyber Crime 1930.
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href="tel:112"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-red-600 hover:bg-red-700 text-white rounded-md whitespace-nowrap"
              >
                <Phone className="w-3 h-3" />
                Police 112
              </a>
              <a
                href="tel:1930"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-white border border-amber-300 text-amber-950 hover:bg-amber-100 rounded-md whitespace-nowrap"
              >
                <Phone className="w-3 h-3" />
                Fraud 1930
              </a>
            </div>
          </div>
        </div>

        {/* Sticky Action Footer — Strictly In-App Escrow Protected (Zero Off-Platform Phone Leakage) */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <Lock className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Escrow Protected · In-App Check-In Only</span>
            </span>
            {onNavigateOnMap && (
              <button
                type="button"
                onClick={() => onNavigateOnMap(job)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-blue-50 border border-blue-200 text-blue-900 rounded-md hover:bg-blue-100 min-h-[44px] cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 text-blue-700" />
                Live Route
              </button>
            )}
            <a
              href={mapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] text-[#0F172A] rounded-md hover:bg-[#F1F5F9] min-h-[44px]"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#1E2A4A]" />
              Google Maps
            </a>
          </div>

          {onInstantLock ? (
            <button
              type="button"
              onClick={() => onInstantLock(job)}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] cursor-pointer min-h-[44px]"
            >
              <Zap className="w-4 h-4" aria-hidden="true" />
              <span>Accept Shift Instantly (₹{todayRates.slot2Hr}+)</span>
            </button>
          ) : submitted ? (
            <div className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F7B58] bg-[#ECFDF5] border border-[#A7F3D0] rounded-md min-h-[44px]">
              <CheckCircle2 className="w-4 h-4" />
              Locked — Proceed to Clock-In
            </div>
          ) : !isEkycVerified ? (
            <button
              type="button"
              onClick={() =>
                onOpenEkyc?.(
                  `Complete Aadhaar OTP, PAN Card & Live Face Verification first to accept "${job.title}".`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-amber-600 text-white rounded-md hover:bg-amber-700 cursor-pointer min-h-[44px]"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Verify eKYC to Lock Shift</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowQuickForm(true)}
              className="px-5 py-2 text-sm font-semibold bg-[#0F7B58] text-white rounded-md hover:bg-[#0B6346] cursor-pointer min-h-[44px]"
            >
              Accept Shift
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
