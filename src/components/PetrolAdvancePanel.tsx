import React, { useState } from 'react';
import {
  Bus,
  CheckCircle2,
  Clock,
  Fuel,
  IndianRupee,
  Send,
  Utensils,
  Wrench,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type {
  AdvancePurpose,
  AdvanceRequestRecord,
  JobApplicationWithJob,
  JobListingRecord,
  ShiftWithDetails,
  WorkerProfile,
} from '../types/kaamnear.ts';

interface PetrolAdvancePanelProps {
  mode: 'worker' | 'employer';
  currentUserUid: string;
  advances: AdvanceRequestRecord[];
  verifiedUpiId?: string;
  myWorkerProfile?: WorkerProfile | null;
  myApplications?: JobApplicationWithJob[];
  myEmployerJobs?: JobListingRecord[];
  shifts?: ShiftWithDetails[];
  workers?: WorkerProfile[];
  onRefresh: () => Promise<void>;
  onOpenEkyc?: (reason?: string) => void;
}

const PURPOSES: {
  id: AdvancePurpose;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'petrol', label: 'Bike Petrol / EV', hint: 'Fuel for delivery or site commute', icon: Fuel },
  { id: 'travel', label: 'Bus / Auto / Train', hint: 'Daily travel fare to worksite', icon: Bus },
  { id: 'meals', label: 'Shift Meals', hint: 'Lunch / tiffin during long shifts', icon: Utensils },
  { id: 'tools', label: 'Tools / Safety Gear', hint: 'Gloves, parts, or small supplies', icon: Wrench },
];

const QUICK_AMOUNTS = [100, 200, 300, 500, 1000];

