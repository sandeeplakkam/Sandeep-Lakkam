import React, { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Building2,
  Calculator,
  Car,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HardHat,
  IndianRupee,
  Landmark,
  Loader2,
  MapPin,
  Megaphone,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { createWorkspaceRecord } from '../lib/firestoreWorkspace.ts';
import { getWorkspaceAccessToken } from '../lib/firebase.ts';
import { createGoogleDoc } from '../lib/googleWorkspace.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';

export type ComplianceSectionTab =
  | 'corporate'
  | 'small_shop'
  | 'employer_kyc'
  | 'worker_kyc'
  | 'unit_economics';
type WorkerPersona = 'driver' | 'rider' | 'promoter' | 'daily_labour';

interface SmallShopDocItem {
  id: string;
  track: 'Mandatory Owner eKYC' | 'Pick Any 1 Shop Proof (Zero GST Needed)' | 'Local Shop Safety & Labour Rules';
  title: string;
  description: string;
  appliesTo: string;
}

const SMALL_SHOP_DOCS: SmallShopDocItem[] = [
  {
    id: 'ss_owner_ekyc',
    track: 'Mandatory Owner eKYC',
    title: 'Shop Owner Aadhaar OTP + PAN Card + Live Face Verification',
    description:
      'Every shopkeeper (Kirana, Paan shop, Tea stall, Salon, Bakery, Medical, Hardware, etc.) completes 1-time masked Aadhaar OTP, 10-digit PAN, and live selfie check so helpers know the shop is genuine.',
    appliesTo: 'All Small & Micro Shops',
  },
  {
    id: 'ss_udyam',
    track: 'Pick Any 1 Shop Proof (Zero GST Needed)',
    title: 'Udyam / MSME Registration Certificate (Free Online)',
    description:
      'Zero-cost Government of India micro-enterprise certificate (udyamregistration.gov.in) using Aadhaar + PAN. Accepted nationwide with zero GST requirement.',
    appliesTo: 'Any Micro Shop (< ₹5 Cr turnover)',
  },
  {
    id: 'ss_shop_act',
    track: 'Pick Any 1 Shop Proof (Zero GST Needed)',
    title: 'State Shop & Establishment Act / Gumasta License',
    description:
      'Simple state municipal/labour registration for neighbourhood retail shops (exempt in many states for 0–9 staff; optional if using Udyam or Bill+Photo).',
    appliesTo: 'Retail, Kirana, Salons, Tailors',
  },
  {
    id: 'ss_fssai_basic',
    track: 'Pick Any 1 Shop Proof (Zero GST Needed)',
    title: 'FSSAI Basic Registration (14-Digit Food Safety ID)',
    description:
      'Required only for petty food operators (Kirana grocery, Paan/betel & beverage shops, Tea stalls, Bakeries, Dhabas, Dairy booths) with annual turnover up to ₹12 Lakh (₹100/year govt fee).',
    appliesTo: 'Kirana, Paan, Tea Stall, Bakery, Dairy',
  },
  {
    id: 'ss_bill_photo',
    track: 'Pick Any 1 Shop Proof (Zero GST Needed)',
    title: 'Electricity Bill / Rent Receipt + Live Shopfront Signboard Photo',
    description:
      'For family-run street-corner shops, Paan kiosks, vegetable/fruit booths, and small Kiranas without formal licenses yet — verify with recent shop electricity bill or rent receipt + clear shopfront photo.',
    appliesTo: 'Paan Shops, Tea Stalls, Street Kiosks',
  },
  {
    id: 'ss_gst_exemption',
    track: 'Local Shop Safety & Labour Rules',
    title: 'GST Exemption Threshold Confirmation (No GSTIN Forced)',
    description:
      'Under Section 22 of CGST Act, small shops selling goods under ₹40 Lakh/year (₹20 Lakh in special category states) or services under ₹20 Lakh/year are completely exempt from GST registration.',
    appliesTo: 'Micro-Businesses & Small Shops',
  },
  {
    id: 'ss_18plus_wages',
    track: 'Local Shop Safety & Labour Rules',
    title: 'Strictly 18+ Helpers, Timely Daily/Monthly Wages & Zero Fees',
    description:
      'Under Child & Adolescent Labour Prohibition Act & State Shops Acts: hire strictly 18+ adults, pay agreed wages on time via UPI or signed cash receipt, provide weekly off + drinking water, and charge ₹0 recruitment fee.',
    appliesTo: 'Mandatory for All Shops',
  },
];

interface StatutoryDocItem {
  id: string;
  category: 'Entity & Promoters' | 'Tax & Banking' | 'Licenses & Legal';
  title: string;
  description: string;
  placeholderRef: string;
}

const STATUTORY_DOCS: StatutoryDocItem[] = [
  {
    id: 'promoters_kyc',
    category: 'Entity & Promoters',
    title: 'Promoters / Directors KYC Pack',
    description:
      'PAN card, identity proof (Aadhaar, Passport, Voter ID, or Driving Licence), recent address proof (utility bill or bank statement), and passport-size photographs.',
    placeholderRef: 'e.g. DIN-09241820 / PAN Verified',
  },
  {
    id: 'corporate_entity',
    category: 'Entity & Promoters',
    title: 'Certificate of Incorporation, MOA & AOA / LLP Deed',
    description:
      'MCA Certificate of Incorporation, Memorandum & Articles of Association (Pvt Ltd), or LLP Agreement / Partnership Deed.',
    placeholderRef: 'e.g. CIN U74999MH2026PTC123456',
  },
  {
    id: 'registered_office',
    category: 'Entity & Promoters',
    title: 'Registered Office Proof & Owner NOC',
    description:
      'Registered rent/lease agreement or ownership deed, recent utility bill, and No Objection Certificate (NOC) from the property owner.',
    placeholderRef: 'e.g. Lease Agreement + Owner NOC signed',
  },
  {
    id: 'company_pan_tan',
    category: 'Tax & Banking',
    title: 'Company PAN & TAN',
    description:
      'Mandatory corporate Permanent Account Number (PAN) and Tax Deduction Account Number (TAN) for statutory TDS compliance.',
    placeholderRef: 'e.g. AABCD1234E / MUMD12345F',
  },
  {
    id: 'gst_cert',
    category: 'Tax & Banking',
    title: 'GST Registration Certificate (10%–18% Commission & B2B)',
    description:
      'Essential for B2B GST invoicing, charging platform commissions (10%–18%), and collecting employer subscription fees.',
    placeholderRef: 'e.g. 27AABCB4819K1Z5',
  },
  {
    id: 'bank_escrow',
    category: 'Tax & Banking',
    title: 'Current Bank Account & Escrow / Virtual Account Agreement',
    description:
      'Corporate current bank account paired with an escrow or virtual account partner for pre-funded automated shift payouts.',
    placeholderRef: 'e.g. Escrow Nodal Partner Activated',
  },
  {
    id: 'shop_est_license',
    category: 'Licenses & Legal',
    title: 'Shop & Establishment Act License',
    description:
      'Required from the relevant State Labour Department for operating your physical office or headquarters.',
    placeholderRef: 'e.g. MH/MUM/SEA/2026/08921',
  },
  {
    id: 'osh_contract_labour',
    category: 'Licenses & Legal',
    title: 'Contract Labour / OSH Code Registration (50+ Workers)',
    description:
      'Required if directly supplying or contracting 50 or more frontline workers rather than operating strictly as a pure technology intermediary.',
    placeholderRef: 'e.g. Intermediary Mode / OSH License Ref',
  },
  {
    id: 'dpdpa_policies',
    category: 'Licenses & Legal',
    title: 'DPDPA 2023 Terms, Privacy & Zero-Fee Policy',
    description:
      'Published Terms of Service & Privacy Policy aligned with Digital Personal Data Protection Act (DPDPA) 2023 covering explicit 50 m–150 m GPS/geofence consent, zero candidate fees, and dispute mechanisms.',
    placeholderRef: 'e.g. Policy v2026.2 Live & Accepted',
  },
];

const WORKER_PERSONAS: Array<{
  id: WorkerPersona;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
  requiredDocs: string[];
}> = [
  {
    id: 'driver',
    label: 'On-Demand Drivers',
    subtitle: 'Cab, Tempo, Delivery Van & Commercial',
    icon: Car,
    accent: 'from-blue-600 to-indigo-600',
    requiredDocs: [
      'Valid Commercial / Transport Driving Licence (DL)',
      'Vehicle Registration Certificate (RC)',
      'Active Comprehensive / Third-Party Vehicle Insurance',
      'Valid Pollution Under Control (PUC) Certificate',
    ],
  },
  {
    id: 'rider',
    label: 'Delivery Riders',
    subtitle: '2-Wheeler Quick Commerce & Hyperlocal',
    icon: Bike,
    accent: 'from-emerald-600 to-teal-600',
    requiredDocs: [
      'Valid Two-Wheeler Driving Licence (DL)',
      'Vehicle Registration Certificate (RC)',
      'Active Vehicle Insurance Policy',
    ],
  },
  {
    id: 'promoter',
    label: 'In-Store Promoters',
    subtitle: 'Retail Floors, Mall Kiosks & Brand Demos',
    icon: Megaphone,
    accent: 'from-fuchsia-600 to-rose-600',
    requiredDocs: [
      'Digital Portfolio / Retail Experience Summary',
      'Recent Verified Photograph',
      'Short Self-Intro Video / Communication Screening Record',
    ],
  },
  {
    id: 'daily_labour',
    label: 'Daily Labour & Helpers',
    subtitle: 'Construction, Warehouse, Loading & Catering',
    icon: HardHat,
    accent: 'from-amber-600 to-orange-600',
    requiredDocs: [
      'Low-Friction Mobile Verification via Aadhaar + OTP',
      'WhatsApp or Voice Screening Confirmation',
      'Verified UPI ID / Bank Passbook for Same-Day Payout',
    ],
  },
];

const STORAGE_KEY_PREFIX = 'dailyjobs_compliance_vault_v2_';

interface ComplianceKycCenterProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  initialTab?: ComplianceSectionTab;
  onNotify?: (msg: { type: 'success' | 'error'; text: string }) => void;
  onOpenSmallShopEnroll?: () => void;
  onOpenEkyc?: (reason?: string) => void;
}

