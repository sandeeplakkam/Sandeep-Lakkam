import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  RefreshCw,
  Save,
  Send,
  Settings2,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import {
  buildTallyDayBookCsv,
  buildTallyMastersXml,
  buildTallyVoucherPreview,
  buildTallyVouchersXml,
  DEFAULT_TALLY_CONFIG,
} from '../lib/tallyBridge.ts';
import { getAvailableGodowns, saveCustomGodown } from '../lib/godowns.ts';
import type {
  DeliveryDocumentRecord,
  PlatformBankGstConfig,
  TallyBridgeConfig,
  WorkspaceBootstrap,
} from '../types/kaamnear.ts';

interface TallyBridgePanelProps {
  workspace: WorkspaceBootstrap;
  deliveryDocuments?: DeliveryDocumentRecord[];
  platformSettings?: PlatformBankGstConfig;
  onNotify?: (msg: { type: 'success' | 'error'; text: string }) => void;
}

const STORAGE_KEY = 'dailyjobs_tally_bridge_config_v1';

function loadSavedTallyConfig(platformSettings?: PlatformBankGstConfig): TallyBridgeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TallyBridgeConfig>;
      return {
        ...DEFAULT_TALLY_CONFIG,
        companyName: platformSettings?.companyLegalName || DEFAULT_TALLY_CONFIG.companyName,
        ...parsed,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    ...DEFAULT_TALLY_CONFIG,
    companyName: platformSettings?.companyLegalName || DEFAULT_TALLY_CONFIG.companyName,
  };
}

