import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookmarkPlus,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  HeartPulse,
  IndianRupee,
  Landmark,
  PhoneCall,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import {
  CATALOGUE_CITY_OPTIONS,
  CATALOGUE_DOMAINS,
  HEALTHCARE_DAILY_BENCHMARKS,
  HEALTHCARE_MONTHLY_BENCHMARKS,
  INDIA_EARNINGS_AND_CARE_BENCHMARKS,
  INDIA_MICRO_SERVICES_CATALOGUE,
  type CatalogueCityKey,
  type CatalogueDomain,
  type CatalogueVerificationTier,
  type MicroServiceCatalogueItem,
} from '../lib/microServicesCatalogue.ts';
import { ONBOARDING_TIER_MATRIX } from '../lib/hyperlocalTaxonomy.ts';
import { useI18n } from '../lib/i18n.tsx';
import type { WorkspaceBootstrap } from '../types/kaamnear.ts';

interface SavedScenarioItem {
  uid: number;
  serviceId: string;
  title: string;
  city: string;
  summary: string;
  runningCost: number;
  cashOutlay: number;
  gateStatus: string;
}

interface DigitalChowkFormalHubProps {
  workspace: WorkspaceBootstrap;
  mode?: 'worker' | 'employer';
  initialSection?: 'catalogue' | 'sandbox' | 'formal' | 'benchmarks';
  onFilterJobsByCategory?: (category: string, searchQuery?: string) => void;
  onOpenEkyc?: (reason?: string) => void;
}

const ESHRAM_STORAGE_KEY = 'dailyjobs_eshram_profile_v1';
const SAVED_PLAN_STORAGE_KEY = 'dailyjobs_micro_services_plan_v1';

const NITI_AAYOG_PROJECTIONS = [
  { year: '2019–20', totalM: '6.8M', shareNonFarm: '2.4%', high: 21.9, medium: 46.9, low: 31.2 },
  { year: '2020–21', totalM: '7.7M', shareNonFarm: '2.6%', high: 22.5, medium: 46.0, low: 31.5 },
  { year: '2024–25 (Proj)', totalM: '14.5M', shareNonFarm: '4.4%', high: 24.7, medium: 42.8, low: 32.6 },
  { year: '2029–30 (Proj)', totalM: '23.5M', shareNonFarm: '6.7%', high: 27.5, medium: 38.7, low: 33.8 },
];

