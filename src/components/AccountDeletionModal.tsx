import React, { useState } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

interface AccountDeletionModalProps {
  open: boolean;
  userLabel: string;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export const AccountDeletionModal: React.FC<AccountDeletionModalProps> = ({
  open,
  userLabel,
  onClose,
  onConfirmDelete,
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const canDelete = confirmText.trim().toUpperCase() === 'DELETE' && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirmDelete();
      setConfirmText('');
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete your account right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-red-100 bg-red-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="delete-account-title" className="text-base font-bold text-slate-900">
                Delete Account &amp; Personal Data
              </h2>
              <p className="text-xs text-slate-600 truncate max-w-[260px]">{userLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close account deletion dialog"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="text-xs text-slate-700 space-y-2 leading-relaxed">
            <p>
              In accordance with <strong>Apple App Store Guideline 5.1.1(v)</strong>,{' '}
              <strong>Google Play Data Safety</strong>, and India&apos;s{' '}
              <strong>DPDPA 2023</strong>, this action permanently deletes:
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-600">
              <li>Your Daily Jobs user account, worker/employer profile, and saved worksites</li>
              <li>Your eKYC verification record, saved job applications, and chat history</li>
              <li>Your cloud workspace records saved in Firebase Firestore</li>
            </ul>
            <p className="text-[11px] text-slate-500">
              This action cannot be undone. You can also view our public{' '}
              <a
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 font-semibold underline"
              >
                Privacy Policy
              </a>{' '}
              and{' '}
              <a
                href="/account-deletion"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 font-semibold underline"
              >
                Data Deletion Policy
              </a>
              .
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="delete-confirm-input" className="block text-xs font-semibold text-slate-800">
              Type <span className="font-mono text-red-700">DELETE</span> to permanently remove your account
            </label>
            <input
              id="delete-confirm-input"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type DELETE"
              autoComplete="off"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canDelete}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>{submitting ? 'Deleting...' : 'Permanently Delete Account'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