function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const TallyBridgePanel: React.FC<TallyBridgePanelProps> = ({
  workspace,
  deliveryDocuments,
  platformSettings,
  onNotify,
}) => {
  const effectiveSettings = platformSettings ?? workspace.platformSettings;
  const effectiveDocs = deliveryDocuments ?? workspace.deliveryDocuments ?? [];

  const [config, setConfig] = useState<TallyBridgeConfig>(() =>
    loadSavedTallyConfig(effectiveSettings)
  );
  const [godownOptions, setGodownOptions] = useState<string[]>(() =>
    getAvailableGodowns(workspace.worksites)
  );
  const [showAddGodown, setShowAddGodown] = useState(false);
  const [newGodownInput, setNewGodownInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [syncingType, setSyncingType] = useState<'masters' | 'vouchers' | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [voucherFilter, setVoucherFilter] = useState<'all' | 'Payment' | 'Journal' | 'Delivery Note'>(
    'all'
  );

  const vouchers = useMemo(
    () => buildTallyVoucherPreview(workspace, config, effectiveDocs, effectiveSettings),
    [workspace, config, effectiveDocs, effectiveSettings]
  );

  const visibleVouchers = useMemo(() => {
    if (voucherFilter === 'all') return vouchers;
    return vouchers.filter((v) => v.voucherType === voucherFilter);
  }, [vouchers, voucherFilter]);

  const totalAmountInr = useMemo(
    () => vouchers.reduce((sum, v) => sum + v.amountInr, 0),
    [vouchers]
  );

  const deliveryNotesCount = useMemo(
    () => vouchers.filter((v) => v.voucherType === 'Delivery Note').length,
    [vouchers]
  );

  const notify = (msg: { type: 'success' | 'error'; text: string }) => {
    setStatusBanner(msg);
    onNotify?.(msg);
  };

  const handleSaveConfig = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      notify({
        type: 'success',
        text: 'TallyPrime ledger mapping and server settings saved locally.',
      });
      setShowSettings(false);
    } catch {
      notify({ type: 'error', text: 'Could not save Tally settings in this browser.' });
    }
  };

  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleDownloadVouchersXml = () => {
    const xml = buildTallyVouchersXml(vouchers, config);
    downloadTextFile(
      xml,
      `DailyJobs-Tally-Vouchers-${dateStamp}.xml`,
      'application/xml;charset=utf-8'
    );
    notify({
      type: 'success',
      text: `Downloaded ${vouchers.length} vouchers XML. In TallyPrime press Alt+O → Import → Transactions and select this file.`,
    });
  };

  const handleDownloadMastersXml = () => {
    const xml = buildTallyMastersXml(config, effectiveSettings);
    downloadTextFile(
      xml,
      `DailyJobs-Tally-Masters-${dateStamp}.xml`,
      'application/xml;charset=utf-8'
    );
    notify({
      type: 'success',
      text: 'Downloaded Ledger Masters XML. Import Masters first in TallyPrime (Alt+O → Import → Masters).',
    });
  };

  const handleDownloadCsv = () => {
    const csv = buildTallyDayBookCsv(vouchers);
    downloadTextFile(
      csv,
      `DailyJobs-Tally-DayBook-${dateStamp}.csv`,
      'text/csv;charset=utf-8'
    );
    notify({
      type: 'success',
      text: 'Downloaded DayBook CSV for Tally Excel import or CA audit.',
    });
  };

  const handlePushToTally = async (payloadType: 'masters' | 'vouchers') => {
    setSyncingType(payloadType);
    try {
      const xmlPayload =
        payloadType === 'masters'
          ? buildTallyMastersXml(config, effectiveSettings)
          : buildTallyVouchersXml(vouchers, config);

      const res = await apiFetch<{
        ok: boolean;
        created?: number;
        altered?: number;
        errors?: number;
        lineError?: string | null;
      }>('/api/tally/push', {
        method: 'POST',
        body: {
          serverUrl: config.serverUrl,
          payloadType,
          xmlPayload,
        },
      });

      const summary = `Synced ${payloadType} (Created: ${res.created ?? 0}, Altered: ${res.altered ?? 0}, Errors: ${res.errors ?? 0})`;
      const nextCfg: TallyBridgeConfig = {
        ...config,
        lastSyncedAt: new Date().toISOString(),
        lastSyncSummary: summary,
      };
      setConfig(nextCfg);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCfg));
      } catch {
        // Non-blocking storage update
      }

      if (res.ok) {
        notify({ type: 'success', text: `TallyPrime sync succeeded — ${summary}.` });
      } else {
        notify({
          type: 'error',
          text: res.lineError
            ? `Tally reported: ${res.lineError}`
            : `Tally returned errors (${summary}).`,
        });
      }
    } catch (err: any) {
      notify({
        type: 'error',
        text:
          err?.message ||
          'Could not reach Tally HTTP server directly. Use Download XML below to import directly into TallyPrime.',
      });
    } finally {
      setSyncingType(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              TallyPrime &amp; Tally.ERP 9 Bridge
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Sync daily wage payouts, petrol advances, GST fees, and uploaded Delivery Notes (Transit DCs, Received Copies &amp; Weighment Slips) straight into TallyPrime via official XML.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer min-h-[38px]"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showSettings ? 'Hide Ledger Mapping' : 'Ledger Mapping'}</span>
            </button>
            <button
              type="button"
              disabled={syncingType !== null}
              onClick={() => void handlePushToTally('vouchers')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1E2A4A] hover:bg-[#16203A] disabled:opacity-60 rounded-lg cursor-pointer min-h-[38px]"
            >
              {syncingType === 'vouchers' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{syncingType === 'vouchers' ? 'Pushing…' : 'Push to Tally HTTP'}</span>
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Vouchers Ready</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
              {vouchers.length}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Total Value Mapped</div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-700">
              ₹{Math.round(totalAmountInr).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Delivery Notes (DC / POD)</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
              {deliveryNotesCount}
            </div>
          </div>
            <div className="p-3.5 space-y-0.5">
            <div className="text-xs text-slate-500">Billing / Dispatch Godown</div>
            <select
              aria-label="Select billing and dispatch godown"
              value={config.defaultGodown}
              onChange={(e) => setConfig({ ...config, defaultGodown: e.target.value })}
              className="mt-0.5 w-full text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              {godownOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* One-click Downloads Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadVouchersXml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-lg cursor-pointer min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Vouchers XML</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMastersXml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer min-h-[38px]"
            >
              <FileCode2 className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span>Download Ledger Masters XML</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer min-h-[38px]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Export DayBook CSV</span>
            </button>
          </div>
          {config.lastSyncedAt && (
            <div className="text-[11px] text-slate-500 flex items-center gap-1 font-mono tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>
                {config.lastSyncSummary} · {new Date(config.lastSyncedAt).toLocaleTimeString('en-IN')}
              </span>
            </div>
          )}
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Configurable Tally Ledger Mapping & Endpoint */}
      {showSettings && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                TallyPrime Company &amp; Ledger Mapping
              </h3>
              <p className="text-xs text-slate-500">
                Match ledger names exactly as created in your TallyPrime company.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handlePushToTally('masters')}
              disabled={syncingType !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>Push Masters First</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Tally HTTP Server URL</span>
              <input
                type="url"
                value={config.serverUrl}
                onChange={(e) => setConfig({ ...config, serverUrl: e.target.value })}
                placeholder="http://localhost:9000"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Tally Company Name</span>
              <input
                type="text"
                value={config.companyName}
                onChange={(e) => setConfig({ ...config, companyName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Voucher Series Prefix</span>
              <input
                type="text"
                value={config.defaultVoucherSeries}
                onChange={(e) => setConfig({ ...config, defaultVoucherSeries: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Shift Wages Ledger</span>
              <input
                type="text"
                value={config.wagesLedgerName}
                onChange={(e) => setConfig({ ...config, wagesLedgerName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Bank / Escrow Account Ledger</span>
              <input
                type="text"
                value={config.bankLedgerName}
                onChange={(e) => setConfig({ ...config, bankLedgerName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Petrol Advance Ledger</span>
              <input
                type="text"
                value={config.petrolAdvanceLedgerName}
                onChange={(e) => setConfig({ ...config, petrolAdvanceLedgerName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">CGST Ledger</span>
              <input
                type="text"
                value={config.cgstLedgerName}
                onChange={(e) => setConfig({ ...config, cgstLedgerName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">SGST Ledger</span>
              <input
                type="text"
                value={config.sgstLedgerName}
                onChange={(e) => setConfig({ ...config, sgstLedgerName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Default Delivery Party Ledger</span>
              <input
                type="text"
                value={config.deliveryPartyLedgerName}
                onChange={(e) => setConfig({ ...config, deliveryPartyLedgerName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-700">Default Godown (Billing &amp; DC)</span>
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
                    placeholder="Exact TallyPrime godown name"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newGodownInput.trim();
                      if (!clean) return;
                      saveCustomGodown(clean);
                      setGodownOptions(getAvailableGodowns(workspace.worksites));
                      setConfig({ ...config, defaultGodown: clean });
                      setNewGodownInput('');
                      setShowAddGodown(false);
                    }}
                    className="px-3 py-2 text-xs font-bold text-white bg-slate-900 rounded-lg cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={config.defaultGodown}
                  onChange={(e) => setConfig({ ...config, defaultGodown: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {godownOptions.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.autoIncludeDeliveryNotes}
                onChange={(e) =>
                  setConfig({ ...config, autoIncludeDeliveryNotes: e.target.checked })
                }
                className="rounded border-slate-300"
              />
              <span>
                Include Transit DCs, Received Copies &amp; Weighment Slips as Delivery Note vouchers
              </span>
            </label>
            <button
              type="button"
              onClick={handleSaveConfig}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Mapping</span>
            </button>
          </div>
        </div>
      )}

      {/* Voucher Preview Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'Payment', 'Journal', 'Delivery Note'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setVoucherFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[32px] ${
                  voucherFilter === tab
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab === 'all' ? `All (${vouchers.length})` : tab}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">
            TallyPrime Setup: Alt+O → Import → Masters / Transactions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Voucher &amp; Date</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Debit / Party → Contra / Godown</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4">Narration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleVouchers.slice(0, 40).map((v) => (
                <tr key={v.voucherKey} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 whitespace-nowrap font-mono tabular-nums">
                    <div className="font-bold text-slate-900">{v.voucherNumber}</div>
                    <div className="text-[11px] text-slate-500">{v.dateIso}</div>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-slate-700">
                    {v.voucherType}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">{v.partyLedger}</div>
                    <div className="text-[11px] text-slate-500">{v.contraLedger}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap font-bold text-slate-900">
                    {v.amountInr > 0
                      ? `₹${Math.round(v.amountInr).toLocaleString('en-IN')}`
                      : v.weightKg != null
                        ? `${v.weightKg} kg`
                        : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 max-w-[320px] truncate">
                    {v.narration}
                  </td>
                </tr>
              ))}
              {visibleVouchers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                    No vouchers match this filter yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Connection Guide */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 space-y-1.5">
        <div className="font-bold text-slate-900">How to bridge with TallyPrime in 2 minutes</div>
        <div className="leading-relaxed">
          1. In TallyPrime press <strong>F1 (Help) → Settings → Connectivity</strong> and set{' '}
          <strong>Client/Server = Both</strong>, <strong>Port = 9000</strong>. · 2. For instant
          cloud-to-desktop sync, expose port 9000 with a secure HTTPS tunnel (e.g. Cloudflare Tunnel
          or ngrok) and paste the HTTPS URL into <strong>Ledger Mapping → Tally HTTP Server URL</strong>
          . · 3. Or click <strong>Download Ledger Masters XML</strong> followed by{' '}
          <strong>Download Vouchers XML</strong> and import inside TallyPrime via{' '}
          <strong>Alt+O → Import</strong>.
        </div>
      </div>
    </div>
  );
};
