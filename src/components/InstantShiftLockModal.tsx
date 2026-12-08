import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  Lock,
  MapPin,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type { EkycVerificationRecord, JobListingRecord } from '../types/kaamnear.ts';

interface InstantLockResult {
  shift: {
    id: number;
    title: string;
    dailyWageInr: number;
    shiftTime: string;
  };
  assignment: {
    id: number;
    otpCode: string;
    distanceKm: number;
    etaMins: number;
  };
  worksite: {
    businessName: string;
    address: string;
    geofenceRadiusMeters: number;
  };
  escrow: {
    upiReference: string | null;
    amountInr: number;
    platformFeeInr: number;
  };
  otpCode: string;
  guaranteedPayoutInr: number;
  platformFeeInr: number;
  geofenceRadiusMeters: number;
  slotLabel: string;
}

export function computeTodayShiftRates(job: JobListingRecord): {
  slot2Hr: number;
  slot4Hr: number;
  fullDay: number;
  defaultHours: 2 | 4 | 8;
} {
  const baseDaily =
    job.salaryPeriod === 'month'
      ? Math.max(450, Math.min(1200, Math.round(job.salaryMinInr / 24)))
      : job.salaryPeriod === 'slot'
        ? Math.max(200, job.salaryMinInr)
        : job.salaryPeriod === 'hour'
          ? Math.max(120, job.salaryMinInr) * 8
          : Math.max(350, job.salaryMinInr);

  const slot2Hr = Math.max(180, Math.min(400, Math.round(baseDaily * 0.38)));
  const slot4Hr = Math.max(300, Math.min(600, Math.round(baseDaily * 0.62)));
  const fullDay = baseDaily;

  const defaultHours: 2 | 4 | 8 =
    job.jobType === 'micro_slot' ? 2 : job.jobType === 'part_time' ? 4 : 8;

  return { slot2Hr, slot4Hr, fullDay, defaultHours };
}

interface InstantShiftLockModalProps {
  job: JobListingRecord | null;
  userCoords: { lat: number; lng: number } | null;
  ekyc: EkycVerificationRecord | null;
  onClose: () => void;
  onLocked: (summaryText: string) => Promise<void>;
  onGoToClockIn: () => void;
  onNavigateToJob?: (job: JobListingRecord) => void;
  onOpenEkyc?: (reason?: string) => void;
}

