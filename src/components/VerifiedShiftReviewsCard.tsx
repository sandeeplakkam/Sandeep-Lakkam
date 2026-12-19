import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ShieldCheck, Star } from 'lucide-react';
import type { WorkReviewRecord, WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { FeedbackTargetContext } from './WorkFeedbackModal.tsx';

interface VerifiedShiftReviewsCardProps {
  mode: 'worker' | 'employer';
  workspace: WorkspaceBootstrap;
  onRate: (target: FeedbackTargetContext) => void;
}

type ReviewFilter = 'all' | 'worker_target' | 'employer_target' | 'five_star';

export const VerifiedShiftReviewsCard: React.FC<VerifiedShiftReviewsCardProps> = ({
  mode,
  workspace,
  onRate,
}) => {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const reviews: WorkReviewRecord[] = workspace.workReviews ?? [];

  const myUid = workspace.user.uid;
  const myWorkerId = workspace.myWorkerProfile?.id ?? null;

  const hasRatedShift = (assignmentId: number) =>
    reviews.some(
      (r) =>
        r.workType === 'shift_assignment' &&
        r.workRefId === assignmentId &&
        r.reviewerUid === myUid &&
        r.reviewerRole === mode
    );

  // Completed shifts eligible for verified feedback that this user hasn't rated yet
  const pendingCompletedReviews = useMemo(() => {
    const targets: FeedbackTargetContext[] = [];
    for (const shift of workspace.shifts) {
      for (const assign of shift.assignments) {
        if (assign.status !== 'verified_completed') continue;
        if (hasRatedShift(assign.id)) continue;
        if (mode === 'worker') {
          if (myWorkerId && assign.workerId === myWorkerId) {
            targets.push({
              workType: 'shift_assignment',
              workRefId: assign.id,
              workTitle: shift.title,
              reviewerRole: 'worker',
              targetUid: shift.employerUid,
              targetName: shift.worksite.businessName,
            });
          }
        } else if (shift.employerUid === myUid) {
          targets.push({
            workType: 'shift_assignment',
            workRefId: assign.id,
            workTitle: shift.title,
            reviewerRole: 'employer',
            targetWorkerId: assign.workerId,
            targetUid: assign.worker.userUid,
            targetName: assign.worker.fullName,
          });
        }
      }
    }
    return targets.slice(0, 6);
  }, [workspace.shifts, reviews, mode, myUid, myWorkerId]);

  const distribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const r of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[clamped] += 1;
      sum += clamped;
    }
    const avg = reviews.length > 0 ? sum / reviews.length : 0;
    return { counts, avg, total: reviews.length };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === 'worker_target') return r.targetType === 'worker';
      if (filter === 'employer_target') return r.targetType === 'employer';
      if (filter === 'five_star') return r.rating === 5;
      return true;
    });
  }, [reviews, filter]);

  return (
    <section
      aria-label="Verified completed shift ratings and reviews"
      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Verified Completed-Shift Reviews</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-0.5">
            Star Ratings &amp; Mutual Feedback
          </h3>
          <p className="text-xs text-slate-600">
            Ratings unlock strictly after OTP &amp; GPS shift completion and update Leaderboard &amp; Daily Payslips.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-2.5">
          <Star className="w-6 h-6 text-amber-400 fill-amber-400 shrink-0" aria-hidden="true" />
          <div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 leading-none">
              {distribution.total > 0 ? distribution.avg.toFixed(1) : '—'}
              <span className="text-xs font-medium text-slate-500"> / 5.0</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {distribution.total} verified {distribution.total === 1 ? 'review' : 'reviews'}
            </div>
          </div>
        </div>
      </div>

      {/* Pending Verified Reviews Action Queue */}
      {pendingCompletedReviews.length > 0 && (
        <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-4 space-y-2.5">
          <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>
              {pendingCompletedReviews.length} Completed{' '}
              {pendingCompletedReviews.length === 1 ? 'Shift' : 'Shifts'} Waiting for Your Star Rating
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {pendingCompletedReviews.map((target) => (
              <div
                key={`${target.workType}-${target.workRefId}`}
                className="bg-white border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{target.targetName}</div>
                  <div className="text-[11px] text-slate-600 truncate">{target.workTitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onRate(target)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer shrink-0"
                >
                  <Star className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
                  <span>Rate Now</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Distribution Bars + Filter Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-center">
        <div className="lg:col-span-2 space-y-1.5 text-xs">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = distribution.counts[star] ?? 0;
            const pct = distribution.total > 0 ? Math.round((count / distribution.total) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-8 font-mono tabular-nums text-slate-700 shrink-0">
                  {star} ★
                </span>
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono tabular-nums text-slate-500 shrink-0">
                  {count}
                </span>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-3 flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `All (${reviews.length})` },
              {
                id: 'worker_target',
                label: `Worker Reviews (${reviews.filter((r) => r.targetType === 'worker').length})`,
              },
              {
                id: 'employer_target',
                label: `Employer Reviews (${reviews.filter((r) => r.targetType === 'employer').length})`,
              },
              {
                id: 'five_star',
                label: `5★ Only (${reviews.filter((r) => r.rating === 5).length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                filter === item.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Verified Review List */}
      {filteredReviews.length === 0 ? (
        <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
          No verified shift reviews match this filter yet. Complete a shift with OTP &amp; GPS to unlock mutual 5-star ratings.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {filteredReviews.slice(0, 12).map((review) => (
            <div key={review.id} className="p-4 space-y-2 hover:bg-slate-50/60">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">{review.targetName}</span>
                    <span className="text-slate-400">←</span>
                    <span className="text-slate-600">
                      {review.reviewerName} ({review.reviewerRole})
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Verified Shift
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {review.workTitle} · {new Date(review.createdAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0" aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= review.rating
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-200'
                      }`}
                    />
                  ))}
                  <span className="ml-1 font-mono text-xs font-bold text-slate-900">
                    {review.rating}.0
                  </span>
                </div>
              </div>

              {review.comment && (
                <p className="text-xs text-slate-700 leading-relaxed">{review.comment}</p>
              )}

              {Array.isArray(review.tags) && review.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {review.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
