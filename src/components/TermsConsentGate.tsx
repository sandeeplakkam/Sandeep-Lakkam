import React, { useState } from 'react';
import {
  CheckCircle2,
  Phone,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { LegalTab } from './LegalComplianceModal.tsx';

export const TERMS_CONSENT_VERSION = '2026-india-laws-v1';
const TERMS_STORAGE_PREFIX = 'dailyjobs_terms_accepted_v1';

export interface TermsAcceptanceRecord {
  version: string;
  acceptedAt: string;
  acceptedAppTerms: boolean;
  acceptedIndianLaws: boolean;
  acceptedPrivacyAndMaps: boolean;
  uid?: string | null;
}

export function getStoredTermsAcceptance(uid?: string | null): TermsAcceptanceRecord | null {
  try {
    const keys = uid
      ? [`${TERMS_STORAGE_PREFIX}_${uid}`, TERMS_STORAGE_PREFIX]
      : [TERMS_STORAGE_PREFIX];
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<TermsAcceptanceRecord>;
      if (
        parsed.version === TERMS_CONSENT_VERSION &&
        parsed.acceptedAppTerms === true &&
        parsed.acceptedIndianLaws === true &&
        parsed.acceptedPrivacyAndMaps === true &&
        typeof parsed.acceptedAt === 'string'
      ) {
        return parsed as TermsAcceptanceRecord;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function saveTermsAcceptance(uid?: string | null): TermsAcceptanceRecord {
  const record: TermsAcceptanceRecord = {
    version: TERMS_CONSENT_VERSION,
    acceptedAt: new Date().toISOString(),
    acceptedAppTerms: true,
    acceptedIndianLaws: true,
    acceptedPrivacyAndMaps: true,
    uid: uid ?? null,
  };
  try {
    localStorage.setItem(TERMS_STORAGE_PREFIX, JSON.stringify(record));
    if (uid) {
      localStorage.setItem(`${TERMS_STORAGE_PREFIX}_${uid}`, JSON.stringify(record));
    }
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
  return record;
}

interface TermsConsentGateProps {
  onAccepted: (record: TermsAcceptanceRecord) => void;
  onOpenLegalTab: (tab: LegalTab) => void;
  onOpenPoliceHelpline: () => void;
  uid?: string | null;
}

export const TermsConsentGate: React.FC<TermsConsentGateProps> = ({
  onAccepted,
  onOpenLegalTab,
  onOpenPoliceHelpline,
  uid,
}) => {
  const [acceptedAppTerms, setAcceptedAppTerms] = useState(false);
  const [acceptedIndianLaws, setAcceptedIndianLaws] = useState(false);
  const [acceptedPrivacyAndMaps, setAcceptedPrivacyAndMaps] = useState(false);

  const acceptedCount =
    Number(acceptedAppTerms) + Number(acceptedIndianLaws) + Number(acceptedPrivacyAndMaps);
  const allAccepted = acceptedCount === 3;

  const handleConfirm = () => {
    if (!allAccepted) return;
    const record = saveTermsAcceptance(uid);
    onAccepted(record);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-gate-heading"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F7B58] via-[#1E2A4A] to-indigo-900 px-5 sm:px-6 py-4 text-white flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <Scale className="w-4 h-4" />
              <span>Mandatory Agreement · India Laws &amp; Safety</span>
            </div>
            <h1 id="terms-gate-heading" className="text-lg sm:text-xl font-bold tracking-tight">
              Accept App Terms, Conditions &amp; Applicable Laws to Continue
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenPoliceHelpline}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5" />
            Police Helpline 112
          </button>
        </div>

        {/* Scrollable Legal Clauses & Required Checkboxes */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Before accessing Daily Jobs, please review and accept our App Usage Terms, Indian
            statutory labour &amp; safety compliance requirements, and DPDPA 2023 privacy terms.
          </p>

          {/* Quick Full-Document Links */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Read full policies:</span>
            <button
              type="button"
              onClick={() => onOpenLegalTab('core')}
              className="font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              Core Terms &amp; DPDPA Privacy
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegalTab('employee')}
              className="font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              Employee Terms
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegalTab('employer')}
              className="font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              Employer Terms
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegalTab('compliance')}
              className="font-semibold text-orange-700 hover:underline cursor-pointer"
            >
              India Legal Checklist
            </button>
          </div>

          {/* 3 Mandatory Acceptance Checkboxes */}
          <div className="space-y-3">
            <label
              className={`flex items-start gap-3 p-4 rounded-xl border transition-colors cursor-pointer ${
                acceptedAppTerms
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={acceptedAppTerms}
                onChange={(e) => setAcceptedAppTerms(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-emerald-700 shrink-0 cursor-pointer"
              />
              <div className="space-y-1 text-xs leading-relaxed">
                <div className="font-bold text-slate-900">
                  1. App Usage Terms, Marketplace Role &amp; Zero-Fee Policy
                </div>
                <p className="text-slate-600">
                  I confirm I am 18+ years old and agree to the Daily Jobs Core, Employee, and
                  Employer Terms. Daily Jobs operates as a domestic Indian job-matching
                  intermediary and is 100% free for job seekers—charging or paying upfront
                  registration, placement, or deposit fees is strictly prohibited.
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-4 rounded-xl border transition-colors cursor-pointer ${
                acceptedIndianLaws
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={acceptedIndianLaws}
                onChange={(e) => setAcceptedIndianLaws(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-emerald-700 shrink-0 cursor-pointer"
              />
              <div className="space-y-1 text-xs leading-relaxed">
                <div className="font-bold text-slate-900">
                  2. Compliance with All Applicable Indian Laws &amp; Workplace Safety
                </div>
                <p className="text-slate-600">
                  I agree to comply with all applicable Indian laws, including Minimum Wages / Code
                  on Wages, Occupational Safety, Health and Working Conditions (OSH) Code, Child
                  Labour (Prohibition and Regulation) Act (18+ strictly enforced), POSH Act
                  (anti-harassment), Information Technology Act, 2000, and Bharatiya Nyaya Sanhita
                  (BNS) anti-fraud provisions. Domestic accounts may not post overseas jobs without
                  an MEA eMigrate RA License.
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-4 rounded-xl border transition-colors cursor-pointer ${
                acceptedPrivacyAndMaps
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={acceptedPrivacyAndMaps}
                onChange={(e) => setAcceptedPrivacyAndMaps(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-emerald-700 shrink-0 cursor-pointer"
              />
              <div className="space-y-1 text-xs leading-relaxed">
                <div className="font-bold text-slate-900">
                  3. DPDPA 2023 Data Privacy, Location Consent &amp; Google Maps Terms
                </div>
                <p className="text-slate-600">
                  I provide informed, revocable consent under India&apos;s Digital Personal Data
                  Protection Act, 2023 for purpose-limited KYC, contact, UPI settlement, and
                  foreground GPS geofence check-in data, and agree to the{' '}
                  <a
                    href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    Google Maps Additional Terms of Service
                  </a>{' '}
                  and{' '}
                  <a
                    href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    Google Privacy Policy
                  </a>
                  .
                </p>
              </div>
            </label>
          </div>

          {/* Emergency Helpline Notice */}
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-red-950">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                <strong>24×7 Safety Assurance:</strong> Police Helpline (112 / 100), Women Helpline
                (1091), and Cyber Job-Fraud Helpline (1930) remain accessible from every screen.
              </span>
            </div>
            <a
              href="tel:112"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white border border-red-300 text-red-800 rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <Phone className="w-3.5 h-3.5" />
              Dial 112
            </a>
          </div>
        </div>

        {/* Action Footer */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {acceptedCount} / 3
            </span>
            <span>legal declarations confirmed</span>
          </div>

          <button
            type="button"
            disabled={!allAccepted}
            onClick={handleConfirm}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl transition-colors cursor-pointer min-h-[44px] whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Accept All Terms &amp; Continue</span>
          </button>
        </div>
      </div>
    </div>
  );
};
