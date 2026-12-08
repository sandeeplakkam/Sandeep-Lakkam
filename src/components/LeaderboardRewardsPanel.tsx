import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Fuel,
  Gift,
  IndianRupee,
  Medal,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { getRewardTier, REWARD_PROGRAM_CATALOG } from '../lib/rewardsCatalog.ts';
import type {
  EmployeeLeaderboardEntry,
  RewardRedemptionRecord,
  WorkReviewRecord,
  WorkerProfile,
} from '../types/kaamnear.ts';

interface LeaderboardRewardsPanelProps {
  mode: 'worker' | 'employer';
  currentUserUid: string;
  myWorkerProfile: WorkerProfile | null;
  verifiedUpiId?: string;
  leaderboard: EmployeeLeaderboardEntry[];
  redemptions: RewardRedemptionRecord[];
  recentReviews: WorkReviewRecord[];
  onRefresh: () => Promise<void>;
  onOpenEkyc?: (reason?: string) => void;
}

const TIER_STYLES: Record<string, string> = {
  Platinum: 'bg-indigo-950 text-amber-300 border-amber-400/50',
  Gold: 'bg-amber-50 text-amber-900 border-amber-300',
  Silver: 'bg-slate-100 text-slate-800 border-slate-300',
  Bronze: 'bg-orange-50 text-orange-900 border-orange-200',
};

