import React, { useState } from 'react';
import { Award, CheckCircle2, Star, X } from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import {
  calculateReviewPoints,
  EMPLOYER_FEEDBACK_TAGS,
  WORKER_FEEDBACK_TAGS,
} from '../lib/rewardsCatalog.ts';
import type { WorkReviewRecord, WorkReviewType } from '../types/kaamnear.ts';

export interface FeedbackTargetContext {
  workType: WorkReviewType;
  workRefId: number;
  workTitle: string;
  reviewerRole: 'employer' | 'worker';
  targetWorkerId?: number | null;
  targetUid?: string | null;
  targetName: string;
}

interface WorkFeedbackModalProps {
  open: boolean;
  target: FeedbackTargetContext | null;
  onClose: () => void;
  onSubmitted: (review: WorkReviewRecord) => Promise<void> | void;
}

const STAR_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Below Expectations',
  3: 'Good & Reliable',
  4: 'Very Good Work',
  5: 'Outstanding 5-Star!',
};

export const WorkFeedbackModal: React.FC<WorkFeedbackModalProps> = ({
  open,
  target,
  onClose,
  onSubmitted,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedReview, setSavedReview] = useState<WorkReviewRecord | null>(null);

  if (!open || !target) return null;

  const isRatingEmployee = target.reviewerRole === 'employer';
  const availableTags = isRatingEmployee ? WORKER_FEEDBACK_TAGS : EMPLOYER_FEEDBACK_TAGS;
  const activeStars = hoverRating || rating;
  const previewPoints = calculateReviewPoints(target.reviewerRole, rating);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag].slice(0, 5)
    );
  };

  const handleClose = () => {
    setError(null);
    setSavedReview(null);
    setSelectedTags([]);
    setComment('');
    setRating(5);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const review = await apiFetch<WorkReviewRecord>('/api/reviews', {
        method: 'POST',
        body: {
          workType: target.workType,
          workRefId: target.workRefId,
          workTitle: target.workTitle,
          reviewerRole: target.reviewerRole,
          targetWorkerId: target.targetWorkerId ?? null,
          targetUid: target.targetUid ?? null,
          targetName: target.targetName,
          rating,
          tags: selectedTags,
          comment: comment.trim(),
        },
      });
      setSavedReview(review);
      await onSubmitted(review);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not submit your rating.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="work-feedback-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
        <div
          className={`px-5 py-4 text-white flex items-center justify-between gap-3 ${
            isRatingEmployee
              ? 'bg-gradient-to-r from-[#1E2A4A] to-indigo-700'
              : 'bg-gradient-to-r from-[#0F7B58] to-teal-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 text-amber-300 fill-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="work-feedback-title" className="text-base font-bold leading-tight">
                {isRatingEmployee ? 'Rate Employee & Award Points' : 'Rate Employer & Work Experience'}
              </h2>
              <p className="text-xs text-white/85 truncate max-w-[280px]">
                {target.targetName} · {target.workTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close rating dialog"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {savedReview ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Feedback Recorded!</h3>
              <p className="text-sm text-slate-600 mt-1">
                {savedReview.rating}★ review saved for <strong>{savedReview.targetName}</strong>.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>
                +{savedReview.pointsAwarded} Reward Points credited to the Employee Leaderboard!
              </span>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-2.5 text-sm font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl cursor-pointer min-h-[44px]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="p-5 sm:p-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800"
              >
                {error}
              </div>
            )}

            {/* Star Picker */}
            <div className="text-center space-y-2">
              <div className="text-xs font-semibold text-slate-600">
                How was your experience with <strong className="text-slate-900">{target.targetName}</strong>?
              </div>
              <div className="flex items-center justify-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="p-1.5 rounded-lg hover:scale-110 transition-transform cursor-pointer"
                  >
                    <Star
                      className={`w-9 h-9 ${
                        star <= activeStars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="text-xs font-bold text-slate-800">
                {rating} / 5 — {STAR_LABELS[rating]}
              </div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
                <Award className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>
                  {isRatingEmployee
                    ? `Employee earns +${previewPoints} Leaderboard & Reward Points`
                    : `You earn +${previewPoints} Feedback Reward Points`}
                </span>
              </div>
            </div>

            {/* Quick Feedback Tags */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Highlight What Went Well (Select up to 5)
              </label>
              <div className="flex flex-wrap gap-2">
                {availableTags.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[34px] ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Written Comment */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Written Feedback
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  isRatingEmployee
                    ? 'e.g. Arrived 10 mins early, completed all deliveries neatly, very polite with customers.'
                    : 'e.g. Paid daily wage immediately via UPI, clear instructions and safe workplace.'
                }
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                {submitting ? 'Submitting Rating…' : 'Submit Feedback & Rating'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
