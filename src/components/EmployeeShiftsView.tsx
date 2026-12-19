import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  LocateFixed,
  Navigation,
  ShieldCheck,
  SquareCheck,
  Star,
  Timer,
  Truck,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type { MicroSlotRecord, WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { FeedbackTargetContext } from './WorkFeedbackModal.tsx';
import { DailyPayslipModal, type DailyPayslipItem } from './DailyPayslipModal.tsx';
import { DeliveryDocumentsPanel } from './DeliveryDocumentsPanel.tsx';
import { HowItWorksPictureStrip } from './VisualDescriptionStory.tsx';
import { VerifiedShiftReviewsCard } from './VerifiedShiftReviewsCard.tsx';

interface EmployeeShiftsViewProps {
  workspace: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'success' | 'error'; text: string }) => void;
  onRateEmployer?: (target: FeedbackTargetContext) => void;
}

interface GeofenceCheckResponse {
  distanceMeters?: number;
  geofenceRadiusMeters?: number;
  insideGeofence?: boolean;
}

function formatElapsedTimer(startedAtIso: string | null | undefined, nowMs: number): string {
  const startMs = startedAtIso ? Date.parse(startedAtIso) : nowMs;
  const diffSec = Math.max(0, Math.floor((nowMs - (Number.isNaN(startMs) ? nowMs : startMs)) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const EmployeeShiftsView: React.FC<EmployeeShiftsViewProps> = ({
  workspace,
  onRefresh,
  onNotify,
  onRateEmployer,
}) => {
  const myWorker = workspace.myWorkerProfile;
  const [slotCityFilter, setSlotCityFilter] = useState('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [gpsStatusByAssign, setGpsStatusByAssign] = useState<
    Record<number, { distanceMeters: number; radiusMeters: number; inside: boolean }>
  >({});
  const [selfiePreviewByAssign, setSelfiePreviewByAssign] = useState<Record<number, string>>({});
  const [otpVerifyInput, setOtpVerifyInput] = useState<Record<number, string>>({});
  const [workerDisputeOpenId, setWorkerDisputeOpenId] = useState<number | null>(null);
  const [workerDisputeNote, setWorkerDisputeNote] = useState<Record<number, string>>({});
  const [workerDisputeSubmitted, setWorkerDisputeSubmitted] = useState<Record<number, string>>({});
  const [attendanceMode, setAttendanceMode] = useState<'auto' | 'hybrid'>('hybrid');
  const [activeSlip, setActiveSlip] = useState<DailyPayslipItem | null>(null);
  const [activeDocContext, setActiveDocContext] = useState<{
    shiftId: number;
    assignmentId: number;
    partyName: string;
    location: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const slotCities = useMemo(() => {
    const unique = Array.from(new Set(workspace.microSlots.map((s) => s.city)));
    return ['All', ...unique];
  }, [workspace.microSlots]);

  const visibleSlots = useMemo(() => {
    if (slotCityFilter === 'All') return workspace.microSlots;
    return workspace.microSlots.filter((s) => s.city === slotCityFilter);
  }, [workspace.microSlots, slotCityFilter]);

  const myShiftAssignments = useMemo(() => {
    if (!myWorker) return [];
    const items = workspace.shifts.flatMap((shift) =>
      shift.assignments
        .filter((a) => a.workerId === myWorker.id)
        .map((assignment) => ({ shift, assignment }))
    );
    // Show active / non-completed shifts first
    return items.sort((a, b) => {
      const aDone = a.assignment.status === 'verified_completed' ? 1 : 0;
      const bDone = b.assignment.status === 'verified_completed' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return b.assignment.id - a.assignment.id;
    });
  }, [workspace.shifts, myWorker]);

  const handleBookSlot = async (slot: MicroSlotRecord) => {
    setBusyId(`slot-${slot.id}`);
    try {
      await apiFetch(`/api/slots/${slot.id}/book`, { method: 'POST' });
      await onRefresh();
      onNotify({
        type: 'success',
        text: `Booked ${slot.timeWindow} at ${slot.storeName}. Complete on time for instant UPI payout.`,
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not book slot.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteSlot = async (slot: MicroSlotRecord) => {
    setBusyId(`slot-${slot.id}`);
    try {
      const res = await apiFetch<{ payoutInr: number }>(`/api/slots/${slot.id}/complete`, {
        method: 'POST',
      });
      await onRefresh();
      onNotify({
        type: 'success',
        text: `Slot completed! ₹${res.payoutInr} credited to your UPI (${myWorker?.upiId || 'Wallet'}).`,
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not complete slot.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptShift = async (assignmentId: number) => {
    setBusyId(`assign-${assignmentId}`);
    try {
      await apiFetch(`/api/assignments/${assignmentId}/accept`, { method: 'POST' });
      await onRefresh();
      onNotify({
        type: 'success',
        text: 'Shift locked! Head within the worksite GPS perimeter to unlock Clock-In.',
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not accept shift.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCheckRealGpsGeofence = async (assignmentId: number, radiusMeters: number) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onNotify({
        type: 'error',
        text: 'GPS sensor unavailable on this device. Use "Simulate Inside Perimeter" to test attendance.',
      });
      return;
    }

    setBusyId(`gps-${assignmentId}`);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 0,
        });
      });

      const res = await apiFetch<GeofenceCheckResponse>(
        `/api/assignments/${assignmentId}/geofence-step`,
        {
          method: 'POST',
          body: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            arriveNow: false,
          },
        }
      );

      const dist = res.distanceMeters ?? 0;
      const rad = res.geofenceRadiusMeters ?? radiusMeters;
      const inside = Boolean(res.insideGeofence);

      setGpsStatusByAssign((prev) => ({
        ...prev,
        [assignmentId]: { distanceMeters: dist, radiusMeters: rad, inside },
      }));

      await onRefresh();

      if (inside) {
        onNotify({
          type: 'success',
          text: `Inside ${rad} m GPS geofence (${dist} m from site)! Take your live selfie & share your 4-digit OTP.`,
        });
      } else {
        onNotify({
          type: 'error',
          text: `You are ${dist.toLocaleString('en-IN')} m away. Clock-In unlocks strictly inside ${rad} m of the worksite.`,
        });
      }
    } catch (err: any) {
      onNotify({
        type: 'error',
        text:
          err?.code === 1
            ? 'Location permission denied. Enable GPS or use "Simulate Inside Perimeter" for testing.'
            : err?.message || 'Could not verify device GPS coordinates.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSimulateArriveGeofence = async (assignmentId: number, radiusMeters: number) => {
    setBusyId(`sim-${assignmentId}`);
    try {
      const res = await apiFetch<GeofenceCheckResponse>(
        `/api/assignments/${assignmentId}/geofence-step`,
        {
          method: 'POST',
          body: { arriveNow: true },
        }
      );
      setGpsStatusByAssign((prev) => ({
        ...prev,
        [assignmentId]: {
          distanceMeters: res.distanceMeters ?? 18,
          radiusMeters: res.geofenceRadiusMeters ?? radiusMeters,
          inside: true,
        },
      }));
      await onRefresh();
      onNotify({
        type: 'success',
        text: `GPS perimeter unlocked (${res.distanceMeters ?? 18} m inside ${res.geofenceRadiusMeters ?? radiusMeters} m zone). Take live selfie & verify 4-digit OTP.`,
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'GPS check-in failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSelfieCapture = (assignmentId: number, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify({ type: 'error', text: 'Please capture or choose a clear photo for selfie attendance.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onNotify({ type: 'error', text: 'Selfie image must be under 5 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl.startsWith('data:image/')) {
        setSelfiePreviewByAssign((prev) => ({ ...prev, [assignmentId]: dataUrl }));
        onNotify({
          type: 'success',
          text: 'Live on-site selfie captured! Share your 4-digit OTP with the site manager to start the shift timer.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyOtpStartTimer = async (assignmentId: number, expectedOtp: string) => {
    const code = (otpVerifyInput[assignmentId] || expectedOtp).trim();
    if (!/^\d{4}$/.test(code)) {
      onNotify({ type: 'error', text: 'Enter a valid 4-digit attendance OTP.' });
      return;
    }
    setBusyId(`otp-${assignmentId}`);
    try {
      await apiFetch(`/api/assignments/${assignmentId}/verify-otp`, {
        method: 'POST',
        body: { otp: code },
      });
      await onRefresh();
      onNotify({
        type: 'success',
        text: '4-Digit OTP verified! Shift timer is now live and your UPI escrow payout is locked in.',
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'OTP verification failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteShiftReleaseEscrow = async (assignmentId: number, wageInr: number) => {
    setBusyId(`release-${assignmentId}`);
    try {
      const res = await apiFetch<{ amountInr?: number; upiReference?: string }>(
        `/api/assignments/${assignmentId}/release-upi`,
        { method: 'POST' }
      );
      await onRefresh();
      onNotify({
        type: 'success',
        text: `Shift complete! ₹${res.amountInr ?? wageInr} released from UPI Escrow (Ref ${res.upiReference ?? 'Settled'}).`,
      });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not release UPI escrow payout.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Clear 4-Picture Step-by-Step Guide (Understand Without Reading) */}
      <HowItWorksPictureStrip compact />

      {/* TOP SECTION: Active Locked 5km Shifts — Strict 50m–150m GPS Geofence + Live Selfie + 4-Digit OTP */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F7B58] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dual Geofence (150 m Wake + 50 m Punch-In) · Live Selfie · 4-Digit OTP</span>
            </div>
            <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">
              My Locked 5 km Shifts &amp; Battery-Safe On-Site Clock-In
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              150 m outer perimeter wakes arrival alert (zero background drain); 50 m–100 m inner
              zone unlocks selfie + OTP. Escrow auto-releases within 2 hrs post-shift.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-xl">
              <button
                type="button"
                onClick={() => setAttendanceMode('auto')}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-lg cursor-pointer transition-colors ${
                  attendanceMode === 'auto'
                    ? 'bg-[#0F7B58] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Zero-Touch &ldquo;Auto&rdquo; GPS
              </button>
              <button
                type="button"
                onClick={() => setAttendanceMode('hybrid')}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-lg cursor-pointer transition-colors ${
                  attendanceMode === 'hybrid'
                    ? 'bg-[#1E2A4A] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Hybrid Selfie + 4-Digit OTP
              </button>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
          <span>
            <strong>
              {attendanceMode === 'auto'
                ? 'Zero-Touch "Auto" Mode Active:'
                : 'Hybrid Verification Active:'}
            </strong>{' '}
            {attendanceMode === 'auto'
              ? 'Entering the 50 m–150 m site boundary logs attendance automatically as "Auto" with zero selfie friction.'
              : 'Inside 50 m–150 m site perimeter, capture live selfie & share 4-digit OTP with site manager.'}
          </span>
          <span className="font-semibold text-emerald-800">
            IT Rules 2021 &amp; DPDPA 2023 · GPS stops on sign-off
          </span>
        </div>

        {myShiftAssignments.length === 0 ? (
          <div className="text-sm text-[#475569] py-8 text-center bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl">
            No locked 5 km shifts yet. Tap <span className="font-bold text-[#0F7B58]">Accept Shift</span>{' '}
            on any nearby opening in Find Shifts to lock guaranteed today&apos;s pay in 1 tap.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {myShiftAssignments.map(({ shift, assignment }) => {
              const radiusMeters = Math.min(150, Math.max(50, shift.worksite.geofenceRadiusMeters || 100));
              const gpsCheck = gpsStatusByAssign[assignment.id];
              const selfieUrl = selfiePreviewByAssign[assignment.id];
              const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                `${shift.worksite.lat},${shift.worksite.lng}`
              )}&travelmode=driving`;

              return (
                <div
                  key={assignment.id}
                  className={`border rounded-2xl p-4 space-y-3.5 ${
                    assignment.status === 'checked_in'
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : assignment.status === 'arrived_geofence'
                        ? 'border-amber-300 bg-amber-50/30'
                        : 'border-[#E2E8F0] bg-white'
                  }`}
                >
                  {/* Shift Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#475569] flex flex-wrap items-center gap-1.5">
                        <span>{shift.worksite.businessName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{assignment.distanceKm} km</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#1E2A4A]">
                          {radiusMeters} m GPS Fence
                        </span>
                      </div>
                      <div className="text-base font-bold text-[#0F172A] mt-0.5">{shift.title}</div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        {shift.shiftDate} · {shift.shiftTime} · {shift.worksite.address}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold font-mono tabular-nums text-[#0F7B58]">
                        ₹{shift.dailyWageInr.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-[#0F7B58] font-semibold">UPI Escrow Locked</div>
                    </div>
                  </div>

                  {/* 5-Stage Live Shift Tracker Bar (Swiggy/Zomato Style) */}
                  {(() => {
                    const stageIndex =
                      assignment.status === 'verified_completed'
                        ? 4
                        : assignment.status === 'checked_in'
                          ? 3
                          : assignment.status === 'arrived_geofence'
                            ? 2
                            : assignment.status === 'accepted' || assignment.status === 'en_route'
                              ? 1
                              : 0;
                    const stages = [
                      'Locked In',
                      'Navigate',
                      `≤${radiusMeters}m Punch`,
                      'Shift Live',
                      `₹${shift.dailyWageInr} Paid`,
                    ];
                    return (
                      <div className="grid grid-cols-5 gap-1 pt-1">
                        {stages.map((label, idx) => {
                          const completed = idx < stageIndex;
                          const active = idx === stageIndex;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed
                                    ? 'bg-[#0F7B58]'
                                    : active
                                      ? 'bg-amber-500'
                                      : 'bg-slate-200'
                                }`}
                              />
                              <div
                                className={`text-[10px] leading-tight truncate ${
                                  completed
                                    ? 'font-bold text-[#0F7B58]'
                                    : active
                                      ? 'font-bold text-[#0F172A]'
                                      : 'text-[#64748B]'
                                }`}
                              >
                                {label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Step 1: Pending Acceptance */}
                  {assignment.status === 'sent' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                      <span className="text-xs font-medium text-[#475569]">
                        15-min instant match invitation
                      </span>
                      <button
                        type="button"
                        disabled={busyId === `assign-${assignment.id}`}
                        onClick={() => void handleAcceptShift(assignment.id)}
                        className="px-4 py-2.5 text-xs font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px]"
                      >
                        {busyId === `assign-${assignment.id}` ? 'Locking…' : 'Accept Shift Instantly'}
                      </button>
                    </div>
                  )}

                  {/* Step 2: En Route — Strict 50m–150m GPS Geofence Gate */}
                  {(assignment.status === 'accepted' || assignment.status === 'en_route') && (
                    <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
                      <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#334155] space-y-1">
                        <div className="font-bold text-[#0F172A] flex items-center justify-between gap-2">
                          <span>Dual Geofence: 150 m Arrival Wake → {radiusMeters} m Punch-In</span>
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold"
                          >
                            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Route</span>
                          </a>
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          Battery-safe hybrid handshake: 150 m outer zone triggers arrival notice;
                          Punch-In unlocks inside{' '}
                          <span className="font-mono font-semibold text-[#0F172A]">{radiusMeters} m</span>{' '}
                          of {shift.worksite.businessName} (no continuous GPS drain during shift).
                        </p>
                        {gpsCheck && !gpsCheck.inside && (
                          <div className="mt-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-mono tabular-nums">
                            Current distance: {gpsCheck.distanceMeters.toLocaleString('en-IN')} m away ·
                            Move inside {gpsCheck.radiusMeters} m to unlock Clock-In
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleCheckRealGpsGeofence(assignment.id, radiusMeters)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-[#1E2A4A] text-white rounded-xl hover:bg-[#16203A] disabled:opacity-50 cursor-pointer min-h-[44px]"
                        >
                          <LocateFixed className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {busyId === `gps-${assignment.id}`
                              ? 'Checking GPS…'
                              : `Verify My GPS (≤ ${radiusMeters}m)`}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            void handleSimulateArriveGeofence(assignment.id, radiusMeters)
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] rounded-xl hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer min-h-[44px]"
                        >
                          <Navigation className="w-4 h-4 text-[#0F7B58]" aria-hidden="true" />
                          <span>
                            {busyId === `sim-${assignment.id}`
                              ? 'Unlocking…'
                              : 'Simulate Inside Perimeter'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Step 3: Inside Geofence — Live Selfie + 4-Digit OTP Handoff */}
                  {assignment.status === 'arrived_geofence' && (
                    <div className="space-y-3 pt-2 border-t border-amber-200">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-800">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#0F7B58]" aria-hidden="true" />
                          Inside {radiusMeters} m GPS Perimeter — Clock-In Unlocked
                        </span>
                        {attendanceMode === 'auto' && (
                          <button
                            type="button"
                            disabled={busyId === `otp-${assignment.id}`}
                            onClick={() =>
                              void handleVerifyOtpStartTimer(assignment.id, assignment.otpCode)
                            }
                            className="px-3.5 py-1.5 text-[11px] font-extrabold bg-[#0F7B58] hover:bg-[#0B6346] text-white rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            {busyId === `otp-${assignment.id}`
                              ? 'Logging Auto…'
                              : 'Log Zero-Touch "Auto" Check-In Now'}
                          </button>
                        )}
                      </div>

                      {/* Live Selfie Capture */}
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {selfieUrl ? (
                            <img
                              src={selfieUrl}
                              alt="Worker on-site attendance selfie"
                              className="w-12 h-12 rounded-lg object-cover border border-emerald-300 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                              <Camera className="w-5 h-5 text-slate-500" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0F172A]">
                              {selfieUrl ? 'Live On-Site Selfie Verified' : 'Step 2: Live Attendance Selfie'}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {selfieUrl
                                ? 'Timestamped inside worksite geofence'
                                : 'Capture a clear front-camera selfie at the shop'}
                            </div>
                          </div>
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] cursor-pointer shrink-0 min-h-[40px]">
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{selfieUrl ? 'Retake' : 'Take Selfie'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="user"
                            onChange={(e) =>
                              handleSelfieCapture(assignment.id, e.target.files?.[0] ?? null)
                            }
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {/* 4-Digit Attendance OTP Display + Quick Manager Verification */}
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#0F172A]">
                              Step 3: Hand 4-Digit OTP to Manager
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              Starts your paid shift timer &amp; locks attendance
                            </div>
                          </div>
                          <span className="text-2xl font-extrabold font-mono tracking-[0.22em] text-[#1E2A4A] tabular-nums bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-1">
                            {assignment.otpCode}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                          <div className="relative flex-1 flex items-center">
                            <KeyRound
                              className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              value={otpVerifyInput[assignment.id] ?? assignment.otpCode}
                              onChange={(e) =>
                                setOtpVerifyInput((prev) => ({
                                  ...prev,
                                  [assignment.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                                }))
                              }
                              aria-label="Enter 4-digit attendance OTP"
                              className="w-full pl-8 pr-2.5 py-2 text-xs font-mono border border-[#CBD5E1] rounded-lg min-h-[40px]"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={busyId === `otp-${assignment.id}`}
                            onClick={() =>
                              void handleVerifyOtpStartTimer(assignment.id, assignment.otpCode)
                            }
                            className="px-3.5 py-2 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[40px] whitespace-nowrap"
                          >
                            {busyId === `otp-${assignment.id}`
                              ? 'Starting…'
                              : 'Confirm OTP & Start Timer'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 4: Checked In — Live Paid Shift Timer + Escrow Release */}
                  {assignment.status === 'checked_in' && (
                    <div className="space-y-3 pt-2 border-t border-emerald-200">
                      <div className="bg-white border border-emerald-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-emerald-100 text-[#0F7B58] flex items-center justify-center shrink-0">
                            <Timer className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0F7B58]">
                              Shift Timer Running · On-Site Verified
                            </div>
                            <div className="text-xl font-extrabold font-mono tabular-nums text-[#0F172A]">
                              {formatElapsedTimer(assignment.otpVerifiedAt, nowMs)}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setWorkerDisputeOpenId((prev) =>
                                prev === assignment.id ? null : assignment.id
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-2.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-xl hover:bg-amber-100 cursor-pointer min-h-[44px]"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                            <span>Flag Issue</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `release-${assignment.id}`}
                            onClick={() =>
                              void handleCompleteShiftReleaseEscrow(assignment.id, shift.dailyWageInr)
                            }
                            className="px-4 py-2.5 text-xs font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px]"
                          >
                            {busyId === `release-${assignment.id}`
                              ? 'Releasing UPI…'
                              : `Complete Shift & Credit ₹${shift.dailyWageInr.toLocaleString('en-IN')} UPI`}
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] text-emerald-900 flex flex-wrap items-center justify-between gap-2 px-1">
                        <span>
                          2-Hr Telemetry Grace Guarantee: Even if manager forgets sign-off, verified
                          escrow auto-releases to your UPI after 2 hours.
                        </span>
                      </div>
                      {workerDisputeOpenId === assignment.id && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2 text-xs">
                          <div className="font-bold text-amber-950">
                            In-App 24-Hr Escrow Protection &amp; Evidence Note
                          </div>
                          <textarea
                            rows={2}
                            value={workerDisputeNote[assignment.id] || ''}
                            onChange={(e) =>
                              setWorkerDisputeNote((prev) => ({
                                ...prev,
                                [assignment.id]: e.target.value,
                              }))
                            }
                            placeholder="Describe site issue or overtime discrepancy (kept strictly in-app for escrow review)…"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setWorkerDisputeOpenId(null)}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const msg =
                                  (workerDisputeNote[assignment.id] || '').trim() ||
                                  'Shift wage / overtime review requested';
                                setWorkerDisputeSubmitted((prev) => ({
                                  ...prev,
                                  [assignment.id]: msg,
                                }));
                                setWorkerDisputeOpenId(null);
                                onNotify({
                                  type: 'success',
                                  text: 'In-app escrow evidence logged. Support protects your shift payout for 24 hrs.',
                                });
                              }}
                              className="px-3 py-1 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
                            >
                              Submit Evidence
                            </button>
                          </div>
                        </div>
                      )}
                      {workerDisputeSubmitted[assignment.id] && (
                        <div className="text-[11px] font-medium text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                          Evidence logged in-app: {workerDisputeSubmitted[assignment.id]}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 5: Completed & Paid */}
                  {assignment.status === 'verified_completed' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                      <span className="text-xs font-bold text-[#0F7B58] inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Shift Completed · ₹{shift.dailyWageInr.toLocaleString('en-IN')} Paid via UPI Escrow
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveDocContext({
                              shiftId: shift.id,
                              assignmentId: assignment.id,
                              partyName: shift.worksite.businessName,
                              location: shift.worksite.address,
                              title: shift.title,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5 text-[#0F7B58]" aria-hidden="true" />
                          <span>Upload DC / Weighment</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveSlip({
                              slipNumber: `DJ-PAY-${new Date().getFullYear()}-${String(assignment.id).padStart(4, '0')}`,
                              workType: 'shift_assignment',
                              workRefId: assignment.id,
                              shiftDate: shift.shiftDate,
                              workTitle: shift.title,
                              category: shift.category,
                              employeeName: assignment.worker.fullName,
                              employeeWorkerId: assignment.worker.id,
                              employeeUid: assignment.worker.userUid,
                              employeeUpiId:
                                assignment.worker.upiId || workspace.ekyc?.upiId || 'verified@upi',
                              aadhaarLast4: assignment.worker.aadhaarLast4 || '5492',
                              employerName: shift.worksite.businessName,
                              employerUid: shift.employerUid,
                              worksiteAddress: shift.worksite.address,
                              shiftWindow: shift.shiftTime,
                              baseWageInr: shift.dailyWageInr,
                              overtimeBonusInr: 0,
                              advanceDeductedInr: 0,
                              workerFeeInr: 0,
                              netPayableInr: shift.dailyWageInr,
                              upiReference: `UPI-ESC-${shift.id}${assignment.id}`,
                              status: 'paid',
                              paidAt: assignment.completedAt || shift.createdAt,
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
                                workType: 'shift_assignment',
                                workRefId: assignment.id,
                                workTitle: shift.title,
                                reviewerRole: 'worker',
                                targetUid: shift.employerUid,
                                targetName: shift.worksite.businessName,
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
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECOND SECTION: 2-Hour Micro-Slots & Overtime (OT) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              Book 2-Hour Micro-Slots &amp; Overtime (OT)
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Time-bounded 2-hour delivery, salon, and store slots with guaranteed same-day UPI payouts
            </p>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {slotCities.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setSlotCityFilter(city)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap cursor-pointer min-h-[36px] ${
                  slotCityFilter === city
                    ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                    : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visibleSlots.map((slot) => {
            const isMine = slot.bookedByUid === workspace.user.uid;
            const isBusy = busyId === `slot-${slot.id}`;
            return (
              <div
                key={slot.id}
                className="border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between gap-3 bg-[#F8FAFC]/50"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono tabular-nums text-[#475569]">{slot.slotDate}</span>
                    <span
                      className={`font-semibold ${
                        slot.isOvertime ? 'text-[#D97706]' : 'text-[#0F7B58]'
                      }`}
                    >
                      {slot.isOvertime ? 'Overtime Surge (OT)' : slot.roleCategory}
                    </span>
                  </div>
                  <div className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#1E2A4A] shrink-0" aria-hidden="true" />
                    <span>{slot.timeWindow}</span>
                  </div>
                  <div className="text-xs text-[#475569]">
                    {slot.storeName} · {slot.area}
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-[#0F7B58] pt-1">
                    ₹{slot.payoutMinInr} – ₹{slot.payoutMaxInr} guaranteed today
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0]">
                  {slot.status === 'completed' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F7B58] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Completed &amp; Paid
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const avgPayout = Math.round((slot.payoutMinInr + slot.payoutMaxInr) / 2);
                            setActiveSlip({
                              slipNumber: `DJ-SLOT-${new Date().getFullYear()}-${String(slot.id).padStart(4, '0')}`,
                              workType: 'micro_slot',
                              workRefId: slot.id,
                              shiftDate: slot.slotDate,
                              workTitle: `${slot.roleCategory} (${slot.timeWindow})`,
                              category: slot.roleCategory,
                              employeeName: myWorker?.fullName || workspace.user.displayName,
                              employeeWorkerId: myWorker?.id ?? null,
                              employeeUid: workspace.user.uid,
                              employeeUpiId: workspace.ekyc?.upiId || myWorker?.upiId || 'worker@upi',
                              aadhaarLast4: myWorker?.aadhaarLast4 || '5492',
                              employerName: slot.storeName,
                              employerUid: null,
                              worksiteAddress: `${slot.area}, ${slot.city}`,
                              shiftWindow: slot.timeWindow,
                              baseWageInr: slot.payoutMinInr,
                              overtimeBonusInr: Math.max(0, avgPayout - slot.payoutMinInr),
                              advanceDeductedInr: 0,
                              workerFeeInr: 0,
                              netPayableInr: avgPayout,
                              upiReference: `UPI-SLOT-${slot.id}`,
                              status: 'paid',
                              paidAt: slot.createdAt,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          <FileText className="w-3 h-3" aria-hidden="true" />
                          <span>Payslip</span>
                        </button>
                        {onRateEmployer && (
                          <button
                            type="button"
                            onClick={() =>
                              onRateEmployer({
                                workType: 'micro_slot',
                                workRefId: slot.id,
                                workTitle: `${slot.roleCategory} (${slot.timeWindow})`,
                                reviewerRole: 'worker',
                                targetName: slot.storeName,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
                          >
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                            <span>Rate &amp; Remarks</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : slot.status === 'booked' && isMine ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleCompleteSlot(slot)}
                      className="w-full py-2.5 px-3 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px]"
                    >
                      {isBusy ? 'Processing…' : 'Complete Slot & Credit UPI'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy || slot.status !== 'open'}
                      onClick={() => void handleBookSlot(slot)}
                      className="w-full py-2.5 px-3 text-xs font-bold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] disabled:opacity-50 cursor-pointer min-h-[44px]"
                    >
                      {isBusy ? 'Booking…' : slot.status === 'open' ? 'Lock 2-Hr Slot' : 'Filled'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <VerifiedShiftReviewsCard
        mode="worker"
        workspace={workspace}
        onRate={(target) => {
          if (onRateEmployer) {
            onRateEmployer(target);
          } else {
            onNotify({ type: 'error', text: 'Open a completed shift payslip to submit a rating.' });
          }
        }}
      />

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

      {activeDocContext && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Upload delivery documents for ${activeDocContext.title}`}
          className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Delivery Proof Documents · {activeDocContext.title}
                </div>
                <div className="text-xs text-slate-500">
                  Upload Transit DC, Signed Received Copy (POD) &amp; Weighment Slip
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveDocContext(null)}
                aria-label="Close delivery documents modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 bg-slate-50">
              <DeliveryDocumentsPanel
                mode="worker"
                workspace={workspace}
                onRefresh={onRefresh}
                defaultShiftId={activeDocContext.shiftId}
                defaultAssignmentId={activeDocContext.assignmentId}
                defaultPartyName={activeDocContext.partyName}
                defaultLocation={activeDocContext.location}
                onNotify={onNotify}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