export const LeaderboardRewardsPanel: React.FC<LeaderboardRewardsPanelProps> = ({
  mode,
  currentUserUid,
  myWorkerProfile,
  verifiedUpiId,
  leaderboard,
  redemptions,
  recentReviews,
  onRefresh,
  onOpenEkyc,
}) => {
  const [redeemingKey, setRedeemingKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [customUpi, setCustomUpi] = useState(verifiedUpiId || myWorkerProfile?.upiId || '');

  const myPoints = myWorkerProfile?.rewardPoints ?? 0;
  const myLifetime = myWorkerProfile?.lifetimePoints ?? myPoints;
  const tierInfo = getRewardTier(myLifetime);
  const myRankEntry = leaderboard.find(
    (entry) =>
      entry.userUid === currentUserUid ||
      (myWorkerProfile && entry.workerId === myWorkerProfile.id)
  );

  const handleRedeem = async (rewardKey: string) => {
    setBanner(null);
    setRedeemingKey(rewardKey);
    try {
      const res = await apiFetch<{
        redemption: RewardRedemptionRecord;
        remainingPoints: number;
      }>('/api/rewards/redeem', {
        method: 'POST',
        body: {
          rewardKey,
          upiId: customUpi.trim() || verifiedUpiId || myWorkerProfile?.upiId,
        },
      });
      setBanner({
        tone: 'success',
        text: `Reward claimed! "${res.redemption.rewardTitle}" — Voucher/UPI Ref: ${res.redemption.voucherCode}. Remaining balance: ${res.remainingPoints} pts.`,
      });
      await onRefresh();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not redeem reward right now.',
      });
    } finally {
      setRedeemingKey(null);
    }
  };

  const topThree = leaderboard.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#1E2A4A] via-[#0F7B58] to-amber-600 text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
              <Trophy className="w-4 h-4" aria-hidden="true" />
              <span>All-India Employee Leaderboard &amp; Reward Program</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {mode === 'worker'
                ? 'Earn 5★ Ratings, Climb the Leaderboard & Claim UPI Cash Rewards'
                : 'Top-Rated Verified Employees Across India'}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl">
              Employees earn +120 pts per completed shift, +150 pts for 5★ employer feedback, +30 pts for completing remote training videos, and +25 pts for rating employers.
            </p>
          </div>

          {mode === 'worker' && (
            <div className="bg-white/15 backdrop-blur-xs border border-white/25 rounded-2xl p-4 min-w-[230px] space-y-2">
              <div className="flex items-center justify-between text-xs text-white/85">
                <span>My Reward Balance</span>
                <span className="font-bold text-amber-200">{tierInfo.tier} Tier</span>
              </div>
              <div className="font-mono tabular-nums text-2xl font-extrabold flex items-baseline gap-1.5">
                <span>{myPoints.toLocaleString('en-IN')}</span>
                <span className="text-xs font-semibold text-amber-200">pts</span>
              </div>
              <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-300 rounded-full transition-all"
                  style={{ width: `${tierInfo.progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/85">
                <span>{myRankEntry ? `Rank #${myRankEntry.rank}` : 'Active Member'}</span>
                <span>
                  {tierInfo.nextTier
                    ? `${tierInfo.progressPct}% to ${tierInfo.nextTier}`
                    : 'Max Platinum Tier'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-xs sm:text-sm font-medium ${
            banner.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Top 3 Employee Podium */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const medalColor =
              idx === 0
                ? 'from-amber-400 to-yellow-600 text-slate-950'
                : idx === 1
                  ? 'from-slate-200 to-slate-400 text-slate-900'
                  : 'from-orange-300 to-amber-700 text-white';
            return (
              <div
                key={entry.workerId}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={entry.selfieUrl}
                        alt={entry.fullName}
                        className="w-12 h-12 rounded-xl object-cover border-2 border-amber-300"
                      />
                      <span
                        className={`absolute -top-2 -left-2 w-6 h-6 rounded-full bg-gradient-to-br ${medalColor} text-xs font-extrabold flex items-center justify-center shadow`}
                      >
                        {entry.rank}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate flex items-center gap-1">
                        <span>{entry.fullName}</span>
                        {idx === 0 && <Crown className="w-4 h-4 text-amber-500 shrink-0" />}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{entry.baseArea}</div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-md border shrink-0 ${
                      TIER_STYLES[entry.tier] || TIER_STYLES.Bronze
                    }`}
                  >
                    {entry.tier}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                  <div>
                    <div className="font-mono tabular-nums text-sm font-bold text-slate-900 flex items-center justify-center gap-0.5">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      <span>{entry.rating.toFixed(1)}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">Rating</div>
                  </div>
                  <div>
                    <div className="font-mono tabular-nums text-sm font-bold text-emerald-700">
                      {entry.completedShifts}
                    </div>
                    <div className="text-[10px] text-slate-500">Shifts</div>
                  </div>
                  <div>
                    <div className="font-mono tabular-nums text-sm font-bold text-indigo-700">
                      {entry.lifetimePoints.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-slate-500">Points</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Employee Reward Program Catalog (Worker Mode) */}
      {mode === 'worker' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Gift className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Employee Reward Program — Redeem Your Points</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Instant UPI cash bonuses, petrol/EV vouchers, priority shift passes, and family health shields.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customUpi}
                onChange={(e) => setCustomUpi(e.target.value)}
                placeholder="Payout UPI ID (e.g. name@oksbi)"
                className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg min-h-[36px] w-52"
              />
              {onOpenEkyc && !verifiedUpiId && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenEkyc('Verify your Aadhaar-matched Bank & UPI ID to receive instant reward bonuses.')
                  }
                  className="px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer min-h-[36px] whitespace-nowrap"
                >
                  Link UPI
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {REWARD_PROGRAM_CATALOG.map((item) => {
              const canAfford = myPoints >= item.pointsCost;
              const Icon =
                item.category === 'fuel'
                  ? Fuel
                  : item.category === 'priority'
                    ? Sparkles
                    : item.category === 'protection'
                      ? ShieldCheck
                      : IndianRupee;
              return (
                <div
                  key={item.key}
                  className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-emerald-300 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                        {item.badgeText}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{item.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.subtitle}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="font-mono tabular-nums text-xs font-extrabold text-slate-900">
                      {item.pointsCost.toLocaleString('en-IN')} pts
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford || redeemingKey === item.key}
                      onClick={() => void handleRedeem(item.key)}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors min-h-[34px] ${
                        canAfford
                          ? 'bg-[#0F7B58] hover:bg-[#0B6346] text-white cursor-pointer'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {redeemingKey === item.key
                        ? 'Claiming…'
                        : canAfford
                          ? 'Redeem Now'
                          : `Need ${(item.pointsCost - myPoints).toLocaleString('en-IN')} more`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Claimed Rewards History */}
          {redemptions.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Your Redeemed Rewards &amp; UPI Bonuses ({redemptions.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {redemptions.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{rec.rewardTitle}</span>
                      </div>
                      <div className="font-mono text-[11px] text-emerald-800 mt-0.5">
                        Ref: {rec.voucherCode} · UPI: {rec.upiId}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="font-bold text-slate-900">-{rec.pointsCost} pts</div>
                      <div className="text-[10px] text-emerald-700 uppercase font-semibold">
                        {rec.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Ranked Employee Leaderboard Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>Ranked Employee Standings</span>
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {leaderboard.length} verified employees
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Rank</th>
                <th className="py-2.5 px-4">Employee</th>
                <th className="py-2.5 px-4">Tier</th>
                <th className="py-2.5 px-4">Rating</th>
                <th className="py-2.5 px-4">Shifts</th>
                <th className="py-2.5 px-4">Streak</th>
                <th className="py-2.5 px-4 text-right">Reward Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaderboard.map((row) => {
                const isMe =
                  row.userUid === currentUserUid ||
                  (myWorkerProfile && row.workerId === myWorkerProfile.id);
                return (
                  <tr
                    key={row.workerId}
                    className={isMe ? 'bg-emerald-50/60 font-semibold' : 'hover:bg-slate-50'}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900">
                      #{row.rank}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={row.selfieUrl}
                          alt={row.fullName}
                          className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-slate-900">
                            {row.fullName} {isMe ? '(You)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-500">{row.baseArea}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${
                          TIER_STYLES[row.tier] || TIER_STYLES.Bronze
                        }`}
                      >
                        {row.tier}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        {row.rating.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {row.completedShifts}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-orange-700">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-orange-500" />
                        {row.streakCount}d
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                      {row.lifetimePoints.toLocaleString('en-IN')} pts
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Mutual Work Reviews */}
      {recentReviews.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Recent Verified Post-Work Reviews ({recentReviews.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentReviews.slice(0, 8).map((rev) => (
              <div
                key={rev.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">
                      {rev.reviewerName} → {rev.targetName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {rev.workTitle} · {rev.reviewerRole === 'employer' ? 'Employer rated Employee' : 'Employee rated Employer'}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md shrink-0">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    <span>{rev.rating}.0</span>
                  </div>
                </div>
                {rev.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {rev.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 text-[10px] font-semibold bg-white border border-slate-200 rounded text-slate-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {rev.comment && <p className="text-slate-700 leading-relaxed">{rev.comment}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