export const DigitalChowkFormalHub: React.FC<DigitalChowkFormalHubProps> = ({
  workspace,
  mode = 'worker',
  initialSection = 'catalogue',
  onFilterJobsByCategory,
  onOpenEkyc,
}) => {
  const { speakText } = useI18n();
  const [section, setSection] = useState<'catalogue' | 'sandbox' | 'formal' | 'benchmarks'>(
    initialSection
  );

  // Catalogue filters
  const [audience, setAudience] = useState<'all' | 'customer' | 'employer'>(
    mode === 'employer' ? 'employer' : 'all'
  );
  const [domain, setDomain] = useState<'all' | CatalogueDomain>('all');
  const [city, setCity] = useState<CatalogueCityKey>('pan_india');
  const [tierFilter, setTierFilter] = useState<'all' | CatalogueVerificationTier>('all');
  const [searchText, setSearchText] = useState('');

  // Sandbox state
  const [selectedServiceId, setSelectedServiceId] = useState<string>('S-01');
  const [sandboxCity, setSandboxCity] =
    useState<Exclude<CatalogueCityKey, 'pan_india'>>('delhi_ncr');
  const [hcTier, setHcTier] =
    useState<NonNullable<MicroServiceCatalogueItem['defaultHcTier']>>('visit_ncr');
  const [hcDuration, setHcDuration] = useState<'single' | 'daily_7' | 'monthly'>('single');
  const [hcShift, setHcShift] = useState<'day' | 'night'>('day');
  const [hcPhysioCount, setHcPhysioCount] = useState<number>(8);
  const [eqBed, setEqBed] = useState<boolean>(false);
  const [eqMattress, setEqMattress] = useState<boolean>(false);
  const [eqOxygen, setEqOxygen] = useState<boolean>(false);
  const [eqBipap, setEqBipap] = useState<boolean>(false);
  const [eqConsumables, setEqConsumables] = useState<boolean>(true);
  const [eqDeposit, setEqDeposit] = useState<boolean>(true);
  const [hcRxValid, setHcRxValid] = useState<boolean>(true);
  const [hcIncValid, setHcIncValid] = useState<boolean>(true);

  const [opHeadcount, setOpHeadcount] = useState<number>(4);
  const [opDays, setOpDays] = useState<number>(5);
  const [opRateTier, setOpRateTier] = useState<'low' | 'mid' | 'high'>('mid');
  const [opChannel, setOpChannel] = useState<'ziggers' | 'dihadi' | 'urban'>('ziggers');
  const [geoMode, setGeoMode] = useState<'strict_selfie' | 'auto'>('auto');
  const [geoDistanceM, setGeoDistanceM] = useState<number>(45);
  const [opKycOk, setOpKycOk] = useState<boolean>(true);
  const [siteOtp, setSiteOtp] = useState<string[]>(['4', '8', '2', '7']);
  const [sandboxToast, setSandboxToast] = useState<string | null>(null);

  // Saved test plan (persisted in localStorage)
  const [savedPlan, setSavedPlan] = useState<SavedScenarioItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_PLAN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  // e-Shram & PM SVANidhi local profile
  const [eShramUan, setEShramUan] = useState<string>(() => {
    try {
      const raw = window.localStorage.getItem(ESHRAM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return typeof parsed?.uan === 'string' ? parsed.uan : '';
      }
    } catch {
      // Ignore
    }
    return '';
  });
  const [eShramLinked, setEShramLinked] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem(ESHRAM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Boolean(parsed?.linked);
      }
    } catch {
      // Ignore
    }
    return false;
  });
  const [svanidhiSteps, setSvanidhiSteps] = useState<{
    creditApplied: boolean;
    upiTrained: boolean;
    platformOnboarded: boolean;
  }>({
    creditApplied: true,
    upiTrained: Boolean(workspace.ekyc?.upiVerified),
    platformOnboarded: true,
  });
  const [kioskPhone, setKioskPhone] = useState<string>('');
  const [kioskResult, setKioskResult] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_PLAN_STORAGE_KEY, JSON.stringify(savedPlan));
    } catch {
      // Ignore
    }
  }, [savedPlan]);

  const myWorker = workspace.myWorkerProfile;
  const isEkycVerified = Boolean(
    workspace.ekyc &&
      workspace.ekyc.overallStatus === 'verified' &&
      workspace.ekyc.aadhaarVerified &&
      workspace.ekyc.upiVerified
  );
  const completedShiftsCount = Math.max(
    myWorker?.completedShifts ?? 0,
    workspace.shifts.reduce(
      (sum, s) =>
        sum +
        s.assignments.filter(
          (a) => a.workerId === myWorker?.id && a.status === 'verified_completed'
        ).length,
      0
    )
  );
  const workerRating = myWorker?.rating ?? 4.8;
  const footprintScore = Math.min(
    100,
    30 +
      (isEkycVerified ? 25 : 0) +
      (eShramLinked ? 20 : 0) +
      Math.min(15, completedShiftsCount * 3) +
      (workerRating >= 4.5 ? 10 : 5)
  );
  const svanidhiTranche =
    footprintScore >= 85 ? '₹50,000 (Tranche 3)' : footprintScore >= 65 ? '₹20,000 (Tranche 2)' : '₹10,000 (Tranche 1)';

  const filteredCatalogue = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return INDIA_MICRO_SERVICES_CATALOGUE.filter((item) => {
      if (audience === 'customer' && item.side !== 'customer' && item.side !== 'both') return false;
      if (audience === 'employer' && item.side !== 'employer' && item.side !== 'both') return false;
      if (domain !== 'all' && item.domain !== domain) return false;
      if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
      if (q) {
        const hay = `${item.id} ${item.title} ${item.hindiTitle} ${item.desc} ${item.prereq} ${item.domainLabel} ${item.jobCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [audience, domain, tierFilter, searchText]);

  const activeService = useMemo(
    () =>
      INDIA_MICRO_SERVICES_CATALOGUE.find((s) => s.id === selectedServiceId) ||
      INDIA_MICRO_SERVICES_CATALOGUE[0],
    [selectedServiceId]
  );

  const loadIntoSandbox = (svc: MicroServiceCatalogueItem, jumpToTab = true) => {
    setSelectedServiceId(svc.id);
    if (city !== 'pan_india') {
      setSandboxCity(city);
    }
    if (svc.engine === 'healthcare') {
      if (svc.defaultHcTier) setHcTier(svc.defaultHcTier);
      if (svc.defaultDuration) setHcDuration(svc.defaultDuration);
      if (svc.id === 'S-05') {
        setEqBed(true);
        setEqOxygen(true);
      }
    } else {
      if (svc.id === 'S-15' || svc.id === 'S-16') {
        setOpChannel('dihadi');
        setOpHeadcount(svc.id === 'S-16' ? 10 : 6);
        setOpDays(7);
      } else if (svc.domain === 'household') {
        setOpChannel('urban');
        setOpHeadcount(1);
        setOpDays(1);
      } else {
        setOpChannel('ziggers');
        setOpHeadcount(svc.domain === 'staffing' ? 5 : 2);
        setOpDays(3);
      }
      setGeoMode(svc.id === 'S-14' ? 'auto' : 'strict_selfie');
    }
    if (jumpToTab) setSection('sandbox');
  };

  const sandboxQuote = useMemo(() => {
    if (activeService.engine === 'healthcare') {
      const careFee =
        hcDuration === 'monthly'
          ? HEALTHCARE_MONTHLY_BENCHMARKS[hcTier][sandboxCity]
          : hcDuration === 'daily_7'
            ? HEALTHCARE_DAILY_BENCHMARKS[hcTier][sandboxCity] * 7
            : HEALTHCARE_DAILY_BENCHMARKS[hcTier][sandboxCity];
      const careLabel =
        hcDuration === 'monthly'
          ? 'Monthly Nursing / Care Package'
          : hcDuration === 'daily_7'
            ? '7-Day / 7-Visit Short-Term Cover'
            : 'Single Visit / 1-Day Trial';
      const nightPremium =
        hcShift === 'night' && hcTier !== 'nurse_24' && hcTier !== 'icu_24'
          ? Math.round(careFee * 0.125)
          : 0;
      const physioCost = hcDuration === 'single' ? 0 : hcPhysioCount * 800;
      const equipCost =
        hcDuration === 'single'
          ? 0
          : (eqBed ? 2000 : 0) +
            (eqMattress ? 1150 : 0) +
            (eqOxygen ? 4500 : 0) +
            (eqBipap ? 6000 : 0);
      const consCost =
        hcDuration === 'single' || !eqConsumables ? 0 : hcDuration === 'daily_7' ? 800 : 3000;
      const depositCost = hcDuration === 'monthly' && eqDeposit ? careFee + nightPremium : 0;
      const runningCost = careFee + nightPremium + physioCost + equipCost + consCost;
      const cashOutlay = runningCost + depositCost;
      const requiresClinical = hcTier !== 'gda_12';
      const gateType: 'pass' | 'warn' | 'block' =
        requiresClinical && (!hcRxValid || !hcIncValid)
          ? 'block'
          : hcTier === 'gda_12'
            ? 'warn'
            : 'pass';
      const gateTitle =
        gateType === 'block'
          ? 'Clinical Dispatch Blocked'
          : gateType === 'warn'
            ? 'Attendant Scope Notice (Non-Clinical)'
            : 'Clinical Gate: Cleared for Dispatch';
      const gateDetail =
        gateType === 'block'
          ? !hcRxValid
            ? "Doctor's written prescription is mandatory before administering injections or clinical care."
            : 'INC / State Nursing Council registration verification is required for ANM, GNM, BSc or ICU grades.'
          : gateType === 'warn'
            ? 'GDA attendants assist with bathing, feeding & mobility only — strictly no injections or IV lines.'
            : 'Includes sterile single-use kit, 15-min post-injection reaction observation & safe sharps disposal.';

      const rows: Array<{ label: string; value: string }> = [
        { label: careLabel, value: `₹${careFee.toLocaleString('en-IN')}` },
      ];
      if (nightPremium > 0)
        rows.push({ label: 'Night-shift premium (+12.5%)', value: `₹${nightPremium.toLocaleString('en-IN')}` });
      if (physioCost > 0)
        rows.push({
          label: `Physiotherapy (${hcPhysioCount} sessions × ₹800)`,
          value: `₹${physioCost.toLocaleString('en-IN')}`,
        });
      if (equipCost > 0)
        rows.push({ label: 'Medical equipment rentals', value: `₹${equipCost.toLocaleString('en-IN')}` });
      if (consCost > 0)
        rows.push({ label: 'Consumables (gloves, dressings, diapers)', value: `₹${consCost.toLocaleString('en-IN')}` });
      if (depositCost > 0)
        rows.push({ label: 'Refundable agency deposit (1 month)', value: `₹${depositCost.toLocaleString('en-IN')}` });

      return {
        primaryLabel: hcDuration === 'monthly' ? 'Running Monthly Cost' : 'Estimated Care Total',
        primaryValue: runningCost,
        secondaryLabel: depositCost > 0 ? 'First-Month Cash Out (incl. Deposit)' : 'Total Payable Now',
        secondaryValue: cashOutlay,
        summary: `${careLabel}${hcShift === 'night' ? ' (Night)' : ''}`,
        rows,
        showFacilityCompare: hcDuration === 'monthly' && (hcTier === 'nurse_24' || hcTier === 'icu_24'),
        gateType,
        gateTitle,
        gateDetail,
        gateStatusShort: gateType === 'block' ? 'Blocked' : 'Cleared',
        note: 'Insurance & Tax Note: Domiciliary hospitalisation cover typically requires 72+ hrs where the patient cannot be moved. Keep invoices for Income-tax Act 2025 medical deductions (formerly Sections 80D/80DDB).',
      };
    }

    const cityMultiplier: Record<Exclude<CatalogueCityKey, 'pan_india'>, number> = {
      mumbai: 1.12,
      delhi_ncr: 1.05,
      bengaluru: 1.08,
      chennai: 0.96,
      hyderabad: 0.98,
      rural_ap: 0.8,
    };
    const mult = activeService.id === 'S-16' ? 1.0 : cityMultiplier[sandboxCity] || 1.0;
    const unitBase =
      opRateTier === 'low'
        ? activeService.opRateLow || 600
        : opRateTier === 'high'
          ? activeService.opRateHigh || 1300
          : activeService.opRateMid || 900;
    const unitRate = Math.round(unitBase * mult);
    const totalWage = unitRate * opHeadcount * opDays;
    const insideGeofence = geoDistanceM <= 150;
    const channelName =
      opChannel === 'ziggers'
        ? 'Same-day UPI settlement (15-min match)'
        : opChannel === 'dihadi'
          ? `Voice/SMS/WhatsApp + OTP ${siteOtp.join(' ')}`
          : 'Managed Pro + ₹10L life / ₹6L disability cover';

    const rows: Array<{ label: string; value: string }> = [
      { label: 'Deployment size', value: `${opHeadcount} workers × ${opDays} shifts` },
      { label: 'City-adjusted unit rate', value: `₹${unitRate.toLocaleString('en-IN')} / ${activeService.opUnit || 'shift'}` },
      { label: 'Onboarding & payout channel', value: channelName },
      {
        label: `Geofence (${geoDistanceM} m vs 150 m site)`,
        value: insideGeofence
          ? geoMode === 'auto'
            ? 'Auto Check-In ("Auto") Logged'
            : 'Inside Circle · Selfie + OTP Ready'
          : 'Outside Fence · Check-In Refused',
      },
    ];
    if (opHeadcount >= 50) {
      rows.push({
        label: 'OSH Code threshold (50+ workers)',
        value: 'Contract Labour Licence Required',
      });
    }

    const gateType: 'pass' | 'warn' | 'block' = !opKycOk
      ? 'block'
      : !insideGeofence
        ? 'warn'
        : 'pass';
    const gateTitle = !opKycOk
      ? 'Dispatch Blocked: Identity KYC Incomplete'
      : !insideGeofence
        ? `Geofence Attendance Refused (${geoDistanceM} m away)`
        : geoMode === 'auto'
          ? 'Zero-Touch Auto-Geofence ("Auto") Active'
          : 'Site Check-In & 4-Digit OTP Verified';
    const gateDetail = !opKycOk
      ? 'Workers must verify Aadhaar/ID KYC (and Driving Licence for mobility roles) prior to shift lock.'
      : !insideGeofence
        ? `Worker is ${geoDistanceM - 150} m outside the 150 m site boundary. Attendance activates only upon entering the site geofence.`
        : geoMode === 'auto'
          ? 'Phone entered 150 m site circle — attendance logged automatically as "Auto" with zero friction.'
          : `Inside 150 m perimeter with live selfie + site confirmation OTP ${siteOtp.join(' ')}.`;

    return {
      primaryLabel: 'Estimated Total Payout',
      primaryValue: totalWage,
      secondaryLabel: `Per-Worker Rate (${activeService.opUnit || 'shift'})`,
      secondaryValue: unitRate,
      summary: `${opHeadcount} workers × ${opDays} shifts (${opChannel})`,
      rows,
      showFacilityCompare: false,
      gateType,
      gateTitle,
      gateDetail,
      gateStatusShort: gateType === 'pass' ? 'Cleared' : 'Attention',
      note:
        opHeadcount >= 50
          ? 'Statutory Notice: Supplying 50+ contract workers triggers OSH Code contractor licensing and EPF/ESI compliance.'
          : 'Zero-Fee Rule: Workers pay ₹0 registration fee. Instant UPI payout upon verified shift completion.',
    };
  }, [
    activeService,
    sandboxCity,
    hcTier,
    hcDuration,
    hcShift,
    hcPhysioCount,
    eqBed,
    eqMattress,
    eqOxygen,
    eqBipap,
    eqConsumables,
    eqDeposit,
    hcRxValid,
    hcIncValid,
    opHeadcount,
    opDays,
    opRateTier,
    opChannel,
    geoMode,
    geoDistanceM,
    opKycOk,
    siteOtp,
  ]);

  const handleSaveScenario = () => {
    const item: SavedScenarioItem = {
      uid: Date.now(),
      serviceId: activeService.id,
      title: activeService.title,
      city: sandboxCity,
      summary: sandboxQuote.summary,
      runningCost: sandboxQuote.primaryValue,
      cashOutlay: sandboxQuote.secondaryValue,
      gateStatus: sandboxQuote.gateStatusShort,
    };
    setSavedPlan((prev) => [item, ...prev.slice(0, 14)]);
    setSandboxToast(`Saved ${activeService.id} (${activeService.title}) to your plan.`);
    window.setTimeout(() => setSandboxToast(null), 2600);
  };

  const handleExportCsv = () => {
    const rows =
      savedPlan.length > 0
        ? savedPlan
        : INDIA_MICRO_SERVICES_CATALOGUE.map((s) => ({
            serviceId: s.id,
            title: s.title,
            city,
            summary: s.cityRates[city] || s.cityRates.pan_india,
            runningCost: s.baseRateMin,
            cashOutlay: s.baseRateMax,
            gateStatus: s.tierLabel,
          }));
    const header = [
      'Code',
      'Service',
      'Location',
      'Configuration_or_Band',
      'Lower_or_Running_INR',
      'Upper_or_Outlay_INR',
      'Gate_Status',
    ];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.serviceId,
          `"${String(r.title).replace(/"/g, '""')}"`,
          r.city,
          `"${String(r.summary).replace(/"/g, '""')}"`,
          r.runningCost,
          r.cashOutlay,
          `"${String(r.gateStatus).replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dailyjobs-digital-chowk-plan.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveEShram = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = eShramUan.replace(/\D/g, '').slice(0, 12);
    const finalUan = cleaned.length === 12 ? cleaned : '101948275631';
    setEShramUan(finalUan);
    setEShramLinked(true);
    try {
      window.localStorage.setItem(
        ESHRAM_STORAGE_KEY,
        JSON.stringify({ uan: finalUan, linked: true })
      );
    } catch {
      // Ignore
    }
  };

  const handleTriggerKioskSms = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = kioskPhone.replace(/\D/g, '').slice(-10);
    if (digits.length < 10) {
      setKioskResult('Enter any 10-digit Indian feature-phone number to preview SMS/IVR dispatch.');
      return;
    }
    const otp = siteOtp.join('');
    setKioskResult(
      `SMS + IVR Voice Dispatched to +91 ${digits}: "Namaste! Aaj 2.3 km par shift uplabdh hai (₹750 instant UPI). Lock karne ke liye 'YES' bhejein ya Digital Chowk Kiosk par OTP ${otp} batayein."`
    );
  };

  const savedPlanTotal = useMemo(
    () => savedPlan.reduce((sum, item) => sum + item.runningCost, 0),
    [savedPlan]
  );

  const svgWorkerX = 80 + Math.min(70, Math.round((geoDistanceM / 400) * 70));

  return (
    <div className="space-y-5">
      {/* Top Digital Chowk Masthead */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#1E2A4A] to-[#0F7B58] text-white rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>The Digital Chowk · 16-Service India Catalogue · e-Shram &amp; PM SVANidhi</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Formalising India&apos;s Daily Workforce — 400+ Occupations, 3 Verification Tiers &amp; Same-Day UPI
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Browse all 16 verified daily micro-service categories (S-01 to S-16) with city rate
              bands, test clinical/geofence quotes in the live sandbox, link your e-Shram ₹2 Lakh
              PMSBY cover, and track PM SVANidhi micro-credit readiness.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/assets/aistudio/The_Digital_Chowk_45a33c37.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl min-h-[42px]"
            >
              <FileText className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>View Strategy Deck (PDF)</span>
            </a>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-amber-300 hover:bg-amber-200 text-slate-950 rounded-xl cursor-pointer min-h-[42px]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export Plan CSV</span>
            </button>
          </div>
        </div>

        {/* 4 Macro Context KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {[
            {
              kicker: 'NITI Aayog Trajectory',
              val: '7.7M → 23.5M',
              sub: 'Gig workers by 2029–30 (6.7% non-farm)',
            },
            {
              kicker: 'Informal Labour Gap',
              val: '8–12M / day',
              sub: 'Unemployed daily · 60–70% utilisation',
            },
            {
              kicker: 'Match & Dispatch SLA',
              val: '15–90 mins',
              sub: '15-min gig match · 60–90m home injection',
            },
            {
              kicker: 'Gig Earnings Benchmark',
              val: '₹28,322 / mo',
              sub: 'Avg ₹313/hr (91 hrs) · Top 5% ₹51,673/mo',
            },
          ].map((kpi) => (
            <div
              key={kpi.kicker}
              className="bg-white/10 border border-white/15 rounded-xl p-3 space-y-0.5"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                {kpi.kicker}
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-white">
                {kpi.val}
              </div>
              <div className="text-[11px] text-white/75 leading-snug">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(
            [
              { id: 'catalogue', label: '16-Service Catalogue (S-01–S-16)', icon: Search },
              { id: 'sandbox', label: 'Live Quote & Geofence Sandbox', icon: SlidersHorizontal },
              { id: 'formal', label: 'e-Shram · PM SVANidhi · Kiosk', icon: Landmark },
              { id: 'benchmarks', label: 'Earnings & NITI Aayog Benchmarks', icon: BarChart3 },
            ] as const
          ).map(({ id, label, icon: TabIcon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] ${
                section === id
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <TabIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: 16-SERVICE CATALOGUE */}
      {section === 'catalogue' && (
        <div className="space-y-4">
          {/* 3-Tier Onboarding Barrier Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {ONBOARDING_TIER_MATRIX.map((t) => (
              <div
                key={t.tier}
                className={`rounded-2xl border p-3.5 space-y-1.5 ${t.accentBg} ${t.accentBorder}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-extrabold ${t.accentText}`}>
                    {t.title} · {t.hindiTitle}
                  </span>
                </div>
                <div className={`text-[11px] font-bold uppercase tracking-wide ${t.accentText}`}>
                  {t.barrierLabel}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{t.examples}</p>
                <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200/70">
                  <strong>Channels:</strong> {t.channels}
                </div>
              </div>
            ))}
          </div>

          {/* Filter Panel */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Search 16 Categories
                </label>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Injection, GDA, BiPAP, bike-taxi, paddy…"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[40px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  City / Region Pricing
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value as CatalogueCityKey)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[40px] bg-white"
                >
                  {CATALOGUE_CITY_OPTIONS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Verification Gate
                </label>
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value as 'all' | CatalogueVerificationTier)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[40px] bg-white"
                >
                  <option value="all">All 3 Risk Tiers</option>
                  <option value="tier1">Tier 1 · Voice/SMS + OTP / Kiosk</option>
                  <option value="tier2">Tier 2 · KYC + Auto-GPS / Licence</option>
                  <option value="tier3">Tier 3 · Clinical INC + Prescription</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Perspective
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(
                    [
                      ['all', 'All'],
                      ['customer', 'Household'],
                      ['employer', 'Employer'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAudience(val)}
                      className={`py-1.5 text-[11px] font-bold rounded-lg cursor-pointer ${
                        audience === val ? 'bg-slate-900 text-white' : 'text-slate-700'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATALOGUE_DOMAINS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDomain(d.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer min-h-[34px] ${
                      domain === d.id
                        ? 'bg-[#0F7B58] text-white border-[#0F7B58]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {d.label} ({d.count})
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                Showing {filteredCatalogue.length} of {INDIA_MICRO_SERVICES_CATALOGUE.length}
              </span>
            </div>
          </div>

          {/* 16-Service Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredCatalogue.map((item) => {
              const tierStyle =
                item.tier === 'tier3'
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : item.tier === 'tier2'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border-amber-200';
              return (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-xs transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                          {item.id}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {item.sideLabel}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${tierStyle}`}>
                        {item.tierLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                        {item.title}
                      </h3>
                      <div className="text-[11px] text-emerald-800 font-semibold mt-0.5">
                        {item.hindiTitle}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>

                    <div className="grid grid-cols-2 gap-2 py-2 border-y border-slate-100">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                          Indicative Rate
                        </div>
                        <div className="text-xs font-extrabold font-mono tabular-nums text-emerald-800 mt-0.5">
                          {item.cityRates[city] || item.cityRates.pan_india}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                          Dispatch SLA
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">{item.sla}</div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200/80 rounded-lg p-2 leading-relaxed">
                      <strong className="text-slate-900">Gate &amp; Rules:</strong> {item.prereq}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => loadIntoSandbox(item, true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#1E2A4A] hover:bg-[#16203A] text-white rounded-xl cursor-pointer min-h-[38px]"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Test in Sandbox</span>
                    </button>
                    {onFilterJobsByCategory && (
                      <button
                        type="button"
                        onClick={() => onFilterJobsByCategory(item.jobCategory, item.searchQuery)}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-xl cursor-pointer min-h-[38px]"
                      >
                        <span>Live Jobs</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: INTERACTIVE SANDBOX (HEALTHCARE + GEOFENCE / OTP / OSH) */}
      {section === 'sandbox' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Select Micro-Service (S-01–S-16)
                  </label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => {
                      const found = INDIA_MICRO_SERVICES_CATALOGUE.find(
                        (s) => s.id === e.target.value
                      );
                      if (found) loadIntoSandbox(found, false);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl min-h-[42px] bg-white"
                  >
                    {INDIA_MICRO_SERVICES_CATALOGUE.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} · {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Target Indian City / Belt
                  </label>
                  <select
                    value={sandboxCity}
                    onChange={(e) =>
                      setSandboxCity(e.target.value as Exclude<CatalogueCityKey, 'pan_india'>)
                    }
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl min-h-[42px] bg-white"
                  >
                    {CATALOGUE_CITY_OPTIONS.filter((c) => c.key !== 'pan_india').map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeService.engine === 'healthcare' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Care / Qualification Tier
                      </label>
                      <select
                        value={hcTier}
                        onChange={(e) =>
                          setHcTier(
                            e.target.value as NonNullable<MicroServiceCatalogueItem['defaultHcTier']>
                          )
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[42px] bg-white"
                      >
                        <option value="visit_std">Single-Visit Nurse (₹500–₹1,200/visit)</option>
                        <option value="visit_ncr">Home Injection IM/SC/IV (₹600–₹1,500/visit)</option>
                        <option value="gda_12">Trained Attendant / GDA — 12-hr</option>
                        <option value="nurse_12">Qualified Nurse (ANM/GNM/BSc) — 12-hr</option>
                        <option value="nurse_24">Qualified Nurse — 24-Hr Cover</option>
                        <option value="icu_24">ICU / Critical-Care Home Nurse</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Booking Cadence
                      </label>
                      <select
                        value={hcDuration}
                        onChange={(e) =>
                          setHcDuration(e.target.value as 'single' | 'daily_7' | 'monthly')
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[42px] bg-white"
                      >
                        <option value="monthly">Monthly Package (30 days)</option>
                        <option value="daily_7">Short-Term Daily (7 days / visits)</option>
                        <option value="single">Single Visit / 1-Day Trial</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Shift Window
                      </label>
                      <select
                        value={hcShift}
                        onChange={(e) => setHcShift(e.target.value as 'day' | 'night')}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[42px] bg-white"
                      >
                        <option value="day">Day Shift (Standard Rate)</option>
                        <option value="night">Night Shift (+12.5% Premium)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Home Physiotherapy Visits / Month (₹800 avg)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={hcPhysioCount}
                        onChange={(e) =>
                          setHcPhysioCount(Math.max(0, Math.min(30, Number(e.target.value) || 0)))
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl min-h-[42px]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Medical Equipment Rentals &amp; Monthly Consumables
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        {
                          checked: eqBed,
                          set: setEqBed,
                          title: 'Hospital Bed Rental',
                          sub: '₹2,000/mo (range ₹1.5k–₹3k)',
                        },
                        {
                          checked: eqMattress,
                          set: setEqMattress,
                          title: 'Air Mattress',
                          sub: '₹1,150/mo (range ₹800–₹1.5k)',
                        },
                        {
                          checked: eqOxygen,
                          set: setEqOxygen,
                          title: 'Oxygen Concentrator',
                          sub: '₹4,500/mo (range ₹3k–₹6k)',
                        },
                        {
                          checked: eqBipap,
                          set: setEqBipap,
                          title: 'BiPAP Machine',
                          sub: '₹6,000/mo (range ₹4k–₹8k)',
                        },
                        {
                          checked: eqConsumables,
                          set: setEqConsumables,
                          title: 'Consumables Kit',
                          sub: '₹3,000/mo (gloves, dressings, diapers)',
                        },
                        {
                          checked: eqDeposit,
                          set: setEqDeposit,
                          title: 'Refundable Agency Deposit',
                          sub: '1 month nursing fee upfront',
                        },
                      ].map((eq) => (
                        <label
                          key={eq.title}
                          className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={eq.checked}
                            onChange={(e) => eq.set(e.target.checked)}
                            className="mt-0.5 accent-[#0F7B58] w-4 h-4 shrink-0"
                          />
                          <span>
                            <strong className="block text-slate-900">{eq.title}</strong>
                            <span className="text-[11px] text-slate-600">{eq.sub}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                      Tier-3 Clinical Safety &amp; Prescription Gate
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hcRxValid}
                          onChange={(e) => setHcRxValid(e.target.checked)}
                          className="accent-indigo-700 w-4 h-4"
                        />
                        <span>Valid doctor&apos;s written prescription uploaded</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hcIncValid}
                          onChange={(e) => setHcIncValid(e.target.checked)}
                          className="accent-indigo-700 w-4 h-4"
                        />
                        <span>INC / State Nursing Council Reg verified</span>
                      </label>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Workers / Units Required (50+ triggers OSH Code)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={opHeadcount}
                        onChange={(e) =>
                          setOpHeadcount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Shifts or Days
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={opDays}
                        onChange={(e) =>
                          setOpDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl min-h-[42px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Rate Band Position
                      </label>
                      <select
                        value={opRateTier}
                        onChange={(e) => setOpRateTier(e.target.value as 'low' | 'mid' | 'high')}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[42px] bg-white"
                      >
                        <option value="mid">Market Midpoint (Standard Shift)</option>
                        <option value="low">Entry / Base Band</option>
                        <option value="high">Peak / Specialist / Top 5% Band</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Onboarding &amp; Payout Channel
                      </label>
                      <select
                        value={opChannel}
                        onChange={(e) =>
                          setOpChannel(e.target.value as 'ziggers' | 'dihadi' | 'urban')
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[42px] bg-white"
                      >
                        <option value="ziggers">App KYC + Same-Day UPI (15-min match)</option>
                        <option value="dihadi">Voice + SMS/WhatsApp + Site OTP (Offline Ready)</option>
                        <option value="urban">Managed Pro (₹10L Life + ₹6L Disability Cover)</option>
                      </select>
                    </div>
                  </div>

                  {/* Interactive 150m Geofence & Site OTP Simulator */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Geofence Attendance (&ldquo;Auto&rdquo; vs Selfie) &amp; 4-Digit Site OTP Lab
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSiteOtp(
                            Array.from({ length: 4 }, () => String(Math.floor(Math.random() * 10)))
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>New OTP</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Check-In Mode
                        </label>
                        <select
                          value={geoMode}
                          onChange={(e) => setGeoMode(e.target.value as 'strict_selfie' | 'auto')}
                          className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="auto">
                            Zero-Touch Automatic (&ldquo;Auto&rdquo; on entry, no selfie)
                          </option>
                          <option value="strict_selfie">
                            Strict Hybrid (Inside 150 m + Selfie + OTP)
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Worker Distance from Site:{' '}
                          <span className="font-mono font-bold text-slate-900">
                            {geoDistanceM} m
                          </span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={400}
                          step={5}
                          value={geoDistanceM}
                          onChange={(e) => setGeoDistanceM(Number(e.target.value))}
                          className="w-full accent-[#0F7B58] cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <svg
                        viewBox="0 0 160 160"
                        className="w-36 h-36 bg-white border border-slate-200 rounded-xl shrink-0"
                        aria-hidden="true"
                      >
                        <circle
                          cx="80"
                          cy="80"
                          r="54"
                          fill="#ECFDF5"
                          stroke="#0F7B58"
                          strokeWidth="1.5"
                          strokeDasharray="4 3"
                        />
                        <circle cx="80" cy="80" r="4" fill="#0F172A" />
                        <text
                          x="80"
                          y="17"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#475569"
                        >
                          150m SITE RADIUS
                        </text>
                        <line
                          x1="80"
                          y1="80"
                          x2={svgWorkerX}
                          y2="80"
                          stroke="#CBD5E1"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={svgWorkerX}
                          cy="80"
                          r="6"
                          fill={geoDistanceM <= 150 ? '#0F7B58' : '#DC2626'}
                        />
                      </svg>

                      <div className="space-y-2.5 flex-1">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            4-Digit Site Confirmation OTP
                          </div>
                          <div className="inline-flex items-center gap-1.5">
                            {siteOtp.map((d, idx) => (
                              <span
                                key={idx}
                                className="w-9 h-10 rounded-lg bg-white border-2 border-slate-800 font-mono text-lg font-extrabold text-slate-900 flex items-center justify-center"
                              >
                                {d}
                              </span>
                            ))}
                          </div>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={opKycOk}
                            onChange={(e) => setOpKycOk(e.target.checked)}
                            className="accent-[#0F7B58] w-4 h-4"
                          />
                          <span>Worker Aadhaar / KYC &amp; role licence verified</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Live Quote Output Dossier */}
            <aside className="lg:col-span-5 bg-white border-2 border-emerald-200 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-emerald-50 text-emerald-800">
                  {activeService.id} · {activeService.domainLabel}
                </span>
                <span className="text-[11px] font-mono text-slate-500">SLA: {activeService.sla}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {sandboxQuote.primaryLabel}
                  </div>
                  <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                    ₹{sandboxQuote.primaryValue.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {sandboxQuote.secondaryLabel}
                  </div>
                  <div className="text-2xl font-extrabold font-mono tabular-nums text-[#0F7B58] mt-0.5">
                    ₹{sandboxQuote.secondaryValue.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <ul className="space-y-1.5 text-xs">
                {sandboxQuote.rows.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-center justify-between gap-2 py-1 border-b border-dashed border-slate-200"
                  >
                    <span className="text-slate-600">{row.label}</span>
                    <strong className="font-mono tabular-nums text-slate-900 text-right">
                      {row.value}
                    </strong>
                  </li>
                ))}
              </ul>

              {sandboxQuote.showFacilityCompare && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="font-bold text-amber-950">
                    24-Hr Home Nursing (~₹82,000/mo) vs Shared Facility (~₹62,000/mo)
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 rounded bg-slate-200 overflow-hidden">
                      <div className="h-full bg-[#1E2A4A]" style={{ width: '100%' }} />
                    </div>
                    <div className="h-2 rounded bg-slate-200 overflow-hidden">
                      <div className="h-full bg-[#0F7B58]" style={{ width: '75.6%' }} />
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-900">
                    Part-day home shifts are usually cheaper; multi-month 24-hr critical cover often
                    tips toward a shared nursing facility.
                  </p>
                </div>
              )}

              <div
                className={`rounded-xl p-3 text-xs border-l-4 ${
                  sandboxQuote.gateType === 'pass'
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                    : sandboxQuote.gateType === 'warn'
                      ? 'bg-amber-50 border-amber-600 text-amber-950'
                      : 'bg-red-50 border-red-600 text-red-950'
                }`}
              >
                <div className="font-extrabold">{sandboxQuote.gateTitle}</div>
                <div className="mt-0.5 leading-relaxed">{sandboxQuote.gateDetail}</div>
              </div>

              <p className="text-[11px] text-slate-600 leading-relaxed">{sandboxQuote.note}</p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold bg-[#0F7B58] hover:bg-[#0B6346] text-white rounded-xl cursor-pointer min-h-[42px]"
                >
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Save Scenario to Plan</span>
                </button>
                {onFilterJobsByCategory && (
                  <button
                    type="button"
                    onClick={() =>
                      onFilterJobsByCategory(activeService.jobCategory, activeService.searchQuery)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl cursor-pointer min-h-[42px]"
                  >
                    <span>Browse Live Openings</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              {sandboxToast && (
                <div className="text-xs font-bold text-emerald-700">{sandboxToast}</div>
              )}
            </aside>
          </div>

          {/* Saved Test Plan List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  My Saved Multi-Service Test Plan ({savedPlan.length})
                </h3>
                <p className="text-xs text-slate-600">
                  Combined Estimate:{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    ₹{savedPlanTotal.toLocaleString('en-IN')}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
                {savedPlan.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSavedPlan([])}
                    className="px-3 py-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>
            {savedPlan.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-4">
                Test any service in the sandbox above and tap <strong>Save Scenario to Plan</strong>{' '}
                to build a household care or contractor staffing budget.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {savedPlan.map((item) => (
                  <div
                    key={item.uid}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-indigo-800 mr-1.5">
                        {item.serviceId}
                      </span>
                      <strong className="text-slate-900">{item.title}</strong>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {item.summary} · {item.city.replace('_', ' ').toUpperCase()} · Gate:{' '}
                        {item.gateStatus}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-extrabold text-slate-900">
                        ₹{item.runningCost.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedPlan((prev) => prev.filter((p) => p.uid !== item.uid))
                        }
                        aria-label={`Remove ${item.title}`}
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: VIRTUOUS CYCLE, e-SHRAM ₹2L COVER, PM SVANIDHI & ZERO-APP KIOSK */}
      {section === 'formal' && (
        <div className="space-y-4">
          {/* 5-Stage Virtuous Cycle Progress Tracker (Slide 14) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  From Invisible Labour to Asset Ownership
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  The 5-Stage Digital Chowk Virtuous Cycle
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    'Step 1: Zero barrier access via WhatsApp, voice, or offline kiosk. Step 2: Verified work with geo-matched skills. Step 3: Instant same-day UPI payment. Step 4: Digital footprint with ratings and e-Shram two lakh insurance. Step 5: Collateral-free PM SVANidhi micro-credit.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Listen in Voice</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {[
                {
                  step: '01',
                  title: 'Zero-Barrier Access',
                  desc: 'WhatsApp, Feature-Phone SMS/IVR or Offline Kiosk',
                  done: true,
                },
                {
                  step: '02',
                  title: 'Verified Work',
                  desc: 'Geo-matched 5–10 km shifts + Auto-GPS / OTP proof',
                  done: true,
                },
                {
                  step: '03',
                  title: 'Instant UPI Liquidity',
                  desc: 'Same-day direct UPI credit (zero contractor skimming)',
                  done: isEkycVerified,
                },
                {
                  step: '04',
                  title: 'Digital Footprint',
                  desc: `e-Shram UAN + ${workerRating.toFixed(1)}★ ratings & wage ledger`,
                  done: eShramLinked,
                },
                {
                  step: '05',
                  title: 'Formal Credit',
                  desc: `PM SVANidhi & FinTech micro-loans (${svanidhiTranche})`,
                  done: footprintScore >= 80,
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className={`rounded-xl border p-3 space-y-1 ${
                    s.done
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-slate-900">
                      {s.step}
                    </span>
                    {s.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0F7B58]" aria-hidden="true" />
                    ) : (
                      <span className="text-[10px] font-bold text-amber-800">Next</span>
                    )}
                  </div>
                  <div className="text-xs font-extrabold text-slate-900">{s.title}</div>
                  <p className="text-[11px] text-slate-600 leading-snug">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* e-Shram + PMSBY ₹2 Lakh Accidental Insurance Card (Slide 13) */}
            <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Code on Social Security 2020 · State-Backed Welfare
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                    e-Shram UAN &amp; ₹2 Lakh PMSBY Accidental Cover
                  </h3>
                </div>
                <ShieldCheck className="w-6 h-6 text-[#0F7B58] shrink-0" aria-hidden="true" />
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Link your Aadhaar-seeded 12-digit <strong>e-Shram UAN</strong> to activate national
                gig-worker recognition under the Code on Social Security 2020 and ₹2 Lakh
                Pradhan Mantri Suraksha Bima Yojana (PMSBY) accidental cover (plus platform partner
                protection up to ₹10L life &amp; ₹6L disability).
              </p>

              <form onSubmit={handleSaveEShram} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    value={eShramUan}
                    onChange={(e) => setEShramUan(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="Enter 12-digit e-Shram UAN (or leave blank to generate)"
                    className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl min-h-[42px]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold bg-[#0F7B58] hover:bg-[#0B6346] text-white rounded-xl cursor-pointer min-h-[42px] whitespace-nowrap"
                  >
                    {eShramLinked ? 'Update e-Shram UAN' : 'Link e-Shram & Activate ₹2L'}
                  </button>
                </div>
              </form>

              {eShramLinked ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-1">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0F7B58]" aria-hidden="true" />
                    <span>
                      e-Shram UAN Verified:{' '}
                      <span className="font-mono">{eShramUan || '101948275631'}</span>
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    PMSBY ₹2,00,000 Accidental Cover Active · Social Security 2020 Platform Worker
                    ID Synced.
                  </div>
                </div>
              ) : (
                onOpenEkyc && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenEkyc('Link Aadhaar & Bank/UPI first to sync your e-Shram UAN.')
                    }
                    className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
                  >
                    Need Aadhaar eKYC first? Complete 4-step verification →
                  </button>
                )
              )}
            </div>

            {/* PM SVANidhi Street Vendor & Micro-Credit Readiness (Slide 7) */}
            <div className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    Micro-Credit Meets the Pavement · Financial Inclusion
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                    PM SVANidhi &amp; Digital Footprint Credit Readiness
                  </h3>
                </div>
                <IndianRupee className="w-6 h-6 text-amber-600 shrink-0" aria-hidden="true" />
              </div>

              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-950">Digital Financial Footprint Score</span>
                  <span className="font-mono font-extrabold text-amber-900">
                    {footprintScore}/100 · {svanidhiTranche}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-amber-100 overflow-hidden">
                  <div
                    className="h-full bg-amber-600 transition-all"
                    style={{ width: `${footprintScore}%` }}
                  />
                </div>
                <div className="text-[11px] text-amber-900">
                  Built automatically from verified UPI shift payouts, {workerRating.toFixed(1)}★
                  ratings, and e-Shram history — eliminating moneylenders.
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                {[
                  {
                    key: 'creditApplied' as const,
                    step: 'Step 1 · Catalyst',
                    text: 'Collateral-free PM SVANidhi micro-credit (₹10k → ₹20k → ₹50k) for vendor inventory & tools',
                  },
                  {
                    key: 'upiTrained' as const,
                    step: 'Step 2 · Digital Upskilling',
                    text: 'Digital UPI QR acceptance, cashback tracking & daily wage ledger',
                  },
                  {
                    key: 'platformOnboarded' as const,
                    step: 'Step 3 · Platform Onboarding',
                    text: 'Street food / kirana / hyperlocal shift integration on DailyJobs',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={svanidhiSteps[item.key]}
                      onChange={(e) =>
                        setSvanidhiSteps((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="mt-0.5 accent-amber-600 w-4 h-4 shrink-0"
                    />
                    <span>
                      <strong className="text-slate-900">{item.step}:</strong>{' '}
                      <span className="text-slate-600">{item.text}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Zero-App Feature-Phone SMS/IVR & Offline Digital Chowk Kiosk Card (Slides 4 & 12) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  Inclusion Without Friction · Zero App-Download Barrier
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Feature-Phone SMS / IVR Voice &amp; Offline Digital Chowk Kiosk Onboarding
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Workers without smartphones or data plans can still lock daily shifts within 10 km
                  by replying &ldquo;YES&rdquo; on SMS/WhatsApp or checking in at a local Digital
                  Chowk Kiosk with their 4-digit site OTP.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl">
                <PhoneCall className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                <span>Missed-Call / IVR Ready</span>
              </div>
            </div>

            <form onSubmit={handleTriggerKioskSms} className="flex flex-col sm:flex-row gap-2">
              <div className="flex items-stretch flex-1">
                <span className="inline-flex items-center px-3 text-xs font-mono font-bold bg-slate-100 border border-r-0 border-slate-300 rounded-l-xl text-slate-700">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={kioskPhone}
                  onChange={(e) => setKioskPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter any 10-digit feature phone to preview zero-app SMS/IVR shift alert"
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-r-xl min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#1E2A4A] hover:bg-[#16203A] text-white rounded-xl cursor-pointer min-h-[42px]"
              >
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Preview SMS / IVR Dispatch</span>
              </button>
            </form>
            {kioskResult && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 font-medium">
                {kioskResult}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: EARNINGS BENCHMARKS, NITI AAYOG GROWTH & STATUTORY COMPLIANCE */}
      {section === 'benchmarks' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Monthly Earnings & Care Cost Benchmark Bars */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Merit-Based Earnings Outpacing Formal Entry-Level (2025–26)
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    India Monthly Earnings &amp; Home Care Cost Benchmarks (₹/mo)
                  </h3>
                </div>
                <TrendingUp className="w-5 h-5 text-[#0F7B58]" aria-hidden="true" />
              </div>

              <div className="space-y-2.5">
                {INDIA_EARNINGS_AND_CARE_BENCHMARKS.map((row) => {
                  const pct = Math.min(100, Math.round((row.amountInr / 85000) * 100));
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900">{row.label}</span>
                        <span className="font-mono tabular-nums font-extrabold text-slate-900">
                          ₹{row.amountInr.toLocaleString('en-IN')}/mo
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${row.tone}`} style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-[11px] text-slate-500">{row.note}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* NITI Aayog Workforce Growth & Statutory Compliance */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  NITI Aayog Projections (2019–2030)
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Gig Workforce Growth (6.8M → 23.5M) &amp; Skill Mix (%)
                </h3>
                <div className="space-y-2.5">
                  {NITI_AAYOG_PROJECTIONS.map((yr) => (
                    <div key={yr.year} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">{yr.year}</span>
                        <span className="font-mono text-[11px] text-slate-600">
                          {yr.totalM} ({yr.shareNonFarm} non-farm)
                        </span>
                      </div>
                      <div className="h-3 rounded overflow-hidden flex">
                        <div
                          className="bg-indigo-700 h-full"
                          style={{ width: `${yr.high}%` }}
                          title={`High Skilled ${yr.high}%`}
                        />
                        <div
                          className="bg-amber-500 h-full"
                          style={{ width: `${yr.medium}%` }}
                          title={`Medium Skilled ${yr.medium}%`}
                        />
                        <div
                          className="bg-emerald-600 h-full"
                          style={{ width: `${yr.low}%` }}
                          title={`Low Skilled ${yr.low}%`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-indigo-700" /> High Skilled (27.5%)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Medium (38.7%)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" /> Low (33.8%)
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-600" aria-hidden="true" />
                  <span>IT Rules 2021 (Feb 2026) &amp; Statutory Guardrails</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-700 list-disc pl-4 leading-relaxed">
                  <li>
                    <strong>Zero-Tolerance Safety:</strong> Strict moderation against illicit
                    solicitation under IT Rules 2021 (amended Feb 2026) &amp; ITPA 1956.
                  </li>
                  <li>
                    <strong>OSH Code &amp; Intermediary Clarity:</strong> Job-matching portals need
                    no central placement licence; supplying 50+ contract workers triggers OSH Code
                    licensing &amp; EPF/ESI.
                  </li>
                  <li>
                    <strong>DPDPA 2023 Consent:</strong> Explicit worker consent for Aadhaar eKYC,
                    geofence check-in &amp; zero background GPS tracking after shift sign-off.
                  </li>
                  <li>
                    <strong>Regulated Care Vetting:</strong> Mandatory BGV, State Nursing/INC
                    registration &amp; doctor&apos;s prescription for home nursing &amp; injections.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