export const ComplianceKycCenter: React.FC<ComplianceKycCenterProps> = ({
  open,
  onClose,
  workspace,
  role,
  initialTab,
  onNotify,
  onOpenSmallShopEnroll,
  onOpenEkyc,
}) => {
  const storageKey = `${STORAGE_KEY_PREFIX}${workspace.user.uid}`;

  const [activeTab, setActiveTab] = useState<ComplianceSectionTab>(
    initialTab || (role === 'employer' ? 'corporate' : 'worker_kyc')
  );

  const [smallShopChecked, setSmallShopChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return (
        saved.smallShopChecked || {
          ss_gst_exemption: true,
          ss_18plus_wages: true,
          ss_owner_ekyc: workspace.ekyc?.overallStatus === 'verified',
        }
      );
    } catch {
      return {
        ss_gst_exemption: true,
        ss_18plus_wages: true,
        ss_owner_ekyc: workspace.ekyc?.overallStatus === 'verified',
      };
    }
  });

  // 1. Corporate checklist state
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return saved.checkedDocs || { dpdpa_policies: true };
    } catch {
      return { dpdpa_policies: true };
    }
  });
  const [docRefs, setDocRefs] = useState<Record<string, string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return saved.docRefs || { gst_cert: workspace.worksites[0]?.gstNumber || '' };
    } catch {
      return {};
    }
  });

  // 2. Employer KYC state
  const [businessProofType, setBusinessProofType] = useState<
    'gst' | 'shop_act' | 'udyam' | 'fssai_basic' | 'no_gst_shop'
  >('gst');
  const [businessProofNumber, setBusinessProofNumber] = useState(
    workspace.worksites[0]?.gstNumber || '27AABCB4819K1Z5'
  );
  const [signatoryPan, setSignatoryPan] = useState('AABCD4819K');
  const [signatoryAadhaarLast4, setSignatoryAadhaarLast4] = useState('4821');
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState(
    Math.min(150, Math.max(50, workspace.worksites[0]?.geofenceRadiusMeters ?? 120))
  );

  // 3. Worker Persona KYC state
  const [workerPersona, setWorkerPersona] = useState<WorkerPersona>('driver');
  const [workerAadhaarLast4, setWorkerAadhaarLast4] = useState(
    workspace.myWorkerProfile?.aadhaarLast4 || '5492'
  );
  const [workerPaymentMethod, setWorkerPaymentMethod] = useState<'upi' | 'bank_passbook' | 'cancelled_cheque'>('upi');
  const [workerPaymentRef, setWorkerPaymentRef] = useState(
    workspace.myWorkerProfile?.upiId || 'worker@okaxis'
  );
  const [personaFields, setPersonaFields] = useState<Record<string, string>>({
    commercialDl: '',
    vehicleRc: '',
    vehicleInsurance: '',
    pucCert: '',
    portfolioLink: '',
    introVideoNote: '',
    whatsappVoiceVerified: 'Mobile OTP + WhatsApp Voice Ready',
  });

  // 4. Unit Economics interactive model state
  const [dailyShifts, setDailyShifts] = useState<number>(250);
  const [gmvPerShift, setGmvPerShift] = useState<number>(680);
  const [commissionPct, setCommissionPct] = useState<number>(14.63); // ₹99.48 / ₹680 = 14.63%

  const [savingCloud, setSavingCloud] = useState(false);
  const [exportingDoc, setExportingDoc] = useState(false);
  const [localBanner, setLocalBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ checkedDocs, docRefs, smallShopChecked })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [storageKey, checkedDocs, docRefs, smallShopChecked]);

  const completedCount = useMemo(
    () => STATUTORY_DOCS.filter((d) => checkedDocs[d.id]).length,
    [checkedDocs]
  );

  const progressPct = Math.round((completedCount / STATUTORY_DOCS.length) * 100);

  // Unit economics calculations matching blueprint (₹680 GMV -> ₹99.48 rev -> ₹88.38 net contribution; ₹11.10 direct variable cost)
  const revenuePerShift = Number(((gmvPerShift * commissionPct) / 100).toFixed(2));
  const directVariableCostPerShift = 11.1; // KYC/OTP/UPI/SMS/hosting variable cost per shift
  const netContributionPerShift = Number(
    Math.max(0, revenuePerShift - directVariableCostPerShift).toFixed(2)
  );
  const monthlyGmv = dailyShifts * 30 * gmvPerShift;
  const monthlyRevenue = dailyShifts * 30 * revenuePerShift;
  const monthlyNetContribution = dailyShifts * 30 * netContributionPerShift;

  const shiftVolumesMatrix = [100, 250, 500, 1000, 2500];
  const commissionRatesMatrix = [10, 12, 14.63, 16, 18];

  const report = (type: 'success' | 'error', text: string) => {
    setLocalBanner({ type, text });
    onNotify?.({ type, text });
  };

  const handleSaveToFirestore = async (sectionTitle: string, summaryText: string) => {
    setSavingCloud(true);
    setLocalBanner(null);
    try {
      await createWorkspaceRecord({
        recordType: 'labor_compliance',
        title: sectionTitle.slice(0, 155),
        summary: summaryText.slice(0, 590),
        laborLawChecked: true,
      });
      report('success', `Saved "${sectionTitle}" to your private Firebase Firestore compliance vault.`);
    } catch (err: any) {
      report('error', err?.message || 'Could not save compliance record to Firestore.');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleExportToGoogleDoc = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      report(
        'error',
        'Open the Google Workspace tab and sign in with Google first to export directly into Google Docs.'
      );
      return;
    }
    setExportingDoc(true);
    setLocalBanner(null);
    try {
      const lines = [
        `DAILY JOBS — INDIA COMPLIANCE, LICENSING & KYC READINESS PACK`,
        `Generated: ${new Date().toLocaleString('en-IN')}`,
        `Account: ${workspace.user.displayName} (${workspace.user.email})`,
        `Statutory Readiness Score: ${completedCount}/${STATUTORY_DOCS.length} (${progressPct}%)`,
        ``,
        `1. COMPANY REGISTRATION, TAX & STATUTORY LICENSING:`,
        ...STATUTORY_DOCS.map(
          (item, i) =>
            `${i + 1}. [${checkedDocs[item.id] ? 'VERIFIED' : 'PENDING'}] ${item.title}${
              docRefs[item.id]?.trim() ? ` — Ref: ${docRefs[item.id].trim()}` : ''
            }`
        ),
        ``,
        `2. SMALL SHOPS & MICRO-BUSINESS DOCUMENTATION (KIRANA, PAAN, TEA, SALON — ZERO GST REQUIRED):`,
        `- GST Exemption: Turnover under ₹40L (goods) / ₹20L (services) requires NO GSTIN.`,
        `- Mandatory Owner eKYC: Masked Aadhaar OTP + PAN Card + Live Face Verification.`,
        `- Accepted Lightweight Shop Proof (Any 1): Udyam MSME (Free), Shop & Establishment Act (Gumasta), FSSAI Basic (Food/Kirana/Tea/Paan < ₹12L), or Electricity Bill/Rent Receipt + Shopfront Photo.`,
        ...SMALL_SHOP_DOCS.map(
          (item, i) =>
            `${i + 1}. [${smallShopChecked[item.id] ? 'READY' : 'PENDING'}] ${item.title} (${item.appliesTo})`
        ),
        ``,
        `3. EMPLOYER ONBOARDING & GEOFENCE KYC:`,
        `- Business Proof (${businessProofType.toUpperCase()}): ${businessProofNumber}`,
        `- Authorized Signatory PAN: ${signatoryPan} | Aadhaar: •••• ${signatoryAadhaarLast4}`,
        `- Worksite Check-In Geofence Boundary: ${geofenceRadiusMeters} meters (50 m–150 m standard)`,
        ``,
        `4. UNIT ECONOMICS BENCHMARK (5 KM HYPERLOCAL MODEL):`,
        `- GMV per Shift: ₹${gmvPerShift} | Platform Revenue: ₹${revenuePerShift} | Net Contribution: ₹${netContributionPerShift}`,
        `- Projected Monthly Net Contribution (${dailyShifts} shifts/day): ₹${Math.round(
          monthlyNetContribution
        ).toLocaleString('en-IN')}`,
      ].join('\n');

      const doc = await createGoogleDoc(
        token,
        `Daily Jobs India Compliance & KYC Pack — ${new Date().toISOString().slice(0, 10)}`,
        lines
      );
      report('success', `Exported Compliance & KYC Pack to Google Docs: "${doc.title}".`);
    } catch (err: any) {
      report('error', err?.message || 'Could not export compliance pack to Google Docs.');
    } finally {
      setExportingDoc(false);
    }
  };

  if (!open) return null;

  const activePersona = WORKER_PERSONAS.find((p) => p.id === workerPersona) ?? WORKER_PERSONAS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="India Compliance, KYC & Business Blueprint Center"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Multicolor Top Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-400 via-emerald-500 to-indigo-600 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-emerald-950 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              India Regulatory Compliance · Role-Based KYC · 5 km Unit Economics
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              Compliance, KYC Vault &amp; Operations Blueprint
            </h2>
            <p className="text-xs text-slate-200 max-w-2xl">
              Manage MCA/GST/Shop Act/OSH Code filings, Employer 50 m–150 m geofence KYC,
              persona-specific Worker KYC, and unit-economics shift projections.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close compliance center"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Color-Coded Section Tabs */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
          {[
            {
              id: 'corporate' as const,
              label: `Company, Tax & Licensing (${completedCount}/${STATUTORY_DOCS.length})`,
              icon: Landmark,
              active: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-600',
            },
            {
              id: 'small_shop' as const,
              label: 'Small Shops & Kirana Docs (No GST)',
              icon: Store,
              active: 'bg-gradient-to-r from-orange-600 to-amber-600 text-white border-orange-600',
            },
            {
              id: 'employer_kyc' as const,
              label: 'Employer & Worksite KYC',
              icon: Building2,
              active: 'bg-gradient-to-r from-amber-600 to-orange-600 text-white border-amber-600',
            },
            {
              id: 'worker_kyc' as const,
              label: 'Worker Persona KYC',
              icon: ShieldCheck,
              active: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-600',
            },
            {
              id: 'unit_economics' as const,
              label: 'Unit Economics & 5×5 Model',
              icon: Calculator,
              active: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-rose-600',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-all cursor-pointer min-h-[40px] ${
                  isSelected
                    ? `${tab.active} shadow-xs`
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {localBanner && (
            <div
              className={`px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
                localBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{localBanner.text}</span>
              <button
                type="button"
                onClick={() => setLocalBanner(null)}
                className="text-xs font-semibold underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: COMPANY REGISTRATION, TAX & LICENSING */}
          {activeTab === 'corporate' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-indigo-50 via-white to-emerald-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>India Corporate, Tax &amp; Statutory Compliance Readiness</span>
                    <span className="font-mono tabular-nums text-indigo-700">
                      {completedCount}/{STATUTORY_DOCS.length} ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 via-emerald-500 to-teal-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={savingCloud}
                    onClick={() =>
                      void handleSaveToFirestore(
                        `Company & Statutory Compliance Audit (${completedCount}/${STATUTORY_DOCS.length})`,
                        `Verified ${completedCount} of ${STATUTORY_DOCS.length} Indian corporate, GST, banking escrow, Shop & Establishment, OSH Code, and DPDPA 2023 items.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {savingCloud ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ClipboardCheck className="w-3.5 h-3.5" />}
                    <span>Save to Firestore</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingDoc}
                    onClick={() => void handleExportToGoogleDoc()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {exportingDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                    <span>Export to Google Docs</span>
                  </button>
                </div>
              </div>

              {(['Entity & Promoters', 'Tax & Banking', 'Licenses & Legal'] as const).map((group) => (
                <div key={group} className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{group}</span>
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5">
                    {STATUTORY_DOCS.filter((item) => item.category === group).map((item) => {
                      const isChecked = Boolean(checkedDocs[item.id]);
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-xl border transition-colors ${
                            isChecked
                              ? 'bg-emerald-50/55 border-emerald-200'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <label className="flex items-start gap-3 cursor-pointer flex-1">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) =>
                                  setCheckedDocs((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.checked,
                                  }))
                                }
                                className="mt-1 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                              />
                              <div className="space-y-0.5">
                                <div className="text-sm font-bold text-slate-900">{item.title}</div>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {item.description}
                                </p>
                              </div>
                            </label>
                            <input
                              type="text"
                              value={docRefs[item.id] || ''}
                              onChange={(e) =>
                                setDocRefs((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              placeholder={item.placeholderRef}
                              className="sm:w-64 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 1B: SMALL SHOPS, KIRANA, PAAN & MICRO-BUSINESS DOCUMENTATION */}
          {activeTab === 'small_shop' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-amber-50 via-orange-50/70 to-emerald-50 border border-orange-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="text-xs font-bold uppercase tracking-wider text-orange-800 flex items-center gap-1.5">
                    <Store className="w-4 h-4" />
                    <span>Zero-GST Micro-Shop Onboarding Track (India)</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Kirana Stores, Paan Shops, Tea Stalls, Bakeries, Salons &amp; Local Shops
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Small neighbourhood shops under ₹40 Lakh goods turnover (₹20 Lakh services) do{' '}
                    <strong>NOT need GST registration</strong> to hire helpers on Daily Jobs. Only{' '}
                    <strong>Owner eKYC (Aadhaar + PAN + Face)</strong> plus{' '}
                    <strong>any 1 lightweight shop proof</strong> is required.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onOpenSmallShopEnroll && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSmallShopEnroll();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl shadow-xs cursor-pointer min-h-[40px]"
                    >
                      <Store className="w-4 h-4" />
                      <span>Enroll My Small Shop Now</span>
                    </button>
                  )}
                  {onOpenEkyc && workspace.ekyc?.overallStatus !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEkyc('Complete Owner eKYC (Aadhaar + PAN + Live Face) for Small Shop enrollment.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-emerald-950 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl cursor-pointer min-h-[40px]"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>Complete Owner eKYC</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Eligible Shop Types Grid */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Eligible Small &amp; Neighbourhood Shops (Zero GST Required)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  {[
                    '🛒 Kirana & Grocery Stores',
                    '🍃 Paan & General Shops',
                    '☕ Tea Stalls & Dhabas',
                    '🥐 Bakeries & Sweet Shops',
                    '✂️ Salons, Tailors & Laundry',
                    '💊 Medical & Pharmacies',
                    '📱 Mobile Repair & Recharge',
                    '🔧 Hardware & Paint Shops',
                    '🥬 Fruit, Veg & Dairy Booths',
                    '🏪 Stationery & Local Kiosks',
                  ].map((shop) => (
                    <div
                      key={shop}
                      className="px-2.5 py-2 rounded-xl bg-amber-50/60 border border-amber-200/80 font-semibold text-slate-800"
                    >
                      {shop}
                    </div>
                  ))}
                </div>
              </div>

              {/* Small Shop Document Tracks Checklist */}
              {(
                [
                  'Mandatory Owner eKYC',
                  'Pick Any 1 Shop Proof (Zero GST Needed)',
                  'Local Shop Safety & Labour Rules',
                ] as const
              ).map((track) => (
                <div key={track} className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <ClipboardCheck className="w-3.5 h-3.5 text-orange-600" />
                    <span>{track}</span>
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    {SMALL_SHOP_DOCS.filter((d) => d.track === track).map((item) => {
                      const checked = Boolean(smallShopChecked[item.id]);
                      return (
                        <label
                          key={item.id}
                          className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-emerald-50/60 border-emerald-200'
                              : 'bg-white border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSmallShopChecked((prev) => ({
                                ...prev,
                                [item.id]: e.target.checked,
                              }))
                            }
                            className="mt-1 w-4 h-4 accent-emerald-600 shrink-0"
                          />
                          <div className="space-y-0.5 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900">{item.title}</span>
                              <span className="text-[11px] font-semibold text-orange-800 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
                                {item.appliesTo}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={exportingDoc}
                  onClick={() => void handleExportToGoogleDoc()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {exportingDoc ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  <span>Export Small Shop Pack to Google Docs</span>
                </button>
                <button
                  type="button"
                  disabled={savingCloud}
                  onClick={() => {
                    const readyCount = SMALL_SHOP_DOCS.filter((d) => smallShopChecked[d.id]).length;
                    void handleSaveToFirestore(
                      `Small Shop & Kirana Documentation Pack (${readyCount}/${SMALL_SHOP_DOCS.length})`,
                      `Zero-GST Small Shop Onboarding checklist saved (${readyCount}/${SMALL_SHOP_DOCS.length} ready): Owner eKYC (Aadhaar+PAN+Face), Udyam/Shop Act/FSSAI Basic/Bill+Photo proof options, and 18+ fair-wage compliance.`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {savingCloud ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Save Small Shop Docs to Firestore</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: EMPLOYER & LOCAL BUSINESS KYC */}
          {activeTab === 'employer_kyc' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-amber-50/55 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    1. Business / Small Shop Proof (Contractors, Kiranas, Paan &amp; Stores)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'gst' as const, label: 'GST Certificate' },
                      { id: 'shop_act' as const, label: 'Shop & Establishment' },
                      { id: 'udyam' as const, label: 'Udyam / MSME (Free)' },
                      { id: 'fssai_basic' as const, label: 'FSSAI Basic (Food/Kirana)' },
                      { id: 'no_gst_shop' as const, label: 'No-GST Shop (Bill + Photo)' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBusinessProofType(opt.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          businessProofType === opt.id
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-amber-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registration / Certificate Number
                    </label>
                    <input
                      type="text"
                      value={businessProofNumber}
                      onChange={(e) => setBusinessProofNumber(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono"
                    />
                  </div>
                </div>

                <div className="bg-indigo-50/55 border border-indigo-200 rounded-2xl p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                    2. Authorized Signatory Verification
                  </div>
                  <p className="text-xs text-slate-600">
                    PAN and Aadhaar verification of the proprietor, director, or authorized hiring manager.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Signatory PAN
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        value={signatoryPan}
                        onChange={(e) => setSignatoryPan(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Aadhaar Last 4
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={signatoryAadhaarLast4}
                        onChange={(e) =>
                          setSignatoryAadhaarLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>3. Worksite Verification &amp; Check-In Geofence (50 m – 150 m)</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Physical site address and GPS map pin define the strict attendance clock-in radius before OTP check-in unlocks.
                    </p>
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
                    {geofenceRadiusMeters} m radius
                  </div>
                </div>

                <input
                  type="range"
                  min={50}
                  max={150}
                  step={10}
                  value={geofenceRadiusMeters}
                  onChange={(e) => setGeofenceRadiusMeters(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-500">
                  <span>50 m (Store / Kiosk)</span>
                  <span>100 m (Standard Site)</span>
                  <span>150 m (Large Warehouse / Infra)</span>
                </div>

                {workspace.worksites.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {workspace.worksites.map((site) => (
                      <div
                        key={site.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5"
                      >
                        <div className="font-bold text-slate-900">{site.businessName}</div>
                        <div className="text-slate-600">{site.address}</div>
                        <div className="font-mono text-[11px] text-emerald-700">
                          GST: {site.gstNumber} · Pin: {site.lat.toFixed(4)}, {site.lng.toFixed(4)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={savingCloud}
                    onClick={() =>
                      void handleSaveToFirestore(
                        `Employer KYC Verified (${businessProofType.toUpperCase()}: ${businessProofNumber})`,
                        `Business Proof: ${businessProofType.toUpperCase()} ${businessProofNumber} | Signatory PAN: ${signatoryPan}, Aadhaar •••• ${signatoryAadhaarLast4} | Worksite Geofence Boundary: ${geofenceRadiusMeters}m.`
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {savingCloud ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>Save Employer KYC to Firestore</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WORKER & FRONTLINE PARTNER KYC (BY PERSONA) */}
          {activeTab === 'worker_kyc' && (
            <div className="space-y-4">
              {/* General Requirements (All Workers) */}
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  General Requirements (All Workers · Strictly 18+ Verified)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Aadhaar Last 4 Digits (18+ KYC + OTP)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={workerAadhaarLast4}
                      onChange={(e) =>
                        setWorkerAadhaarLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Same-Day Payout Mode
                    </label>
                    <select
                      value={workerPaymentMethod}
                      onChange={(e) => setWorkerPaymentMethod(e.target.value as any)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
                    >
                      <option value="upi">Verified UPI ID (Instant)</option>
                      <option value="bank_passbook">Bank Account Passbook Copy</option>
                      <option value="cancelled_cheque">Cancelled Cheque</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      UPI ID / Bank Account Ref
                    </label>
                    <input
                      type="text"
                      value={workerPaymentRef}
                      onChange={(e) => setWorkerPaymentRef(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 4 Role-Specific Persona Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {WORKER_PERSONAS.map((persona) => {
                  const Icon = persona.icon;
                  const active = workerPersona === persona.id;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      onClick={() => setWorkerPersona(persona.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? `bg-gradient-to-br ${persona.accent} text-white border-transparent shadow-sm`
                          : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      <Icon className={`w-5 h-5 mb-1.5 ${active ? 'text-amber-200' : 'text-emerald-700'}`} />
                      <div className="text-xs sm:text-sm font-bold">{persona.label}</div>
                      <div className={`text-[11px] mt-0.5 ${active ? 'text-white/90' : 'text-slate-500'}`}>
                        {persona.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Persona Document Track */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Role-Specific Documents: {activePersona.label}
                  </h3>
                  <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                    {activePersona.requiredDocs.map((reqDoc) => (
                      <li key={reqDoc} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{reqDoc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {(workerPersona === 'driver' || workerPersona === 'rider') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {workerPersona === 'driver'
                          ? 'Commercial / Transport Driving Licence No.'
                          : 'Two-Wheeler Driving Licence No.'}
                      </label>
                      <input
                        type="text"
                        value={personaFields.commercialDl}
                        onChange={(e) =>
                          setPersonaFields((p) => ({
                            ...p,
                            commercialDl: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="e.g. MH02 20210084521"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Vehicle Registration Certificate (RC) No.
                      </label>
                      <input
                        type="text"
                        value={personaFields.vehicleRc}
                        onChange={(e) =>
                          setPersonaFields((p) => ({
                            ...p,
                            vehicleRc: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="e.g. MH02 ER 4421"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Active Vehicle Insurance Policy No.
                      </label>
                      <input
                        type="text"
                        value={personaFields.vehicleInsurance}
                        onChange={(e) =>
                          setPersonaFields((p) => ({
                            ...p,
                            vehicleInsurance: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="e.g. INS-2026-882910"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                    {workerPersona === 'driver' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Pollution Under Control (PUC) Certificate No.
                        </label>
                        <input
                          type="text"
                          value={personaFields.pucCert}
                          onChange={(e) =>
                            setPersonaFields((p) => ({
                              ...p,
                              pucCert: e.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="e.g. PUC-MH-2026-4412"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                        />
                      </div>
                    )}
                  </div>
                )}

                {workerPersona === 'promoter' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Digital Portfolio / Drive Photo Link
                      </label>
                      <input
                        type="url"
                        value={personaFields.portfolioLink}
                        onChange={(e) =>
                          setPersonaFields((p) => ({ ...p, portfolioLink: e.target.value }))
                        }
                        placeholder="https://drive.google.com/…"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Self-Intro Video / Screening Status
                      </label>
                      <input
                        type="text"
                        value={personaFields.introVideoNote}
                        onChange={(e) =>
                          setPersonaFields((p) => ({ ...p, introVideoNote: e.target.value }))
                        }
                        placeholder="e.g. 45-sec Hindi/English retail intro recorded"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>
                )}

                {workerPersona === 'daily_labour' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5">
                    <div className="font-bold">Low-Friction Onboarding Active</div>
                    <p>
                      Daily Labour &amp; Helpers do not need heavy paperwork—just Aadhaar 18+ OTP
                      verification or WhatsApp/Voice check-in plus a verified UPI ID for instant
                      same-day wage settlement.
                    </p>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingCloud}
                    onClick={() =>
                      void handleSaveToFirestore(
                        `Worker Persona KYC (${activePersona.label})`,
                        `Persona: ${activePersona.label} | Aadhaar 18+: •••• ${workerAadhaarLast4} | Payout (${workerPaymentMethod}): ${workerPaymentRef} | DL: ${personaFields.commercialDl || 'N/A'} | RC: ${personaFields.vehicleRc || 'N/A'} | Ins: ${personaFields.vehicleInsurance || 'N/A'} | PUC: ${personaFields.pucCert || 'N/A'}`
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {savingCloud ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    <span>Save Worker KYC to Firestore</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: UNIT ECONOMICS & 5×5 SENSITIVITY MATRIX */}
          {activeTab === 'unit_economics' && (
            <div className="space-y-4">
              {/* Blueprint KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-emerald-800">GMV per Shift</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-950 mt-1">
                    ₹{gmvPerShift}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">Benchmark: ₹680/shift</div>
                </div>
                <div className="bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-indigo-800">Revenue per Shift</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-indigo-950 mt-1">
                    ₹{revenuePerShift.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-indigo-700 mt-0.5">Benchmark: ₹99.48/shift</div>
                </div>
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-amber-900">Net Contribution / Shift</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-amber-950 mt-1">
                    ₹{netContributionPerShift.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">Benchmark: ₹88.38/shift</div>
                </div>
                <div className="bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-200 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-rose-800">Monthly Net Contribution</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-rose-950 mt-1">
                    ₹{Math.round(monthlyNetContribution).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-rose-700 mt-0.5">
                    GMV ₹{Math.round(monthlyGmv).toLocaleString('en-IN')} · Rev ₹{Math.round(monthlyRevenue).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Interactive Sliders */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Daily Shifts</span>
                    <span className="font-mono text-indigo-700">{dailyShifts.toLocaleString('en-IN')}/day</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={3000}
                    step={50}
                    value={dailyShifts}
                    onChange={(e) => setDailyShifts(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Avg Shift GMV (₹)</span>
                    <span className="font-mono text-emerald-700">₹{gmvPerShift}</span>
                  </div>
                  <input
                    type="range"
                    min={450}
                    max={1200}
                    step={10}
                    value={gmvPerShift}
                    onChange={(e) => setGmvPerShift(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Take Rate (10%–18%)</span>
                    <span className="font-mono text-rose-700">{commissionPct.toFixed(2)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={18}
                    step={0.1}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Number(e.target.value))}
                    className="w-full accent-rose-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* 5×5 Sensitivity Matrix */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <IndianRupee className="w-4 h-4 text-emerald-600" />
                      <span>5×5 Sensitivity Matrix — Monthly Net Contribution (₹ Lakhs)</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Rows: Daily fulfilled shifts · Columns: Platform commission take-rate (10%–18%) at ₹{gmvPerShift} GMV/shift.
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                    5 km Radius · 15-Min SLA · Escrow UPI
                  </span>
                </div>

                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="p-2.5 text-left font-bold border border-slate-200">
                        Daily Shifts \ Take Rate
                      </th>
                      {commissionRatesMatrix.map((rate) => (
                        <th
                          key={rate}
                          className="p-2.5 text-right font-mono font-bold border border-slate-200"
                        >
                          {rate}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shiftVolumesMatrix.map((vol) => (
                      <tr key={vol} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-bold text-slate-900 border border-slate-200 bg-slate-50/70">
                          {vol.toLocaleString('en-IN')} / day
                        </td>
                        {commissionRatesMatrix.map((rate) => {
                          const rev = (gmvPerShift * rate) / 100;
                          const net = Math.max(0, rev - directVariableCostPerShift);
                          const monthlyLakhs = (vol * 30 * net) / 100000;
                          const isBaseline = vol === 250 && rate === 14.63;
                          return (
                            <td
                              key={rate}
                              className={`p-2.5 text-right font-mono tabular-nums border border-slate-200 ${
                                isBaseline
                                  ? 'bg-emerald-100/80 font-bold text-emerald-950'
                                  : 'text-slate-700'
                              }`}
                            >
                              ₹{monthlyLakhs.toFixed(2)}L
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Operational Blueprint Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {[
                  {
                    title: '15-Minute Hyperlocal SLA',
                    detail: '5 km radius broadcast matching verified Top Pro workers with geofenced clock-in (50 m–150 m).',
                    tone: 'bg-indigo-50 border-indigo-200 text-indigo-950',
                  },
                  {
                    title: 'Automated Pre-Funded Escrow',
                    detail: 'Wages locked before shift broadcast and released immediately via UPI on 4-digit OTP completion.',
                    tone: 'bg-emerald-50 border-emerald-200 text-emerald-950',
                  },
                  {
                    title: 'Dual Persona Onboarding',
                    detail: 'Distinct Employer (GST/Shop Act/Udyam) and Frontline Persona KYC (Drivers, Riders, Promoters, Daily Labour).',
                    tone: 'bg-amber-50 border-amber-200 text-amber-950',
                  },
                ].map((card) => (
                  <div key={card.title} className={`p-3.5 rounded-xl border ${card.tone} space-y-1`}>
                    <div className="font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{card.title}</span>
                    </div>
                    <p className="opacity-90 leading-relaxed">{card.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
