import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Landmark,
  Loader2,
  PhoneCall,
  ReceiptIndianRupee,
  Save,
  Search,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type { PlatformBankGstConfig } from '../types/kaamnear.ts';

interface AdminBankGstPanelProps {
  settings: PlatformBankGstConfig | undefined;
  readOnly?: boolean;
  onSaved: (updated: PlatformBankGstConfig) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const EMPTY_FORM: PlatformBankGstConfig = {
  companyLegalName: 'Daily Jobs Workforce Solutions Private Limited',
  tradeName: 'Daily Jobs — Connecting Careers',
  gstin: '',
  panNumber: '',
  tanNumber: '',
  cinOrUdyam: '',
  registeredAddress: '',
  stateName: 'Maharashtra',
  stateCode: '27',
  gstRatePct: 18,
  platformCommissionPct: 12,
  bankAccountHolderName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  bankName: '',
  bankBranch: '',
  bankAccountType: 'Escrow Nodal',
  platformUpiId: '',
  escrowPartnerName: 'RBI-Regulated Virtual Escrow & NPCI UPI',
  invoicePrefix: 'DJ-INV-2026-',
  supportEmail: 'sandeep.lakkam@gmail.com',
  supportPhone: '',
  emergencyHelpline: '112',
  updatedAt: '',
  updatedBy: '',
};

export const AdminBankGstPanel: React.FC<AdminBankGstPanelProps> = ({
  settings,
  readOnly = false,
  onSaved,
  onNotify,
}) => {
  const [form, setForm] = useState<PlatformBankGstConfig>(settings ?? EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [checkingIfsc, setCheckingIfsc] = useState(false);
  const [ifscMsg, setIfscMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setForm(settings);
    }
  }, [settings]);

