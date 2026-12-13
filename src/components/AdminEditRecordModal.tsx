import React, { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type {
  AdminUserSummary,
  EkycVerificationRecord,
  JobListingRecord,
  WorkerProfile,
  Worksite,
} from '../types/kaamnear.ts';

export type AdminEditTarget =
  | { type: 'job'; record: JobListingRecord }
  | { type: 'ekyc'; record: EkycVerificationRecord & { userEmail: string } }
  | { type: 'worker'; record: WorkerProfile }
  | { type: 'user'; record: AdminUserSummary }
  | { type: 'worksite'; record: Worksite & { ownerEmail: string; ownerName: string } };

interface AdminEditRecordModalProps {
  target: AdminEditTarget | null;
  categories: string[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export const AdminEditRecordModal: React.FC<AdminEditRecordModalProps> = ({
  target,
  categories,
  onClose,
  onSaved,
}) => {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, any>>({});

  useEffect(() => {
    setError(null);
    if (!target) {
      setFields({});
      return;
    }
    if (target.type === 'job') {
      const j = target.record;
      setFields({
        title: j.title,
        companyName: j.companyName,
        category: j.category,
        city: j.city,
        locality: j.locality,
        salaryMinInr: j.salaryMinInr,
        salaryMaxInr: j.salaryMaxInr,
        positions: j.positions,
        status: j.status,
        isVerified: j.isVerified,
        isBoosted: j.isBoosted,
        address: j.address,
        hrName: j.hrName,
        hrPhone: j.hrPhone,
        shiftTiming: j.shiftTiming,
      });
    } else if (target.type === 'ekyc') {
      const k = target.record;
      setFields({
        fullName: k.fullName,
        panHolderName: k.panHolderName || '',
        panMasked: k.panMasked || '',
        bankAccountHolderName: k.bankAccountHolderName || k.fullName,
        bankAccountMasked: k.bankAccountMasked || '',
        bankIfsc: k.bankIfsc || '',
        bankName: k.bankName || '',
        bankAccountType: k.bankAccountType || 'Savings',
        upiId: k.upiId || '',
        aadhaarBankLinked: Boolean(k.aadhaarBankLinked),
        overallStatus: k.overallStatus,
      });
    } else if (target.type === 'worker') {
      const w = target.record;
      setFields({
        fullName: w.fullName,
        phone: w.phone,
        upiId: w.upiId,
        baseArea: w.baseArea,
        aadhaarLast4: w.aadhaarLast4,
        skillsText: (w.skills || []).join(', '),
        kycStatus: w.kycStatus,
        isTopPro: Boolean(w.isTopPro),
      });
    } else if (target.type === 'user') {
      const u = target.record;
      setFields({
        displayName: u.displayName,
        phone: u.phone || '',
        activeRole: u.activeRole,
      });
    } else if (target.type === 'worksite') {
      const s = target.record;
      setFields({
        businessName: s.businessName,
        gstNumber: s.gstNumber,
        siteManagerName: s.siteManagerName,
        address: s.address,
        geofenceRadiusMeters: s.geofenceRadiusMeters,
      });
    }
  }, [target]);

  if (!target) return null;

  const titleMap: Record<AdminEditTarget['type'], string> = {
    job: `Edit Job #${target.type === 'job' ? target.record.id : ''}`,
    ekyc: `Edit Bank, UPI & eKYC — ${target.type === 'ekyc' ? target.record.fullName : ''}`,
    worker: `Edit Worker — ${target.type === 'worker' ? target.record.fullName : ''}`,
    user: `Edit User Account — ${target.type === 'user' ? target.record.email : ''}`,
    worksite: `Edit Shop / Worksite & GST — ${target.type === 'worksite' ? target.record.businessName : ''}`,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (target.type === 'job') {
        await apiFetch(`/api/admin/jobs/${target.record.id}`, {
          method: 'PATCH',
          body: {
            title: fields.title,
            companyName: fields.companyName,
            category: fields.category,
            city: fields.city,
            locality: fields.locality,
            salaryMinInr: Number(fields.salaryMinInr),
            salaryMaxInr: Number(fields.salaryMaxInr),
            positions: Number(fields.positions),
            status: fields.status,
            isVerified: Boolean(fields.isVerified),
            isBoosted: Boolean(fields.isBoosted),
            address: fields.address,
            hrName: fields.hrName,
            hrPhone: fields.hrPhone,
            shiftTiming: fields.shiftTiming,
          },
        });
        await onSaved(`Updated job listing "${fields.title}".`);
      } else if (target.type === 'ekyc') {
        await apiFetch(`/api/admin/ekyc/${encodeURIComponent(target.record.userUid)}/details`, {
          method: 'PATCH',
          body: {
            fullName: fields.fullName,
            panHolderName: fields.panHolderName,
            panMasked: fields.panMasked,
            bankAccountHolderName: fields.bankAccountHolderName,
            bankAccountMasked: fields.bankAccountMasked,
            bankIfsc: fields.bankIfsc,
            bankName: fields.bankName,
            bankAccountType: fields.bankAccountType,
            upiId: fields.upiId,
            aadhaarBankLinked: Boolean(fields.aadhaarBankLinked),
            overallStatus: fields.overallStatus,
          },
        });
        await onSaved(`Updated eKYC, Bank & UPI details for ${fields.fullName}.`);
      } else if (target.type === 'worker') {
        const skills = String(fields.skillsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        await apiFetch(`/api/admin/workers/${target.record.id}`, {
          method: 'PATCH',
          body: {
            fullName: fields.fullName,
            phone: fields.phone,
            upiId: fields.upiId,
            baseArea: fields.baseArea,
            aadhaarLast4: fields.aadhaarLast4,
            skills,
            kycStatus: fields.kycStatus,
            isTopPro: Boolean(fields.isTopPro),
          },
        });
        await onSaved(`Updated worker details for ${fields.fullName}.`);
      } else if (target.type === 'user') {
        await apiFetch(`/api/admin/users/${encodeURIComponent(target.record.uid)}`, {
          method: 'PATCH',
          body: {
            displayName: fields.displayName,
            phone: fields.phone,
            activeRole: fields.activeRole,
          },
        });
        await onSaved(`Updated account details for ${fields.displayName}.`);
      } else if (target.type === 'worksite') {
        await apiFetch(`/api/admin/worksites/${target.record.id}`, {
          method: 'PATCH',
          body: {
            businessName: fields.businessName,
            gstNumber: fields.gstNumber,
            siteManagerName: fields.siteManagerName,
            address: fields.address,
            geofenceRadiusMeters: Number(fields.geofenceRadiusMeters),
          },
        });
        await onSaved(`Updated shop/worksite "${fields.businessName}" (GST: ${fields.gstNumber}).`);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save updates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleMap[target.type]}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <h3 className="text-sm font-bold text-slate-900 truncate">{titleMap[target.type]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800">
              {error}
            </div>
          )}

          {target.type === 'job' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Job Title</span>
                <input
                  type="text"
                  required
                  value={fields.title || ''}
                  onChange={(e) => setFields({ ...fields, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Company / Shop Name</span>
                <input
                  type="text"
                  required
                  value={fields.companyName || ''}
                  onChange={(e) => setFields({ ...fields, companyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Category</span>
                <select
                  value={fields.category || ''}
                  onChange={(e) => setFields({ ...fields, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">City</span>
                <input
                  type="text"
                  required
                  value={fields.city || ''}
                  onChange={(e) => setFields({ ...fields, city: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Area / Locality</span>
                <input
                  type="text"
                  required
                  value={fields.locality || ''}
                  onChange={(e) => setFields({ ...fields, locality: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Min Salary / Wage (₹)</span>
                <input
                  type="number"
                  min={100}
                  value={fields.salaryMinInr ?? 500}
                  onChange={(e) => setFields({ ...fields, salaryMinInr: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Max Salary / Wage (₹)</span>
                <input
                  type="number"
                  min={100}
                  value={fields.salaryMaxInr ?? 800}
                  onChange={(e) => setFields({ ...fields, salaryMaxInr: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Positions / Openings</span>
                <input
                  type="number"
                  min={1}
                  value={fields.positions ?? 1}
                  onChange={(e) => setFields({ ...fields, positions: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Status</span>
                <select
                  value={fields.status || 'active'}
                  onChange={(e) => setFields({ ...fields, status: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">HR Contact Name</span>
                <input
                  type="text"
                  value={fields.hrName || ''}
                  onChange={(e) => setFields({ ...fields, hrName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">HR Phone</span>
                <input
                  type="text"
                  value={fields.hrPhone || ''}
                  onChange={(e) => setFields({ ...fields, hrPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Shift Timing</span>
                <input
                  type="text"
                  value={fields.shiftTiming || ''}
                  onChange={(e) => setFields({ ...fields, shiftTiming: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(fields.isVerified)}
                    onChange={(e) => setFields({ ...fields, isVerified: e.target.checked })}
                  />
                  <span>Verified Job Badge</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(fields.isBoosted)}
                    onChange={(e) => setFields({ ...fields, isBoosted: e.target.checked })}
                  />
                  <span>Boosted / Featured</span>
                </label>
              </div>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Worksite Address</span>
                <textarea
                  rows={2}
                  value={fields.address || ''}
                  onChange={(e) => setFields({ ...fields, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
            </div>
          )}

          {target.type === 'ekyc' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Full Legal Name</span>
                <input
                  type="text"
                  required
                  value={fields.fullName || ''}
                  onChange={(e) => setFields({ ...fields, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Overall eKYC Status</span>
                <select
                  value={fields.overallStatus || 'pending'}
                  onChange={(e) => setFields({ ...fields, overallStatus: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="verified">Verified</option>
                  <option value="pending">Pending</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Bank Account Holder Name</span>
                <input
                  type="text"
                  value={fields.bankAccountHolderName || ''}
                  onChange={(e) => setFields({ ...fields, bankAccountHolderName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Masked Account Number</span>
                <input
                  type="text"
                  value={fields.bankAccountMasked || ''}
                  onChange={(e) => setFields({ ...fields, bankAccountMasked: e.target.value })}
                  placeholder="XXXXXX1234"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Bank IFSC Code</span>
                <input
                  type="text"
                  maxLength={11}
                  value={fields.bankIfsc || ''}
                  onChange={(e) => setFields({ ...fields, bankIfsc: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Bank Name</span>
                <input
                  type="text"
                  value={fields.bankName || ''}
                  onChange={(e) => setFields({ ...fields, bankName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Account Type</span>
                <select
                  value={fields.bankAccountType || 'Savings'}
                  onChange={(e) => setFields({ ...fields, bankAccountType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Savings">Savings</option>
                  <option value="Current">Current</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Verified UPI ID</span>
                <input
                  type="text"
                  value={fields.upiId || ''}
                  onChange={(e) => setFields({ ...fields, upiId: e.target.value.toLowerCase() })}
                  placeholder="name@okhdfcbank"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">PAN Holder Name</span>
                <input
                  type="text"
                  value={fields.panHolderName || ''}
                  onChange={(e) => setFields({ ...fields, panHolderName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Masked PAN</span>
                <input
                  type="text"
                  value={fields.panMasked || ''}
                  onChange={(e) => setFields({ ...fields, panMasked: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                />
              </label>
              <label className="sm:col-span-2 inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(fields.aadhaarBankLinked)}
                  onChange={(e) => setFields({ ...fields, aadhaarBankLinked: e.target.checked })}
                />
                <span>Aadhaar-Bank DBT Seeding Verified</span>
              </label>
            </div>
          )}

          {target.type === 'worker' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Worker Full Name</span>
                <input
                  type="text"
                  required
                  value={fields.fullName || ''}
                  onChange={(e) => setFields({ ...fields, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Phone Number</span>
                <input
                  type="text"
                  required
                  value={fields.phone || ''}
                  onChange={(e) => setFields({ ...fields, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">UPI ID</span>
                <input
                  type="text"
                  required
                  value={fields.upiId || ''}
                  onChange={(e) => setFields({ ...fields, upiId: e.target.value.toLowerCase() })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Base Area / Hub</span>
                <input
                  type="text"
                  required
                  value={fields.baseArea || ''}
                  onChange={(e) => setFields({ ...fields, baseArea: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Aadhaar Last 4 Digits</span>
                <input
                  type="text"
                  maxLength={4}
                  value={fields.aadhaarLast4 || ''}
                  onChange={(e) =>
                    setFields({ ...fields, aadhaarLast4: e.target.value.replace(/\D/g, '') })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">KYC Status</span>
                <select
                  value={fields.kycStatus || 'verified'}
                  onChange={(e) => setFields({ ...fields, kycStatus: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="verified">Verified</option>
                  <option value="pending">Pending</option>
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Skills (comma separated)</span>
                <input
                  type="text"
                  value={fields.skillsText || ''}
                  onChange={(e) => setFields({ ...fields, skillsText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="sm:col-span-2 inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(fields.isTopPro)}
                  onChange={(e) => setFields({ ...fields, isTopPro: e.target.checked })}
                />
                <span>Top Pro Worker Badge</span>
              </label>
            </div>
          )}

          {target.type === 'user' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Display Name</span>
                <input
                  type="text"
                  required
                  value={fields.displayName || ''}
                  onChange={(e) => setFields({ ...fields, displayName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Phone Number</span>
                <input
                  type="text"
                  value={fields.phone || ''}
                  onChange={(e) => setFields({ ...fields, phone: e.target.value })}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Active Role</span>
                <select
                  value={fields.activeRole || 'worker'}
                  onChange={(e) => setFields({ ...fields, activeRole: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="worker">Employee / Worker</option>
                  <option value="employer">Employer / Business</option>
                </select>
              </label>
            </div>
          )}

          {target.type === 'worksite' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Shop / Business Legal Name</span>
                <input
                  type="text"
                  required
                  value={fields.businessName || ''}
                  onChange={(e) => setFields({ ...fields, businessName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">GSTIN / Udyam / Shop Act Proof</span>
                <input
                  type="text"
                  required
                  value={fields.gstNumber || ''}
                  onChange={(e) => setFields({ ...fields, gstNumber: e.target.value.toUpperCase() })}
                  placeholder="27AAECD1234F1Z5 or UDYAM-..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Site Manager / Owner Name</span>
                <input
                  type="text"
                  required
                  value={fields.siteManagerName || ''}
                  onChange={(e) => setFields({ ...fields, siteManagerName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">Full Site / Shop Address</span>
                <input
                  type="text"
                  required
                  value={fields.address || ''}
                  onChange={(e) => setFields({ ...fields, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Geofence Radius (meters)</span>
                <input
                  type="number"
                  min={25}
                  max={2000}
                  value={fields.geofenceRadiusMeters ?? 100}
                  onChange={(e) =>
                    setFields({ ...fields, geofenceRadiusMeters: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0B224B] hover:bg-[#143570] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving…' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
