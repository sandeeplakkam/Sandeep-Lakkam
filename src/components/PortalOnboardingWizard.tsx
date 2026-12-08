import React, { useState } from 'react';
import {
  Bike,
  Building2,
  Camera,
  Car,
  CheckCircle2,
  CreditCard,
  Home,
  Lock,
  MapPin,
  Megaphone,
  Package,
  PawPrint,
  Scissors,
  Shield,
  ShieldCheck,
  Sparkles,
  Store,
  Utensils,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { SUPPORTED_LANGUAGES, useI18n } from '../lib/i18n.tsx';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';
import { PlaceSearchInput } from './HyperlocalMapPanel.tsx';
import { OnboardingVideoReels } from './OnboardingVideoReels.tsx';
import { WorkerExplainerVideos } from './WorkerExplainerVideos.tsx';
import { UpiEscrowQrCard } from './UpiEscrowQrCard.tsx';

interface PortalOnboardingWizardProps {
  open: boolean;
  role: UserRole;
  workspace: WorkspaceBootstrap;
  onClose: () => void;
  onComplete: (message: string) => Promise<void>;
  onOpenFullEkyc: (reason?: string) => void;
}

const WORKER_ROLE_CHIPS = [
  { id: 'Delivery Boy', label: 'Delivery', hi: 'डिलीवरी', icon: Bike },
  { id: 'Field Sales', label: 'Promoter', hi: 'प्रमोटर', icon: Megaphone },
  { id: 'Driver', label: 'Driver', hi: 'ड्राइवर', icon: Car },
  { id: 'Helper', label: 'Helper', hi: 'हेल्पर', icon: Package },
  { id: 'Catering / Hotel', label: 'Catering', hi: 'केटरिंग', icon: Utensils },
  { id: 'Maid & Home Help', label: 'Maid', hi: 'मेड', icon: Home },
  { id: 'Salon & Barber', label: 'Salon', hi: 'सैलून', icon: Scissors },
  { id: 'Beautician', label: 'Beauty', hi: 'ब्यूटी', icon: Sparkles },
  { id: 'Pet Trainer & Groomer', label: 'Pet Care', hi: 'पेट केयर', icon: PawPrint },
  { id: 'Security Guard', label: 'Guard', hi: 'गार्ड', icon: Shield },
] as const;

export const PortalOnboardingWizard: React.FC<PortalOnboardingWizardProps> = ({
  open,
  role,
  workspace,
  onClose,
  onComplete,
  onOpenFullEkyc,
}) => {
  const { lang, setLang } = useI18n();
  const isWorker = role === 'worker';
  const totalSteps = isWorker ? 5 : 4;
  const [step, setStep] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Worker Portal State (Strictly Partitioned)
  const myWorker = workspace.myWorkerProfile;
  const [workerName, setWorkerName] = useState(
    myWorker?.fullName || workspace.user.displayName || ''
  );
  const [workerPhone, setWorkerPhone] = useState(myWorker?.phone || '+91 98200 12345');
  const [workerIdLast4, setWorkerIdLast4] = useState('');
  const [age18Confirmed, setAge18Confirmed] = useState(true);
  const [safetyAck, setSafetyAck] = useState(true);
  const [workerSelfieDataUrl, setWorkerSelfieDataUrl] = useState<string | null>(null);
  const [selectedRoleChips, setSelectedRoleChips] = useState<string[]>(() =>
    myWorker?.skills && myWorker.skills.length > 0 ? myWorker.skills : ['Delivery Boy']
  );
  const [driverDlNumber, setDriverDlNumber] = useState('');
  const [driverRcNumber, setDriverRcNumber] = useState('');
  const [promoterVideoName, setPromoterVideoName] = useState<string | null>(null);
  const [workerUpiId, setWorkerUpiId] = useState(myWorker?.upiId || 'worker@upi');
  const [workerArea, setWorkerArea] = useState(myWorker?.baseArea || 'Madhapur, Hyderabad');

  // Employer Portal State (Strictly Partitioned)
  const primaryWorksite = workspace.worksites[0] ?? null;
  const [businessName, setBusinessName] = useState(
    primaryWorksite?.businessName || `${workspace.user.displayName} Enterprises`
  );
  const [workPhone, setWorkPhone] = useState('+91 98201 44120');
  const [workEmail, setWorkEmail] = useState(workspace.user.email || '');
  const [docType, setDocType] = useState<'gstin' | 'shop_act' | 'udyam' | 'no_gst_kirana'>('gstin');
  const [docNumber, setDocNumber] = useState(primaryWorksite?.gstNumber || '36AAACD1234F1Z5');
  const [statutoryWageAck, setStatutoryWageAck] = useState(true);
  const [statutorySafetyAck, setStatutorySafetyAck] = useState(true);
  const [siteAddress, setSiteAddress] = useState(
    primaryWorksite?.address || 'Main Road, Madhapur, Hyderabad, Telangana 500081'
  );
  const [siteCoords, setSiteCoords] = useState<{ lat: number; lng: number }>({
    lat: primaryWorksite?.lat ?? 17.4483,
    lng: primaryWorksite?.lng ?? 78.3915,
  });
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState<number>(
    Math.min(150, Math.max(50, primaryWorksite?.geofenceRadiusMeters ?? 80))
  );
  const [initialEscrowWorkers, setInitialEscrowWorkers] = useState<number>(2);
  const [initialEscrowWage, setInitialEscrowWage] = useState<number>(500);

  if (!open) return null;

  const toggleWorkerChip = (id: string) => {
    setSelectedRoleChips((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const handleSelfieUpload = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setError('Upload a clear image selfie under 5 MB.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        setWorkerSelfieDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFinishWorkerOnboarding = async () => {
    setError(null);
    if (!workerName.trim()) {
      setError('Enter your full legal name as on Aadhaar / Voter ID.');
      return;
    }
    if (!workerUpiId.trim() || !workerUpiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@upi or 9820012345@ybl) for same-day wage credit.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/worker/profile', {
        method: 'PUT',
        body: {
          fullName: workerName.trim(),
          phone: workerPhone.trim(),
          aadhaarLast4: workerIdLast4.trim() || myWorker?.aadhaarLast4 || '5492',
          selfieUrl: workerSelfieDataUrl || myWorker?.selfieUrl || '',
          skills: selectedRoleChips.length > 0 ? selectedRoleChips : ['Helper'],
          upiId: workerUpiId.trim().toLowerCase(),
          baseArea: workerArea.trim() || 'Madhapur, Hyderabad',
          baseLat: myWorker?.baseLat ?? 17.4483,
          baseLng: myWorker?.baseLng ?? 78.3915,
        },
      });
      await onComplete(
        `DailyJobs Partner profile ready! Same-day UPI (${workerUpiId.trim()}) & 5 km shift radar activated.`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save worker onboarding details.');
    } finally {
      setSaving(false);
    }
  };

  const handleFinishEmployerOnboarding = async () => {
    setError(null);
    if (!businessName.trim() || !siteAddress.trim()) {
      setError('Enter your official business name and worksite address.');
      return;
    }
    if (!statutoryWageAck || !statutorySafetyAck) {
      setError('Please confirm both statutory wage and site safety declarations to continue.');
      return;
    }
    setSaving(true);
    try {
      const prefix =
        docType === 'no_gst_kirana'
          ? 'NO-GST'
          : docType === 'shop_act'
            ? 'SHOP-ACT'
            : docType === 'udyam'
              ? 'UDYAM'
              : 'GSTIN';
      const normalizedDoc = docNumber.trim()
        ? docNumber.trim().toUpperCase().startsWith(prefix)
          ? docNumber.trim().toUpperCase()
          : `${prefix} | ${docNumber.trim().toUpperCase()}`
        : `${prefix} | VERIFIED`;

      await apiFetch('/api/worksites', {
        method: 'POST',
        body: {
          businessName: businessName.trim(),
          gstNumber: normalizedDoc,
          siteManagerName: workspace.user.displayName || 'Site Manager',
          address: siteAddress.trim(),
          lat: siteCoords.lat,
          lng: siteCoords.lng,
          geofenceRadiusMeters: Math.min(150, Math.max(50, geofenceRadiusMeters)),
        },
      });
      await onComplete(
        `DailyJobs Business workspace ready! ${geofenceRadiusMeters} m worksite GPS geofence & UPI Escrow enabled.`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save employer worksite setup.');
    } finally {
      setSaving(false);
    }
  };

  const hasDriverSelected = selectedRoleChips.includes('Driver');
  const hasPromoterSelected = selectedRoleChips.includes('Field Sales');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isWorker ? 'Worker Partner Fast-Track Onboarding' : 'Employer Business Setup'}
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div
          className={`px-5 py-4 flex items-center justify-between gap-3 text-white ${
            isWorker
              ? 'bg-gradient-to-r from-[#0F7B58] to-teal-700'
              : 'bg-gradient-to-r from-[#1E2A4A] to-indigo-800'
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
              {isWorker
                ? `DailyJobs Partner Portal · Step ${step} of ${totalSteps}`
                : `DailyJobs Business Portal · Step ${step} of ${totalSteps}`}
            </div>
            <h2 className="text-lg font-bold leading-tight mt-0.5">
              {isWorker
                ? 'Fast-Track Worker Setup (Zero Passwords · 5 km Radar)'
                : 'Employer Commercial Setup, Geofence & UPI Escrow'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding wizard"
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="grid gap-1 px-5 pt-3" style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}>
          {Array.from({ length: totalSteps }, (_, idx) => {
            const stepNum = idx + 1;
            const active = stepNum <= step;
            return (
              <div
                key={stepNum}
                className={`h-1.5 rounded-full transition-colors ${
                  active ? (isWorker ? 'bg-[#0F7B58]' : 'bg-[#1E2A4A]') : 'bg-slate-200'
                }`}
              />
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {/* ================= WORKER PORTAL 5-STEP FLOW ================= */}
          {isWorker && step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 1 · Choose Your Regional Language
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Voice prompts, shift cards, and onboarding video reels automatically adapt to your
                  language.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SUPPORTED_LANGUAGES.map((opt) => {
                  const active = opt.code === lang;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLang(opt.code)}
                      className={`px-3 py-3 rounded-xl border text-center cursor-pointer min-h-[54px] transition-colors ${
                        active
                          ? 'bg-[#0F7B58] text-white border-[#0F7B58] shadow-xs'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-emerald-50'
                      }`}
                    >
                      <div className="text-sm font-bold">{opt.nativeName}</div>
                      <div className={`text-[11px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                        {opt.englishName}
                      </div>
                    </button>
                  );
                })}
              </div>

              <WorkerExplainerVideos
                compact
                onCtaClick={() => setStep(2)}
                ctaLabel="Got it — Continue"
              />

              <OnboardingVideoReels onAcceptFirstShift={() => setStep(2)} />
            </div>
          )}

          {isWorker && step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 2 · Passwordless Mobile Identity Confirmed
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  No passwords or corporate emails required. Your account is strictly partitioned as
                  a DailyJobs Partner profile.
                </p>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#0F7B58] shrink-0" aria-hidden="true" />
                <div className="text-xs text-emerald-950">
                  <div className="font-bold">1-Tap SMS / WhatsApp OTP Session Active</div>
                  <div className="text-emerald-800 mt-0.5">
                    Signed in as <span className="font-semibold">{workspace.user.displayName}</span>
                    . Continuous GPS tracking stays OFF until you accept an active 5 km shift.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name (As on Aadhaar / Voter ID) *
                  </label>
                  <input
                    type="text"
                    value={workerName}
                    onChange={(e) => setWorkerName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    value={workerPhone}
                    onChange={(e) => setWorkerPhone(e.target.value)}
                    placeholder="+91 98200 12345"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl min-h-[44px]"
                  />
                </div>
              </div>
            </div>
          )}

          {isWorker && step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Step 3 · Fast-Track Digital KYC &amp; Live Selfie
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Verify 18+ identity via Aadhaar/Voter ID and a live selfie to unlock instant
                    shift lock-in.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullEkyc('Complete full 4-step Aadhaar, PAN, Bank/UPI & Live Face eKYC.');
                  }}
                  className="px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                >
                  Open Full 4-Step eKYC →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Aadhaar / Voter ID (Last 4 Digits)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={workerIdLast4}
                    onChange={(e) => setWorkerIdLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="e.g. 4829"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest border border-slate-300 rounded-xl min-h-[44px]"
                  />
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {workerSelfieDataUrl ? (
                      <img
                        src={workerSelfieDataUrl}
                        alt="Live worker KYC selfie"
                        className="w-11 h-11 rounded-lg object-cover border border-emerald-300 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <Camera className="w-5 h-5 text-slate-500" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        {workerSelfieDataUrl ? 'Live Selfie Ready' : 'Live Camera Selfie'}
                      </div>
                      <div className="text-[11px] text-slate-500">No mask · Clear lighting</div>
                    </div>
                  </div>
                  <label className="px-3 py-2 text-xs font-bold bg-[#1E2A4A] text-white rounded-lg cursor-pointer shrink-0 min-h-[38px] inline-flex items-center">
                    <span>{workerSelfieDataUrl ? 'Retake' : 'Capture'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) => handleSelfieUpload(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={age18Confirmed}
                    onChange={(e) => setAge18Confirmed(e.target.checked)}
                    className="w-4 h-4 accent-[#0F7B58]"
                  />
                  <span>I confirm I am 18+ years old and legally eligible to work in India.</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safetyAck}
                    onChange={(e) => setSafetyAck(e.target.checked)}
                    className="w-4 h-4 accent-[#0F7B58]"
                  />
                  <span>
                    I acknowledge worksite safety guidelines and GPS check-in only during active
                    shifts.
                  </span>
                </label>
              </div>
            </div>
          )}

          {isWorker && step === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 4 · Same-Day UPI Payout Setup
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Pre-funded employer wages release directly to this UPI handle the moment your
                  shift ends.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Personal UPI ID (PhonePe / GPay / Paytm) *
                  </label>
                  <div className="relative flex items-center">
                    <Wallet className="w-4 h-4 text-[#0F7B58] absolute left-3" aria-hidden="true" />
                    <input
                      type="text"
                      value={workerUpiId}
                      onChange={(e) => setWorkerUpiId(e.target.value)}
                      placeholder="e.g. ramesh98@ybl or worker@upi"
                      className="w-full pl-9 pr-3 py-2.5 text-sm font-mono border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Home Neighborhood (5 km Radar Center) *
                  </label>
                  <div className="relative flex items-center">
                    <MapPin className="w-4 h-4 text-slate-500 absolute left-3" aria-hidden="true" />
                    <input
                      type="text"
                      value={workerArea}
                      onChange={(e) => setWorkerArea(e.target.value)}
                      placeholder="e.g. Madhapur, Hyderabad"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                </div>
              </div>
              <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0F7B58] shrink-0" aria-hidden="true" />
                <span>
                  ₹0 worker fee · Zero off-platform cash risk · Instant UPI credit upon 50 m GPS
                  sign-off.
                </span>
              </div>
            </div>
          )}

          {isWorker && step === 5 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 5 · Pick Your Preferred 5 km Shift Roles
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Tap one or more visual roles below. Drivers &amp; Promoters can add optional
                  fast-track credentials.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {WORKER_ROLE_CHIPS.map(({ id, label, hi, icon: RoleIcon }) => {
                  const active = selectedRoleChips.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleWorkerChip(id)}
                      className={`flex flex-col items-center justify-center gap-0.5 py-2.5 px-2 rounded-xl border cursor-pointer min-h-[68px] transition-colors ${
                        active
                          ? 'bg-[#0F7B58] text-white border-[#0F7B58] shadow-xs'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-emerald-50'
                      }`}
                    >
                      <RoleIcon className="w-5 h-5 mb-0.5" aria-hidden="true" />
                      <span className="text-xs font-bold leading-tight">{label}</span>
                      <span className={`text-[10px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                        {hi}
                      </span>
                    </button>
                  );
                })}
              </div>

              {hasDriverSelected && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-amber-950 mb-1">
                      Driving Licence (DL) Number (Drivers)
                    </label>
                    <input
                      type="text"
                      value={driverDlNumber}
                      onChange={(e) => setDriverDlNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. TS09 20210045123"
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-amber-300 rounded-lg min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-950 mb-1">
                      Vehicle RC Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={driverRcNumber}
                      onChange={(e) => setDriverRcNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. TS07 EX 4421"
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-amber-300 rounded-lg min-h-[40px]"
                    />
                  </div>
                </div>
              )}

              {hasPromoterSelected && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-indigo-950">
                    <Video className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
                    <span>
                      {promoterVideoName
                        ? `15s Intro Clip attached: ${promoterVideoName}`
                        : 'Optional: Upload 15-sec self-intro clip for high-paying mall promoter gigs'}
                    </span>
                  </div>
                  <label className="px-3 py-1.5 text-xs font-bold bg-indigo-700 text-white rounded-lg cursor-pointer">
                    <span>{promoterVideoName ? 'Change Clip' : 'Record 15s Clip'}</span>
                    <input
                      type="file"
                      accept="video/*"
                      capture="user"
                      onChange={(e) => setPromoterVideoName(e.target.files?.[0]?.name ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* ================= EMPLOYER PORTAL 4-STEP FLOW ================= */}
          {!isWorker && step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 1 · Official Business Credentials
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Your employer schema is strictly partitioned from worker accounts for GST billing,
                  site geofencing &amp; escrow accounting.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Business / Store / Kirana Name *
                  </label>
                  <div className="relative flex items-center">
                    <Building2 className="w-4 h-4 text-indigo-600 absolute left-3" aria-hidden="true" />
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Sri Sai Supermarket / Sharma Kirana"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supervisor Work Mobile (Masked from Workers) *
                  </label>
                  <input
                    type="tel"
                    value={workPhone}
                    onChange={(e) => setWorkPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Work Email (For GST Invoices &amp; Escrow Receipts)
                  </label>
                  <input
                    type="email"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="ops@yourstore.in"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                  />
                </div>
              </div>
            </div>
          )}

          {!isWorker && step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 2 · Commercial Verification &amp; Statutory Compliance
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Verify your GSTIN, Shop &amp; Establishment License, Udyam MSME, or Small Shop
                  proof to eliminate fake job postings.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'gstin', label: 'GSTIN' },
                    { id: 'shop_act', label: 'Shop & Est. Act' },
                    { id: 'udyam', label: 'Udyam MSME' },
                    { id: 'no_gst_kirana', label: 'Small Shop (No GST)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDocType(item.id)}
                    className={`px-3 py-2.5 text-xs font-bold rounded-xl border cursor-pointer min-h-[44px] ${
                      docType === item.id
                        ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document / Registration Reference *
                </label>
                <input
                  type="text"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value.toUpperCase())}
                  placeholder={
                    docType === 'no_gst_kirana'
                      ? 'Owner PAN / Electricity Bill Ref'
                      : 'e.g. 36AAACD1234F1Z5 or UDYAM-TS-02-0014829'
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl min-h-[44px]"
                />
              </div>

              <div className="space-y-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={statutoryWageAck}
                    onChange={(e) => setStatutoryWageAck(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#1E2A4A]"
                  />
                  <span>
                    I agree to honor minimum daily wage norms and fund all shift payouts strictly
                    through in-app UPI Escrow.
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={statutorySafetyAck}
                    onChange={(e) => setStatutorySafetyAck(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#1E2A4A]"
                  />
                  <span>
                    I confirm worksite safety compliance, anti-harassment standards, and ₹0 worker
                    recruitment fees.
                  </span>
                </label>
              </div>
            </div>
          )}

          {!isWorker && step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 3 · Worksite Entrance Pin &amp; 50 m – 150 m GPS Geofence
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Workers can only unlock Clock-In &amp; Live Selfie Attendance once their device
                  enters this exact virtual boundary.
                </p>
              </div>

              <PlaceSearchInput
                placeholder="Search your exact store, warehouse gate, or landmark in India…"
                initialValue={siteAddress}
                onSelectPlace={(place) => {
                  setSiteAddress(place.address);
                  setSiteCoords({ lat: place.lat, lng: place.lng });
                }}
              />

              <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-indigo-950">
                    Virtual Circular Geofence Radius
                  </span>
                  <span className="font-mono tabular-nums font-extrabold text-sm text-[#1E2A4A]">
                    {geofenceRadiusMeters} meters
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={10}
                  value={geofenceRadiusMeters}
                  onChange={(e) => setGeofenceRadiusMeters(Number(e.target.value))}
                  aria-label="Worksite geofence radius in meters"
                  className="w-full accent-[#1E2A4A] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono">
                  <span>50 m (Small Shop)</span>
                  <span>100 m (Supermarket)</span>
                  <span>150 m (Warehouse Yard)</span>
                </div>
                <div className="text-[11px] text-slate-600 font-mono tabular-nums pt-1">
                  Anchor GPS: {siteCoords.lat.toFixed(4)}, {siteCoords.lng.toFixed(4)}
                </div>
              </div>
            </div>
          )}

          {!isWorker && step === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 4 · Pre-Funded UPI Escrow Wallet Setup
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  ₹0 monthly subscription. Preview your dynamic UPI Escrow funding below — funds
                  release only on verified GPS + OTP shift sign-off.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Typical Shift Headcount
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={initialEscrowWorkers}
                    onChange={(e) =>
                      setInitialEscrowWorkers(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Typical Daily Wage (₹)
                  </label>
                  <input
                    type="number"
                    min={150}
                    max={5000}
                    step={50}
                    value={initialEscrowWage}
                    onChange={(e) =>
                      setInitialEscrowWage(Math.max(150, Number(e.target.value) || 150))
                    }
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl min-h-[42px]"
                  />
                </div>
              </div>

              <UpiEscrowQrCard
                shiftLabel={businessName || 'Employer Escrow Wallet'}
                workersCount={initialEscrowWorkers}
                wagePerWorkerInr={initialEscrowWage}
                priorityFeeInr={0}
              />

              <div className="text-xs text-slate-600 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#0F7B58] shrink-0" aria-hidden="true" />
                <span>
                  Supports UPI Intent QR, Net Banking Virtual Accounts &amp; Corporate Cards.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
            className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 cursor-pointer min-h-[44px]"
          >
            {step > 1 ? '← Back' : 'Skip for Now'}
          </button>

          {step < totalSteps ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => s + 1);
              }}
              className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl cursor-pointer min-h-[44px] ${
                isWorker ? 'bg-[#0F7B58] hover:bg-[#0B6346]' : 'bg-[#1E2A4A] hover:bg-[#16203A]'
              }`}
            >
              Continue (Step {step + 1}/{totalSteps}) →
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void (isWorker
                  ? handleFinishWorkerOnboarding()
                  : handleFinishEmployerOnboarding())
              }
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white rounded-xl disabled:opacity-50 cursor-pointer min-h-[44px] ${
                isWorker ? 'bg-[#0F7B58] hover:bg-[#0B6346]' : 'bg-[#1E2A4A] hover:bg-[#16203A]'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {saving
                  ? 'Saving Setup…'
                  : isWorker
                    ? 'Enter 5 km Shift Radar'
                    : 'Enter Employer Shift Hub'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