  const handleIfscLookup = async () => {
    const code = form.bankIfsc.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      setIfscMsg('Enter a valid 11-character Indian IFSC (e.g. HDFC0000240).');
      return;
    }
    setCheckingIfsc(true);
    setIfscMsg(null);
    try {
      const res = await apiFetch<{ valid: boolean; bankName?: string; error?: string }>(
        `/api/kyc/ifsc/${encodeURIComponent(code)}`
      );
      if (res.valid && res.bankName) {
        setForm((prev) => ({ ...prev, bankIfsc: code, bankName: res.bankName || prev.bankName }));
        setIfscMsg(`Verified IFSC · ${res.bankName}`);
      } else {
        setIfscMsg(res.error || 'IFSC code could not be matched automatically.');
      }
    } catch {
      setIfscMsg('Unable to look up IFSC right now; you can still type Bank Name manually.');
    } finally {
      setCheckingIfsc(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    setFormError(null);
    try {
      const updated = await apiFetch<PlatformBankGstConfig>('/api/admin/platform-settings', {
        method: 'PATCH',
        body: form,
      });
      setForm(updated);
      await onSaved(updated);
      onNotify('Platform Bank, GST, and Billing details updated.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to save Bank & GST settings.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const sampleShiftWage = 1000;
  const sampleCommission = Math.round((sampleShiftWage * (form.platformCommissionPct || 0)) / 100);
  const sampleGst = Math.round((sampleCommission * (form.gstRatePct || 0)) / 100);
  const sampleEmployerTotal = sampleShiftWage + sampleCommission + sampleGst;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Platform Bank Account, GSTIN &amp; Tax Billing Configuration
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Update company GST registration, corporate PAN/TAN, nodal settlement bank account, UPI escrow handle, and invoice rates.
          </p>
          {form.updatedAt && (
            <p className="text-[11px] font-mono text-slate-500 mt-1">
              Last updated: {new Date(form.updatedAt).toLocaleString('en-IN')} by {form.updatedBy || 'Admin'}
            </p>
          )}
        </div>
        {!readOnly && (
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0B224B] hover:bg-[#143570] rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving Details…' : 'Save Bank & GST Settings'}</span>
          </button>
        )}
      </div>

      {readOnly && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900"
        >
          Read-Only Mode: Only the single Primary Admin can edit Bank, GST &amp; Billing settings. You can view and download all details.
        </div>
      )}

      {formError && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {formError}
        </div>
      )}

      <fieldset disabled={readOnly} className="space-y-6 disabled:opacity-90">
      {/* Section 1: Company & GST Details */}
      <section className="border border-slate-200 rounded-xl p-5 space-y-4 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ReceiptIndianRupee className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900">1. Company Entity &amp; GST Registration</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Company Legal Name *</span>
            <input
              type="text"
              required
              value={form.companyLegalName}
              onChange={(e) => setForm({ ...form, companyLegalName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Brand / Trade Name</span>
            <input
              type="text"
              value={form.tradeName}
              onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">15-Digit GSTIN (or UNREGISTERED)</span>
            <input
              type="text"
              maxLength={15}
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              placeholder="27AAECD1234F1Z5"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono uppercase"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Company PAN</span>
            <input
              type="text"
              maxLength={10}
              value={form.panNumber}
              onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
              placeholder="AAECD1234F"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono uppercase"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Company TAN (TDS)</span>
            <input
              type="text"
              maxLength={10}
              value={form.tanNumber}
              onChange={(e) => setForm({ ...form, tanNumber: e.target.value.toUpperCase() })}
              placeholder="MUMD12345E"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono uppercase"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">CIN / Udyam MSME Registration</span>
            <input
              type="text"
              value={form.cinOrUdyam}
              onChange={(e) => setForm({ ...form, cinOrUdyam: e.target.value.toUpperCase() })}
              placeholder="UDYAM-MH-19-0048291"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono uppercase"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Registered State</span>
            <input
              type="text"
              value={form.stateName}
              onChange={(e) => setForm({ ...form, stateName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">GST State Code (2 digits)</span>
            <input
              type="text"
              maxLength={2}
              value={form.stateCode}
              onChange={(e) => setForm({ ...form, stateCode: e.target.value.replace(/\D/g, '') })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Tax Invoice Prefix</span>
            <input
              type="text"
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <label className="space-y-1 md:col-span-2 lg:col-span-3">
            <span className="font-semibold text-slate-700">Registered Office Address</span>
            <input
              type="text"
              value={form.registeredAddress}
              onChange={(e) => setForm({ ...form, registeredAddress: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Platform Commission Take-Rate (%)</span>
            <input
              type="number"
              min={0}
              max={35}
              step={0.5}
              value={form.platformCommissionPct}
              onChange={(e) =>
                setForm({ ...form, platformCommissionPct: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Default GST Rate on Platform Fee (%)</span>
            <input
              type="number"
              min={0}
              max={28}
              step={0.5}
              value={form.gstRatePct}
              onChange={(e) => setForm({ ...form, gstRatePct: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1">
            <div className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide">
              Live B2B Invoice Preview (₹1,000 Shift)
            </div>
            <div className="font-mono tabular-nums text-[11px] text-slate-700 space-y-0.5">
              <div>Worker Payout (0% fee): ₹{sampleShiftWage}</div>
              <div>
                Platform Fee ({form.platformCommissionPct}%): ₹{sampleCommission} + GST ({form.gstRatePct}%): ₹{sampleGst}
              </div>
              <div className="font-bold text-slate-900 pt-0.5 border-t border-emerald-200/80">
                Employer Total Invoice: ₹{sampleEmployerTotal}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Platform Settlement Bank & Escrow UPI */}
      <section className="border border-slate-200 rounded-xl p-5 space-y-4 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Landmark className="w-4 h-4 text-indigo-700" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900">
            2. Settlement Bank Account &amp; Escrow UPI Handle
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Bank Account Holder Name *</span>
            <input
              type="text"
              required
              value={form.bankAccountHolderName}
              onChange={(e) => setForm({ ...form, bankAccountHolderName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Bank Account Number (9–18 digits) *</span>
            <input
              type="text"
              required
              value={form.bankAccountNumber}
              onChange={(e) =>
                setForm({ ...form, bankAccountNumber: e.target.value.replace(/\D/g, '') })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <div className="space-y-1">
            <span className="font-semibold text-slate-700 block">IFSC Code *</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                required
                maxLength={11}
                value={form.bankIfsc}
                onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })}
                placeholder="HDFC0000240"
                className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono uppercase"
              />
              <button
                type="button"
                disabled={checkingIfsc}
                onClick={() => void handleIfscLookup()}
                className="inline-flex items-center gap-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg font-semibold text-slate-800 cursor-pointer shrink-0"
              >
                {checkingIfsc ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>Verify</span>
              </button>
            </div>
            {ifscMsg && (
              <p className="text-[11px] text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>{ifscMsg}</span>
              </p>
            )}
          </div>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Bank Name</span>
            <input
              type="text"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Branch Name &amp; City</span>
            <input
              type="text"
              value={form.bankBranch}
              onChange={(e) => setForm({ ...form, bankBranch: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Account Type</span>
            <select
              value={form.bankAccountType}
              onChange={(e) =>
                setForm({
                  ...form,
                  bankAccountType: e.target.value as PlatformBankGstConfig['bankAccountType'],
                })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="Escrow Nodal">Escrow Nodal</option>
              <option value="Current">Current Account</option>
              <option value="Savings">Savings Account</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Platform Escrow UPI ID</span>
            <input
              type="text"
              value={form.platformUpiId}
              onChange={(e) => setForm({ ...form, platformUpiId: e.target.value.toLowerCase() })}
              placeholder="dailyjobs.escrow@hdfcbank"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-semibold text-slate-700">Escrow / Virtual Account Banking Partner</span>
            <input
              type="text"
              value={form.escrowPartnerName}
              onChange={(e) => setForm({ ...form, escrowPartnerName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
        </div>
      </section>

      {/* Section 3: Support & Compliance Contacts */}
      <section className="border border-slate-200 rounded-xl p-5 space-y-4 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <PhoneCall className="w-4 h-4 text-slate-700" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900">
            3. Grievance Officer, Support &amp; Helpline Contacts
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Support / Grievance Email</span>
            <input
              type="email"
              value={form.supportEmail}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Support Phone / WhatsApp</span>
            <input
              type="text"
              value={form.supportPhone}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Emergency Helpline Number</span>
            <input
              type="text"
              value={form.emergencyHelpline}
              onChange={(e) => setForm({ ...form, emergencyHelpline: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
            />
          </label>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Every update is server-validated and logged in the Live Activity Feed.</span>
          </div>
          {!readOnly && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving…' : 'Update All Bank & GST Details'}</span>
            </button>
          )}
        </div>
      </section>
      </fieldset>
    </form>
  );
};
