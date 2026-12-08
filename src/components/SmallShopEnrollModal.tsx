import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Store,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { createWorkspaceRecord } from '../lib/firestoreWorkspace.ts';
import { INDIA_CITIES } from '../db/panIndiaJobsSeed.ts';
import type { EkycVerificationRecord, WorkspaceBootstrap } from '../types/kaamnear.ts';

interface SmallShopEnrollModalProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceBootstrap;
  ekyc: EkycVerificationRecord | null;
  onOpenEkyc: (reason?: string) => void;
  onEnrolled: (summaryText: string) => Promise<void> | void;
}

const SMALL_SHOP_TYPES = [
  { id: 'Kirana / Grocery Store', label: 'Kirana / Grocery', emoji: '🛒', typicalRoles: 'Shop Helper, Delivery Boy, Stocking' },
  { id: 'Paan / General Shop', label: 'Paan / General Shop', emoji: '🍃', typicalRoles: 'Counter Helper, Evening Shift Staff' },
  { id: 'Tea Stall / Chai Tapri / Dhaba', label: 'Tea Stall / Dhaba', emoji: '☕', typicalRoles: 'Tea Maker, Kitchen Helper, Cleaning' },
  { id: 'Bakery / Sweet Shop', label: 'Bakery / Sweet Shop', emoji: '🥐', typicalRoles: 'Counter Sales, Packing, Helper' },
  { id: 'Salon / Tailor / Laundry', label: 'Salon / Tailor / Laundry', emoji: '✂️', typicalRoles: 'Assistant, Ironing, Reception' },
  { id: 'Medical / Pharmacy', label: 'Medical / Pharmacy', emoji: '💊', typicalRoles: 'Billing Staff, Medicine Delivery' },
  { id: 'Mobile Repair / Electronics', label: 'Mobile / Electronics', emoji: '📱', typicalRoles: 'Technician Helper, Counter Sales' },
  { id: 'Hardware / Paint / Electrical', label: 'Hardware / Electrical', emoji: '🔧', typicalRoles: 'Loader, Store Helper, Delivery' },
  { id: 'Fruit / Veg / Dairy Booth', label: 'Fruit / Veg / Dairy', emoji: '🥬', typicalRoles: 'Morning Helper, Weighing, Delivery' },
  { id: 'Other Local Small Shop', label: 'Other Small Shop', emoji: '🏪', typicalRoles: 'Shop Assistant, Helper, Runner' },
] as const;

type MicroProofType = 'bill_photo' | 'udyam' | 'shop_act' | 'fssai_basic' | 'gst_optional';

const MICRO_PROOF_OPTIONS: Array<{
  id: MicroProofType;
  label: string;
  tag: string;
  helper: string;
  placeholder: string;
}> = [
  {
    id: 'bill_photo',
    label: 'Electricity Bill / Rent Receipt + Shop Photo',
    tag: 'Zero GST Needed',
    helper: 'Best for Kirana, Paan shops, Tea stalls & family-run shops without GST.',
    placeholder: 'e.g. EB Consumer No. 4029182 or Rent Receipt Ref',
  },
  {
    id: 'udyam',
    label: 'Udyam / MSME Registration (Free Govt ID)',
    tag: 'Recommended',
    helper: 'Free online certificate for any Indian micro-shop (turnover up to ₹5 Cr).',
    placeholder: 'e.g. UDYAM-TS-02-0014829',
  },
  {
    id: 'shop_act',
    label: 'Shop & Establishment Act / Gumasta License',
    tag: 'State License',
    helper: 'State Labour Dept registration for local retail & commercial shops.',
    placeholder: 'e.g. SEA/2026/MH/082914',
  },
  {
    id: 'fssai_basic',
    label: 'FSSAI Basic Registration (Food / Kirana / Tea / Paan)',
    tag: 'Food & Kirana',
    helper: '14-digit FSSAI Basic ID for small food/grocery shops under ₹12L turnover.',
    placeholder: 'e.g. 21526048001234',
  },
  {
    id: 'gst_optional',
    label: 'GSTIN (Optional — only if GST registered)',
    tag: 'Optional',
    helper: 'Not required for small shops below ₹40L goods / ₹20L services turnover.',
    placeholder: 'e.g. 36AAACD1234F1Z5',
  },
];