export const InstantShiftLockModal: React.FC<InstantShiftLockModalProps> = ({
  job,
  userCoords,
  ekyc,
  onClose,
  onLocked,
  onGoToClockIn,
  onNavigateToJob,
  onOpenEkyc,
}) => {
  const rates = useMemo(
    () => (job ? computeTodayShiftRates(job) : { slot2Hr: 220, slot4Hr: 380, fullDay: 650, defaultHours: 4 as const }),
    [job]
  );
  const [selectedHours, setSelectedHours] = useState<2 | 4 | 8>(rates.defaultHours);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedResult, setLockedResult] = useState<InstantLockResult | null>(null);

  if (!job) return null;

  const isBasicKycReady = Boolean(
    ekyc && (ekyc.overallStatus === 'verified' || ekyc.aadhaarVerified)
  );

  const selectedPayout =
    selectedHours === 2 ? rates.slot2Hr : selectedHours === 4 ? rates.slot4Hr : rates.fullDay;

  const handleConfirmLock = async () => {
    setError(null);
    setLocking(true);
    try {
      const res = await apiFetch<InstantLockResult>(`/api/jobs/${job.id}/instant-lock`, {
        method: 'POST',
        body: {
          slotDurationHours: selectedHours,
          ...(userCoords ? { lat: userCoords.lat, lng: userCoords.lng } : {}),
        },
      });
      setLockedResult(res);
      await onLocked(
        `Shift locked instantly! ₹${res.guaranteedPayoutInr} held in UPI escrow. Check-in OTP: ${res.otpCode}`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to lock shift right now.');
    } finally {
      setLocking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Instant Shift Lock for ${job.title}`}
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Instant Shift Lock-In · Under 15 Min Match</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5 leading-snug">
              {job.title}
            </h2>
            <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
              <span>{job.companyName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {job.locality}, {job.city}
              </span>
              {typeof job.distanceKm === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {job.distanceKm} km away
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instant shift sheet"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {lockedResult ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Shift Locked! Head to Worksite Now</span>
                </div>
                <p className="text-xs text-emerald-900/90 leading-relaxed">
                  Employer pre-funded{' '}
                  <strong className="font-mono tabular-nums">
                    ₹{lockedResult.guaranteedPayoutInr}
                  </strong>{' '}
                  in platform UPI escrow ({lockedResult.escrow.upiReference}). Arrive within{' '}
                  <strong className="font-mono tabular-nums">
                    {lockedResult.geofenceRadiusMeters} m
                  </strong>{' '}
                  GPS geofence to unlock Clock-In.
                </p>
              </div>

              <div className="bg-slate-900 text-white rounded-2xl p-5 text-center space-y-1.5">
                <div className="text-xs text-slate-300">
                  Your 4-Digit On-Site Attendance Check-In OTP
                </div>
                <div className="text-4xl font-bold font-mono tracking-[0.28em] tabular-nums text-amber-300">
                  {lockedResult.otpCode}
                </div>
                <div className="text-[11px] text-slate-400">
                  Share this OTP with {lockedResult.worksite.businessName} after entering the{' '}
                  {lockedResult.geofenceRadiusMeters} m GPS geofence to start your paid timer.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToClockIn();
                  }}
                  className="w-full py-3 px-4 text-sm font-bold bg-emerald-700 text-white rounded-xl hover:bg-emerald-800 cursor-pointer min-h-[48px] flex items-center justify-center gap-1.5"
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span>Open GPS Clock-In</span>
                </button>
                {onNavigateToJob && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToJob(job);
                    }}
                    className="w-full py-3 px-4 text-sm font-semibold bg-slate-100 text-slate-900 border border-slate-300 rounded-xl hover:bg-slate-200 cursor-pointer min-h-[48px] flex items-center justify-center gap-1.5"
                  >
                    <Navigation className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    <span>Navigate on Maps</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Select Today's Micro-Slot / Daily Shift Horizon */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Choose Today&apos;s Guaranteed Shift Slot
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { hours: 2 as const, label: '2-Hr Micro', pay: rates.slot2Hr },
                      { hours: 4 as const, label: '4-Hr Slot', pay: rates.slot4Hr },
                      { hours: 8 as const, label: 'Full Day', pay: rates.fullDay },
                    ] as const
                  ).map((opt) => {
                    const active = selectedHours === opt.hours;
                    return (
                      <button
                        key={opt.hours}
                        type="button"
                        onClick={() => setSelectedHours(opt.hours)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer min-h-[68px] ${
                          active
                            ? 'bg-emerald-50 border-emerald-600 ring-1 ring-emerald-600'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-700">{opt.label}</div>
                        <div className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                          ₹{opt.pay}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pre-Funded UPI Escrow Guarantee Box */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <Lock className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>Pre-Funded In-App UPI Escrow</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-bold text-emerald-700">
                    ₹{selectedPayout} Guaranteed Today
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>No off-platform cash risk — employer funds escrow upfront</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>100 m GPS Geofence + Live Selfie &amp; 4-digit OTP verifies attendance</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Zero HR wait — shift locks immediately, arrive within 15–30 mins</span>
                  </div>
                </div>
              </div>

              {!isBasicKycReady && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-950">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Verify Aadhaar + UPI eKYC for instant same-day payouts.</span>
                  </div>
                  {onOpenEkyc && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEkyc('Verify your Aadhaar & UPI ID to receive instant escrow payouts.');
                      }}
                      className="px-2.5 py-1.5 text-xs font-bold bg-amber-600 text-white rounded-lg hover:bg-amber-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Verify KYC
                    </button>
                  )}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Thumb-Zone CTA */}
        {!lockedResult && (
          <div className="p-4 border-t border-slate-200 bg-white">
            <button
              type="button"
              disabled={locking}
              onClick={() => void handleConfirmLock()}
              className="w-full h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              <IndianRupee className="w-4 h-4" aria-hidden="true" />
              <span>
                {locking
                  ? 'Locking Shift & Escrow…'
                  : `Accept Shift Instantly — Earn ₹${selectedPayout} Today`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
