import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Landmark,
  Loader2,
  Mic,
  Plus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import {
  getMyDpdpVaultPrefs,
  saveMyDpdpVaultPrefs,
} from '../lib/firestoreWorkspace.ts';
import { useI18n } from '../lib/i18n.tsx';
import type { AdminOverviewData, WorkspaceBootstrap } from '../types/kaamnear.ts';

function csvEscape(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// 1. EMPLOYEE (WORKER) — LAYER 3 COMPLIANCE VAULT & VOICE SAATHI
// ---------------------------------------------------------------------------
interface WorkerConsentState {
  kycConsent: boolean;
  bgvConsent: boolean;
  gpsShiftConsent: boolean;
  eshramUan: string;
  roleTrack: 'driver' | 'nurse' | 'domestic' | 'promoter';
  updatedAt: string;
}

const WORKER_ROLE_CREDENTIALS = {
  driver: {
    label: 'Drivers & Riders',
    docs: ['Commercial / Transport Driving Licence', 'Vehicle RC Book', 'Active Motor Insurance', 'Valid PUC Certificate'],
  },
  nurse: {
    label: 'Home Nurses & Care',
    docs: ['INC / State Nursing Council Registration', 'Valid First-Aid / BLS Certificate', 'Doctor Prescription Upload (per visit)'],
  },
  domestic: {
    label: 'Domestic, Elder Care & Massage',
    docs: ['Police Clearance Certificate (PCC)', 'e-Courts Criminal Record Check', 'Emergency Family Contact'],
  },
  promoter: {
    label: 'In-Store Promoters',
    docs: ['Recent Photo Portfolio', 'Short Intro Screening Clip', 'Brand Briefing Acknowledgement'],
  },
};

function readWorkerVault(uid: string): WorkerConsentState {
  try {
    const raw = window.localStorage.getItem(`dj_worker_vault_${uid}`);
    if (raw) return JSON.parse(raw) as WorkerConsentState;
  } catch {
    // ignore storage errors
  }
  return {
    kycConsent: true,
    bgvConsent: false,
    gpsShiftConsent: true,
    eshramUan: '',
    roleTrack: 'driver',
    updatedAt: '',
  };
}

export const WorkerComplianceVault: React.FC<{
  workspace: WorkspaceBootstrap;
  onOpenEkyc: (reason?: string) => void;
}> = ({ workspace, onOpenEkyc }) => {
  const { speakText } = useI18n();
  const uid = workspace.user.uid;
  const kycInputRef = useRef<HTMLInputElement | null>(null);
  const [vault, setVault] = useState<WorkerConsentState>(() => readWorkerVault(uid));
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [scanKind, setScanKind] = useState<'aadhaar' | 'pan' | 'dl'>('aadhaar');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const remote = await getMyDpdpVaultPrefs();
        if (!active || !remote) return;
        const merged: WorkerConsentState = {
          kycConsent: remote.kycConsent,
          bgvConsent: remote.bgvConsent,
          gpsShiftConsent: remote.gpsShiftConsent,
          eshramUan: remote.eshramUan,
          roleTrack: remote.roleTrack,
          updatedAt: remote.updatedAtIso,
        };
        setVault(merged);
        setCloudSynced(true);
        try {
          window.localStorage.setItem(`dj_worker_vault_${uid}`, JSON.stringify(merged));
        } catch {
          // ignore
        }
      } catch {
        // gracefully keep localStorage state when unverified or phone-auth
      }
    })();
    return () => {
      active = false;
    };
  }, [uid]);

  const updateVault = (patch: Partial<WorkerConsentState>, note: string) => {
    const next: WorkerConsentState = { ...vault, ...patch, updatedAt: new Date().toISOString() };
    setVault(next);
    try {
      window.localStorage.setItem(`dj_worker_vault_${uid}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void saveMyDpdpVaultPrefs({
      kycConsent: next.kycConsent,
      bgvConsent: next.bgvConsent,
      gpsShiftConsent: next.gpsShiftConsent,
      eshramUan: next.eshramUan,
      roleTrack: next.roleTrack,
    })
      .then((ok) => {
        if (ok) setCloudSynced(true);
      })
      .catch(() => {
        // keep local backup silently
      });
    setSavedMsg(note);
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  const handleScanKycPhoto = (file: File | null) => {
    if (!file || !file.type.startsWith('image/')) {
      setScanResult('Select a clear JPG or PNG photo of your Aadhaar, PAN, or Driving Licence.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:')) return;
      setScanning(true);
      setScanResult(null);
      try {
        const res = await apiFetch<{
          fullName?: string;
          idLast4?: string;
          panNumber?: string;
          dlNumber?: string;
          dob?: string;
          confidenceNote?: string;
        }>('/api/ai/extract-document', {
          method: 'POST',
          body: { docKind: scanKind, dataUrl, mimeType: file.type },
        });
        const parts: string[] = [];
        if (res.fullName) parts.push(`Name: ${res.fullName}`);
        if (scanKind === 'aadhaar' && res.idLast4) parts.push(`Aadhaar Last 4: XXXX-${res.idLast4}`);
        if (scanKind === 'pan' && res.panNumber) parts.push(`PAN: ${res.panNumber}`);
        if (scanKind === 'dl' && res.dlNumber) parts.push(`DL: ${res.dlNumber}`);
        if (res.dob) parts.push(`DOB: ${res.dob}`);
        setScanResult(
          parts.length > 0
            ? `Extracted — ${parts.join(' · ')} (${res.confidenceNote || 'Verify before submitting KYC'})`
            : res.confidenceNote || 'Could not read clear text — retake in good lighting.'
        );
      } catch (err: unknown) {
        setScanResult(err instanceof Error ? err.message : 'AI OCR scan failed.');
      } finally {
        setScanning(false);
        if (kycInputRef.current) kycInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const hasPan = Boolean(workspace.ekyc?.panVerified);
  const annualEarnings = workspace.myWorkerProfile?.totalEarningsInr ?? 0;
  const estimatedTds = hasPan
    ? annualEarnings > 500000
      ? Math.round((annualEarnings - 500000) * 0.001)
      : 0
    : Math.round(annualEarnings * 0.05);

  const handleDownloadTds = () => {
    downloadCsvFile(
      'daily-jobs-worker-tds-statement.csv',
      ['Field', 'Value'],
      [
        ['Worker Name', workspace.user.displayName],
        ['PAN Status (Sec 393(1) IT Act 2025)', hasPan ? 'Verified (0% up to ₹5L, 0.1% above)' : 'Missing (5% TDS applies)'],
        ['Aadhaar e-KYC Status', workspace.ekyc?.aadhaarVerified ? 'Verified (18+)' : 'Pending'],
        ['e-Shram UAN', vault.eshramUan || 'Not Linked'],
        ['Total Earnings Recorded (INR)', annualEarnings],
        ['Estimated TDS Deduction (INR)', estimatedTds],
        ['Consent: KYC', vault.kycConsent ? 'Granted' : 'Revoked'],
        ['Consent: BGV / e-Courts', vault.bgvConsent ? 'Granted' : 'Revoked'],
        ['Consent: Active-Shift GPS', vault.gpsShiftConsent ? 'Granted' : 'Revoked'],
      ]
    );
  };

  const roleInfo = WORKER_ROLE_CREDENTIALS[vault.roleTrack];

  return (
    <div className="border border-slate-200 rounded-2xl bg-white p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Layer 3 · Compliance Vault &amp; Tax Wallet
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-0.5">
            e-Shram UAN, Unbundled DPDP Consents &amp; Sec 393(1) TDS
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              speakText(
                'You have full control over three separate DPDP permissions: Aadhaar and PAN verification, background checks, and GPS only while working an active shift. You can turn any switch off anytime.'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voice Saathi Explain</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTds}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>TDS Statement CSV</span>
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center justify-between">
          <span>{savedMsg}</span>
          {cloudSynced && <span className="font-mono text-[10px] text-emerald-700">Cloud synced</span>}
        </div>
      )}

      {/* AI KYC Document Quick Scan */}
      <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
            <span>Quick AI Scan (Aadhaar masked last 4, PAN, or Driving Licence)</span>
          </div>
          <p className="text-[11px] text-slate-600">
            Auto-reads key fields from a photo to speed up onboarding. Full Aadhaar numbers are never stored.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={scanKind}
            onChange={(e) => setScanKind(e.target.value as 'aadhaar' | 'pan' | 'dl')}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
          >
            <option value="aadhaar">Aadhaar</option>
            <option value="pan">PAN Card</option>
            <option value="dl">Driving Licence</option>
          </select>
          <input
            ref={kycInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleScanKycPhoto(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            disabled={scanning}
            onClick={() => kycInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            <span>{scanning ? 'Scanning…' : 'Scan Photo'}</span>
          </button>
        </div>
      </div>
      {scanResult && (
        <div className="text-xs text-slate-800 bg-white border border-indigo-200 rounded-lg px-3 py-2 font-mono">
          {scanResult}
        </div>
      )}

      {/* Unbundled DPDP Rules 2025 Standalone Consent Toggles */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900">
            Standalone Revocable Consents (DPDP Rules 2025)
          </span>
          <span className="text-[11px] text-slate-500">Not bundled — toggle each independently</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={vault.kycConsent}
              onChange={(e) =>
                updateVault({ kycConsent: e.target.checked }, 'KYC consent preference updated.')
              }
              className="mt-0.5 accent-emerald-700"
            />
            <span>
              <span className="font-semibold text-slate-900 block">1. Identity &amp; KYC Check</span>
              <span className="text-slate-600 text-[11px]">
                Aadhaar e-KYC (18+) &amp; PAN for payouts and TDS exemption.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={vault.bgvConsent}
              onChange={(e) =>
                updateVault({ bgvConsent: e.target.checked }, 'Background check consent updated.')
              }
              className="mt-0.5 accent-emerald-700"
            />
            <span>
              <span className="font-semibold text-slate-900 block">2. Role BGV (e-Courts / Police)</span>
              <span className="text-slate-600 text-[11px]">
                Proportionate court-record or PCC checks for care/driving roles.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={vault.gpsShiftConsent}
              onChange={(e) =>
                updateVault(
                  { gpsShiftConsent: e.target.checked },
                  'Active-shift GPS geofence consent updated.'
                )
              }
              className="mt-0.5 accent-emerald-700"
            />
            <span>
              <span className="font-semibold text-slate-900 block">3. Active-Shift GPS Geofence</span>
              <span className="text-slate-600 text-[11px]">
                50 m–150 m check-in only during active shift hours.
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* e-Shram UAN + Income-tax Act 2025 Section 393(1) TDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              e-Shram UAN Registration (Social Security Code 2020)
            </span>
            <span className="font-mono text-[11px] text-emerald-700 font-semibold">
              {vault.eshramUan.length === 12 ? 'Linked' : 'Action Needed'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            12-digit Aadhaar-linked Universal Account Number synced under Rule 48(2), Social Security (Central) Rules 2026.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={12}
              value={vault.eshramUan}
              onChange={(e) =>
                updateVault(
                  { eshramUan: e.target.value.replace(/\D/g, '') },
                  'e-Shram UAN updated locally.'
                )
              }
              placeholder="Enter 12-digit e-Shram UAN"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs bg-white"
            />
            {!workspace.ekyc?.aadhaarVerified && (
              <button
                type="button"
                onClick={() => onOpenEkyc('Verify Aadhaar & PAN to unlock 0% TDS up to ₹5L and e-Shram sync.')}
                className="px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer shrink-0"
              >
                Verify KYC
              </button>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-indigo-700" aria-hidden="true" />
            Section 393(1) TDS &amp; Payout Summary (IT Act 2025)
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums pt-1">
            <div>
              <div className="text-[10px] text-slate-500 font-sans">Earnings</div>
              <div className="font-bold text-slate-900">₹{annualEarnings.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-sans">TDS Rate</div>
              <div className={`font-bold ${hasPan ? 'text-emerald-700' : 'text-red-700'}`}>
                {hasPan ? (annualEarnings > 500000 ? '0.1%' : '0%') : '5.0%'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-sans">Est. TDS</div>
              <div className="font-bold text-slate-900">₹{estimatedTds.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <p className="text-[11px] text-slate-600">
            {hasPan
              ? 'PAN verified — exempt from TDS up to ₹5,00,000/year (0.1% only above).'
              : 'Add PAN in eKYC to drop TDS from 5% to 0% up to ₹5,00,000/year.'}
          </p>
        </div>
      </div>

      {/* Role-Specific Credentials Tracker */}
      <div className="space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-900">Role-Specific Credentials Required</span>
          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
            {(Object.keys(WORKER_ROLE_CREDENTIALS) as Array<keyof typeof WORKER_ROLE_CREDENTIALS>).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => updateVault({ roleTrack: k }, `Viewing ${WORKER_ROLE_CREDENTIALS[k].label} documents.`)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                  vault.roleTrack === k ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                }`}
              >
                {k === 'driver' ? 'Driver' : k === 'nurse' ? 'Nurse' : k === 'domestic' ? 'Care/PCC' : 'Promoter'}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {roleInfo.docs.map((doc) => (
            <div
              key={doc}
              className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/50 flex items-center gap-2 text-[11px] text-slate-800"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{doc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. EMPLOYER — LAYER 3 BUSINESS & TAX VAULT + SHIFT COPILOT SHORTCUT
// ---------------------------------------------------------------------------
export const EmployerComplianceVault: React.FC<{
  workspace: WorkspaceBootstrap;
  onOpenShiftCopilot: () => void;
}> = ({ workspace, onOpenShiftCopilot }) => {
  const uid = workspace.user.uid;
  const [declarations, setDeclarations] = useState<{
    antiHarassment: boolean;
    zeroCandidateFees: boolean;
    dpdpNoScraping: boolean;
  }>(() => {
    try {
      const raw = window.localStorage.getItem(`dj_emp_decl_${uid}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { antiHarassment: true, zeroCandidateFees: true, dpdpNoScraping: true };
  });

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const remote = await getMyDpdpVaultPrefs();
        if (!active || !remote) return;
        setDeclarations({
          antiHarassment: remote.antiHarassment,
          zeroCandidateFees: remote.zeroCandidateFees,
          dpdpNoScraping: remote.dpdpNoScraping,
        });
      } catch {
        // gracefully keep local state
      }
    })();
    return () => {
      active = false;
    };
  }, [uid]);

  const toggleDecl = (key: 'antiHarassment' | 'zeroCandidateFees' | 'dpdpNoScraping') => {
    setDeclarations((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(`dj_emp_decl_${uid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      void saveMyDpdpVaultPrefs(next).catch(() => {
        // keep local backup silently
      });
      return next;
    });
  };

  const totalEscrowInr = useMemo(
    () => workspace.escrowEntries.reduce((sum, e) => sum + (e.amountInr || 0), 0),
    [workspace.escrowEntries]
  );
  const tcsGstInr = Math.round(totalEscrowInr * 0.005); // 0.5% GST TCS Sec 52
  const platformFeeInr = useMemo(
    () => workspace.escrowEntries.reduce((sum, e) => sum + (e.platformFeeInr || 0), 0),
    [workspace.escrowEntries]
  );

  const handleDownloadEmployerTax = () => {
    downloadCsvFile(
      'daily-jobs-employer-tax-summary.csv',
      ['Metric', 'Amount (INR)'],
      [
        ['Total Pre-Funded PA Escrow Volume', totalEscrowInr],
        ['Platform Commission Fees', platformFeeInr],
        ['Estimated 0.5% GST TCS (GSTR-8 Sec 52)', tcsGstInr],
        ['Worksites Enrolled', workspace.worksites.length],
        ['Active Job Postings', workspace.myEmployerJobs.length],
      ]
    );
  };

  return (
    <div className="border border-slate-200 rounded-2xl bg-white p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            Layer 3 · Business Compliance &amp; Tax Vault
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-0.5">
            RBI PA Escrow, GST TCS (GSTR-8) &amp; Site Safety Declarations
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenShiftCopilot}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open AI Shift Copilot</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadEmployerTax}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tax Summary CSV</span>
          </button>
        </div>
      </div>

      {/* RBI PA Escrow + Tax Engine */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 bg-slate-50/50 text-xs">
        <div className="p-4 space-y-1">
          <div className="text-[11px] text-slate-500">PA Ring-Fenced Escrow Volume</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-slate-900">
            ₹{totalEscrowInr.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-600">
            Per RBI Sept 2025 Payment Aggregator Master Directions
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[11px] text-slate-500">0.5% GST TCS (Sec 52 · GSTR-8)</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-indigo-800">
            ₹{tcsGstInr.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-600">
            Filed by the 10th of the following month
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[11px] text-slate-500">Enrolled Sites / Geofences</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700">
            {workspace.worksites.length}
          </div>
          <div className="text-[11px] text-slate-600">
            50 m–150 m virtual attendance pins configured
          </div>
        </div>
      </div>

      {/* Mandatory Unbundled Employer Declarations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
          <input
            type="checkbox"
            checked={declarations.antiHarassment}
            onChange={() => toggleDecl('antiHarassment')}
            className="mt-0.5 accent-indigo-700"
          />
          <span>
            <span className="font-semibold text-slate-900 block">Anti-Harassment &amp; Site Safety</span>
            <span className="text-[11px] text-slate-600">Safe workplace, drinking water &amp; timely shift sign-off.</span>
          </span>
        </label>

        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
          <input
            type="checkbox"
            checked={declarations.zeroCandidateFees}
            onChange={() => toggleDecl('zeroCandidateFees')}
            className="mt-0.5 accent-indigo-700"
          />
          <span>
            <span className="font-semibold text-slate-900 block">Zero Illegal Candidate Fees</span>
            <span className="text-[11px] text-slate-600">₹0 deposit or registration fee charged to workers.</span>
          </span>
        </label>

        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
          <input
            type="checkbox"
            checked={declarations.dpdpNoScraping}
            onChange={() => toggleDecl('dpdpNoScraping')}
            className="mt-0.5 accent-indigo-700"
          />
          <span>
            <span className="font-semibold text-slate-900 block">DPDP Candidate Data Protection</span>
            <span className="text-[11px] text-slate-600">No scraping, reselling, or spamming worker phone numbers.</span>
          </span>
        </label>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. ADMIN CONSOLE — GOVERNANCE, COMPLIANCE, TAX ENGINE & AI SENTINEL
// ---------------------------------------------------------------------------
const PROHIBITED_TERMS = [
  'registration fee',
  'security deposit',
  'pay to join',
  'joining fee',
  'escort',
  'adult',
  'gambling',
  'betting',
  'crypto scheme',
];

interface GrievanceTicketItem {
  id: string;
  reporterName: string;
  category: string;
  subject: string;
  description: string;
  status: 'open' | 'acknowledged' | 'investigating' | 'resolved';
  aiDraftReply: string;
  slaAckDueAt: string;
  slaResolutionDueAt: string;
  slaTakedownDueAt: string | null;
  preservationUntil: string;
  createdAt: string;
}

const GRIEVANCE_CATEGORY_LABEL: Record<string, string> = {
  fake_job_fee: 'Fake Job / Fee Extortion',
  impersonation_takedown: 'Impersonation / Explicit (24h Takedown)',
  wage_dispute: 'Wage / Escrow Dispute',
  govt_order: 'Govt Order (36h SLA)',
  safety_harassment: 'Workplace Safety / Harassment',
  other: 'General Grievance',
};

function formatSlaCountdown(iso: string | null): string {
  if (!iso) return '';
  const diffMs = Date.parse(iso) - Date.now();
  if (!Number.isFinite(diffMs)) return '';
  if (diffMs <= 0) return 'SLA Overdue';
  const hrs = Math.floor(diffMs / 3600000);
  if (hrs >= 48) return `${Math.ceil(hrs / 24)}d left`;
  return `${hrs}h left`;
}

export const AdminComplianceSentinelPanel: React.FC<{
  data: AdminOverviewData;
  canEditData: boolean;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}> = ({ data, canEditData, onNotify }) => {
  const [ssRatePct, setSsRatePct] = useState<1 | 2>(1);
  const [deepAudit, setDeepAudit] = useState<{
    riskLevel: 'low' | 'medium' | 'high';
    score: number;
    flags: string[];
    recommendation: string;
  } | null>(null);
  const [auditing, setAuditing] = useState(false);

  const [tickets, setTickets] = useState<GrievanceTicketItem[]>([]);
  const [showNewTicket, setShowNewTicket] = useState(false);
  const [tCategory, setTCategory] = useState('fake_job_fee');
  const [tSubject, setTSubject] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [ticketBusy, setTicketBusy] = useState<string | null>(null);

  const loadTickets = async () => {
    try {
      const res = await apiFetch<{ tickets: GrievanceTicketItem[] }>('/api/grievances');
      setTickets(res.tickets ?? []);
    } catch {
      // ignore initial load error
    }
  };

  useEffect(() => {
    void loadTickets();
  }, []);

  const handleRunDeepAudit = async () => {
    setAuditing(true);
    try {
      const summary = data.jobs
        .slice(0, 25)
        .map((j) => `- ${j.title} | ${j.companyName} | ${j.city} | ₹${j.salaryMinInr}-${j.salaryMaxInr}/${j.salaryPeriod} | ${j.incentives || ''}`)
        .join('\n');
      const result = await apiFetch<{
        riskLevel: 'low' | 'medium' | 'high';
        score: number;
        flags: string[];
        recommendation: string;
      }>('/api/ai/audit-listing', {
        method: 'POST',
        body: { listingsSummary: summary || 'No active listings.' },
      });
      setDeepAudit(result);
      onNotify(`AI safety audit finished (Risk: ${result.riskLevel.toUpperCase()}, Score: ${result.score}/100).`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'AI audit failed.', 'error');
    } finally {
      setAuditing(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tSubject.trim() || !tDesc.trim()) return;
    setTicketBusy('create');
    try {
      await apiFetch('/api/grievances', {
        method: 'POST',
        body: { category: tCategory, subject: tSubject.trim(), description: tDesc.trim() },
      });
      setTSubject('');
      setTDesc('');
      setShowNewTicket(false);
      await loadTickets();
      onNotify('Grievance SLA ticket opened with IT Rules 2021 timers.', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not open ticket.', 'error');
    } finally {
      setTicketBusy(null);
    }
  };

  const handleUpdateTicket = async (id: string, patch: { status?: string; aiDraftReply?: string }) => {
    setTicketBusy(id);
    try {
      await apiFetch(`/api/grievances/${id}`, { method: 'PATCH', body: patch });
      await loadTickets();
      onNotify('Grievance ticket updated.', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setTicketBusy(null);
    }
  };

  const handleDraftReply = async (ticket: GrievanceTicketItem) => {
    setTicketBusy(`ai_${ticket.id}`);
    try {
      const res = await apiFetch<{ draft: string }>('/api/ai/draft-grievance', {
        method: 'POST',
        body: { subject: ticket.subject, description: ticket.description, category: ticket.category },
      });
      if (res.draft) {
        await handleUpdateTicket(ticket.id, {
          status: ticket.status === 'open' ? 'acknowledged' : ticket.status,
          aiDraftReply: res.draft,
        });
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not draft AI reply.', 'error');
    } finally {
      setTicketBusy(null);
    }
  };

  // Live AI Sentinel scan over listings against IT Rules 2021 Rule 3(1)(b)(ii)
  const flaggedListings = useMemo(() => {
    return data.jobs
      .map((job) => {
        const text = `${job.title} ${job.companyName} ${job.incentives || ''}`.toLowerCase();
        const hit = PROHIBITED_TERMS.find((term) => text.includes(term));
        return hit ? { job, reason: hit } : null;
      })
      .filter((x): x is { job: AdminOverviewData['jobs'][number]; reason: string } => Boolean(x));
  }, [data.jobs]);

  const totalPayouts = data.metrics.escrowReleasedInr + data.metrics.escrowLockedInr;
  const socialSecurityAccrual = Math.min(
    Math.round(data.metrics.platformRevenueInr * (ssRatePct / 100)),
    Math.round(totalPayouts * 0.05) // capped at 5% of total payouts
  );
  const gstr8Tcs = Math.round(totalPayouts * 0.005);
  const tdsEstimate = Math.round(totalPayouts * 0.001);

  const handleDownloadComplianceBatch = () => {
    downloadCsvFile(
      'daily-jobs-compliance-tax-batch.csv',
      ['Module', 'Metric', 'Value'],
      [
        ['e-Shram', 'Sync Cadence', 'Every 45 days (Rule 48(2))'],
        ['Social Security Fund', `Accrual (${ssRatePct}% turnover, 5% payout cap)`, `INR ${socialSecurityAccrual}`],
        ['GST TCS (Sec 52)', 'GSTR-8 Estimate (0.5%)', `INR ${gstr8Tcs}`],
        ['IT Act 2025 Sec 393(1)', 'TDS Estimate (0.1% PAN verified)', `INR ${tdsEstimate}`],
        ['IT Rules 2021 Sentinel', 'Flagged Listings', flaggedListings.length],
        ['Open Grievance Tickets', 'Pending Resolution', tickets.filter((t) => t.status !== 'resolved').length],
        ['DPDP Auto-Purge', 'Rejected Applicant Retention Window', '3–6 months'],
      ]
    );
    onNotify('Downloaded GSTR-8 / TDS / Social Security compliance batch CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Scale className="w-4 h-4 text-slate-800" aria-hidden="true" />
            <span>Statutory Compliance, Tax Engine &amp; IT Rules 2021 Sentinel</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Covers DPDP Rules 2025 (concurrent with SPDI 2011 until 13 May 2027), e-Shram Rule 48(2), RBI Sept 2025 PA Escrow, and IT Rules 2021 safe harbour.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadComplianceBatch}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download Tax Batch CSV</span>
        </button>
      </div>

      {/* 4 Governance Module Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Module 1: KYC, BGV & DPDP */}
        <section className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              1. KYC, BGV &amp; DPDP Privacy Desk
            </h3>
            <span className="font-mono text-[11px] text-emerald-700 font-semibold">Active</span>
          </div>
          <div className="divide-y divide-slate-100 text-[11px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Low-risk roles</span>
              <span className="font-medium text-slate-900">Aadhaar + e-Courts check</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Healthcare / Home-care</span>
              <span className="font-medium text-slate-900">Police PCC + POCSO + INC</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Rejected Applicant Auto-Purge</span>
              <span className="font-mono text-slate-900">90–180 days (DPDP)</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">BGV Vendor DPAs Signed</span>
              <span className="font-mono text-emerald-700 font-semibold">Tracked</span>
            </div>
          </div>
        </section>

        {/* Module 2: e-Shram & Social Security Ledger */}
        <section className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-indigo-700" aria-hidden="true" />
              2. e-Shram &amp; Social Security Fund
            </h3>
            <div className="inline-flex p-0.5 bg-slate-100 rounded text-[11px]">
              {([1, 2] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={!canEditData}
                  onClick={() => setSsRatePct(r)}
                  className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                    ssRatePct === r ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600'
                  }`}
                >
                  {r}%
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-slate-100 text-[11px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">e-Shram Aggregator API Sync</span>
              <span className="font-mono text-emerald-700 font-semibold">45-Day Cycle</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Platform Turnover Base</span>
              <span className="font-mono text-slate-900">
                ₹{data.metrics.platformRevenueInr.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Social Security Accrual (5% cap)</span>
              <span className="font-mono font-bold text-indigo-800">
                ₹{socialSecurityAccrual.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Registered Workers</span>
              <span className="font-mono text-slate-900">{data.metrics.totalWorkers}</span>
            </div>
          </div>
        </section>

        {/* Module 3: RBI Escrow & Tax Engine */}
        <section className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs">
          <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-amber-700" aria-hidden="true" />
            3. RBI PA Escrow &amp; Tax Engine
          </h3>
          <div className="divide-y divide-slate-100 text-[11px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Pre-Funded Shift Escrow</span>
              <span className="font-mono text-slate-900">₹{totalPayouts.toLocaleString('en-IN')}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">2-Hr Auto-Release Telemetry</span>
              <span className="font-mono text-emerald-700 font-semibold">Enabled</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">0.5% GST TCS (GSTR-8, due 10th)</span>
              <span className="font-mono font-semibold text-slate-900">₹{gstr8Tcs.toLocaleString('en-IN')}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Sec 393(1) TDS (0.1% PAN est.)</span>
              <span className="font-mono font-semibold text-slate-900">₹{tdsEstimate.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </section>

        {/* Module 4: IT Rules 2021 Grievance SLAs */}
        <section className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs">
          <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-red-700" aria-hidden="true" />
            4. IT Rules 2021 Grievance SLAs
          </h3>
          <div className="divide-y divide-slate-100 text-[11px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Complaint Acknowledgment</span>
              <span className="font-mono text-slate-900">24 hours SLA</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Explicit / Impersonation Takedown</span>
              <span className="font-mono text-red-700 font-semibold">24 hours SLA</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">General Resolution / Govt Order</span>
              <span className="font-mono text-slate-900">15 days / 36 hours</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-slate-600">Safe Harbour Record Preservation</span>
              <span className="font-mono text-slate-900">72 hours minimum</span>
            </div>
          </div>
        </section>
      </div>

      {/* Live AI Compliance & Fraud Sentinel */}
      <section className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-700" aria-hidden="true" />
            <span>AI Compliance &amp; Fraud Sentinel (Live Rule 3(1)(b)(ii) Scan)</span>
          </h3>
          <div className="flex items-center gap-2">
            <span
              className={`font-mono text-[11px] font-semibold ${
                flaggedListings.length === 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {flaggedListings.length === 0
                ? `All ${data.jobs.length} listings clean`
                : `${flaggedListings.length} flagged`}
            </span>
            <button
              type="button"
              disabled={auditing}
              onClick={() => void handleRunDeepAudit()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {auditing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              <span>{auditing ? 'Auditing…' : 'Run Deep AI Audit'}</span>
            </button>
          </div>
        </div>

        {deepAudit && (
          <div
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              deepAudit.riskLevel === 'high'
                ? 'bg-red-50 border-red-200 text-red-900'
                : deepAudit.riskLevel === 'medium'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="font-bold font-mono">
              Deep Audit Result · Risk: {deepAudit.riskLevel.toUpperCase()} ({deepAudit.score}/100)
            </div>
            <p>{deepAudit.recommendation}</p>
            {deepAudit.flags.length > 0 && (
              <div className="text-[11px]">Flags: {deepAudit.flags.join(' · ')}</div>
            )}
          </div>
        )}

        {flaggedListings.length === 0 ? (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Zero prohibited keywords (registration fees, deposits, solicitation, betting) detected across {data.jobs.length} active &amp; stored listings.
            </span>
          </div>
        ) : (
          <div className="border border-red-200 rounded-lg divide-y divide-red-100">
            {flaggedListings.map(({ job, reason }) => (
              <div key={job.id} className="p-3 flex items-center justify-between gap-3 bg-red-50/40">
                <div>
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                    <span>{job.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {job.companyName} · {job.city} · Matched term: <strong className="font-mono text-red-700">{reason}</strong>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-red-700 shrink-0">Review</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Grievance Redressal SLA Ticketing Desk */}
      <section className="border border-slate-200 rounded-xl p-4 bg-white space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-800" aria-hidden="true" />
              <span>Grievance Redressal SLA Ticketing Desk (IT Rules 2021)</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Tracks 24h acknowledgment, 24h explicit takedown, 36h govt order, 15-day resolution &amp; 72h safe harbour preservation.
            </p>
          </div>
          {canEditData && (
            <button
              type="button"
              onClick={() => setShowNewTicket((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showNewTicket ? 'Cancel' : 'New Grievance Ticket'}</span>
            </button>
          )}
        </div>

        {showNewTicket && canEditData && (
          <form onSubmit={handleCreateTicket} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={tCategory}
                onChange={(e) => setTCategory(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
              >
                {Object.entries(GRIEVANCE_CATEGORY_LABEL).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={tSubject}
                onChange={(e) => setTSubject(e.target.value)}
                placeholder="Ticket subject (e.g. Employer asking ₹500 fee)"
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              value={tDesc}
              onChange={(e) => setTDesc(e.target.value)}
              placeholder="Describe the complaint, job/shift ID, and requested action…"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
            />
            <button
              type="submit"
              disabled={ticketBusy === 'create'}
              className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {ticketBusy === 'create' ? 'Opening…' : 'Open Ticket with SLA Timers'}
            </button>
          </form>
        )}

        {tickets.length === 0 ? (
          <div className="p-4 rounded-lg border border-dashed border-slate-200 text-slate-500 text-center">
            Zero open grievance tickets. Click <strong>New Grievance Ticket</strong> above to log a statutory complaint.
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
            {tickets.map((t) => (
              <div key={t.id} className="p-3.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-900">
                      {t.subject}{' '}
                      <span className="font-mono text-[10px] font-normal text-slate-500">
                        ({GRIEVANCE_CATEGORY_LABEL[t.category] || t.category})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{t.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-500 pt-0.5">
                      <span>Ack: {formatSlaCountdown(t.slaAckDueAt)}</span>
                      {t.slaTakedownDueAt && (
                        <span className="text-red-700 font-semibold">
                          Takedown: {formatSlaCountdown(t.slaTakedownDueAt)}
                        </span>
                      )}
                      <span>Resolution: {formatSlaCountdown(t.slaResolutionDueAt)}</span>
                      <span>Preserved: {formatSlaCountdown(t.preservationUntil)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {canEditData ? (
                      <>
                        <button
                          type="button"
                          disabled={ticketBusy === `ai_${t.id}`}
                          onClick={() => void handleDraftReply(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg cursor-pointer"
                        >
                          {ticketBusy === `ai_${t.id}` ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          <span>Draft AI Reply</span>
                        </button>
                        <select
                          value={t.status}
                          disabled={ticketBusy === t.id}
                          onChange={(e) => void handleUpdateTicket(t.id, { status: e.target.value })}
                          className="px-2 py-1.5 text-[11px] font-semibold bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="open">Open</option>
                          <option value="acknowledged">Acknowledged</option>
                          <option value="investigating">Investigating</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </>
                    ) : (
                      <span className="font-mono text-[11px] uppercase text-slate-700 font-semibold">
                        {t.status}
                      </span>
                    )}
                  </div>
                </div>
                {t.aiDraftReply && (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                    <span className="font-bold text-slate-900">Grievance Officer Draft Reply: </span>
                    {t.aiDraftReply}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