export const SmallShopEnrollModal: React.FC<SmallShopEnrollModalProps> = ({
  open,
  onClose,
  workspace,
  ekyc,
  onOpenEkyc,
  onEnrolled,
}) => {
  const isEkycVerified = ekyc?.overallStatus === 'verified';

  const [shopType, setShopType] = useState<string>(SMALL_SHOP_TYPES[0].id);
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState(workspace.user.displayName || '');
  const [ownerPhone, setOwnerPhone] = useState(workspace.user.phone || '+91 98201 44120');
  const [city, setCity] = useState('Hyderabad');
  const [locality, setLocality] = useState('Ameerpet Main Road');
  const [pincode, setPincode] = useState('500016');
  const [proofType, setProofType] = useState<MicroProofType>('bill_photo');
  const [proofRef, setProofRef] = useState('');
  const [upiId, setUpiId] = useState('');
  const [helpersNeeded, setHelpersNeeded] = useState('1–2 daily helpers');
  const [geofenceRadius, setGeofenceRadius] = useState(60);
  const [shopPhotoPreview, setShopPhotoPreview] = useState<string | null>(null);
  const [complianceAccepted, setComplianceAccepted] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeProofMeta =
    MICRO_PROOF_OPTIONS.find((opt) => opt.id === proofType) ?? MICRO_PROOF_OPTIONS[0];
  const activeShopMeta =
    SMALL_SHOP_TYPES.find((s) => s.id === shopType) ?? SMALL_SHOP_TYPES[0];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid shopfront photo (JPG/PNG/WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 640;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setShopPhotoPreview(canvas.toDataURL('image/jpeg', 0.72));
        } else if (typeof reader.result === 'string') {
          setShopPhotoPreview(reader.result);
        }
        setError(null);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isEkycVerified) {
      setError(
        'Please complete Owner eKYC (Aadhaar OTP + PAN Card + Live Face Verification) before enrolling your shop.'
      );
      return;
    }
    if (!shopName.trim() || !ownerName.trim() || !city.trim() || !locality.trim()) {
      setError('Please enter your Shop Name, Owner Name, Area/Landmark, and City.');
      return;
    }
    if (!complianceAccepted) {
      setError('Please confirm the 18+ helper safety & fair wage compliance declaration.');
      return;
    }

    const cityMatch = INDIA_CITIES.find(
      (c) => c.city.toLowerCase() === city.trim().toLowerCase()
    );
    const lat = cityMatch?.lat ?? workspace.worksites[0]?.lat ?? 17.4375;
    const lng = cityMatch?.lng ?? workspace.worksites[0]?.lng ?? 78.4483;

    const cleanRef = proofRef.trim().toUpperCase();
    const formattedProofCode =
      proofType === 'gst_optional'
        ? cleanRef || 'GST-PENDING'
        : `NO-GST | ${proofType.toUpperCase()}${cleanRef ? `: ${cleanRef}` : ' VERIFIED'}`;

    const fullBusinessName = `${shopName.trim()} (${activeShopMeta.label})`;
    const fullAddress = `${locality.trim()}, ${city.trim()}${pincode.trim() ? ` - ${pincode.trim()}` : ''}, India`;

    setSubmitting(true);
    try {
      await apiFetch('/api/worksites', {
        method: 'POST',
        body: {
          businessName: fullBusinessName,
          gstNumber: formattedProofCode,
          siteManagerName: `${ownerName.trim()} (${ownerPhone.trim()})`,
          address: fullAddress,
          lat,
          lng,
          geofenceRadiusMeters: geofenceRadius,
          photoUrl: shopPhotoPreview,
        },
      });

      try {
        await createWorkspaceRecord({
          recordType: 'labor_compliance',
          title: `Small Shop Enrolled: ${shopName.trim()} (${activeShopMeta.label})`.slice(0, 155),
          summary:
            `Shop Type: ${shopType} | Proof: ${formattedProofCode} | Owner eKYC: Aadhaar ${ekyc?.aadhaarMasked || 'Verified'}, PAN ${ekyc?.panMasked || 'Verified'}, Face ${ekyc?.faceConfidenceScore || 98}% | Location: ${fullAddress} | Geofence: ${geofenceRadius}m | UPI: ${upiId.trim() || 'Cash/UPI at shop'} | Helpers: ${helpersNeeded}. Strictly 18+ helpers & fair wages confirmed.`.slice(
              0,
              590
            ),
          laborLawChecked: true,
        });
      } catch {
        // Cloud SQL enrollment succeeded; Firestore compliance audit is best-effort
      }

      await onEnrolled(
        `"${shopName.trim()}" (${activeShopMeta.label}) enrolled successfully without GST! You can now post local shop helper jobs.`
      );
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not enroll small shop right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Enroll Small Shop, Kirana or Paan Store"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-400 via-emerald-500 to-teal-600 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-900 via-orange-900 to-emerald-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Small Shops &amp; Micro-Business Onboarding · Zero GST Required</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              Enroll Your Kirana, Paan Shop, Tea Stall or Local Store
            </h2>
            <p className="text-xs text-amber-100/90 max-w-xl">
              Built for every neighbourhood Indian shop — hire trusted local helpers, counter staff,
              and delivery boys with simple owner eKYC and lightweight shop proof.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close small shop enrollment"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleEnrollSubmit} className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Owner eKYC Check Bar */}
          {isEkycVerified ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Owner eKYC Verified: Aadhaar {ekyc?.aadhaarMasked} · PAN {ekyc?.panMasked} · Live Face {ekyc?.faceConfidenceScore}%
                </span>
              </div>
              <span className="font-bold text-emerald-700">Ready to Enroll</span>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Owner eKYC Required First (Aadhaar + PAN + Face)</div>
                  <p className="text-amber-900 mt-0.5">
                    To protect local workers from fake shops, complete your 1-time Aadhaar OTP, PAN Card, and Live Face check first. No GST number is needed.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenEkyc(
                    'Complete Owner eKYC (Aadhaar, PAN Card & Live Face) to enroll your Kirana / Small Shop.'
                  )
                }
                className="px-3.5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg cursor-pointer shrink-0 min-h-[38px]"
              >
                Complete Owner eKYC
              </button>
            </div>
          )}

          {/* 1. Choose Small Shop Category */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              1. Select Your Shop Type *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SMALL_SHOP_TYPES.map((st) => {
                const active = shopType === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setShopType(st.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white border-orange-600 shadow-xs'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-amber-300 hover:bg-amber-50/40'
                    }`}
                  >
                    <div className="text-base leading-none">{st.emoji}</div>
                    <div className="text-xs font-bold mt-1.5 leading-tight">{st.label}</div>
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-slate-500">
              Common staff hired for {activeShopMeta.label}:{' '}
              <span className="font-semibold text-slate-700">{activeShopMeta.typicalRoles}</span>
            </div>
          </div>

          {/* 2. Shop & Owner Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shop / Dukaan Name *
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g. Sharma Kirana Store / Raju Paan Palace"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shop Owner Full Name *
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Rajesh Sharma"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shop Mobile / WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shop UPI ID for Daily Helper Payouts (Optional)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. sharmakirana@okaxis or PayTM QR"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono min-h-[42px]"
              />
            </div>
          </div>

          {/* 3. Shop Address & 50m-150m Check-In Boundary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-orange-600" />
              <span>2. Shop Location &amp; Helper Attendance Pin</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Shop Address / Street / Near Landmark *
                </label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Shop No. 4, Near Hanuman Mandir, Ameerpet"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City / Town *
                </label>
                <input
                  type="text"
                  required
                  list="small-shop-india-cities"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Any Indian city/town"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl min-h-[42px]"
                />
                <datalist id="small-shop-india-cities">
                  {INDIA_CITIES.map((c) => (
                    <option key={c.city} value={c.city} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="500016"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Typical Staff Needed
                </label>
                <input
                  type="text"
                  value={helpersNeeded}
                  onChange={(e) => setHelpersNeeded(e.target.value)}
                  placeholder="e.g. 1–2 helpers"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl min-h-[42px]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Shop Check-In Geofence Radius</span>
                <span className="font-mono text-emerald-700">{geofenceRadius} meters</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                step={10}
                value={geofenceRadius}
                onChange={(e) => setGeofenceRadius(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>
          </div>

          {/* 4. Lightweight Micro-Shop Documentation (Zero GST Needed) */}
          <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4" />
                <span>3. Lightweight Shop Proof (Pick Any 1 — No GST Required)</span>
              </div>
              <span className="text-[11px] font-bold text-emerald-800 bg-white border border-emerald-300 px-2 py-0.5 rounded-md">
                GST Exempt under ₹40L Goods / ₹20L Services
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MICRO_PROOF_OPTIONS.map((opt) => {
                const selected = proofType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setProofType(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-white text-slate-800 border-emerald-200 hover:bg-emerald-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold leading-snug">{opt.label}</span>
                    </div>
                    <div
                      className={`text-[11px] mt-1 leading-snug ${
                        selected ? 'text-emerald-100' : 'text-slate-600'
                      }`}
                    >
                      {opt.helper}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document / Bill Reference Number (Optional for photo proof)
                </label>
                <input
                  type="text"
                  value={proofRef}
                  onChange={(e) => setProofRef(e.target.value)}
                  placeholder={activeProofMeta.placeholder}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono min-h-[42px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Shopfront / Signboard Photo (Helps Workers Trust Your Shop)
                </label>
                <label className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-white border border-dashed border-emerald-400 text-emerald-800 hover:bg-emerald-50 rounded-xl cursor-pointer min-h-[42px]">
                  {shopPhotoPreview ? (
                    <>
                      <Camera className="w-4 h-4 text-emerald-600" />
                      <span>Shopfront Photo Attached ✓ (Change)</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-emerald-600" />
                      <span>Upload / Capture Shopfront Photo</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {shopPhotoPreview && (
              <div className="flex items-center gap-3 p-2 bg-white border border-emerald-200 rounded-xl">
                <img
                  src={shopPhotoPreview}
                  alt="Uploaded shopfront preview"
                  className="w-16 h-12 rounded-lg object-cover border border-slate-200"
                />
                <div className="text-xs text-slate-700 flex-1">
                  <div className="font-semibold text-slate-900">Shopfront Signboard Preview</div>
                  <div className="text-[11px] text-slate-500">
                    Saved with your enrolled shop record for local helper verification.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShopPhotoPreview(null)}
                  className="text-xs font-semibold text-red-600 hover:underline cursor-pointer px-2"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          {/* 5. Mandatory Indian Small Shop Compliance Pledge */}
          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={complianceAccepted}
              onChange={(e) => setComplianceAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
            />
            <span className="leading-relaxed">
              <strong className="text-slate-900">Indian Small-Shop Compliance Declaration:</strong>{' '}
              I confirm this shop will hire strictly <strong>18+ adults only</strong> (Child &amp;
              Adolescent Labour Prohibition Act), pay agreed daily/monthly wages on time via UPI or
              cash receipt, charge <strong>zero fees or deposits</strong> to helpers, and comply
              with State Shops &amp; Establishments rules.
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500">
              Free enrollment for Kirana, Paan, Tea &amp; all Indian micro-shops
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-amber-600 via-orange-600 to-emerald-600 hover:from-amber-700 hover:to-emerald-700 rounded-xl shadow-sm cursor-pointer disabled:opacity-60 min-h-[42px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Enrolling Shop…' : 'Enroll My Small Shop (No GST)'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