export const PetrolAdvancePanel: React.FC<PetrolAdvancePanelProps> = ({
  mode,
  currentUserUid,
  advances,
  verifiedUpiId,
  myWorkerProfile,
  myApplications = [],
  myEmployerJobs = [],
  shifts = [],
  workers = [],
  onRefresh,
  onOpenEkyc,
}) => {
  const [purpose, setPurpose] = useState<AdvancePurpose>('petrol');
  const [amountInr, setAmountInr] = useState<number>(200);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [upiInput, setUpiInput] = useState(verifiedUpiId || myWorkerProfile?.upiId || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const handleSubmitAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!Number.isFinite(amountInr) || amountInr < 50 || amountInr > 5000) {
      setBanner({
        tone: 'error',
        text: 'Enter a valid advance amount between ₹50 and ₹5,000.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'worker') {
        const matchedApp = myApplications.find((a) => String(a.jobId) === selectedJobId);
        const workTitle =
          matchedApp?.job?.title ||
          shifts[0]?.title ||
          'Daily Work Shift — Petrol & Travel Advance';
        const employerUid = matchedApp?.job?.employerUid || shifts[0]?.employerUid || null;

        await apiFetch<AdvanceRequestRecord>('/api/advances', {
          method: 'POST',
          body: {
            purpose,
            amountInr,
            workTitle,
            jobId: matchedApp?.jobId ?? null,
            employerUid,
            workerUpiId: upiInput.trim() || verifiedUpiId || myWorkerProfile?.upiId,
            workerName: myWorkerProfile?.fullName || undefined,
            note: note.trim(),
            autoApprove: false,
          },
        });
        setNote('');
        setBanner({
          tone: 'success',
          text: `Requested ₹${amountInr} ${purpose} advance! Employer has been notified for instant UPI transfer.`,
        });
      } else {
        // Employer directly disbursing petrol/travel advance to a worker
        const chosenWorker = workers.find((w) => String(w.id) === selectedWorkerId) || workers[0];
        const chosenJob = myEmployerJobs.find((j) => String(j.id) === selectedJobId) || myEmployerJobs[0];
        await apiFetch<AdvanceRequestRecord>('/api/advances', {
          method: 'POST',
          body: {
            purpose,
            amountInr,
            workTitle: chosenJob?.title || 'Direct Petrol & Travel Advance',
            jobId: chosenJob?.id ?? null,
            workerName: chosenWorker?.fullName || 'Hired Employee',
            workerUpiId: upiInput.trim() || chosenWorker?.upiId || 'employee@oksbi',
            note: note.trim() || 'Direct employer petrol & travel support',
            autoApprove: true,
          },
        });
        setNote('');
        setBanner({
          tone: 'success',
          text: `Sent ₹${amountInr} instant UPI ${purpose} advance to ${chosenWorker?.fullName || 'Employee'}!`,
        });
      }
      await onRefresh();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not process advance request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmployerDecision = async (id: number, status: 'approved_paid' | 'rejected') => {
    setActionId(id);
    setBanner(null);
    try {
      const updated = await apiFetch<AdvanceRequestRecord>(`/api/advances/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      setBanner({
        tone: 'success',
        text:
          status === 'approved_paid'
            ? `Approved & Paid ₹${updated.amountInr} via Instant UPI (${updated.upiReference}) to ${updated.workerName}!`
            : `Declined advance request #${id}.`,
      });
      await onRefresh();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not update advance status.',
      });
    } finally {
      setActionId(null);
    }
  };

  const relevantAdvances =
    mode === 'worker'
      ? advances.filter((a) => a.workerUid === currentUserUid)
      : advances;
  const totalPaid = relevantAdvances
    .filter((a) => a.status === 'approved_paid')
    .reduce((sum, a) => sum + a.amountInr, 0);
  const pendingCount = relevantAdvances.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-emerald-700 text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-100">
              <Fuel className="w-4 h-4" aria-hidden="true" />
              <span>Instant Petrol, Travel &amp; Work Expense Advances</span>
            </div>
            <h2 className="text-xl font-extrabold mt-0.5">
              {mode === 'worker'
                ? 'Request Petrol & Travel Advance Before Work'
                : 'Approve Employee Petrol & Travel Advances via Instant UPI'}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1 max-w-2xl">
              {mode === 'worker'
                ? 'Need money for bike petrol, bus/auto fare, shift meals, or tools? Request ₹50–₹5,000 directly to your Aadhaar-verified UPI ID.'
                : 'Support your hired staff with instant petrol, commute, or meal advances (auto-adjusted in final shift payout).'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 shrink-0 font-mono tabular-nums text-xs">
            <div className="bg-white/15 border border-white/25 rounded-xl px-3.5 py-2.5">
              <div className="text-white/80">Total Paid</div>
              <div className="text-base font-extrabold">₹{totalPaid.toLocaleString('en-IN')}</div>
            </div>
            <div className="bg-white/15 border border-white/25 rounded-xl px-3.5 py-2.5">
              <div className="text-white/80">Pending</div>
              <div className="text-base font-extrabold">{pendingCount}</div>
            </div>
          </div>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium ${
            banner.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Request / Direct Send Form */}
      <form
        onSubmit={(e) => void handleSubmitAdvance(e)}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            {mode === 'worker'
              ? 'New Petrol / Travel Advance Request'
              : 'Send Direct Petrol / Travel Advance to Staff (Instant UPI)'}
          </h3>
          {mode === 'worker' && onOpenEkyc && !verifiedUpiId && (
            <button
              type="button"
              onClick={() =>
                onOpenEkyc('Verify your Aadhaar-matched Bank & UPI ID for instant petrol advance payouts.')
              }
              className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-300 px-3 py-1 rounded-lg hover:bg-amber-100 cursor-pointer"
            >
              Verify Aadhaar UPI First
            </button>
          )}
        </div>

        {/* Purpose Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {PURPOSES.map((p) => {
            const Icon = p.icon;
            const active = purpose === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPurpose(p.id)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-orange-50 border-orange-500 text-orange-950'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? 'text-orange-600' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <div className="text-xs font-bold mt-1.5">{p.label}</div>
                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">{p.hint}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount (₹50 – ₹5,000) *
            </label>
            <div className="relative">
              <IndianRupee className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={50}
                max={5000}
                step={10}
                value={amountInr}
                onChange={(e) => setAmountInr(Number(e.target.value))}
                className="w-full pl-8 pr-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl min-h-[42px]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountInr(amt)}
                  className={`px-2 py-0.5 text-[11px] font-mono font-bold rounded border cursor-pointer ${
                    amountInr === amt
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>

          {mode === 'worker' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Linked Job / Shift
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white min-h-[42px]"
              >
                <option value="">Active Work Shift</option>
                {myApplications.map((a) => (
                  <option key={a.id} value={String(a.jobId)}>
                    {a.job?.title || `Job #${a.jobId}`} ({a.status})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Employee *
              </label>
              <select
                value={selectedWorkerId}
                onChange={(e) => {
                  setSelectedWorkerId(e.target.value);
                  const w = workers.find((item) => String(item.id) === e.target.value);
                  if (w?.upiId) setUpiInput(w.upiId);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white min-h-[42px]"
              >
                {workers.map((w) => (
                  <option key={w.id} value={String(w.id)}>
                    {w.fullName} ({w.baseArea})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {mode === 'worker' ? 'Your Verified UPI ID *' : 'Employee UPI ID *'}
            </label>
            <input
              type="text"
              value={upiInput}
              onChange={(e) => setUpiInput(e.target.value)}
              placeholder="e.g. name@oksbi"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl min-h-[42px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Note (Route / Reason)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. 2L petrol for delivery route"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl min-h-[42px]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl disabled:opacity-50 cursor-pointer min-h-[44px]"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>
              {submitting
                ? 'Processing…'
                : mode === 'worker'
                  ? `Request ₹${amountInr} Advance`
                  : `Pay ₹${amountInr} Instant UPI Advance`}
            </span>
          </button>
        </div>
      </form>

      {/* Advance Ledger / Approval Queue */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {mode === 'worker' ? 'My Advance Requests & UPI Receipts' : 'Employee Advance Requests Queue'}
          </h3>
          <span className="text-xs font-mono text-slate-500">
            {relevantAdvances.length} record(s)
          </span>
        </div>

        {relevantAdvances.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No petrol or travel advance requests yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {relevantAdvances.map((adv) => {
              const isPaid = adv.status === 'approved_paid';
              const isRejected = adv.status === 'rejected';
              return (
                <div
                  key={adv.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-slate-900">
                        ₹{adv.amountInr.toLocaleString('en-IN')}
                      </span>
                      <span className="uppercase px-2 py-0.5 text-[10px] font-bold rounded bg-orange-50 text-orange-800 border border-orange-200">
                        {adv.purpose}
                      </span>
                      <span className="font-bold text-slate-800">{adv.workerName}</span>
                      <span className="text-slate-500">· {adv.workTitle}</span>
                    </div>
                    <div className="text-slate-600 flex flex-wrap items-center gap-3">
                      <span className="font-mono text-[11px]">UPI: {adv.workerUpiId}</span>
                      {adv.note && <span>“{adv.note}”</span>}
                      {adv.upiReference && (
                        <span className="font-mono text-emerald-700 font-semibold">
                          UTR: {adv.upiReference}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isPaid ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Paid via UPI</span>
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Declined</span>
                      </span>
                    ) : mode === 'employer' ? (
                      <>
                        <button
                          type="button"
                          disabled={actionId === adv.id}
                          onClick={() => void handleEmployerDecision(adv.id, 'approved_paid')}
                          className="px-3.5 py-2 text-xs font-bold bg-[#0F7B58] hover:bg-[#0B6346] text-white rounded-lg cursor-pointer min-h-[36px]"
                        >
                          {actionId === adv.id ? 'Paying…' : 'Approve & Pay UPI'}
                        </button>
                        <button
                          type="button"
                          disabled={actionId === adv.id}
                          onClick={() => void handleEmployerDecision(adv.id, 'rejected')}
                          className="px-3 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer min-h-[36px]"
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Awaiting Employer UPI</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
