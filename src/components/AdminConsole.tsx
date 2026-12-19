import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Briefcase,
  Building2,
  Check,
  Download,
  Eye,
  IndianRupee,
  KeyRound,
  Landmark,
  LayoutDashboard,
  MapPin,
  Pencil,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, getFreshIdToken } from '../lib/apiClient.ts';
import { JOB_CATEGORY_GROUPS, getCategoryGroupId } from '../lib/jobSearchSuggestions.ts';
import { AdminAccessPanel } from './AdminAccessPanel.tsx';
import { AdminBankGstPanel } from './AdminBankGstPanel.tsx';
import { AdminEditRecordModal, type AdminEditTarget } from './AdminEditRecordModal.tsx';
import { AdminInsightsMap } from './AdminInsightsMap.tsx';
import { AdminComplianceSentinelPanel } from './ComplianceVaultPanel.tsx';
import type {
  ActivityLogCategory,
  ActivityLogRecord,
  AdminAccessRole,
  AdminOverviewData,
  JobListingRecord,
} from '../types/kaamnear.ts';

export type AdminSection =
  | 'overview'
  | 'insights'
  | 'compliance'
  | 'access'
  | 'bank_gst'
  | 'activity'
  | 'jobs'
  | 'ekyc'
  | 'users'
  | 'shops'
  | 'escrow';

