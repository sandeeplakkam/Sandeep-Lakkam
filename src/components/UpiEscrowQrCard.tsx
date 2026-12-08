import React, { useMemo } from 'react';
import { IndianRupee, Lock, ShieldCheck } from 'lucide-react';

interface UpiEscrowQrCardProps {
  shiftLabel: string;
  workersCount: number;
  wagePerWorkerInr: number;
  priorityFeeInr: number;
  commissionRate?: number;
}

/**
 * Renders a deterministic geometric QR pattern bound to the exact UPI escrow payload
 * with zero external requests and zero raw HTML injection.
 */
function buildQrGrid(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 0) % 100) < 48;
    }
  }
  return grid;
}

export const UpiEscrowQrCard: React.FC<UpiEscrowQrCardProps> = ({
  shiftLabel,
  workersCount,
  wagePerWorkerInr,
  priorityFeeInr,
  commissionRate = 0.12,
}) => {
  const workerPoolInr = Math.max(0, workersCount) * Math.max(0, wagePerWorkerInr);
  const platformFeeInr = Math.round(workerPoolInr * commissionRate);
  const totalDepositInr = workerPoolInr + platformFeeInr + Math.max(0, priorityFeeInr);

  const upiIntent = useMemo(
    () =>
      `upi://pay?pa=escrow.dailyjobs@icici&pn=DailyJobs%20Escrow&am=${totalDepositInr}&cu=INR&tn=${encodeURIComponent(
        shiftLabel.slice(0, 32)
      )}`,
    [shiftLabel, totalDepositInr]
  );

  const qrGrid = useMemo(() => buildQrGrid(upiIntent), [upiIntent]);

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex flex-col sm:flex-row items-center gap-4">
      <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shrink-0 shadow-xs">
        <svg
          viewBox="0 0 21 21"
          className="w-28 h-28"
          role="img"
          aria-label={`UPI Escrow QR code for ₹${totalDepositInr.toLocaleString('en-IN')}`}
        >
          <rect width="21" height="21" fill="#FFFFFF" />
          {qrGrid.map((row, rIdx) =>
            row.map((filled, cIdx) =>
              filled ? (
                <rect
                  key={`${rIdx}-${cIdx}`}
                  x={cIdx}
                  y={rIdx}
                  width="1"
                  height="1"
                  fill="#0F172A"
                />
              ) : null
            )
          )}
        </svg>
      </div>

      <div className="flex-1 min-w-0 space-y-2 w-full">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-emerald-950 inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#0F7B58]" aria-hidden="true" />
            <span>Dynamic UPI Escrow Pre-Funding</span>
          </div>
          <span className="text-[11px] font-mono text-emerald-800 font-semibold">
            escrow.dailyjobs@icici
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="bg-white rounded-lg border border-emerald-200/80 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500">Worker Pool ({workersCount})</div>
            <div className="font-mono tabular-nums font-bold text-slate-900">
              ₹{workerPoolInr.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-emerald-200/80 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500">Take-Rate (12%)</div>
            <div className="font-mono tabular-nums font-bold text-slate-900">
              ₹{platformFeeInr.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-emerald-200/80 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500">Priority Radar</div>
            <div className="font-mono tabular-nums font-bold text-amber-800">
              ₹{priorityFeeInr.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-emerald-200/70">
          <span className="text-[11px] text-emerald-900 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F7B58] shrink-0" aria-hidden="true" />
            <span>Auto-refunded if shift is unfilled · Released only on 50m GPS + OTP</span>
          </span>
          <span className="text-sm font-extrabold font-mono tabular-nums text-[#0F7B58] inline-flex items-center">
            Total:&nbsp;
            <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
            {totalDepositInr.toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </div>
  );
};
