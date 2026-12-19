import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Loader2,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { getAvailableGodowns, saveCustomGodown } from '../lib/godowns.ts';
import type {
  DeliveryDocumentRecord,
  DeliveryDocumentType,
  WorkspaceBootstrap,
} from '../types/kaamnear.ts';

interface DeliveryDocumentsPanelProps {
  mode: 'worker' | 'employer';
  workspace: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
  defaultShiftId?: number | null;
  defaultAssignmentId?: number | null;
  defaultPartyName?: string;
  defaultLocation?: string;
  onNotify?: (msg: { type: 'success' | 'error'; text: string }) => void;
}

const DOC_TYPE_META: Record<
  DeliveryDocumentType,
  {
    label: string;
    shortLabel: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  transit_dc: {
    label: 'Transit DC (Delivery Challan)',
    shortLabel: 'Transit DC',
    description: 'Dispatch challan, LR number, vehicle number, and item description.',
    icon: Truck,
  },
  received_copy: {
    label: 'Received Copy (Signed POD)',
    shortLabel: 'Received Copy',
    description: 'Stamped & signed acknowledgement copy received from the buyer/store.',
    icon: ClipboardCheck,
  },
  weighment_slip: {
    label: 'Weighment Slip (Dharam Kanta)',
    shortLabel: 'Weighment Slip',
    description: 'Bridge receipt with gross, tare, and net delivered weight in kg.',
    icon: Scale,
  },
};

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DeliveryDocumentsPanel: React.FC<DeliveryDocumentsPanelProps> = ({
  mode,
  workspace,
  onRefresh,
  defaultShiftId = null,
  defaultAssignmentId = null,
  defaultPartyName = '',
  defaultLocation = '',
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const documents = workspace.deliveryDocuments ?? [];

  const [filterType, setFilterType] = useState<'all' | DeliveryDocumentType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(mode === 'worker' && documents.length === 0);

  // Upload form state
  const [docType, setDocType] = useState<DeliveryDocumentType>('transit_dc');
  const [docNumber, setDocNumber] = useState('');
  const [partyName, setPartyName] = useState(defaultPartyName);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [lrNumber, setLrNumber] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [godownOptions, setGodownOptions] = useState<string[]>(() =>
    getAvailableGodowns(workspace.worksites)
  );
  const [godownName, setGodownName] = useState<string>(
    () => getAvailableGodowns(workspace.worksites)[0] || 'Main Location'
  );
  const [newGodownInput, setNewGodownInput] = useState('');
  const [showAddGodown, setShowAddGodown] = useState(false);
  const [billingRef, setBillingRef] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState(defaultLocation);
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [grossWeightKg, setGrossWeightKg] = useState('');
  const [tareWeightKg, setTareWeightKg] = useState('');
  const [netWeightKg, setNetWeightKg] = useState('');
  const [weighbridgeName, setWeighbridgeName] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [remarks, setRemarks] = useState('');
  const [selectedShiftId, setSelectedShiftId] = useState<string>(
    defaultShiftId ? String(defaultShiftId) : ''
  );

  const [fileMeta, setFileMeta] = useState<{
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    dataUrl: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [localBanner, setLocalBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [previewDoc, setPreviewDoc] = useState<DeliveryDocumentRecord | null>(null);

  const notify = (msg: { type: 'success' | 'error'; text: string }) => {
    setLocalBanner(msg);
    onNotify?.(msg);
  };

  const counts = useMemo(() => {
    return {
      all: documents.length,
      transit_dc: documents.filter((d) => d.docType === 'transit_dc').length,
      received_copy: documents.filter((d) => d.docType === 'received_copy').length,
      weighment_slip: documents.filter((d) => d.docType === 'weighment_slip').length,
      verified: documents.filter((d) => d.status === 'verified').length,
    };
  }, [documents]);

  const totalNetWeightKg = useMemo(
    () =>
      documents.reduce(
        (sum, d) => (typeof d.netWeightKg === 'number' ? sum + d.netWeightKg : sum),
        0
      ),
    [documents]
  );

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (filterType !== 'all' && d.docType !== filterType) return false;
      if (!q) return true;
      return `${d.docNumber} ${d.partyName} ${d.godownName || ''} ${d.billingRef || ''} ${d.vehicleNumber} ${d.lrNumber} ${d.productDescription} ${d.receiverName} ${d.weighbridgeName} ${d.uploadedByName}`
        .toLowerCase()
        .includes(q);
    });
  }, [documents, filterType, searchQuery]);

  const computedNetDisplay = useMemo(() => {
    const g = Number(grossWeightKg);
    const t = Number(tareWeightKg);
    if (grossWeightKg !== '' && tareWeightKg !== '' && Number.isFinite(g) && Number.isFinite(t) && g >= t) {
      return (g - t).toFixed(2);
    }
    return netWeightKg;
  }, [grossWeightKg, tareWeightKg, netWeightKg]);

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    const isAllowed = file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!isAllowed) {
      notify({
        type: 'error',
        text: 'Please upload a clear photo (JPG, PNG, WebP) or PDF document.',
      });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify({
        type: 'error',
        text: 'File size must be under 8 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:')) {
        notify({ type: 'error', text: 'Could not read the selected file.' });
        return;
      }
      setFileMeta({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSizeBytes: file.size,
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExtractWithAi = async () => {
    if (!fileMeta) {
      notify({ type: 'error', text: 'Attach a photo or PDF first to run AI OCR.' });
      return;
    }
    setExtracting(true);
    try {
      const extracted = await apiFetch<{
        docNumber?: string;
        partyName?: string;
        vehicleNumber?: string;
        lrNumber?: string;
        godownName?: string;
        deliveryDate?: string;
        grossWeightKg?: number | null;
        tareWeightKg?: number | null;
        netWeightKg?: number | null;
        weighbridgeName?: string;
        receiverName?: string;
        productDescription?: string;
        confidenceNote?: string;
      }>('/api/ai/extract-document', {
        method: 'POST',
        body: {
          docKind: docType,
          dataUrl: fileMeta.dataUrl,
          mimeType: fileMeta.mimeType,
        },
      });

      if (extracted.docNumber) setDocNumber(extracted.docNumber);
      if (extracted.partyName) setPartyName(extracted.partyName);
      if (extracted.vehicleNumber) setVehicleNumber(extracted.vehicleNumber);
      if (extracted.lrNumber) setLrNumber(extracted.lrNumber);
      if (extracted.deliveryDate) setDeliveryDate(extracted.deliveryDate);
      if (extracted.grossWeightKg != null) setGrossWeightKg(String(extracted.grossWeightKg));
      if (extracted.tareWeightKg != null) setTareWeightKg(String(extracted.tareWeightKg));
      if (extracted.netWeightKg != null) setNetWeightKg(String(extracted.netWeightKg));
      if (extracted.weighbridgeName) setWeighbridgeName(extracted.weighbridgeName);
      if (extracted.receiverName) setReceiverName(extracted.receiverName);
      if (extracted.productDescription) setProductDescription(extracted.productDescription);
      if (extracted.godownName) {
        const match = godownOptions.find((g) =>
          g.toLowerCase().includes(extracted.godownName!.toLowerCase())
        );
        if (match) setGodownName(match);
      }
      notify({
        type: 'success',
        text: extracted.confidenceNote || 'AI OCR auto-filled document fields — please verify before saving.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not extract fields from the image.';
      notify({ type: 'error', text: msg });
    } finally {
      setExtracting(false);
    }
  };

  const resetForm = () => {
    setDocNumber('');
    setLrNumber('');
    setVehicleNumber('');
    setProductDescription('');
    setBillingRef('');
    setGrossWeightKg('');
    setTareWeightKg('');
    setNetWeightKg('');
    setWeighbridgeName('');
    setReceiverName('');
    setReceiverPhone('');
    setRemarks('');
    setFileMeta(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docNumber.trim()) {
      notify({ type: 'error', text: 'Enter the DC, POD, or Weighment Slip number.' });
      return;
    }
    if (!fileMeta) {
      notify({
        type: 'error',
        text: 'Attach a clear photo or PDF scan of the document before uploading.',
      });
      return;
    }

    const matchedShift = selectedShiftId
      ? workspace.shifts.find((s) => s.id === Number(selectedShiftId))
      : undefined;

    setSubmitting(true);
    try {
      await apiFetch<DeliveryDocumentRecord>('/api/delivery-documents', {
        method: 'POST',
        body: {
          shiftId: matchedShift?.id ?? defaultShiftId ?? null,
          assignmentId: defaultAssignmentId ?? null,
          uploadedByName:
            workspace.myWorkerProfile?.fullName || workspace.user.displayName || 'Team Member',
          uploadedByRole: mode,
          employerUid:
            mode === 'employer' ? workspace.user.uid : matchedShift?.employerUid ?? null,
          docType,
          docNumber: docNumber.trim(),
          partyName: partyName.trim() || matchedShift?.worksite.businessName || '',
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          lrNumber: lrNumber.trim(),
          productDescription: productDescription.trim(),
          godownName: godownName || 'Main Location',
          billingRef: billingRef.trim(),
          deliveryLocation: deliveryLocation.trim() || matchedShift?.worksite.address || '',
          deliveryDate,
          grossWeightKg: grossWeightKg === '' ? null : Number(grossWeightKg),
          tareWeightKg: tareWeightKg === '' ? null : Number(tareWeightKg),
          netWeightKg:
            computedNetDisplay === '' || computedNetDisplay == null
              ? null
              : Number(computedNetDisplay),
          weighbridgeName: weighbridgeName.trim(),
          receiverName: receiverName.trim(),
          receiverPhone: receiverPhone.trim(),
          remarks: remarks.trim(),
          fileName: fileMeta.fileName,
          mimeType: fileMeta.mimeType,
          fileSizeBytes: fileMeta.fileSizeBytes,
          dataUrl: fileMeta.dataUrl,
        },
      });
      resetForm();
      setShowForm(false);
      await onRefresh();
      notify({
        type: 'success',
        text: `${DOC_TYPE_META[docType].shortLabel} #${docNumber.trim()} uploaded successfully and linked for delivery audit & Tally export.`,
      });
    } catch (err: any) {
      notify({ type: 'error', text: err?.message || 'Upload failed. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: number, status: 'verified' | 'flagged') => {
    setBusyId(id);
    try {
      await apiFetch(`/api/delivery-documents/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await onRefresh();
      notify({
        type: 'success',
        text: `Document #${id} marked as ${status === 'verified' ? 'Verified' : 'Flagged for review'}.`,
      });
    } catch (err: any) {
      notify({ type: 'error', text: err?.message || 'Could not update document status.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    try {
      await apiFetch(`/api/delivery-documents/${id}`, { method: 'DELETE' });
      await onRefresh();
      notify({ type: 'success', text: 'Delivery document removed.' });
    } catch (err: any) {
      notify({ type: 'error', text: err?.message || 'Could not delete document.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Post-Delivery Documents — Transit DCs, Received Copies &amp; Weighment Slips
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Upload photos or PDF scans right after unloading. Verified documents flow directly into your Delivery Note vouchers for Tally sync.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl transition-colors cursor-pointer min-h-[42px] shrink-0"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{showForm ? 'Close Upload Form' : 'Upload DC / POD / Weighment'}</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Transit DCs</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
              {counts.transit_dc}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Received Copies (POD)</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
              {counts.received_copy}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Weighment Slips</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
              {counts.weighment_slip}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Total Net Weight Logged</div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-700">
              {totalNetWeightKg > 0 ? `${totalNetWeightKg.toLocaleString('en-IN')} kg` : '0 kg'}
            </div>
          </div>
        </div>
      </div>

      {localBanner && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            localBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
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

      {/* Upload Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              Upload Post-Delivery Proof Document
            </h3>
            <p className="text-xs text-slate-500">
              Choose the document type below, enter key details, and snap a photo or attach a PDF (max 8 MB).
            </p>
          </div>

          {/* Document Type Selector */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {(['transit_dc', 'received_copy', 'weighment_slip'] as DeliveryDocumentType[]).map(
              (type) => {
                const meta = DOC_TYPE_META[type];
                const Icon = meta.icon;
                const active = docType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDocType(type)}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                      active
                        ? 'bg-emerald-50/80 border-[#0F7B58] text-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <Icon
                        className={`w-4 h-4 ${active ? 'text-[#0F7B58]' : 'text-slate-500'}`}
                        aria-hidden="true"
                      />
                      <span>{meta.shortLabel}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">{meta.description}</p>
                  </button>
                );
              }
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">
                {docType === 'transit_dc'
                  ? 'Transit DC / Challan No. *'
                  : docType === 'received_copy'
                    ? 'Received Copy / POD No. *'
                    : 'Weighment Slip No. *'}
              </span>
              <input
                type="text"
                required
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder={
                  docType === 'weighment_slip' ? 'e.g. WB-2026-4412' : 'e.g. DC-2026-0891'
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Party / Buyer / Store Name</span>
              <input
                type="text"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="e.g. Sri Sai Logistics / Retail Hub"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Delivery Date</span>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Vehicle Number</span>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                placeholder="e.g. TS09UB4521"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">LR / E-Way Bill / Dispatch Ref</span>
              <input
                type="text"
                value={lrNumber}
                onChange={(e) => setLrNumber(e.target.value)}
                placeholder="e.g. LR-99812 / EWB-..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Linked Shift (Optional)</span>
              <select
                value={selectedShiftId}
                onChange={(e) => setSelectedShiftId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                <option value="">General / Unlinked Delivery</option>
                {workspace.shifts.slice(0, 20).map((s) => (
                  <option key={s.id} value={s.id}>
                    #{s.id} · {s.title} ({s.shiftDate})
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-700">Godown / Dispatch Warehouse *</span>
                <button
                  type="button"
                  onClick={() => setShowAddGodown((v) => !v)}
                  className="text-[11px] font-semibold text-[#0F7B58] hover:underline cursor-pointer"
                >
                  {showAddGodown ? 'Cancel' : '+ Add Godown'}
                </button>
              </div>
              {showAddGodown ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newGodownInput}
                    onChange={(e) => setNewGodownInput(e.target.value)}
                    placeholder="e.g. Vizag Port Godown"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newGodownInput.trim();
                      if (!clean) return;
                      saveCustomGodown(clean);
                      const updated = getAvailableGodowns(workspace.worksites);
                      setGodownOptions(updated);
                      setGodownName(clean);
                      setNewGodownInput('');
                      setShowAddGodown(false);
                    }}
                    className="px-3 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={godownName}
                  onChange={(e) => setGodownName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  {godownOptions.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Billing / Tax Invoice Ref (Optional)</span>
              <input
                type="text"
                value={billingRef}
                onChange={(e) => setBillingRef(e.target.value)}
                placeholder="e.g. INV-2026-0412"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
          </div>

          {/* Weighment fields (highlighted for weighment_slip, available on all) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-100">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Gross Weight (kg)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={grossWeightKg}
                onChange={(e) => setGrossWeightKg(e.target.value)}
                placeholder="e.g. 14250"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Tare Weight (kg)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={tareWeightKg}
                onChange={(e) => setTareWeightKg(e.target.value)}
                placeholder="e.g. 4200"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Net Weight (kg)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={computedNetDisplay}
                onChange={(e) => setNetWeightKg(e.target.value)}
                placeholder="Auto from Gross − Tare"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Weighbridge / Kanta Name</span>
              <input
                type="text"
                value={weighbridgeName}
                onChange={(e) => setWeighbridgeName(e.target.value)}
                placeholder="e.g. Highway Electronic Kanta"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Product / Material Delivered</span>
              <input
                type="text"
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                placeholder="e.g. Cement bags / Packaged cartons"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Receiver Name (for POD)</span>
              <input
                type="text"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="Name on stamp/signature"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Receiver Phone / Delivery Area</span>
              <input
                type="text"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="+91 98XXX XXXXX"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">Remarks / Shortage / Unloading Notes</span>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Unloaded intact, zero shortage, signed copy stamped by store manager."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </label>

          {/* File Attachment */}
          <div className="border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <div className="font-bold text-slate-900">
                {fileMeta
                  ? `Attached: ${fileMeta.fileName} (${formatFileSize(fileMeta.fileSizeBytes)})`
                  : `Capture or Upload ${DOC_TYPE_META[docType].shortLabel} *`}
              </div>
              <div className="text-slate-500">
                Supports JPG, PNG, WebP camera photos or PDF scans up to 8 MB.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer min-h-[38px]"
              >
                <Camera className="w-4 h-4 text-[#0F7B58]" aria-hidden="true" />
                <span>{fileMeta ? 'Change File' : 'Snap Photo / Choose PDF'}</span>
              </button>
              {fileMeta && (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => void handleExtractWithAi()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-60 rounded-lg cursor-pointer min-h-[38px]"
                >
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{extracting ? 'Reading…' : 'Auto-Read Photo (AI)'}</span>
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] disabled:opacity-60 rounded-lg cursor-pointer min-h-[38px]"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Uploading…' : `Save ${DOC_TYPE_META[docType].shortLabel}`}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: `All (${counts.all})` },
            { id: 'transit_dc' as const, label: `Transit DCs (${counts.transit_dc})` },
            { id: 'received_copy' as const, label: `Received Copies (${counts.received_copy})` },
            { id: 'weighment_slip' as const, label: `Weighment Slips (${counts.weighment_slip})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[34px] ${
                filterType === tab.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search DC no., vehicle, party, receiver…"
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredDocs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              No delivery documents uploaded yet
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              After completing delivery, upload the Transit DC, signed Received Copy (POD), and Dharam Kanta Weighment Slip here. All records sync cleanly with your Tally Delivery Notes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Type &amp; Number</th>
                  <th className="py-3 px-4">Party / Vehicle</th>
                  <th className="py-3 px-4 text-right">Weight (kg)</th>
                  <th className="py-3 px-4">Status &amp; Uploader</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocs.map((doc) => {
                  const meta = DOC_TYPE_META[doc.docType];
                  const canManage =
                    mode === 'employer' || doc.uploadedByUid === workspace.user.uid;
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {meta.shortLabel} ·{' '}
                          <span className="font-mono tabular-nums">{doc.docNumber}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {doc.deliveryDate}
                          {doc.lrNumber ? ` · LR ${doc.lrNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {doc.partyName || 'Delivery Party'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {doc.godownName || 'Main Location'}
                          {doc.billingRef ? ` · Bill ${doc.billingRef}` : ''}
                          {doc.vehicleNumber ? ` · ${doc.vehicleNumber}` : ''}
                          {doc.receiverName ? ` · Recd: ${doc.receiverName}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {doc.netWeightKg != null ? (
                          <div>
                            <div className="font-bold text-slate-900">
                              {doc.netWeightKg.toLocaleString('en-IN')} kg
                            </div>
                            {doc.grossWeightKg != null && (
                              <div className="text-[10px] text-slate-500">
                                G {doc.grossWeightKg} / T {doc.tareWeightKg ?? 0}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold capitalize flex items-center gap-1">
                          {doc.status === 'verified' ? (
                            <>
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-600"
                                aria-hidden="true"
                              />
                              <span className="text-emerald-700">Verified</span>
                            </>
                          ) : doc.status === 'flagged' ? (
                            <>
                              <AlertTriangle
                                className="w-3.5 h-3.5 text-amber-600"
                                aria-hidden="true"
                              />
                              <span className="text-amber-700">Flagged</span>
                            </>
                          ) : (
                            <span className="text-slate-700">Pending Verification</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {doc.uploadedByName} · {doc.uploadedByRole}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer min-h-[34px]"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          <a
                            href={doc.dataUrl}
                            download={doc.fileName}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg min-h-[34px]"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                          {mode === 'employer' && doc.status !== 'verified' && (
                            <button
                              type="button"
                              disabled={busyId === doc.id}
                              onClick={() => void handleStatusChange(doc.id, 'verified')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-lg cursor-pointer min-h-[34px]"
                            >
                              Verify
                            </button>
                          )}
                          {mode === 'employer' && doc.status !== 'flagged' && (
                            <button
                              type="button"
                              disabled={busyId === doc.id}
                              onClick={() => void handleStatusChange(doc.id, 'flagged')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg cursor-pointer min-h-[34px]"
                            >
                              Flag
                            </button>
                          )}
                          {canManage && (
                            <button
                              type="button"
                              disabled={busyId === doc.id}
                              onClick={() => void handleDelete(doc.id)}
                              aria-label="Delete document"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview Lightbox */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.docNumber}`}
          className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {DOC_TYPE_META[previewDoc.docType].label} · #{previewDoc.docNumber}
                </div>
                <div className="text-xs text-slate-500">
                  {previewDoc.partyName || 'Delivery Party'} · {previewDoc.godownName || 'Main Location'} · {previewDoc.deliveryDate}
                  {previewDoc.billingRef ? ` · Bill ${previewDoc.billingRef}` : ''}
                  {previewDoc.vehicleNumber ? ` · ${previewDoc.vehicleNumber}` : ''}
                  {previewDoc.netWeightKg != null ? ` · Net ${previewDoc.netWeightKg} kg` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.dataUrl}
                  download={previewDoc.fileName}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Close preview"
                  className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto flex-1 bg-slate-50 flex flex-col items-center justify-center gap-3">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewDoc.dataUrl}
                  title={previewDoc.fileName}
                  className="w-full h-[65vh] rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.fileName}
                  className="max-h-[65vh] w-auto rounded-lg border border-slate-200 bg-white object-contain"
                />
              )}
              {previewDoc.remarks && (
                <div className="w-full text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3.5 py-2">
                  <span className="font-semibold text-slate-500">Remarks: </span>
                  {previewDoc.remarks}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
