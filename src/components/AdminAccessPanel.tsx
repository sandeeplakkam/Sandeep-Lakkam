import React, { useEffect, useState } from 'react';
import {
  Download,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  Phone,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { saveAdminAccessSnapshot } from '../lib/firestoreWorkspace.ts';
import type { AdminAccessConfig, AdminAccessRole, ViewerEntry } from '../types/kaamnear.ts';

interface AdminAccessPanelProps {
  config: AdminAccessConfig | undefined;
  viewerRole: AdminAccessRole;
  onSaved: (updated: AdminAccessConfig) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const MAX_CO_ADMINS = 2;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizePhoneClient(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

const DEFAULT_CONFIG: AdminAccessConfig = {
  primaryAdminEmail: 'sandeep.lakkam@gmail.com',
  coAdminEmails: [],
  viewerEntries: [],
  viewerEmails: [],
  maxViewers: 4,
  allowAnyUserAsViewer: false,
  coAdminCanEditBills: false,
  updatedAt: '',
  updatedBy: '',
};

export const AdminAccessPanel: React.FC<AdminAccessPanelProps> = ({
  config,
  viewerRole,
  onSaved,
  onNotify,
}) => {
  const isPrimaryAdmin = viewerRole === 'primary_admin';
  const [form, setForm] = useState<AdminAccessConfig>(config ?? DEFAULT_CONFIG);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [newCoAdminEmail, setNewCoAdminEmail] = useState('');
  const [newViewerPhone, setNewViewerPhone] = useState('');
  const [newViewerName, setNewViewerName] = useState('');
  const [newViewerEmail, setNewViewerEmail] = useState('');

  useEffect(() => {
    if (config) {
      setForm(config);
    }
  }, [config]);

  const handleAddCoAdmin = () => {
    if (!isPrimaryAdmin) return;
    setFormError(null);
    const email = newCoAdminEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      setFormError('Enter a valid email address for the Co-Admin / Owner.');
      return;
    }
    if (email === form.primaryAdminEmail.trim().toLowerCase()) {
      setFormError('This email is already the single Primary Admin.');
      return;
    }
    if (form.coAdminEmails.includes(email)) {
      setFormError('This email is already added as a Co-Admin / Owner.');
      return;
    }
    if (form.coAdminEmails.length >= MAX_CO_ADMINS) {
      setFormError(`Maximum ${MAX_CO_ADMINS} Co-Admins / Owners are allowed.`);
      return;
    }
    setForm((prev) => ({
      ...prev,
      coAdminEmails: [...prev.coAdminEmails, email],
    }));
    setNewCoAdminEmail('');
  };

  const handleRemoveCoAdmin = (email: string) => {
    if (!isPrimaryAdmin) return;
    setForm((prev) => ({
      ...prev,
      coAdminEmails: prev.coAdminEmails.filter((e) => e !== email),
    }));
  };

  const handleChangeMaxViewers = (nextLimit: 3 | 4) => {
    if (!isPrimaryAdmin) return;
    if (form.viewerEntries.length > nextLimit) {
      setFormError(
        `Remove ${form.viewerEntries.length - nextLimit} viewer(s) first before lowering the limit to ${nextLimit}.`
      );
      return;
    }
    setFormError(null);
    setForm((prev) => ({ ...prev, maxViewers: nextLimit }));
  };

  const handleAddViewer = () => {
    if (!isPrimaryAdmin) return;
    setFormError(null);
    if (form.viewerEntries.length >= form.maxViewers) {
      setFormError(
        `Viewer limit reached (${form.maxViewers}/${form.maxViewers}). Remove a viewer before adding another phone number.`
      );
      return;
    }
    const normalizedPhone = normalizePhoneClient(newViewerPhone);
    if (!normalizedPhone) {
      setFormError('Enter a valid 10-digit Indian mobile number (e.g. 9876543210).');
      return;
    }
    if (form.viewerEntries.some((v) => v.phone === normalizedPhone)) {
      setFormError(`Phone number ${normalizedPhone} is already registered as a Viewer.`);
      return;
    }
    const cleanEmail = newViewerEmail.trim().toLowerCase();
    if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Enter a valid optional email address for this Viewer or leave it blank.');
      return;
    }
    const entry: ViewerEntry = {
      phone: normalizedPhone,
      name: newViewerName.trim().slice(0, 80) || 'Viewer',
      ...(cleanEmail ? { email: cleanEmail } : {}),
    };
    setForm((prev) => ({
      ...prev,
      viewerEntries: [...prev.viewerEntries, entry],
      viewerEmails: [
        ...prev.viewerEntries,
        entry,
      ]
        .map((v) => v.email)
        .filter((e): e is string => Boolean(e)),
    }));
    setNewViewerPhone('');
    setNewViewerName('');
    setNewViewerEmail('');
  };

  const handleRemoveViewer = (phone: string) => {
    if (!isPrimaryAdmin) return;
    setForm((prev) => {
      const nextEntries = prev.viewerEntries.filter((v) => v.phone !== phone);
      return {
        ...prev,
        viewerEntries: nextEntries,
        viewerEmails: nextEntries
          .map((v) => v.email)
          .filter((e): e is string => Boolean(e)),
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPrimaryAdmin) return;
    setFormError(null);
    const primaryClean = form.primaryAdminEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(primaryClean)) {
      setFormError('Enter a valid Primary Admin email address.');
      return;
    }
    setSaving(true);
    try {
      const updated = await apiFetch<AdminAccessConfig>('/api/admin/access-config', {
        method: 'PATCH',
        body: {
          primaryAdminEmail: primaryClean,
          coAdminEmails: form.coAdminEmails,
          viewerEntries: form.viewerEntries,
          maxViewers: form.maxViewers,
          allowAnyUserAsViewer: form.allowAnyUserAsViewer,
          coAdminCanEditBills: form.coAdminCanEditBills,
        },
      });
      setForm(updated);
      void saveAdminAccessSnapshot({
        primaryAdminEmail: updated.primaryAdminEmail,
        coAdminEmails: updated.coAdminEmails,
        viewerPhones: updated.viewerEntries.map((v) => v.phone),
        maxViewers: updated.maxViewers,
        allowAnyUserAsViewer: updated.allowAnyUserAsViewer,
        coAdminCanEditBills: updated.coAdminCanEditBills,
      });
      await onSaved(updated);
      onNotify('Access control rules saved & backed up to cloud.', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to save access control configuration.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPolicy = () => {
    const rows: string[][] = [
      ['Role', 'Identifier', 'Name', 'Edit Data', 'Edit Bills & GST', 'Download Data'],
      ['Primary Admin (1 of 1)', form.primaryAdminEmail, 'Primary Admin', 'Yes', 'Yes', 'Yes'],
      ...form.coAdminEmails.map((email) => [
        'Co-Admin / Owner (max 2)',
        email,
        'Co-Admin / Owner',
        'Yes',
        form.coAdminCanEditBills ? 'Yes (Delegated)' : 'No (View Only)',
        'Yes',
      ]),
      ...form.viewerEntries.map((v) => [
        `Viewer (max ${form.maxViewers})`,
        v.email ? `${v.phone} / ${v.email}` : v.phone,
        v.name,
        'No',
        'No',
        'Yes',
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'daily-jobs-access-roles.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Downloaded access control roster CSV.', 'success');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Current Effective Access Role Banner */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 ${
          viewerRole === 'primary_admin'
            ? 'bg-emerald-50/70 border-emerald-200'
            : viewerRole === 'co_admin'
              ? 'bg-indigo-50/70 border-indigo-200'
              : 'bg-amber-50/70 border-amber-200'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            {viewerRole === 'primary_admin' ? (
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : viewerRole === 'co_admin' ? (
              <UserCheck className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            )}
            <span>
              {viewerRole === 'primary_admin'
                ? 'Your Role: Primary Admin (1 of 1) — Full Edit & Role Control'
                : viewerRole === 'co_admin'
                  ? `Your Role: Co-Admin / Owner — Edit Operational Data (${
                      form.coAdminCanEditBills ? 'Bills Editable' : 'View/Download Bills Only'
                    })`
                  : 'Your Role: Viewer — Read & Download Only'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {isPrimaryAdmin
              ? 'You can assign up to 2 Co-Admins/Owners and restrict Viewers to 3 or 4 verified phone numbers.'
              : 'Only the single Primary Admin can modify role seats, bills configuration, or Viewer phone numbers. You can view and download records.'}
          </p>
          {form.updatedAt && (
            <p className="text-[11px] font-mono text-slate-500">
              Last updated: {new Date(form.updatedAt).toLocaleString('en-IN')} by {form.updatedBy || 'Primary Admin'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPolicy}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download Roles</span>
          </button>
          {isPrimaryAdmin && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving…' : 'Save Access Rules'}</span>
            </button>
          )}
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {/* Seat Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white">
        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500">Primary Admin (Bills &amp; Config)</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-slate-900">1 / 1</div>
          <div className="text-[11px] text-slate-600 truncate">{form.primaryAdminEmail}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500">Co-Admins / Owners (Edit Data)</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-indigo-700">
            {form.coAdminEmails.length} / {MAX_CO_ADMINS}
          </div>
          <div className="text-[11px] text-slate-600">
            {form.coAdminCanEditBills ? 'Bills editing delegated' : 'Bills view & download only'}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500">Viewers (Phone-Restricted)</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-amber-700">
            {form.viewerEntries.length} / {form.maxViewers}
          </div>
          <div className="text-[11px] text-slate-600">
            {form.allowAnyUserAsViewer ? 'Open to any signed-in user' : 'Locked to listed phone numbers'}
          </div>
        </div>
      </div>

      {/* 1. Primary Admin (Strictly 1) */}
      <section className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">1. Primary Admin (Strictly 1 Seat)</h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">Full Edit Rights</span>
        </div>

        <p className="text-xs text-slate-600">
          The single Primary Admin can edit Bank &amp; GST settings, invoices/bills, escrow payouts, Tally pushes, operational records, and all user role permissions.
        </p>

        <div className="max-w-md space-y-1 text-xs">
          <label className="font-semibold text-slate-700 block">Primary Admin Email *</label>
          <input
            type="email"
            required
            disabled={!isPrimaryAdmin}
            value={form.primaryAdminEmail}
            onChange={(e) => setForm({ ...form, primaryAdminEmail: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono disabled:bg-slate-50 disabled:text-slate-600"
          />
          {isPrimaryAdmin && (
            <p className="text-[11px] text-slate-500">
              Be careful before transferring this email—you will lose Primary Admin control after saving.
            </p>
          )}
        </div>
      </section>

      {/* 2. Co-Admins / Owners (Max 2) */}
      <section className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">2. Co-Admins / Owners (Max {MAX_CO_ADMINS} Seats)</h3>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-600">
            {form.coAdminEmails.length} / {MAX_CO_ADMINS} used
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Only Primary Admin and these up to {MAX_CO_ADMINS} Co-Admins/Owners can edit operational data (jobs, workers, eKYC, shops, delivery documents).
        </p>

        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs cursor-pointer">
          <input
            type="checkbox"
            disabled={!isPrimaryAdmin}
            checked={form.coAdminCanEditBills}
            onChange={(e) => setForm({ ...form, coAdminCanEditBills: e.target.checked })}
            className="mt-0.5 accent-slate-900"
          />
          <span>
            <span className="font-semibold text-slate-900 block">
              Allow Co-Admins / Owners to edit bills, Bank &amp; GST, escrow settlements, and Tally pushes
            </span>
            <span className="text-slate-600">
              Keep OFF to reserve all billing &amp; Bank/GST edits strictly for the single Primary Admin.
            </span>
          </span>
        </label>

        {form.coAdminEmails.length > 0 ? (
          <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
            {form.coAdminEmails.map((email) => (
              <div key={email} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-mono font-medium text-slate-900 truncate">{email}</div>
                  <div className="text-[11px] text-slate-500">
                    Can edit data · {form.coAdminCanEditBills ? 'Can edit bills' : 'View/download bills only'}
                  </div>
                </div>
                {isPrimaryAdmin && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCoAdmin(email)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3.5 rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
            No Co-Admins / Owners added yet. Up to {MAX_CO_ADMINS} seats available.
          </div>
        )}

        {isPrimaryAdmin && (
          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <input
              type="email"
              value={newCoAdminEmail}
              disabled={form.coAdminEmails.length >= MAX_CO_ADMINS}
              onChange={(e) => setNewCoAdminEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCoAdmin();
                }
              }}
              placeholder={
                form.coAdminEmails.length >= MAX_CO_ADMINS
                  ? 'All 2 Co-Admin / Owner seats filled'
                  : 'owner@company.com'
              }
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono disabled:bg-slate-50"
            />
            <button
              type="button"
              disabled={form.coAdminEmails.length >= MAX_CO_ADMINS}
              onClick={handleAddCoAdmin}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Co-Admin / Owner</span>
            </button>
          </div>
        )}
      </section>

      {/* 3. Phone-Number Restricted Viewers (Max 3 or 4) */}
      <section className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-amber-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">
              3. Authorized Viewers (Restricted to {form.maxViewers} Phone Numbers)
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Viewer Limit:</span>
            <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
              {([3, 4] as const).map((limit) => (
                <button
                  key={limit}
                  type="button"
                  disabled={!isPrimaryAdmin}
                  onClick={() => handleChangeMaxViewers(limit)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md cursor-pointer disabled:cursor-default ${
                    form.maxViewers === limit
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Max {limit}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600">
          Viewers can inspect reports, records, bills, and download CSV/files, but are strictly blocked from editing, deleting, approving, or pushing any changes.
        </p>

        {form.viewerEntries.length > 0 ? (
          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                  <th className="py-2.5 px-3 font-medium">Mobile Number</th>
                  <th className="py-2.5 px-3 font-medium">Name</th>
                  <th className="py-2.5 px-3 font-medium">Optional Email</th>
                  <th className="py-2.5 px-3 font-medium">Permissions</th>
                  {isPrimaryAdmin && <th className="py-2.5 px-3 font-medium text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {form.viewerEntries.map((viewer) => (
                  <tr key={viewer.phone} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {viewer.phone}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">{viewer.name}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{viewer.email || '—'}</td>
                    <td className="py-2.5 px-3 text-amber-800 whitespace-nowrap">
                      View &amp; Download Only
                    </td>
                    {isPrimaryAdmin && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleRemoveViewer(viewer.phone)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-3.5 rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
            No Viewer phone numbers registered yet. Add up to {form.maxViewers} mobile numbers for read &amp; download access.
          </div>
        )}

        {isPrimaryAdmin && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs pt-1">
            <input
              type="tel"
              value={newViewerPhone}
              disabled={form.viewerEntries.length >= form.maxViewers}
              onChange={(e) => setNewViewerPhone(e.target.value)}
              placeholder="+91 9876543210 *"
              className="md:col-span-4 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono disabled:bg-slate-50"
            />
            <input
              type="text"
              value={newViewerName}
              disabled={form.viewerEntries.length >= form.maxViewers}
              onChange={(e) => setNewViewerName(e.target.value)}
              placeholder="Viewer Name (e.g. Accountant)"
              className="md:col-span-3 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 disabled:bg-slate-50"
            />
            <input
              type="email"
              value={newViewerEmail}
              disabled={form.viewerEntries.length >= form.maxViewers}
              onChange={(e) => setNewViewerEmail(e.target.value)}
              placeholder="Optional Email"
              className="md:col-span-3 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono disabled:bg-slate-50"
            />
            <button
              type="button"
              disabled={form.viewerEntries.length >= form.maxViewers}
              onClick={handleAddViewer}
              className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Viewer</span>
            </button>
          </div>
        )}

        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs cursor-pointer">
          <input
            type="checkbox"
            disabled={!isPrimaryAdmin}
            checked={form.allowAnyUserAsViewer}
            onChange={(e) => setForm({ ...form, allowAnyUserAsViewer: e.target.checked })}
            className="mt-0.5 accent-slate-900"
          />
          <span>
            <span className="font-semibold text-slate-900 block">
              Allow any signed-in user to open the console in Read &amp; Download Viewer mode
            </span>
            <span className="text-slate-600">
              Keep OFF to strictly restrict Viewer access to only the {form.maxViewers} phone numbers listed above.
            </span>
          </span>
        </label>

        {!isPrimaryAdmin && (
          <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Read-only view. Sign in as the Primary Admin ({form.primaryAdminEmail}) to change these rules.</span>
          </div>
        )}

        {isPrimaryAdmin && (
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              Changes apply immediately on the server after saving.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving…' : 'Save Access Configuration'}</span>
            </button>
          </div>
        )}
      </section>
    </form>
  );
};
