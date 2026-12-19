import React, { useMemo, useState } from 'react';
import {
  FileText,
  IndianRupee,
  MessageSquareText,
  Search,
  Star,
} from 'lucide-react';
import type { WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { FeedbackTargetContext } from './WorkFeedbackModal.tsx';
import { DailyPayslipModal, type DailyPayslipItem } from './DailyPayslipModal.tsx';

interface DailyPayslipsPanelProps {
  mode: 'worker' | 'employer';
  workspace: WorkspaceBootstrap;
  onGiveRatingRemarks: (target: FeedbackTargetContext) => void;
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function buildDailyPayslipsForWorkspace(
  workspace: WorkspaceBootstrap,
  mode: 'worker' | 'employer'
): DailyPayslipItem[] {
  const slips: DailyPayslipItem[] = [];
  const seenKeys = new Set<string>();
  const myWorker = workspace.myWorkerProfile;
  const advances = workspace.advanceRequests ?? [];

  // 1. Shift assignments (completed or released)
  for (const shift of workspace.shifts) {
    for (const assignment of shift.assignments) {
      const relevant =
        mode === 'employer'
          ? shift.employerUid === workspace.user.uid
          : myWorker
            ? assignment.workerId === myWorker.id
            : false;

      if (!relevant) continue;
      if (assignment.status !== 'verified_completed' && assignment.status !== 'checked_in') {
        continue;
      }

      const key = `shift-${assignment.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const matchedEscrow = workspace.escrowEntries.find(
        (e) => e.assignmentId === assignment.id || e.shiftId === shift.id
      );
      const matchedAdvance = advances.find(
        (a) =>
          a.shiftId === shift.id &&
          a.status === 'approved_paid' &&
          (!assignment.worker.userUid || a.workerUid === assignment.worker.userUid)
      );

      const baseWage = shift.dailyWageInr;
      const advanceDeducted = matchedAdvance ? Math.min(matchedAdvance.amountInr, Math.round(baseWage * 0.4)) : 0;
      const netPayable = Math.max(0, baseWage - advanceDeducted);

      slips.push({
        slipNumber: `DJ-PAY-${new Date().getFullYear()}-${String(assignment.id).padStart(4, '0')}`,
        workType: 'shift_assignment',
        workRefId: assignment.id,
        shiftDate: shift.shiftDate,
        workTitle: shift.title,
        category: shift.category,
        employeeName: assignment.worker.fullName,
        employeeWorkerId: assignment.worker.id,
        employeeUid: assignment.worker.userUid,
        employeeUpiId: assignment.worker.upiId || workspace.ekyc?.upiId || 'verified@upi',
        aadhaarLast4: assignment.worker.aadhaarLast4 || '4821',
        employerName: shift.worksite.businessName,
        employerUid: shift.employerUid,
        worksiteAddress: shift.worksite.address,
        shiftWindow: shift.shiftTime,
        baseWageInr: baseWage,
        overtimeBonusInr: 0,
        advanceDeductedInr: advanceDeducted,
        workerFeeInr: 0,
        netPayableInr: netPayable,
        upiReference: matchedEscrow?.upiReference || `UPI-ESC-${shift.id}${assignment.id}`,
        status: assignment.status === 'verified_completed' ? 'paid' : 'locked',
        paidAt: assignment.completedAt || matchedEscrow?.releasedAt || shift.createdAt,
      });
    }
  }

  // 2. Completed 2-hour micro-slots (worker mode)
  if (mode === 'worker') {
    for (const slot of workspace.microSlots) {
      if (slot.status !== 'completed' || slot.bookedByUid !== workspace.user.uid) continue;
      const key = `slot-${slot.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const avgPayout = Math.round((slot.payoutMinInr + slot.payoutMaxInr) / 2);
      slips.push({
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
    }
  }

  // 3. Released escrow entries not already matched to a shift assignment
  for (const entry of workspace.escrowEntries) {
    if (entry.status !== 'released') continue;
    if (entry.assignmentId && seenKeys.has(`shift-${entry.assignmentId}`)) continue;
    const key = `escrow-${entry.id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const matchedWorker = entry.workerId
      ? workspace.workers.find((w) => w.id === entry.workerId)
      : myWorker;

    slips.push({
      slipNumber: `DJ-UPI-${new Date().getFullYear()}-${String(entry.id).padStart(4, '0')}`,
      workType: 'daily_payslip',
      workRefId: entry.id,
      shiftDate: (entry.releasedAt || entry.createdAt).slice(0, 10),
      workTitle: entry.shiftTitle || `Daily Shift #${entry.shiftId}`,
      category: 'Verified Daily Shift',
      employeeName: matchedWorker?.fullName || workspace.user.displayName,
      employeeWorkerId: matchedWorker?.id ?? null,
      employeeUid: matchedWorker?.userUid ?? workspace.user.uid,
      employeeUpiId: matchedWorker?.upiId || workspace.ekyc?.upiId || 'verified@upi',
      aadhaarLast4: matchedWorker?.aadhaarLast4 || '5492',
      employerName:
        mode === 'employer'
          ? workspace.worksites[0]?.businessName || workspace.user.displayName
          : 'Verified Daily Jobs Employer',
      employerUid: entry.employerUid,
      worksiteAddress: workspace.worksites[0]?.address || matchedWorker?.baseArea || 'India',
      shiftWindow: 'Full Day Shift',
      baseWageInr: entry.amountInr,
      overtimeBonusInr: 0,
      advanceDeductedInr: 0,
      workerFeeInr: 0,
      netPayableInr: entry.amountInr,
      upiReference: entry.upiReference || `UPI-ESC-${entry.id}`,
      status: 'paid',
      paidAt: entry.releasedAt || entry.createdAt,
    });
  }

  // 4. Hired applications as daily wage slips when no shift slip exists yet
  const relevantApps =
    mode === 'worker'
      ? workspace.myApplications.filter((a) => a.status === 'hired')
      : workspace.employerApplications.filter((a) => a.status === 'hired');

  for (const app of relevantApps) {
    const key = `app-${app.id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const baseWage = app.job?.salaryPeriod === 'day' ? app.job.salaryMaxInr : Math.max(600, Math.round((app.job?.salaryMinInr ?? 18000) / 26));
    slips.push({
      slipNumber: `DJ-HIRE-${new Date().getFullYear()}-${String(app.id).padStart(4, '0')}`,
      workType: 'job_application',
      workRefId: app.id,
      shiftDate: app.updatedAt.slice(0, 10),
      workTitle: app.job?.title || app.preferredRole,
      category: app.job?.category || 'Daily Shift',
      employeeName: app.applicantName,
      employeeWorkerId: myWorker && app.applicantUid === workspace.user.uid ? myWorker.id : null,
      employeeUid: app.applicantUid,
      employeeUpiId: workspace.ekyc?.upiId || myWorker?.upiId || 'verified@upi',
      aadhaarLast4: myWorker?.aadhaarLast4 || '5492',
      employerName: app.job?.companyName || 'Verified Employer',
      employerUid: app.job?.employerUid || null,
      worksiteAddress: app.job ? `${app.job.locality}, ${app.job.city}` : app.applicantLocation,
      shiftWindow: app.job?.shiftTiming || '9:00 AM - 6:00 PM',
      baseWageInr: baseWage,
      overtimeBonusInr: 0,
      advanceDeductedInr: 0,
      workerFeeInr: 0,
      netPayableInr: baseWage,
      upiReference: `UPI-HIRE-${app.id}`,
      status: 'paid',
      paidAt: app.updatedAt,
    });
  }

  return slips.sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
}

export const DailyPayslipsPanel: React.FC<DailyPayslipsPanelProps> = ({
  mode,
  workspace,
  onGiveRatingRemarks,
}) => {
  const [search, setSearch] = useState('');
  const [activeSlip, setActiveSlip] = useState<DailyPayslipItem | null>(null);

  const allSlips = useMemo(
    () => buildDailyPayslipsForWorkspace(workspace, mode),
    [workspace, mode]
  );

  const filteredSlips = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allSlips;
    return allSlips.filter((s) =>
      `${s.slipNumber} ${s.workTitle} ${s.employeeName} ${s.employerName} ${s.upiReference} ${s.shiftDate}`
        .toLowerCase()
        .includes(q)
    );
  }, [allSlips, search]);

  const reviews = workspace.workReviews ?? [];

  const totalPaidInr = useMemo(
    () => allSlips.reduce((sum, s) => sum + s.netPayableInr, 0),
    [allSlips]
  );

  const findMyReview = (slip: DailyPayslipItem) =>
    reviews.find(
      (r) =>
        r.reviewerRole === mode &&
        ((r.workType === slip.workType && r.workRefId === slip.workRefId) ||
          (r.workType === 'daily_payslip' && r.workRefId === slip.workRefId))
    );

  const buildFeedbackTarget = (slip: DailyPayslipItem): FeedbackTargetContext =>
    mode === 'employer'
      ? {
          workType: slip.workType,
          workRefId: slip.workRefId,
          workTitle: slip.workTitle,
          reviewerRole: 'employer',
          targetWorkerId: slip.employeeWorkerId ?? null,
          targetUid: slip.employeeUid ?? null,
          targetName: slip.employeeName,
        }
      : {
          workType: slip.workType,
          workRefId: slip.workRefId,
          workTitle: slip.workTitle,
          reviewerRole: 'worker',
          targetUid: slip.employerUid ?? null,
          targetName: slip.employerName,
        };

  return (
    <div className="space-y-5">
      {/* Summary Header Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {mode === 'worker'
                ? 'Daily Payslips, Ratings & Remarks'
                : 'Employee Daily Payslips, Ratings & Remarks'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Download or print itemized daily UPI wage statements and submit star ratings with written remarks after every shift.
            </p>
          </div>
          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search slip no., shift, name, UPI…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Daily Payslips Issued</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {allSlips.length}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">
              {mode === 'worker' ? 'Total Slip Earnings Credited' : 'Total Daily Wages Disbursed'}
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-700">
              {formatInr(totalPaidInr)}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Ratings &amp; Remarks Logged</div>
            <div className="text-xl font-bold font-mono tabular-nums text-amber-700">
              {reviews.filter((r) => r.reviewerRole === mode).length}
            </div>
          </div>
        </div>
      </div>

      {/* Payslips Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredSlips.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">No daily payslips yet</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Once a shift, 2-hour micro-slot, or hired job is completed and settled via UPI Escrow, your downloadable Daily Payslip appears here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Payslip &amp; Date</th>
                  <th className="py-3 px-4">
                    {mode === 'employer' ? 'Employee & Role' : 'Employer & Role'}
                  </th>
                  <th className="py-3 px-4 text-right">Net Payout</th>
                  <th className="py-3 px-4">Rating &amp; Remarks</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSlips.map((slip) => {
                  const myReview = findMyReview(slip);
                  return (
                    <tr key={slip.slipNumber} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-slate-900">
                          {slip.slipNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {slip.shiftDate} · {slip.upiReference}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {mode === 'employer' ? slip.employeeName : slip.employerName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {slip.workTitle} · {slip.shiftWindow}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums text-sm font-bold text-emerald-700">
                          {formatInr(slip.netPayableInr)}
                        </div>
                        <div className="text-[11px] text-slate-500 capitalize">{slip.status}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        {myReview ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-amber-700">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                              <span>{myReview.rating}.0 / 5</span>
                            </div>
                            {myReview.comment && (
                              <div className="text-[11px] text-slate-600 truncate">
                                “{myReview.comment}”
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Pending rating &amp; remarks</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveSlip(slip)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer min-h-[36px]"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Daily Payslip</span>
                          </button>
                          {!myReview && (
                            <button
                              type="button"
                              onClick={() => onGiveRatingRemarks(buildFeedbackTarget(slip))}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors cursor-pointer min-h-[36px]"
                            >
                              <MessageSquareText className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                              <span>Rate &amp; Remarks</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DailyPayslipModal
        slip={activeSlip}
        viewerRole={mode}
        existingReviews={reviews}
        onClose={() => setActiveSlip(null)}
        onGiveRatingRemarks={(target) => {
          setActiveSlip(null);
          onGiveRatingRemarks(target);
        }}
      />
    </div>
  );
};
