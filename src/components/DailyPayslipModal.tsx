import React from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  MessageSquareText,
  Printer,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { WorkReviewRecord, WorkReviewType } from '../types/kaamnear.ts';
import type { FeedbackTargetContext } from './WorkFeedbackModal.tsx';

export interface DailyPayslipItem {
  slipNumber: string;
  workType: WorkReviewType;
  workRefId: number;
  shiftDate: string;
  workTitle: string;
  category: string;
  employeeName: string;
  employeeWorkerId?: number | null;
  employeeUid?: string | null;
  employeeUpiId: string;
  aadhaarLast4: string;
  employerName: string;
  employerUid?: string | null;
  worksiteAddress: string;
  shiftWindow: string;
  baseWageInr: number;
  overtimeBonusInr: number;
  advanceDeductedInr: number;
  workerFeeInr: number;
  netPayableInr: number;
  upiReference: string;
  status: 'paid' | 'locked' | 'completed';
  paidAt: string;
}

interface DailyPayslipModalProps {
  slip: DailyPayslipItem | null;
  viewerRole: 'worker' | 'employer';
  existingReviews: WorkReviewRecord[];
  onClose: () => void;
  onGiveRatingRemarks?: (target: FeedbackTargetContext) => void;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatDateLabel(raw: string): string {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const DailyPayslipModal: React.FC<DailyPayslipModalProps> = ({
  slip,
  viewerRole,
  existingReviews,
  onClose,
  onGiveRatingRemarks,
}) => {
  if (!slip) return null;

  const relatedReviews = existingReviews.filter(
    (r) =>
      (r.workType === slip.workType && r.workRefId === slip.workRefId) ||
      (r.workType === 'daily_payslip' && r.workRefId === slip.workRefId)
  );

  const mySubmittedReview = relatedReviews.find((r) => r.reviewerRole === viewerRole);
  const counterpartyReview = relatedReviews.find((r) => r.reviewerRole !== viewerRole);

  const handleDownloadHtmlPayslip = () => {
    const ratingBlock = relatedReviews
      .map(
        (rev) =>
          `<div style="margin-top:8px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
            <strong>${escapeHtml(rev.reviewerName)} (${rev.reviewerRole === 'employer' ? 'Employer' : 'Employee'})</strong>
            — <strong>${rev.rating}.0 / 5 ★</strong>
            ${rev.comment ? `<p style="margin:6px 0 0;color:#334155;">Remarks: ${escapeHtml(rev.comment)}</p>` : ''}
          </div>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Daily Payslip ${escapeHtml(slip.slipNumber)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 24px; background: #ffffff; }
  .sheet { max-width: 720px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; }
  .head { background: #0f172a; color: #ffffff; padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; }
  .body { padding: 24px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
  th, td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  td.num, th.num { text-align: right; font-family: ui-monospace, monospace; }
  .total { font-weight: 800; font-size: 16px; background: #ecfdf5; color: #065f46; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 13px; margin-bottom: 16px; }
  .meta { color: #475569; font-size: 12px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div style="font-size:18px;font-weight:800;">Daily Jobs — Digital Daily Payslip</div>
        <div style="font-size:12px;opacity:0.85;">Verified Pre-Funded UPI Escrow Wage Statement</div>
      </div>
      <div style="text-align:right;font-family:ui-monospace,monospace;font-size:12px;">
        <div><strong>${escapeHtml(slip.slipNumber)}</strong></div>
        <div>Date: ${escapeHtml(formatDateLabel(slip.shiftDate))}</div>
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div>
          <div class="meta">EMPLOYEE</div>
          <div><strong>${escapeHtml(slip.employeeName)}</strong></div>
          <div>UPI ID: ${escapeHtml(slip.employeeUpiId)}</div>
          <div>Aadhaar: XXXX-XXXX-${escapeHtml(slip.aadhaarLast4)}</div>
        </div>
        <div>
          <div class="meta">EMPLOYER / WORKSITE</div>
          <div><strong>${escapeHtml(slip.employerName)}</strong></div>
          <div>Role: ${escapeHtml(slip.workTitle)} (${escapeHtml(slip.category)})</div>
          <div>Shift: ${escapeHtml(slip.shiftWindow)}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr><th>Wage Component</th><th class="num">Amount (INR)</th></tr>
        </thead>
        <tbody>
          <tr><td>Base Daily Shift Wage</td><td class="num">${formatInr(slip.baseWageInr)}</td></tr>
          <tr><td>Overtime / Punctuality Bonus</td><td class="num">${formatInr(slip.overtimeBonusInr)}</td></tr>
          <tr><td>Petrol / Travel Advance Adjusted</td><td class="num">-${formatInr(slip.advanceDeductedInr)}</td></tr>
          <tr><td>Worker Platform Fee (Zero Fee Guarantee)</td><td class="num">₹0</td></tr>
          <tr class="total"><td>Net Daily Payout Credited via UPI</td><td class="num">${formatInr(slip.netPayableInr)}</td></tr>
        </tbody>
      </table>
      <p style="margin-top:16px;font-size:12px;color:#334155;">
        <strong>Settlement Reference:</strong> ${escapeHtml(slip.upiReference)} &nbsp;|&nbsp;
        <strong>Status:</strong> ${escapeHtml(slip.status.toUpperCase())} &nbsp;|&nbsp;
        <strong>Settled:</strong> ${escapeHtml(formatDateLabel(slip.paidAt))}
      </p>
      ${ratingBlock ? `<div style="margin-top:18px;"><div class="meta">RATINGS &amp; REMARKS</div>${ratingBlock}</div>` : ''}
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slip.slipNumber.toLowerCase()}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const feedbackTarget: FeedbackTargetContext =
    viewerRole === 'employer'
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-payslip-title"
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden my-auto">
        {/* Top Slip Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="daily-payslip-title" className="text-base font-bold leading-tight truncate">
                Daily Jobs · Digital Daily Payslip
              </h2>
              <div className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
                {slip.slipNumber} · {formatDateLabel(slip.shiftDate)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily payslip"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Slip Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Employee & Employer Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200 text-xs">
            <div className="space-y-1">
              <div className="text-slate-500 font-semibold">Employee Details</div>
              <div className="text-sm font-bold text-slate-900">{slip.employeeName}</div>
              <div className="text-slate-600 font-mono tabular-nums">
                UPI: {slip.employeeUpiId}
              </div>
              <div className="text-slate-500 font-mono tabular-nums">
                Aadhaar: XXXX-XXXX-{slip.aadhaarLast4}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 font-semibold">Employer &amp; Shift</div>
              <div className="text-sm font-bold text-slate-900">{slip.employerName}</div>
              <div className="text-slate-700">
                {slip.workTitle} · {slip.category}
              </div>
              <div className="text-slate-500">
                {slip.shiftWindow} · {slip.worksiteAddress}
              </div>
            </div>
          </div>

          {/* Itemized Daily Earnings Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Daily Wage Component</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 px-4 text-slate-800">Base Daily Shift Wage</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatInr(slip.baseWageInr)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-800">Overtime &amp; On-Time Bonus</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    +{formatInr(slip.overtimeBonusInr)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-800">Petrol / Travel Advance Adjusted</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                    -{formatInr(slip.advanceDeductedInr)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-800">
                    Platform Commission (Worker Zero-Fee Policy)
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    ₹0
                  </td>
                </tr>
                <tr className="bg-emerald-50/80">
                  <td className="py-3 px-4 font-bold text-emerald-950 flex items-center gap-1.5">
                    <IndianRupee className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>Net Daily Payout Credited</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-base sm:text-lg font-extrabold text-emerald-800">
                    {formatInr(slip.netPayableInr)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Settlement Proof Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                Status: <strong className="text-emerald-800 capitalize">{slip.status}</strong> · UPI Ref{' '}
                <strong className="font-mono text-slate-900">{slip.upiReference}</strong>
              </span>
            </div>
            <div className="inline-flex items-center gap-1 text-slate-500 font-mono tabular-nums">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span>Settled {formatDateLabel(slip.paidAt)}</span>
            </div>
          </div>

          {/* Ratings & Remarks Section on the Payslip */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <MessageSquareText className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <span>Shift Rating &amp; Remarks</span>
              </div>
              {!mySubmittedReview && onGiveRatingRemarks && (
                <button
                  type="button"
                  onClick={() => onGiveRatingRemarks(feedbackTarget)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-950 bg-amber-300 hover:bg-amber-200 rounded-lg transition-colors cursor-pointer min-h-[38px]"
                >
                  <Star className="w-3.5 h-3.5 fill-amber-600 text-amber-700" aria-hidden="true" />
                  <span>
                    {viewerRole === 'employer'
                      ? 'Give Rating & Remarks to Employee'
                      : 'Give Rating & Remarks to Employer'}
                  </span>
                </button>
              )}
            </div>

            {mySubmittedReview ? (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    Your Rating for {mySubmittedReview.targetName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-amber-800">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                    {mySubmittedReview.rating}.0 / 5
                  </span>
                </div>
                {mySubmittedReview.tags.length > 0 && (
                  <div className="text-slate-600">
                    Highlights: {mySubmittedReview.tags.join(' · ')}
                  </div>
                )}
                <p className="text-slate-800 leading-relaxed">
                  <strong>Remarks:</strong>{' '}
                  {mySubmittedReview.comment || 'No additional written remarks added.'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                You have not given a rating or remarks for this daily payslip yet. Your feedback updates the Employee Leaderboard immediately.
              </p>
            )}

            {counterpartyReview && (
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-950">
                    Received from {counterpartyReview.reviewerName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-emerald-800">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                    {counterpartyReview.rating}.0 / 5
                  </span>
                </div>
                {counterpartyReview.comment && (
                  <p className="text-emerald-950 leading-relaxed">
                    <strong>Remarks:</strong> {counterpartyReview.comment}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtmlPayslip}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-lg transition-colors cursor-pointer min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Payslip</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer min-h-[40px]"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer min-h-[40px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