interface AdminConsoleProps {
  activeSection: AdminSection;
  onChangeSection: (section: AdminSection) => void;
  onWorkspaceRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const SECTION_META: {
  id: AdminSection;
  label: string;
  breadcrumb: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'overview',
    label: 'Overview',
    breadcrumb: 'Overview',
    description: 'Platform-wide job supply, eKYC compliance, small shop onboarding, and escrow settlement.',
    icon: LayoutDashboard,
  },
  {
    id: 'insights',
    label: 'Insights & Maps',
    breadcrumb: 'Google Maps Insights',
    description: 'Interactive Google Maps view of generated jobs and enrolled employers across India with city & conversion analytics.',
    icon: MapPin,
  },
  {
    id: 'compliance',
    label: 'Compliance Desk',
    breadcrumb: 'IT Rules & DPDP Desk',
    description: 'KYC/BGV matrix, e-Shram 45-day sync, Social Security Fund accrual, GSTR-8/TDS engine, and AI Fraud Sentinel.',
    icon: Scale,
  },
  {
    id: 'access',
    label: 'Access & Roles',
    breadcrumb: 'Access & Role Limits',
    description: '1 Primary Admin (bills & config), up to 2 Co-Admins/Owners (edit data), and max 3–4 phone-number Viewers (read & download only).',
    icon: KeyRound,
  },
  {
    id: 'bank_gst',
    label: 'Bank & GST',
    breadcrumb: 'Bank & GST Settings',
    description: 'Update company GSTIN, PAN, TAN, nodal/escrow bank account, IFSC, platform UPI, commission %, and support details.',
    icon: Landmark,
  },
  {
    id: 'activity',
    label: 'Live Activity',
    breadcrumb: 'Live Activity Feed',
    description: 'Automatic real-time audit stream of sign-ins, eKYC, hiring, reviews, training, advances, and payouts.',
    icon: Activity,
  },
  {
    id: 'jobs',
    label: 'Jobs & Moderation',
    breadcrumb: 'Jobs & Moderation',
    description: 'Review, verify, recategorize, pause, or remove job listings across India.',
    icon: Briefcase,
  },
  {
    id: 'ekyc',
    label: 'eKYC & Workers',
    breadcrumb: 'eKYC & Compliance',
    description: 'Audit Aadhaar, PAN, live face, Bank IFSC, and NPCI UPI verifications along with worker KYC.',
    icon: ShieldCheck,
  },
  {
    id: 'users',
    label: 'Users & Roles',
    breadcrumb: 'Users & Roles',
    description: 'Manage registered platform accounts, active roles, and activity volume.',
    icon: Users,
  },
  {
    id: 'shops',
    label: 'Shops & Worksites',
    breadcrumb: 'Shops & Worksites',
    description: 'Verify enrolled Kirana stores, paan shops, salons, and commercial worksite geofences.',
    icon: Building2,
  },
  {
    id: 'escrow',
    label: 'Escrow & Payouts',
    breadcrumb: 'Escrow & Payouts',
    description: 'Monitor pre-funded shift locks, platform commissions, and settle or refund disputes.',
    icon: IndianRupee,
  },
];

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function csvEscape(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function isSafeSelfieUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(url) || url.startsWith('/src/assets/images/');
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  activeSection,
  onChangeSection,
  onWorkspaceRefresh,
  onNotify,
}) => {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Filters
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | 'active' | 'paused' | 'closed'>('all');
  const [jobSectorFilter, setJobSectorFilter] = useState<string>('all');

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'worker' | 'employer'>('all');

  const [shopSearch, setShopSearch] = useState('');
  const [escrowFilter, setEscrowFilter] = useState<'all' | 'locked' | 'released' | 'refunded'>('all');
  const [previewSelfie, setPreviewSelfie] = useState<{ name: string; url: string } | null>(null);
  const [editTarget, setEditTarget] = useState<AdminEditTarget | null>(null);

  const [liveEvents, setLiveEvents] = useState<ActivityLogRecord[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityCategory, setActivityCategory] = useState<'all' | ActivityLogCategory>('all');
  const refreshDebounceRef = useRef<number | null>(null);

  const loadOverview = useCallback(async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview');
      setData(res);
      setLiveEvents(res.activityLogs ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  // Real-time /admin-events WebSocket subscription (exponential backoff reconnect, zero polling)
  useEffect(() => {
    let closedByCleanup = false;
    let ws: WebSocket | null = null;
    let retryTimer: number | null = null;
    let retryMs = 1500;

    const connect = () => {
      if (closedByCleanup) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/admin-events`;
      try {
        ws = new WebSocket(url);
      } catch {
        setWsConnected(false);
        return;
      }

      ws.onopen = async () => {
        try {
          const token = await getFreshIdToken();
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'auth', token }));
          }
        } catch {
          ws?.close();
        }
      };

      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(String(msg.data));
          if (parsed.type === 'ready' || parsed.type === 'auth_ok') {
            setWsConnected(true);
            retryMs = 1500;
            return;
          }
          if (parsed.type === 'activity' && parsed.event) {
            const incoming = parsed.event as ActivityLogRecord;
            setLiveEvents((prev) => {
              if (prev.some((e) => e.id === incoming.id)) return prev;
              return [incoming, ...prev].slice(0, 200);
            });
            if (refreshDebounceRef.current) {
              window.clearTimeout(refreshDebounceRef.current);
            }
            refreshDebounceRef.current = window.setTimeout(() => {
              void loadOverview(true);
            }, 900);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByCleanup) {
          retryTimer = window.setTimeout(() => {
            retryMs = Math.min(15000, retryMs * 2);
            connect();
          }, retryMs);
        }
      };

      ws.onerror = () => {
        setWsConnected(false);
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (refreshDebounceRef.current) window.clearTimeout(refreshDebounceRef.current);
      try {
        ws?.close();
      } catch {
        // Ignore close error
      }
    };
  }, [loadOverview]);

  const runAction = async (
    key: string,
    fn: () => Promise<void>,
    successMessage: string,
    syncWorkspace = true
  ) => {
    setBusyKey(key);
    try {
      await fn();
      await loadOverview(true);
      if (syncWorkspace) {
        await onWorkspaceRefresh();
      }
      setConfirmDeleteKey(null);
      onNotify(successMessage, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Admin action failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleModerateJob = (
    job: JobListingRecord,
    patch: {
      status?: 'active' | 'paused' | 'closed';
      isVerified?: boolean;
      isBoosted?: boolean;
      category?: string;
    },
    label: string
  ) => {
    void runAction(
      `job-${job.id}`,
      async () => {
        await apiFetch(`/api/admin/jobs/${job.id}`, { method: 'PATCH', body: patch });
      },
      `${label}: ${job.title}`
    );
  };

  const handleDeleteJob = (job: JobListingRecord) => {
    void runAction(
      `del-job-${job.id}`,
      async () => {
        await apiFetch(`/api/admin/jobs/${job.id}`, { method: 'DELETE' });
      },
      `Removed listing: ${job.title}`
    );
  };

  const handleSetEkycStatus = (userUid: string, fullName: string, status: 'verified' | 'pending') => {
    void runAction(
      `ekyc-${userUid}`,
      async () => {
        await apiFetch(`/api/admin/ekyc/${encodeURIComponent(userUid)}`, {
          method: 'PATCH',
          body: { status },
        });
      },
      status === 'verified' ? `Approved eKYC for ${fullName}` : `Set eKYC pending for ${fullName}`
    );
  };

  const handleUpdateUserRole = (uid: string, name: string, nextRole: 'worker' | 'employer') => {
    void runAction(
      `role-${uid}`,
      async () => {
        await apiFetch(`/api/admin/users/${encodeURIComponent(uid)}/role`, {
          method: 'PATCH',
          body: { activeRole: nextRole },
        });
      },
      `Updated ${name} to ${nextRole === 'employer' ? 'Employer' : 'Employee'} mode`
    );
  };

  const handleUpdateWorker = (
    workerId: number,
    fullName: string,
    patch: { kycStatus?: 'verified' | 'pending'; isTopPro?: boolean },
    label: string
  ) => {
    void runAction(
      `worker-${workerId}`,
      async () => {
        await apiFetch(`/api/admin/workers/${workerId}`, { method: 'PATCH', body: patch });
      },
      `${label}: ${fullName}`
    );
  };

  const handleUpdateEscrow = (
    escrowId: number,
    status: 'released' | 'refunded' | 'locked'
  ) => {
    const label =
      status === 'released'
        ? 'Released UPI payout'
        : status === 'refunded'
          ? 'Issued escrow refund'
          : 'Re-locked escrow';
    void runAction(
      `escrow-${escrowId}`,
      async () => {
        await apiFetch(`/api/admin/escrow/${escrowId}`, { method: 'PATCH', body: { status } });
      },
      `${label} for Entry #${escrowId}`
    );
  };

  const handleDeleteWorksite = (siteId: number, name: string) => {
    void runAction(
      `del-site-${siteId}`,
      async () => {
        await apiFetch(`/api/admin/worksites/${siteId}`, { method: 'DELETE' });
      },
      `Removed shop/site: ${name}`
    );
  };

  const handleExportCsv = () => {
    if (!data) return;
    let headers: string[] = [];
    let rows: (string | number | boolean | null | undefined)[][] = [];
    let filename = 'daily-jobs-admin-export.csv';

    if (activeSection === 'activity') {
      filename = 'daily-jobs-live-activity.csv';
      headers = ['ID', 'Category', 'Event', 'Actor', 'Email', 'Role', 'Entity', 'Summary', 'Timestamp'];
      rows = liveEvents.map((ev) => [
        ev.id,
        ev.category,
        ev.eventType,
        ev.actorName,
        ev.actorEmail || '',
        ev.actorRole,
        `${ev.entityType}${ev.entityId ? `#${ev.entityId}` : ''}`,
        ev.summary,
        ev.createdAt,
      ]);
    } else if (activeSection === 'escrow') {
      filename = 'daily-jobs-escrow-ledger.csv';
      headers = ['ID', 'Shift', 'Employer', 'Worker', 'Amount INR', 'Platform Fee INR', 'Status', 'UPI Ref', 'Created'];
      rows = data.escrowEntries.map((e) => [
        e.id,
        e.shiftTitle,
        e.employerEmail,
        e.workerName || 'Unassigned',
        e.amountInr,
        e.platformFeeInr,
        e.status,
        e.upiReference || '',
        e.createdAt,
      ]);
    } else if (activeSection === 'users') {
      filename = 'daily-jobs-users.csv';
      headers = ['ID', 'Name', 'Email', 'Role', 'eKYC Status', 'Jobs Posted', 'Applications', 'Shops'];
      rows = data.users.map((u) => [
        u.id,
        u.displayName,
        u.email,
        u.activeRole,
        u.ekycStatus,
        u.jobsPostedCount,
        u.applicationsCount,
        u.worksitesCount,
      ]);
    } else if (activeSection === 'access' && data.accessConfig) {
      const cfg = data.accessConfig;
      filename = 'daily-jobs-access-roles.csv';
      headers = ['Role', 'Identifier', 'Name', 'Edit Data', 'Edit Bills & GST', 'Download Data'];
      rows = [
        ['Primary Admin (1 of 1)', cfg.primaryAdminEmail, 'Primary Admin', 'Yes', 'Yes', 'Yes'],
        ...cfg.coAdminEmails.map((email) => [
          'Co-Admin / Owner (max 2)',
          email,
          'Co-Admin / Owner',
          'Yes',
          cfg.coAdminCanEditBills ? 'Yes (Delegated)' : 'No (View Only)',
          'Yes',
        ]),
        ...cfg.viewerEntries.map((v) => [
          `Viewer (max ${cfg.maxViewers})`,
          v.email ? `${v.phone} / ${v.email}` : v.phone,
          v.name,
          'No',
          'No',
          'Yes',
        ]),
      ];
    } else if (activeSection === 'bank_gst' && data.platformSettings) {
      const s = data.platformSettings;
      filename = 'daily-jobs-bank-gst-config.csv';
      headers = ['Field', 'Value'];
      rows = [
        ['Company Legal Name', s.companyLegalName],
        ['Trade Name', s.tradeName],
        ['GSTIN', s.gstin],
        ['PAN', s.panNumber],
        ['TAN', s.tanNumber],
        ['CIN / Udyam', s.cinOrUdyam],
        ['State', `${s.stateName} (${s.stateCode})`],
        ['GST Rate %', s.gstRatePct],
        ['Platform Commission %', s.platformCommissionPct],
        ['Bank Account Holder', s.bankAccountHolderName],
        ['Bank Account Number', s.bankAccountNumber],
        ['Bank IFSC', s.bankIfsc],
        ['Bank Name', s.bankName],
        ['Bank Branch', s.bankBranch],
        ['Account Type', s.bankAccountType],
        ['Platform UPI ID', s.platformUpiId],
        ['Escrow Partner', s.escrowPartnerName],
        ['Invoice Prefix', s.invoicePrefix],
        ['Support Email', s.supportEmail],
        ['Support Phone', s.supportPhone],
      ];
    } else {
      filename = 'daily-jobs-listings.csv';
      headers = ['ID', 'Title', 'Company', 'Category', 'City', 'Job Type', 'Min INR', 'Max INR', 'Period', 'Status', 'Verified', 'Applicants'];
      rows = data.jobs.map((j) => [
        j.id,
        j.title,
        j.companyName,
        j.category,
        j.city,
        j.jobType,
        j.salaryMinInr,
        j.salaryMaxInr,
        j.salaryPeriod,
        j.status,
        j.isVerified ? 'Yes' : 'No',
        j.applicantCount ?? 0,
      ]);
    }

    const csvText = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${rows.length} rows to ${filename}`, 'success');
  };

  const filteredJobs = useMemo(() => {
    if (!data) return [];
    const q = jobSearch.trim().toLowerCase();
    return data.jobs.filter((job) => {
      if (jobStatusFilter !== 'all' && job.status !== jobStatusFilter) return false;
      if (jobSectorFilter !== 'all' && getCategoryGroupId(job.category) !== jobSectorFilter) return false;
      if (!q) return true;
      return `${job.title} ${job.companyName} ${job.category} ${job.city} ${job.locality}`
        .toLowerCase()
        .includes(q);
    });
  }, [data, jobSearch, jobStatusFilter, jobSectorFilter]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = userSearch.trim().toLowerCase();
    return data.users.filter((u) => {
      if (userRoleFilter !== 'all' && u.activeRole !== userRoleFilter) return false;
      if (!q) return true;
      return `${u.displayName} ${u.email} ${u.uid}`.toLowerCase().includes(q);
    });
  }, [data, userSearch, userRoleFilter]);

  const filteredWorksites = useMemo(() => {
    if (!data) return [];
    const q = shopSearch.trim().toLowerCase();
    return data.worksites.filter((s) => {
      if (!q) return true;
      return `${s.businessName} ${s.gstNumber} ${s.siteManagerName} ${s.address} ${s.ownerEmail}`
        .toLowerCase()
        .includes(q);
    });
  }, [data, shopSearch]);

  const filteredEscrow = useMemo(() => {
    if (!data) return [];
    return data.escrowEntries.filter((e) => {
      if (escrowFilter !== 'all' && e.status !== escrowFilter) return false;
      return true;
    });
  }, [data, escrowFilter]);

  const filteredActivity = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return liveEvents.filter((ev) => {
      if (activityCategory !== 'all' && ev.category !== activityCategory) return false;
      if (!q) return true;
      return `${ev.summary} ${ev.actorName} ${ev.actorEmail || ''} ${ev.eventType} ${ev.category} ${ev.entityType}`
        .toLowerCase()
        .includes(q);
    });
  }, [liveEvents, activitySearch, activityCategory]);

  const viewerRole: AdminAccessRole = data?.viewerAccessRole ?? 'viewer';
  const canEditData = viewerRole === 'primary_admin' || viewerRole === 'co_admin';
  const canEditBills = Boolean(data?.viewerCanEditBills);

  const currentMeta = SECTION_META.find((s) => s.id === activeSection) ?? SECTION_META[0];
  const maxCategoryCount = useMemo(() => {
    if (!data || data.categoryBreakdown.length === 0) return 1;
    return Math.max(1, ...data.categoryBreakdown.map((c) => c.total));
  }, [data]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex flex-col lg:flex-row min-h-[680px]">
        {/* Desktop 240px Sidebar Navigation */}
        <aside className="lg:w-60 shrink-0 bg-slate-50/70 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="px-2">
              <div className="text-xs font-medium text-slate-500">Platform Governance</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">Daily Jobs Admin</div>
            </div>

            <nav aria-label="Admin console sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
              {SECTION_META.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const count =
                  data && item.id === 'access' && data.accessConfig
                    ? `${data.accessConfig.viewerEntries.length}/${data.accessConfig.maxViewers}`
                    : data && item.id === 'activity'
                    ? liveEvents.length
                    : data && item.id === 'jobs'
                      ? data.metrics.totalJobs
                      : data && item.id === 'ekyc'
                        ? data.metrics.totalEkycRecords
                        : data && item.id === 'users'
                          ? data.metrics.totalUsers
                          : data && item.id === 'shops'
                            ? data.metrics.totalWorksites
                            : data && item.id === 'escrow'
                              ? data.escrowEntries.length
                              : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeSection(item.id)}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {count !== null && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {data && (
            <div className="hidden lg:block border-t border-slate-200 pt-4 px-2 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>Active listings</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {data.metrics.activeJobs} / {data.metrics.totalJobs}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Verified eKYC</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {data.metrics.verifiedEkycCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Locked escrow</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatInr(data.metrics.escrowLockedInr)}
                </span>
              </div>
            </div>
          )}
        </aside>

        {/* Main Viewport */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Contextual Breadcrumb Header */}
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Admin Console</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 font-medium">{currentMeta.breadcrumb}</span>
              </div>
              <h1 className="text-lg font-semibold text-slate-900 mt-1">{currentMeta.label}</h1>
              <p className="text-xs text-slate-600 mt-0.5">{currentMeta.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!data}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 min-h-[38px]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={() => void loadOverview(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 min-h-[38px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="p-6 flex-1 space-y-6">
            {error && (
              <div
                role="alert"
                className="p-4 border border-red-200 bg-red-50/70 rounded-lg flex items-center justify-between gap-4 text-xs text-red-800"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadOverview(false)}
                  className="px-3 py-1.5 font-semibold bg-white border border-red-300 rounded-md hover:bg-red-50 cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {loading && !data ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-24 border border-slate-200 rounded-lg bg-slate-50 animate-pulse" />
                  ))}
                </div>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-11 px-4 flex items-center gap-4">
                      <div className="h-3.5 w-1/3 bg-slate-100 rounded animate-pulse" />
                      <div className="h-3.5 w-1/5 bg-slate-100 rounded animate-pulse" />
                      <div className="h-3.5 w-1/6 bg-slate-100 rounded animate-pulse ml-auto" />
                    </div>
                  ))}
                </div>
              </div>
            ) : data ? (
              <>
                {!canEditData && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950"
                  >
                    <div className="flex items-center gap-2 font-medium">
                      <Eye className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <span>
                        Viewer Mode (Read &amp; Download Only) — Only Primary Admin and Co-Admins/Owners can edit data. All changes are disabled.
                      </span>
                    </div>
                  </div>
                )}

                {/* 1. OVERVIEW */}
                {activeSection === 'overview' && (
                  <div className="space-y-8">
                    {/* Flat Hairline KPI Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                      <div className="p-4 space-y-1">
                        <div className="text-xs text-slate-500">Active Job Listings</div>
                        <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                          {data.metrics.activeJobs}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {data.metrics.totalJobs} total · {data.metrics.pausedJobs} paused · {data.metrics.verifiedJobs} verified
                        </div>
                      </div>
                      <div className="p-4 space-y-1">
                        <div className="text-xs text-slate-500">eKYC & Worker Trust</div>
                        <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
                          {data.metrics.verifiedEkycCount}
                          <span className="text-sm font-normal text-slate-500">
                            {' '}
                            / {data.metrics.totalEkycRecords}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {data.metrics.verifiedWorkers} of {data.metrics.totalWorkers} workers verified
                        </div>
                      </div>
                      <div className="p-4 space-y-1">
                        <div className="text-xs text-slate-500">Accounts & Enrolled Shops</div>
                        <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                          {data.metrics.totalUsers}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {data.metrics.totalWorksites} shops & sites · {data.metrics.totalApplications} apps ({data.metrics.hiredApplications} hired)
                        </div>
                      </div>
                      <div className="p-4 space-y-1">
                        <div className="text-xs text-slate-500">Escrow Released & Fees</div>
                        <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                          {formatInr(data.metrics.escrowReleasedInr)}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          Locked {formatInr(data.metrics.escrowLockedInr)} · Fees {formatInr(data.metrics.platformRevenueInr)}
                        </div>
                      </div>
                    </div>

                    {/* Secondary Pulse Strip: Reviews, Rewards, Training & Petrol Advances */}
                    <div className="grid grid-cols-2 xl:grid-cols-4 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50/50">
                      <div className="p-3.5 space-y-0.5">
                        <div className="text-[11px] text-slate-500">Mutual Work Ratings</div>
                        <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                          {(data.metrics.avgPlatformRating ?? 0).toFixed(1)}★{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({data.metrics.totalReviews ?? 0} reviews)
                          </span>
                        </div>
                      </div>
                      <div className="p-3.5 space-y-0.5">
                        <div className="text-[11px] text-slate-500">Employee Rewards Claimed</div>
                        <div className="text-lg font-semibold font-mono tabular-nums text-amber-700">
                          {data.metrics.totalRewardRedemptions ?? 0}
                        </div>
                      </div>
                      <div className="p-3.5 space-y-0.5">
                        <div className="text-[11px] text-slate-500">Remote Training Packs</div>
                        <div className="text-lg font-semibold font-mono tabular-nums text-indigo-700">
                          {data.metrics.totalTrainingMaterials ?? 0}
                        </div>
                      </div>
                      <div className="p-3.5 space-y-0.5">
                        <div className="text-[11px] text-slate-500">Petrol &amp; Travel Advances Paid</div>
                        <div className="text-lg font-semibold font-mono tabular-nums text-emerald-700">
                          {formatInr(data.metrics.totalAdvancePaidInr ?? 0)}
                        </div>
                      </div>
                    </div>

                    {/* Google Maps Insights & Compliance Quick Links */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <button
                        type="button"
                        onClick={() => onChangeSection('insights')}
                        className="text-left p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                            <span>Open Google Maps Insights</span>
                          </div>
                          <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                            {data.metrics.totalJobs} jobs generated · {data.metrics.totalWorksites} employers enrolled on map
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-emerald-800 shrink-0">View Map →</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onChangeSection('compliance')}
                        className="text-left p-4 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                            <Scale className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                            <span>Compliance &amp; IT Rules Sentinel</span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            DPDP, e-Shram 45-day sync, GSTR-8 TCS &amp; AI listing safety scan
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-indigo-800 shrink-0">Open Desk →</span>
                      </button>
                    </div>

                    {/* Platform Bank, GST & Billing Quick Card */}
                    {data.platformSettings && (
                      <div className="border border-slate-200 rounded-lg p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                            <Landmark className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                            <span>Platform Bank, Escrow UPI &amp; GST Registration</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                            <span>GSTIN: <strong className="text-slate-900">{data.platformSettings.gstin || 'Not set'}</strong></span>
                            <span>IFSC: <strong className="text-slate-900">{data.platformSettings.bankIfsc || 'Not set'}</strong></span>
                            <span>UPI: <strong className="text-slate-900">{data.platformSettings.platformUpiId || 'Not set'}</strong></span>
                            <span>GST {data.platformSettings.gstRatePct}% · Fee {data.platformSettings.platformCommissionPct}%</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onChangeSection('bank_gst')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {canEditBills ? (
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{canEditBills ? 'Update Bank & GST' : 'View Bank & GST'}</span>
                        </button>
                      </div>
                    )}

                    {/* Real-Time Captured Activity Strip */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-semibold text-slate-900">
                            Live Platform Activity ({liveEvents.length} events captured)
                          </h2>
                          <span
                            className={`text-[11px] font-medium ${
                              wsConnected ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {wsConnected ? '● Real-time stream active' : '○ Syncing'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onChangeSection('activity')}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                        >
                          Open full activity feed
                        </button>
                      </div>
                      <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                        {liveEvents.length === 0 ? (
                          <div className="p-4 text-center text-xs text-slate-500">
                            Platform events (sign-ins, eKYC, job posts, hires, reviews, advances) appear here automatically.
                          </div>
                        ) : (
                          liveEvents.slice(0, 5).map((ev) => (
                            <div
                              key={ev.id}
                              className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase bg-slate-100 text-slate-700 rounded shrink-0">
                                  {ev.category}
                                </span>
                                <span className="text-slate-900 truncate">{ev.summary}</span>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                                {formatShortDate(ev.createdAt)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </section>

                    {/* Two-Column Breakdown: Categories + Recent Activity */}
                    <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
                      <section className="xl:col-span-3 space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-slate-900">
                            Category Distribution ({data.categoryBreakdown.length} active categories)
                          </h2>
                          <button
                            type="button"
                            onClick={() => onChangeSection('jobs')}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                          >
                            Moderate jobs
                          </button>
                        </div>
                        <div className="border border-slate-200 rounded-lg overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                                <th className="py-2.5 px-3 font-medium">Category</th>
                                <th className="py-2.5 px-3 font-medium">Supply</th>
                                <th className="py-2.5 px-3 font-medium text-right">Active</th>
                                <th className="py-2.5 px-3 font-medium text-right">Total</th>
                                <th className="py-2.5 px-3 font-medium text-right">Apps</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {data.categoryBreakdown.map((row) => (
                                <tr key={row.category} className="hover:bg-slate-50/80">
                                  <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                                    {row.category}
                                  </td>
                                  <td className="py-2.5 px-3 w-40">
                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-slate-800 rounded-full"
                                        style={{ width: `${Math.max(8, Math.round((row.total / maxCategoryCount) * 100))}%` }}
                                      />
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                                    {row.active}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                    {row.total}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                    {row.applications}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>

                      <section className="xl:col-span-2 space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-slate-900">Recent Applications</h2>
                          <span className="text-xs font-mono tabular-nums text-slate-500">
                            {data.applications.length} total
                          </span>
                        </div>
                        <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                          {data.applications.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-500">
                              No applications submitted yet.
                            </div>
                          ) : (
                            data.applications.slice(0, 8).map((app) => (
                              <div key={app.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-slate-900 truncate">
                                    {app.applicantName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {app.job?.title || `Job #${app.jobId}`} · {app.applicantLocation}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div
                                    className={`text-[11px] font-medium capitalize ${
                                      app.status === 'hired'
                                        ? 'text-emerald-700'
                                        : app.status === 'rejected'
                                          ? 'text-red-600'
                                          : 'text-amber-700'
                                    }`}
                                  >
                                    {app.status}
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                    {formatShortDate(app.appliedAt)}
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {/* 1B. LIVE ACTIVITY FEED */}
                {activeSection === 'activity' && (
                  <div className="space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                          type="text"
                          value={activitySearch}
                          onChange={(e) => setActivitySearch(e.target.value)}
                          placeholder="Search activity summary, actor name, email, or event…"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Filter activity category"
                          value={activityCategory}
                          onChange={(e) =>
                            setActivityCategory(e.target.value as 'all' | ActivityLogCategory)
                          }
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                        >
                          <option value="all">All Categories ({liveEvents.length})</option>
                          {(
                            [
                              'auth',
                              'ekyc',
                              'jobs',
                              'applications',
                              'shops',
                              'shifts',
                              'escrow',
                              'reviews',
                              'rewards',
                              'training',
                              'advances',
                              'admin',
                            ] as const
                          ).map((cat) => (
                            <option key={cat} value={cat}>
                              {cat.toUpperCase()}
                            </option>
                          ))}
                        </select>
                        <span
                          className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border ${
                            wsConnected
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {wsConnected ? 'Live Stream Connected' : 'Connecting…'}
                        </span>
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                            <th className="py-2.5 px-3 font-medium">Category</th>
                            <th className="py-2.5 px-3 font-medium">Summary</th>
                            <th className="py-2.5 px-3 font-medium">Actor</th>
                            <th className="py-2.5 px-3 font-medium">Entity</th>
                            <th className="py-2.5 px-3 font-medium text-right">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredActivity.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-10 text-center text-slate-500">
                                No captured platform events match your current filter.
                              </td>
                            </tr>
                          ) : (
                            filteredActivity.map((ev) => (
                              <tr key={ev.id} className="hover:bg-slate-50/70">
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-slate-100 text-slate-800 rounded">
                                    {ev.category}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-900 max-w-[360px]">
                                  <div className="font-medium">{ev.summary}</div>
                                  <div className="text-[11px] font-mono text-slate-400">
                                    {ev.eventType}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="text-slate-900">{ev.actorName}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {ev.actorEmail || ev.actorRole}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                  {ev.entityType}
                                  {ev.entityId ? ` #${ev.entityId}` : ''}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                  {new Date(ev.createdAt).toLocaleString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 2. JOBS & MODERATION */}
                {activeSection === 'jobs' && (
                  <div className="space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                          type="text"
                          value={jobSearch}
                          onChange={(e) => setJobSearch(e.target.value)}
                          placeholder="Search role, company, category, or city…"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Filter by sector"
                          value={jobSectorFilter}
                          onChange={(e) => setJobSectorFilter(e.target.value)}
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                        >
                          <option value="all">All Sectors</option>
                          {JOB_CATEGORY_GROUPS.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>

                        <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
                          {(['all', 'active', 'paused', 'closed'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setJobStatusFilter(st)}
                              className={`px-2.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                                jobStatusFilter === st
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      Showing {filteredJobs.length} of {data.jobs.length} listings
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                            <th className="py-2.5 px-3 font-medium">ID</th>
                            <th className="py-2.5 px-3 font-medium">Role & Employer</th>
                            <th className="py-2.5 px-3 font-medium">Category</th>
                            <th className="py-2.5 px-3 font-medium">Location</th>
                            <th className="py-2.5 px-3 font-medium text-right">Pay</th>
                            <th className="py-2.5 px-3 font-medium">Status</th>
                            <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredJobs.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-slate-500">
                                No job listings match the current filters.
                              </td>
                            </tr>
                          ) : (
                            filteredJobs.map((job) => {
                              const isBusy = busyKey === `job-${job.id}` || busyKey === `del-job-${job.id}`;
                              const confirming = confirmDeleteKey === `job-${job.id}`;
                              return (
                                <tr key={job.id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                                    #{job.id}
                                  </td>
                                  <td className="py-2.5 px-3 max-w-[240px]">
                                    <div className="font-medium text-slate-900 truncate">{job.title}</div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {job.companyName} · {job.applicantCount ?? 0} apps
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <select
                                      aria-label={`Category for ${job.title}`}
                                      disabled={isBusy || !canEditData}
                                      value={job.category}
                                      onChange={(e) =>
                                        handleModerateJob(job, { category: e.target.value }, 'Recategorized')
                                      }
                                      className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-800 max-w-[165px] disabled:bg-slate-50 disabled:text-slate-500"
                                    >
                                      {JOB_CATEGORY_GROUPS.map((group) => (
                                        <optgroup key={group.id} label={group.label}>
                                          {group.categories.map((cat) => (
                                            <option key={cat} value={cat}>
                                              {cat}
                                            </option>
                                          ))}
                                        </optgroup>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                    {job.city}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                    {formatInr(job.salaryMinInr)}/{job.salaryPeriod}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <div className="flex items-center gap-1.5 text-[11px]">
                                      <span
                                        className={`font-medium capitalize ${
                                          job.status === 'active'
                                            ? 'text-emerald-700'
                                            : job.status === 'paused'
                                              ? 'text-amber-700'
                                              : 'text-slate-500'
                                        }`}
                                      >
                                        {job.status}
                                      </span>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span className={job.isVerified ? 'text-slate-700' : 'text-amber-700'}>
                                        {job.isVerified ? 'Verified' : 'Unverified'}
                                      </span>
                                      {job.isBoosted && (
                                        <>
                                          <span className="text-slate-300" aria-hidden="true">·</span>
                                          <span className="text-indigo-700 font-medium">Boosted</span>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {!canEditData ? (
                                      <span className="text-[11px] text-slate-400">Read-only</span>
                                    ) : confirming ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <span className="text-[11px] text-red-700">Delete?</span>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleDeleteJob(job)}
                                          className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                        >
                                          Confirm
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(null)}
                                          className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setEditTarget({ type: 'job', record: job })}
                                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 rounded cursor-pointer"
                                        >
                                          <Pencil className="w-3 h-3" aria-hidden="true" />
                                          <span>Edit</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleModerateJob(
                                              job,
                                              { status: job.status === 'active' ? 'paused' : 'active' },
                                              job.status === 'active' ? 'Paused' : 'Activated'
                                            )
                                          }
                                          className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                        >
                                          {job.status === 'active' ? 'Pause' : 'Activate'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleModerateJob(
                                              job,
                                              { isVerified: !job.isVerified },
                                              job.isVerified ? 'Unverified' : 'Verified'
                                            )
                                          }
                                          className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                        >
                                          {job.isVerified ? 'Unverify' : 'Verify'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleModerateJob(
                                              job,
                                              { isBoosted: !job.isBoosted },
                                              job.isBoosted ? 'Removed boost' : 'Boosted'
                                            )
                                          }
                                          className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                        >
                                          {job.isBoosted ? 'Unboost' : 'Boost'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          aria-label={`Delete ${job.title}`}
                                          onClick={() => setConfirmDeleteKey(`job-${job.id}`)}
                                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 3. eKYC & WORKER COMPLIANCE */}
                {activeSection === 'ekyc' && (
                  <div className="space-y-8">
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Account eKYC Submissions (Aadhaar · PAN · Live Face · Bank &amp; UPI)
                        </h2>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {data.metrics.verifiedEkycCount} verified · {data.metrics.pendingEkycCount} pending
                        </span>
                      </div>

                      <div className="border border-slate-200 rounded-lg overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                              <th className="py-2.5 px-3 font-medium">Account Holder</th>
                              <th className="py-2.5 px-3 font-medium">Aadhaar &amp; PAN</th>
                              <th className="py-2.5 px-3 font-medium">Bank Account &amp; IFSC</th>
                              <th className="py-2.5 px-3 font-medium">Verified NPCI UPI</th>
                              <th className="py-2.5 px-3 font-medium text-right">Face Match</th>
                              <th className="py-2.5 px-3 font-medium">Status</th>
                              <th className="py-2.5 px-3 font-medium text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {data.ekycRecords.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="py-10 text-center text-slate-500">
                                  No eKYC submissions recorded yet. Users submit Aadhaar, PAN, Live Face, Bank, and UPI verification before hiring or applying.
                                </td>
                              </tr>
                            ) : (
                              data.ekycRecords.map((rec) => {
                                const isBusy = busyKey === `ekyc-${rec.userUid}`;
                                return (
                                  <tr key={rec.id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-3">
                                      <div className="font-medium text-slate-900">{rec.fullName}</div>
                                      <div className="text-[11px] text-slate-500">{rec.userEmail}</div>
                                    </td>
                                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700">
                                      <div>{rec.aadhaarMasked}</div>
                                      <div className="text-[11px] text-slate-500">{rec.panMasked}</div>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      {rec.bankVerified ? (
                                        <>
                                          <div className="font-mono tabular-nums text-slate-900">
                                            {rec.bankAccountMasked || '—'} · {rec.bankIfsc}
                                          </div>
                                          <div className="text-[11px] text-slate-500">
                                            {rec.bankName} · {rec.bankNameMatchScore}% Aadhaar match
                                          </div>
                                        </>
                                      ) : (
                                        <span className="text-[11px] text-amber-700">Bank pending</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      {rec.upiVerified && rec.upiId ? (
                                        <>
                                          <div className="font-mono text-slate-900">{rec.upiId}</div>
                                          <div className="text-[11px] text-emerald-700">
                                            {rec.upiPspLabel || 'NPCI Verified'}
                                            {rec.aadhaarBankLinked ? ' · DBT Linked' : ''}
                                          </div>
                                        </>
                                      ) : (
                                        <span className="text-[11px] text-amber-700">UPI pending</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                      {rec.faceConfidenceScore}%
                                      {isSafeSelfieUrl(rec.faceSelfieDataUrl) && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPreviewSelfie({ name: rec.fullName, url: rec.faceSelfieDataUrl! })
                                          }
                                          className="ml-2 text-[11px] font-sans underline text-slate-600 hover:text-slate-900 cursor-pointer"
                                        >
                                          View
                                        </button>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`font-medium capitalize ${
                                          rec.overallStatus === 'verified' ? 'text-emerald-700' : 'text-amber-700'
                                        }`}
                                      >
                                        {rec.overallStatus}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                      {!canEditData ? (
                                        <span className="text-[11px] text-slate-400">Read-only</span>
                                      ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setEditTarget({ type: 'ekyc', record: rec })}
                                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 rounded cursor-pointer"
                                        >
                                          <Pencil className="w-3 h-3" aria-hidden="true" />
                                          <span>Edit Bank/eKYC</span>
                                        </button>
                                        {rec.overallStatus === 'verified' ? (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleSetEkycStatus(rec.userUid, rec.fullName, 'pending')}
                                            className="px-2.5 py-1 text-[11px] font-medium text-amber-800 border border-amber-300 hover:bg-amber-50 rounded cursor-pointer"
                                          >
                                            Flag / Revoke
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleSetEkycStatus(rec.userUid, rec.fullName, 'verified')}
                                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                                          >
                                            Approve eKYC
                                          </button>
                                        )}
                                      </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Frontline Worker KYC & Top-Pro Directory
                        </h2>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {data.workers.length} workers
                        </span>
                      </div>
                      <div className="border border-slate-200 rounded-lg overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                              <th className="py-2.5 px-3 font-medium">Worker</th>
                              <th className="py-2.5 px-3 font-medium">Area & Skills</th>
                              <th className="py-2.5 px-3 font-medium">Aadhaar / UPI</th>
                              <th className="py-2.5 px-3 font-medium text-right">Rating</th>
                              <th className="py-2.5 px-3 font-medium">Status</th>
                              <th className="py-2.5 px-3 font-medium text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {data.workers.map((worker) => {
                              const isBusy = busyKey === `worker-${worker.id}`;
                              return (
                                <tr key={worker.id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3">
                                    <div className="font-medium text-slate-900">{worker.fullName}</div>
                                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                      {worker.phone}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 max-w-[220px]">
                                    <div className="text-slate-800 truncate">{worker.baseArea}</div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {worker.skills.join(' · ')}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                                    XXXX-{worker.aadhaarLast4} · {worker.upiId}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                    {worker.rating.toFixed(1)} · {worker.completedShifts} shifts
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span
                                      className={`font-medium capitalize ${
                                        worker.kycStatus === 'verified' ? 'text-emerald-700' : 'text-amber-700'
                                      }`}
                                    >
                                      {worker.kycStatus}
                                    </span>
                                    {worker.isTopPro && (
                                      <span className="text-slate-500"> · Top Pro</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {!canEditData ? (
                                      <span className="text-[11px] text-slate-400">Read-only</span>
                                    ) : (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => setEditTarget({ type: 'worker', record: worker })}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 rounded cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" aria-hidden="true" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleUpdateWorker(
                                            worker.id,
                                            worker.fullName,
                                            { kycStatus: worker.kycStatus === 'verified' ? 'pending' : 'verified' },
                                            worker.kycStatus === 'verified' ? 'Set KYC pending' : 'Verified KYC'
                                          )
                                        }
                                        className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                      >
                                        {worker.kycStatus === 'verified' ? 'Revoke KYC' : 'Verify KYC'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleUpdateWorker(
                                            worker.id,
                                            worker.fullName,
                                            { isTopPro: !worker.isTopPro },
                                            worker.isTopPro ? 'Removed Top Pro' : 'Granted Top Pro'
                                          )
                                        }
                                        className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                      >
                                        {worker.isTopPro ? 'Remove Pro' : 'Mark Top Pro'}
                                      </button>
                                    </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  </div>
                )}

                {/* 4. USERS & ROLES */}
                {activeSection === 'users' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search user name, email, or UID…"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>

                      <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
                        {(['all', 'worker', 'employer'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setUserRoleFilter(r)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              userRoleFilter === r
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {r === 'all' ? 'All Users' : r === 'worker' ? 'Employees' : 'Employers'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                            <th className="py-2.5 px-3 font-medium">User</th>
                            <th className="py-2.5 px-3 font-medium">Active Role</th>
                            <th className="py-2.5 px-3 font-medium">eKYC</th>
                            <th className="py-2.5 px-3 font-medium text-right">Jobs</th>
                            <th className="py-2.5 px-3 font-medium text-right">Apps</th>
                            <th className="py-2.5 px-3 font-medium text-right">Shops</th>
                            <th className="py-2.5 px-3 font-medium">Joined</th>
                            <th className="py-2.5 px-3 font-medium text-right">Switch Role</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredUsers.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-10 text-center text-slate-500">
                                No users match your search.
                              </td>
                            </tr>
                          ) : (
                            filteredUsers.map((u) => {
                              const isBusy = busyKey === `role-${u.uid}`;
                              return (
                                <tr key={u.uid} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3">
                                    <div className="font-medium text-slate-900">{u.displayName}</div>
                                    <div className="text-[11px] text-slate-500">{u.email}</div>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-800">
                                    {u.activeRole === 'employer' ? 'Employer' : 'Employee'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span
                                      className={`font-medium capitalize ${
                                        u.ekycStatus === 'verified'
                                          ? 'text-emerald-700'
                                          : u.ekycStatus === 'pending'
                                            ? 'text-amber-700'
                                            : 'text-slate-500'
                                      }`}
                                    >
                                      {u.ekycStatus}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                                    {u.jobsPostedCount}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                                    {u.applicationsCount}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                                    {u.worksitesCount}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                    {formatShortDate(u.createdAt)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {!canEditData ? (
                                      <span className="text-[11px] text-slate-400">Read-only</span>
                                    ) : (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => setEditTarget({ type: 'user', record: u })}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 rounded cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" aria-hidden="true" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleUpdateUserRole(
                                            u.uid,
                                            u.displayName,
                                            u.activeRole === 'employer' ? 'worker' : 'employer'
                                          )
                                        }
                                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                      >
                                        Set {u.activeRole === 'employer' ? 'Employee' : 'Employer'}
                                      </button>
                                    </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 5. SMALL SHOPS & WORKSITES */}
                {activeSection === 'shops' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                          type="text"
                          value={shopSearch}
                          onChange={(e) => setShopSearch(e.target.value)}
                          placeholder="Search Kirana, paan shop, GST/Udyam, or address…"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {filteredWorksites.length} enrolled shops & worksites
                      </span>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                            <th className="py-2.5 px-3 font-medium">Shop / Business</th>
                            <th className="py-2.5 px-3 font-medium">Proof / GST / Udyam</th>
                            <th className="py-2.5 px-3 font-medium">Owner / Manager</th>
                            <th className="py-2.5 px-3 font-medium">Address</th>
                            <th className="py-2.5 px-3 font-medium text-right">Geofence</th>
                            <th className="py-2.5 px-3 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredWorksites.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-10 text-center text-slate-500">
                                No enrolled shops or worksites match your search.
                              </td>
                            </tr>
                          ) : (
                            filteredWorksites.map((site) => {
                              const isBusy = busyKey === `del-site-${site.id}`;
                              const confirming = confirmDeleteKey === `site-${site.id}`;
                              return (
                                <tr key={site.id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3">
                                    <div className="font-medium text-slate-900">{site.businessName}</div>
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                      Site #{site.id} · {formatShortDate(site.createdAt)}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700">
                                    {site.gstNumber}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="text-slate-900">{site.siteManagerName}</div>
                                    <div className="text-[11px] text-slate-500">{site.ownerEmail}</div>
                                  </td>
                                  <td className="py-2.5 px-3 max-w-[240px] text-slate-600 truncate">
                                    {site.address}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                    {site.geofenceRadiusMeters} m
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {!canEditData ? (
                                      <span className="text-[11px] text-slate-400">Read-only</span>
                                    ) : confirming ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <span className="text-[11px] text-red-700">Remove?</span>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleDeleteWorksite(site.id, site.businessName)}
                                          className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                        >
                                          Confirm
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(null)}
                                          className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setEditTarget({ type: 'worksite', record: site })}
                                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 rounded cursor-pointer"
                                        >
                                          <Pencil className="w-3 h-3" aria-hidden="true" />
                                          <span>Edit GST/Shop</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => setConfirmDeleteKey(`site-${site.id}`)}
                                          className="px-2.5 py-1 text-[11px] font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                                        >
                                          Remove
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 6. ESCROW & PAYOUTS */}
                {activeSection === 'escrow' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                        <span className="text-slate-700">
                          Locked: <strong className="text-amber-700">{formatInr(data.metrics.escrowLockedInr)}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">/</span>
                        <span className="text-slate-700">
                          Released: <strong className="text-emerald-700">{formatInr(data.metrics.escrowReleasedInr)}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">/</span>
                        <span className="text-slate-700">
                          Refunded: <strong className="text-slate-900">{formatInr(data.metrics.escrowRefundedInr)}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">/</span>
                        <span className="text-slate-700">
                          Platform Fees: <strong className="text-slate-900">{formatInr(data.metrics.platformRevenueInr)}</strong>
                        </span>
                      </div>

                      <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
                        {(['all', 'locked', 'released', 'refunded'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEscrowFilter(st)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                              escrowFilter === st
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                            <th className="py-2.5 px-3 font-medium">Entry</th>
                            <th className="py-2.5 px-3 font-medium">Shift / Hire</th>
                            <th className="py-2.5 px-3 font-medium">Employer & Worker</th>
                            <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                            <th className="py-2.5 px-3 font-medium text-right">Fee</th>
                            <th className="py-2.5 px-3 font-medium">Status & Ref</th>
                            <th className="py-2.5 px-3 font-medium text-right">Governance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredEscrow.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-slate-500">
                                No escrow ledger entries match this filter.
                              </td>
                            </tr>
                          ) : (
                            filteredEscrow.map((entry) => {
                              const isBusy = busyKey === `escrow-${entry.id}`;
                              return (
                                <tr key={entry.id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                                    #{entry.id}
                                  </td>
                                  <td className="py-2.5 px-3 max-w-[220px]">
                                    <div className="font-medium text-slate-900 truncate">
                                      {entry.shiftTitle}
                                    </div>
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                      {formatShortDate(entry.createdAt)}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="text-slate-900">{entry.employerName}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {entry.workerName ? `Worker: ${entry.workerName}` : entry.employerEmail}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                    {formatInr(entry.amountInr)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                    {formatInr(entry.platformFeeInr)}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span
                                      className={`font-medium capitalize ${
                                        entry.status === 'released'
                                          ? 'text-emerald-700'
                                          : entry.status === 'locked'
                                            ? 'text-amber-700'
                                            : 'text-slate-600'
                                      }`}
                                    >
                                      {entry.status}
                                    </span>
                                    {entry.upiReference && (
                                      <span className="text-[11px] font-mono text-slate-500">
                                        {' '}
                                        · {entry.upiReference}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {entry.status === 'locked' ? (
                                      !canEditBills ? (
                                        <span className="text-[11px] text-slate-400">Primary Admin only</span>
                                      ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleUpdateEscrow(entry.id, 'released')}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                                        >
                                          <Check className="w-3 h-3" aria-hidden="true" />
                                          Release UPI
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleUpdateEscrow(entry.id, 'refunded')}
                                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                                        >
                                          Refund
                                        </button>
                                      </div>
                                      )
                                    ) : (
                                      <span className="text-[11px] text-slate-400">Settled</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {/* 1B. GOOGLE MAPS INSIGHTS */}
                {activeSection === 'insights' && (
                  <AdminInsightsMap
                    data={data}
                    onNotify={onNotify}
                    onJumpSection={(section) => onChangeSection(section)}
                  />
                )}
                {/* 1C. COMPLIANCE & AI SENTINEL DESK */}
                {activeSection === 'compliance' && (
                  <AdminComplianceSentinelPanel
                    data={data}
                    canEditData={canEditData}
                    onNotify={onNotify}
                  />
                )}
                {/* 7. ACCESS & ROLES */}
                {activeSection === 'access' && (
                  <AdminAccessPanel
                    config={data.accessConfig}
                    viewerRole={viewerRole}
                    onSaved={async () => {
                      await loadOverview(true);
                      await onWorkspaceRefresh();
                    }}
                    onNotify={onNotify}
                  />
                )}
                {/* 8. BANK & GST SETTINGS */}
                {activeSection === 'bank_gst' && (
                  <AdminBankGstPanel
                    settings={data.platformSettings}
                    readOnly={!canEditBills}
                    onSaved={async () => {
                      await loadOverview(true);
                    }}
                    onNotify={onNotify}
                  />
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Unified Admin Record Editor Modal */}
      <AdminEditRecordModal
        target={editTarget}
        categories={JOB_CATEGORY_GROUPS.flatMap((g) => g.categories)}
        onClose={() => setEditTarget(null)}
        onSaved={async (message) => {
          onNotify(message, 'success');
          await loadOverview(true);
          await onWorkspaceRefresh();
        }}
      />

      {/* Selfie Preview Lightbox */}
      {previewSelfie && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Live face verification selfie for ${previewSelfie.name}`}
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">{previewSelfie.name}</span>
              <button
                type="button"
                onClick={() => setPreviewSelfie(null)}
                aria-label="Close face preview"
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center">
              <img
                src={previewSelfie.url}
                alt={`Face verification photo for ${previewSelfie.name}`}
                referrerPolicy="no-referrer"
                className="max-h-72 rounded-lg object-cover border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
