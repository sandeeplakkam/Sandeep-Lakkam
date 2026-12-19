import React, { useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Fuel,
  Gift,
  IndianRupee,
  Medal,
  MessageSquareText,
  Search,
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
import type { FeedbackTargetContext } from './WorkFeedbackModal.tsx';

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
  onRateEmployee?: (target: FeedbackTargetContext) => void;
}

type LeaderboardSortKey = 'earnings' | 'rating' | 'combined' | 'shifts';

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function getProgressWidthClass(pct: number): string {
  if (pct >= 95) return 'w-full';
  if (pct >= 80) return 'w-5/6';
  if (pct >= 65) return 'w-4/6';
  if (pct >= 50) return 'w-1/2';
  if (pct >= 35) return 'w-2/6';
  if (pct >= 15) return 'w-1/6';
  if (pct > 0) return 'w-1/12';
  return 'w-0';
}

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
  onRateEmployee,
}) => {
  const [redeemingKey, setRedeemingKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [customUpi, setCustomUpi] = useState(verifiedUpiId || myWorkerProfile?.upiId || '');
  const [sortBy, setSortBy] = useState<LeaderboardSortKey>('earnings');
  const [searchQuery, setSearchQuery] = useState('');

  const myPoints = myWorkerProfile?.rewardPoints ?? 0;
  const myLifetime = myWorkerProfile?.lifetimePoints ?? myPoints;
  const tierInfo = getRewardTier(myLifetime);

  const reviewStatsByWorkerId = useMemo(() => {
    const map = new Map<number, { count: number; latestRemark?: string }>();
    for (const rev of recentReviews) {
      if (rev.targetType === 'worker' && rev.targetWorkerId != null) {
        const cur = map.get(rev.targetWorkerId) ?? { count: 0 };
        cur.count += 1;
        if (!cur.latestRemark && rev.comment.trim()) {
          cur.latestRemark = rev.comment.trim();
        }
        map.set(rev.targetWorkerId, cur);
      }
    }
    return map;
  }, [recentReviews]);

  const sortedLeaderboard = useMemo(() => {
    const copy = [...leaderboard];
    copy.sort((a, b) => {
      if (sortBy === 'earnings') {
        if (b.totalEarningsInr !== a.totalEarningsInr) {
          return b.totalEarningsInr - a.totalEarningsInr;
        }
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.completedShifts - a.completedShifts;
      }
      if (sortBy === 'rating') {
        if (b.rating !== a.rating) return b.rating - a.rating;
        if (b.totalEarningsInr !== a.totalEarningsInr) {
          return b.totalEarningsInr - a.totalEarningsInr;
        }
        return b.completedShifts - a.completedShifts;
      }
      if (sortBy === 'shifts') {
        if (b.completedShifts !== a.completedShifts) {
          return b.completedShifts - a.completedShifts;
        }
        if (b.totalEarningsInr !== a.totalEarningsInr) {
          return b.totalEarningsInr - a.totalEarningsInr;
        }
        return b.rating - a.rating;
      }
      // combined score (reward points + earnings + rating)
      if (b.lifetimePoints !== a.lifetimePoints) {
        return b.lifetimePoints - a.lifetimePoints;
      }
      if (b.totalEarningsInr !== a.totalEarningsInr) {
        return b.totalEarningsInr - a.totalEarningsInr;
      }
      return b.rating - a.rating;
    });
    return copy.map((entry, idx) => ({
      ...entry,
      displayRank: idx + 1,
    }));
  }, [leaderboard, sortBy]);

  const filteredLeaderboard = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedLeaderboard;
    return sortedLeaderboard.filter((entry) =>
      `${entry.fullName} ${entry.baseArea} ${entry.tier} ${entry.skills.join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [sortedLeaderboard, searchQuery]);

  const myRankEntry = sortedLeaderboard.find(
    (entry) =>
      entry.userUid === currentUserUid ||
      (myWorkerProfile && entry.workerId === myWorkerProfile.id)
  );

  const summaryStats = useMemo(() => {
    if (leaderboard.length === 0) {
      return { totalPoolEarnings: 0, topEarnings: 0, avgRating: 0 };
    }
    const totalPoolEarnings = leaderboard.reduce((sum, e) => sum + e.totalEarningsInr, 0);
    const topEarnings = Math.max(...leaderboard.map((e) => e.totalEarningsInr));
    const avgRating =
      leaderboard.reduce((sum, e) => sum + e.rating, 0) / leaderboard.length;
    return { totalPoolEarnings, topEarnings, avgRating };
  }, [leaderboard]);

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

  const buildEmployeeFeedbackTarget = (
    row: EmployeeLeaderboardEntry
  ): FeedbackTargetContext => ({
    workType: 'leaderboard_endorsement',
    workRefId: row.workerId,
    workTitle: row.skills[0]
      ? `${row.skills[0]} · Verified Performance`
      : 'Verified Employee Performance',
    reviewerRole: 'employer',
    targetWorkerId: row.workerId,
    targetUid: row.userUid,
    targetName: row.fullName,
  });

  const topThree = sortedLeaderboard.slice(0, 3);

  const SORT_OPTIONS: Array<{ id: LeaderboardSortKey; label: string }> = [
    { id: 'earnings', label: 'Earned Amount (₹)' },
    { id: 'rating', label: 'Highest Rating (★)' },
    { id: 'combined', label: 'Reward Score' },
    { id: 'shifts', label: 'Shifts Completed' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#1E2A4A] via-[#0F7B58] to-[#1E3A5F] text-white rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
              <Trophy className="w-4 h-4" aria-hidden="true" />
              <span>Employee Leaderboard · Earned Amount &amp; Rating</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {mode === 'worker'
                ? 'Top Earners & 5★ Rated Employees Across India'
                : 'Verified Employee Rankings by Earned Amount (₹) & Star Rating'}
            </h2>
            <p className="text-xs sm:text-sm text-white/85 max-w-2xl">
              Ranked transparently by verified UPI daily shift earnings, employer star ratings, written remarks, and attendance streaks.
            </p>
          </div>

          {mode === 'worker' ? (
            <div className="bg-white/10 border border-white/20 rounded-xl p-4 min-w-[260px] space-y-2.5">
              <div className="grid grid-cols-2 gap-3 pb-2 border-b border-white/15">
                <div>
                  <div className="text-[11px] text-white/75">My Total Earned</div>
                  <div className="font-mono tabular-nums text-lg font-extrabold text-emerald-200">
                    {formatInr(myRankEntry?.totalEarningsInr ?? myWorkerProfile?.totalEarningsInr ?? 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-white/75">My Rating</div>
                  <div className="font-mono tabular-nums text-lg font-extrabold text-amber-200 inline-flex items-center gap-1">
                    <Star className="w-4 h-4 fill-amber-300 text-amber-300" aria-hidden="true" />
                    <span>{(myRankEntry?.rating ?? myWorkerProfile?.rating ?? 4.8).toFixed(1)}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-white/90">
                <span className="font-mono tabular-nums font-bold">
                  {myPoints.toLocaleString('en-IN')} pts
                </span>
                <span className="text-amber-200 font-semibold">
                  {myRankEntry ? `Rank #${myRankEntry.displayRank}` : 'Active'} · {tierInfo.tier}
                </span>
              </div>
              <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-amber-300 rounded-full transition-all ${getProgressWidthClass(
                    tierInfo.progressPct
                  )}`}
                />
              </div>
            </div>
          ) : (
            <div className="bg-white/10 border border-white/20 rounded-xl p-4 min-w-[270px] grid grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] text-white/75">Top Earner Payout</div>
                <div className="font-mono tabular-nums text-lg font-extrabold text-emerald-200">
                  {formatInr(summaryStats.topEarnings)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-white/75">Avg Verified Rating</div>
                <div className="font-mono tabular-nums text-lg font-extrabold text-amber-200 inline-flex items-center gap-1">
                  <Star className="w-4 h-4 fill-amber-300 text-amber-300" aria-hidden="true" />
                  <span>{summaryStats.avgRating.toFixed(2)}</span>
                </div>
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

      {/* Sort Controls & Live Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
            <ArrowDownWideNarrow className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rank by:</span>
          </span>
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[34px] ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search employee, area, or skill…"
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
      </div>

      {/* Top 3 Employee Podium */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const reviewStats = reviewStatsByWorkerId.get(entry.workerId);
            const rankBadgeTone =
              idx === 0
                ? 'bg-amber-400 text-slate-950'
                : idx === 1
                  ? 'bg-slate-200 text-slate-900'
                  : 'bg-orange-300 text-slate-950';
            return (
              <div
                key={entry.workerId}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={entry.selfieUrl}
                        alt={entry.fullName}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                      />
                      <span
                        className={`absolute -top-2 -left-2 w-6 h-6 rounded-full ${rankBadgeTone} font-mono tabular-nums text-xs font-extrabold flex items-center justify-center`}
                      >
                        {entry.displayRank}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate flex items-center gap-1">
                        <span>{entry.fullName}</span>
                        {idx === 0 && (
                          <Crown className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {entry.baseArea} · {entry.tier}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Primary Earned Amount & Rating KPIs */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div>
                    <div className="text-[11px] text-slate-500">Total Earned</div>
                    <div className="font-mono tabular-nums text-lg font-extrabold text-emerald-700">
                      {formatInr(entry.totalEarningsInr)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">Star Rating</div>
                    <div className="font-mono tabular-nums text-lg font-extrabold text-slate-900 inline-flex items-center justify-end gap-1">
                      <Star
                        className="w-4 h-4 text-amber-400 fill-amber-400"
                        aria-hidden="true"
                      />
                      <span>{entry.rating.toFixed(1)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span className="font-mono tabular-nums">
                    {entry.completedShifts} shifts · {entry.streakCount}d streak
                    {reviewStats?.count ? ` · ${reviewStats.count} reviews` : ''}
                  </span>
                  {mode === 'employer' && onRateEmployee && (
                    <button
                      type="button"
                      onClick={() => onRateEmployee(buildEmployeeFeedbackTarget(entry))}
                      className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rate &amp; Remarks</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Ranked Employee Leaderboard Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>Ranked Employee Standings (Earned Amount &amp; Rating)</span>
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Showing {filteredLeaderboard.length} of {leaderboard.length} verified employees
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Rank</th>
                <th className="py-2.5 px-4">Employee</th>
                <th className="py-2.5 px-4 text-right">Earned Amount</th>
                <th className="py-2.5 px-4 text-right">Rating</th>
                <th className="py-2.5 px-4 text-right">Shifts &amp; Streak</th>
                <th className="py-2.5 px-4 text-right">Points</th>
                {mode === 'employer' && onRateEmployee && (
                  <th className="py-2.5 px-4 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeaderboard.map((row) => {
                const isMe =
                  row.userUid === currentUserUid ||
                  (myWorkerProfile && row.workerId === myWorkerProfile.id);
                const reviewStats = reviewStatsByWorkerId.get(row.workerId);
                return (
                  <tr
                    key={row.workerId}
                    className={isMe ? 'bg-emerald-50/60 font-semibold' : 'hover:bg-slate-50'}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      #{row.displayRank}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={row.selfieUrl}
                          alt={row.fullName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {row.fullName} {isMe ? '(You)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {row.baseArea} · {row.tier}
                            {row.skills.length > 0 ? ` · ${row.skills.slice(0, 2).join(', ')}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="font-mono tabular-nums text-sm font-extrabold text-emerald-700">
                        {formatInr(row.totalEarningsInr)}
                      </div>
                      <div className="text-[10px] text-slate-500">Verified UPI</div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1 font-mono tabular-nums text-sm font-bold text-slate-900">
                        <Star
                          className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
                          aria-hidden="true"
                        />
                        <span>{row.rating.toFixed(1)}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                        {reviewStats?.count ? `${reviewStats.count} remarks` : 'Verified'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      <div>{row.completedShifts} shifts</div>
                      <div className="text-[11px] text-orange-700 inline-flex items-center justify-end gap-0.5">
                        <Flame className="w-3 h-3 text-orange-500" aria-hidden="true" />
                        <span>{row.streakCount}d</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                      {row.lifetimePoints.toLocaleString('en-IN')} pts
                    </td>
                    {mode === 'employer' && onRateEmployee && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRateEmployee(buildEmployeeFeedbackTarget(row))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors cursor-pointer min-h-[34px]"
                        >
                          <MessageSquareText
                            className="w-3.5 h-3.5 text-amber-700"
                            aria-hidden="true"
                          />
                          <span>Rate &amp; Remarks</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {filteredLeaderboard.length === 0 && (
                <tr>
                  <td
                    colSpan={mode === 'employer' && onRateEmployee ? 7 : 6}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    No employees matched “{searchQuery}”.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Reward Program Catalog (Worker Mode) */}
      {mode === 'worker' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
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
                    onOpenEkyc(
                      'Verify your Aadhaar-matched Bank & UPI ID to receive instant reward bonuses.'
                    )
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
                      <span className="text-[11px] font-semibold text-slate-600">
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
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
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

      {/* Recent Verified Ratings & Written Remarks */}
      {recentReviews.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Recent Verified Ratings &amp; Remarks ({recentReviews.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentReviews.slice(0, 8).map((rev) => (
              <div
                key={rev.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">
                      {rev.reviewerName} → {rev.targetName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {rev.workTitle} ·{' '}
                      {rev.reviewerRole === 'employer'
                        ? 'Employer rated Employee'
                        : 'Employee rated Employer'}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-amber-700 shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                    <span>{rev.rating}.0</span>
                  </div>
                </div>
                {rev.tags.length > 0 && (
                  <div className="text-[11px] font-medium text-slate-600">
                    {rev.tags.join(' · ')}
                  </div>
                )}
                {rev.comment && (
                  <p className="text-slate-800 leading-relaxed pt-1 border-t border-slate-200/80">
                    <span className="font-semibold text-slate-500">Remarks: </span>
                    {rev.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
