import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Inbox,
  ListTodo,
  Loader2,
  Mail,
  Paperclip,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Send,
  StickyNote,
  Table2,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  CalendarWorkspacePanel,
  ContactsWorkspacePanel,
  FirestoreCompliancePanel,
  FormsWorkspacePanel,
} from './WorkspaceExtendedPanels.tsx';
import {
  DocsWorkspacePanel,
  TasksWorkspacePanel,
} from './WorkspaceDocsTasksPanels.tsx';
import { WorkspaceSlidesPanel } from './WorkspaceSlidesPanel.tsx';
import { WorkspaceClassroomPanel } from './WorkspaceClassroomPanel.tsx';
import {
  WorkspaceMeetPanel,
  WorkspaceNotesKeepPanel,
} from './WorkspaceMeetNotesPanel.tsx';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  signInWithGoogleWorkspace,
  subscribeWorkspaceToken,
} from '../lib/firebase.ts';
import {
  WorkspaceAuthError,
  appendRowsToSpreadsheet,
  createDailyJobsSpreadsheet,
  createDriveTextFile,
  formatDriveMimeLabel,
  getGmailMessageDetail,
  getSpreadsheetMetadata,
  listDriveFiles,
  listGmailMessages,
  openGooglePicker,
  readSheetValues,
  sendGmailMessage,
  trashDriveFile,
  type DriveFileRecord,
  type GmailMessageDetail,
  type GmailMessageSummary,
  type PickedDriveFile,
  type SpreadsheetMetadata,
} from '../lib/googleWorkspace.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';
import { HERO_IMAGES } from '../lib/jobVisuals.ts';
import { ValidatedImage } from './ValidatedImage.tsx';

interface GoogleWorkspaceHubProps {
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onNotify?: (notice: { type: 'success' | 'error'; text: string }) => void;
}

type WorkspaceSubTab =
  | 'sheets'
  | 'slides'
  | 'classroom'
  | 'meet'
  | 'notes'
  | 'drive'
  | 'docs'
  | 'tasks'
  | 'gmail'
  | 'calendar'
  | 'forms'
  | 'contacts'
  | 'firestore';
type DatasetKey = 'jobs' | 'my_jobs' | 'applicants' | 'my_applications' | 'escrow';

interface PendingConfirmation {
  title: string;
  description: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  tone: 'primary' | 'danger';
  execute: () => Promise<void>;
}

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

function buildDatasetTable(
  workspace: WorkspaceBootstrap,
  key: DatasetKey
): { label: string; tabName: string; headers: string[]; rows: (string | number)[][] } {
  if (key === 'my_jobs') {
    return {
      label: 'My Posted Jobs',
      tabName: 'My Posted Jobs',
      headers: ['Job ID', 'Title', 'Company', 'Category', 'City', 'State', 'Min Pay (INR)', 'Max Pay (INR)', 'Period', 'Status', 'Applicants', 'HR Phone'],
      rows: workspace.myEmployerJobs.map((j) => [
        j.id,
        j.title,
        j.companyName,
        j.category,
        j.city,
        j.state,
        j.salaryMinInr,
        j.salaryMaxInr,
        j.salaryPeriod,
        j.status,
        j.applicantCount ?? 0,
        j.hrPhone,
      ]),
    };
  }
  if (key === 'applicants') {
    return {
      label: 'Employer Applicants Pipeline',
      tabName: 'Applicants',
      headers: ['App ID', 'Applicant Name', 'Phone', 'Role', 'Location', 'Job Title', 'Status', 'Applied At'],
      rows: workspace.employerApplications.map((a) => [
        a.id,
        a.applicantName,
        a.applicantPhone,
        a.preferredRole,
        a.applicantLocation,
        a.job?.title || `Job #${a.jobId}`,
        a.status,
        new Date(a.appliedAt).toLocaleDateString('en-IN'),
      ]),
    };
  }
  if (key === 'my_applications') {
    return {
      label: 'My Job Applications',
      tabName: 'My Applications',
      headers: ['App ID', 'Job Title', 'Company', 'City', 'HR Contact', 'Status', 'Applied Date'],
      rows: workspace.myApplications.map((a) => [
        a.id,
        a.job?.title || `Job #${a.jobId}`,
        a.job?.companyName || '-',
        a.job?.city || '-',
        a.job?.hrPhone || '-',
        a.status,
        new Date(a.appliedAt).toLocaleDateString('en-IN'),
      ]),
    };
  }
  if (key === 'escrow') {
    return {
      label: 'Shift Escrow & UPI Payouts',
      tabName: 'Escrow Ledger',
      headers: ['Entry ID', 'Shift Title', 'Worker', 'Amount (INR)', 'Platform Fee (INR)', 'Status', 'UPI Ref', 'Date'],
      rows: workspace.escrowEntries.map((e) => [
        e.id,
        e.shiftTitle || `Shift #${e.shiftId}`,
        e.workerName || '-',
        e.amountInr,
        e.platformFeeInr,
        e.status,
        e.upiReference || '-',
        new Date(e.createdAt).toLocaleDateString('en-IN'),
      ]),
    };
  }
  return {
    label: 'Pan-India Job Listings',
    tabName: 'Job Listings',
    headers: ['Job ID', 'Title', 'Company', 'Category', 'City', 'State', 'Min Pay (INR)', 'Max Pay (INR)', 'Period', 'Shift Timing', 'HR Name', 'HR Phone'],
    rows: workspace.jobListings.slice(0, 60).map((j) => [
      j.id,
      j.title,
      j.companyName,
      j.category,
      j.city,
      j.state,
      j.salaryMinInr,
      j.salaryMaxInr,
      j.salaryPeriod,
      j.shiftTiming,
      j.hrName,
      j.hrPhone,
    ]),
  };
}

function rowsToCsv(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\r\n'
  );
}

function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const GoogleWorkspaceHub: React.FC<GoogleWorkspaceHubProps> = ({
  workspace,
  role,
  onNotify,
}) => {
  const [accessToken, setAccessToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [connecting, setConnecting] = useState(false);
  const [subTab, setSubTab] = useState<WorkspaceSubTab>('sheets');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Confirmation modal state (mandatory before any mutating/destructive operation)
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  // Google Sheets state
  const [datasetKey, setDatasetKey] = useState<DatasetKey>(
    role === 'employer' ? 'applicants' : 'jobs'
  );
  const [newSheetTitle, setNewSheetTitle] = useState(
    `Daily Jobs — ${role === 'employer' ? 'Hiring Tracker' : 'Job Tracker'} (${new Date().toLocaleDateString('en-IN')})`
  );
  const [selectedSheetMeta, setSelectedSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedSheetTab, setSelectedSheetTab] = useState<string>('');
  const [sheetPreviewRows, setSheetPreviewRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [recentSpreadsheets, setRecentSpreadsheets] = useState<DriveFileRecord[]>([]);

  // Google Drive & Google Picker state
  const [driveFiles, setDriveFiles] = useState<DriveFileRecord[]>([]);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveFilter, setDriveFilter] = useState<'all' | 'spreadsheets' | 'documents'>('all');
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [pickedFiles, setPickedFiles] = useState<PickedDriveFile[]>([]);
  const [launchingPicker, setLaunchingPicker] = useState(false);

  // Gmail state
  const [gmailQuery, setGmailQuery] = useState('');
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingGmail, setLoadingGmail] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<GmailMessageDetail | null>(null);
  const [loadingEmailBody, setLoadingEmailBody] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  useEffect(() => {
    setAccessToken(getWorkspaceAccessToken());
    return subscribeWorkspaceToken((tok) => setAccessToken(tok));
  }, []);

  const reportNotice = useCallback(
    (type: 'success' | 'error', text: string) => {
      setStatusMessage({ type, text });
      onNotify?.({ type, text });
    },
    [onNotify]
  );

  const handleWorkspaceError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof WorkspaceAuthError) {
        clearWorkspaceAccessToken();
        reportNotice(
          'error',
          'Your Google Workspace session expired or needs permission approval. Click "Sign in with Google" to reconnect.'
        );
        return;
      }
      reportNotice('error', err instanceof Error ? err.message : fallback);
    },
    [reportNotice]
  );

  const handleConnectWorkspace = async () => {
    setConnecting(true);
    setStatusMessage(null);
    try {
      const { accessToken: token } = await signInWithGoogleWorkspace(true);
      if (token) {
        reportNotice(
          'success',
          'Connected to Google Sheets, Drive, Gmail, and Google Picker for this session.'
        );
      } else {
        reportNotice(
          'error',
          'Google Sign-In completed, but no Workspace OAuth token was returned. Please try again and approve permissions.'
        );
      }
    } catch (err) {
      reportNotice(
        'error',
        err instanceof Error ? err.message : 'Unable to connect Google Workspace.'
      );
    } finally {
      setConnecting(false);
    }
  };

  // Load Drive spreadsheets list for quick Sheets selection
  const fetchRecentSpreadsheets = useCallback(
    async (token: string) => {
      try {
        const files = await listDriveFiles(token, { filter: 'spreadsheets', pageSize: 10 });
        setRecentSpreadsheets(files);
      } catch (err) {
        handleWorkspaceError(err, 'Could not load recent spreadsheets from Drive.');
      }
    },
    [handleWorkspaceError]
  );

  const fetchDriveList = useCallback(
    async (
      token: string,
      searchVal = driveSearch,
      filterVal: 'all' | 'spreadsheets' | 'documents' = driveFilter
    ) => {
      setLoadingDrive(true);
      try {
        const files = await listDriveFiles(token, {
          search: searchVal,
          filter: filterVal,
          pageSize: 20,
        });
        setDriveFiles(files);
      } catch (err) {
        handleWorkspaceError(err, 'Unable to load Google Drive files.');
      } finally {
        setLoadingDrive(false);
      }
    },
    [driveFilter, driveSearch, handleWorkspaceError]
  );

  const fetchGmailInbox = useCallback(
    async (token: string, q = gmailQuery) => {
      setLoadingGmail(true);
      try {
        const msgs = await listGmailMessages(token, q, 12);
        setGmailMessages(msgs);
      } catch (err) {
        handleWorkspaceError(err, 'Unable to fetch Gmail messages.');
      } finally {
        setLoadingGmail(false);
      }
    },
    [gmailQuery, handleWorkspaceError]
  );

  useEffect(() => {
    if (!accessToken) return;
    if (subTab === 'sheets') {
      void fetchRecentSpreadsheets(accessToken);
    } else if (subTab === 'drive') {
      void fetchDriveList(accessToken);
    } else if (subTab === 'gmail') {
      void fetchGmailInbox(accessToken);
    }
  }, [accessToken, subTab, fetchRecentSpreadsheets, fetchDriveList, fetchGmailInbox]);

  const loadSpreadsheetAndPreview = useCallback(
    async (token: string, spreadsheetId: string, preferredTab?: string) => {
      setLoadingSheet(true);
      try {
        const meta = await getSpreadsheetMetadata(token, spreadsheetId);
        setSelectedSheetMeta(meta);
        const tabToRead =
          preferredTab && meta.sheets.some((s) => s.title === preferredTab)
            ? preferredTab
            : meta.sheets[0]?.title || '';
        setSelectedSheetTab(tabToRead);
        if (tabToRead) {
          const rows = await readSheetValues(token, spreadsheetId, tabToRead, 'A1:L40');
          setSheetPreviewRows(rows);
        } else {
          setSheetPreviewRows([]);
        }
      } catch (err) {
        handleWorkspaceError(err, 'Could not read spreadsheet metadata or rows.');
      } finally {
        setLoadingSheet(false);
      }
    },
    [handleWorkspaceError]
  );

  const handleTabChange = async (tabName: string) => {
    if (!accessToken || !selectedSheetMeta) return;
    setSelectedSheetTab(tabName);
    setLoadingSheet(true);
    try {
      const rows = await readSheetValues(accessToken, selectedSheetMeta.spreadsheetId, tabName, 'A1:L40');
      setSheetPreviewRows(rows);
    } catch (err) {
      handleWorkspaceError(err, 'Unable to read rows from the selected tab.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleLaunchPicker = async (mode: 'all' | 'spreadsheets' | 'documents') => {
    if (!accessToken) return;
    setLaunchingPicker(true);
    try {
      const res = await openGooglePicker(accessToken, {
        mode,
        title:
          mode === 'spreadsheets'
            ? 'Select a Google Sheet for Daily Jobs'
            : 'Pick Resumes, KYC Docs, or Sheets from Google Drive',
      });
      if (res.action === 'picked' && res.docs.length > 0) {
        setPickedFiles((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const merged = [...res.docs.filter((d) => !existingIds.has(d.id)), ...prev];
          return merged;
        });

        const first = res.docs[0];
        if (
          mode === 'spreadsheets' ||
          first.mimeType === 'application/vnd.google-apps.spreadsheet'
        ) {
          setSubTab('sheets');
          await loadSpreadsheetAndPreview(accessToken, first.id);
          reportNotice('success', `Loaded "${first.name}" via Google Picker.`);
        } else {
          reportNotice(
            'success',
            `Picked ${res.docs.length} file${res.docs.length > 1 ? 's' : ''} from Google Drive via Google Picker.`
          );
        }
      }
    } catch (err) {
      handleWorkspaceError(err, 'Unable to open Google Picker.');
    } finally {
      setLaunchingPicker(false);
    }
  };

  const selectedDataset = useMemo(
    () => buildDatasetTable(workspace, datasetKey),
    [workspace, datasetKey]
  );

  const requestCreateSpreadsheet = () => {
    if (!accessToken) return;
    const title = newSheetTitle.trim() || `Daily Jobs — ${selectedDataset.label}`;
    const totalRows = selectedDataset.rows.length;
    setConfirmation({
      title: 'Confirm Creating New Google Sheet',
      description:
        'This will create a new spreadsheet in your Google Drive and write your Daily Jobs data into it.',
      details: [
        { label: 'Spreadsheet Title', value: title },
        { label: 'Worksheet Tab', value: selectedDataset.tabName },
        { label: 'Dataset', value: selectedDataset.label },
        { label: 'Rows to Write', value: `${totalRows} data rows + 1 header row` },
      ],
      confirmLabel: 'Create Google Sheet',
      tone: 'primary',
      execute: async () => {
        const created = await createDailyJobsSpreadsheet(accessToken, title, selectedDataset.tabName, [
          selectedDataset.headers,
          ...selectedDataset.rows,
        ]);
        await loadSpreadsheetAndPreview(accessToken, created.spreadsheetId, created.sheetTitle);
        await fetchRecentSpreadsheets(accessToken);
        reportNotice(
          'success',
          `Created "${created.title}" with ${created.rowsWritten} rows in Google Sheets.`
        );
      },
    });
  };

  const requestAppendToSheet = () => {
    if (!accessToken || !selectedSheetMeta || !selectedSheetTab) return;
    const rowsToWrite =
      sheetPreviewRows.length === 0
        ? [selectedDataset.headers, ...selectedDataset.rows]
        : selectedDataset.rows;

    setConfirmation({
      title: 'Confirm Appending Rows to Google Sheet',
      description:
        'This will append Daily Jobs records to the end of the selected tab in your Google Sheet.',
      details: [
        { label: 'Target Spreadsheet', value: selectedSheetMeta.title },
        { label: 'Target Tab', value: selectedSheetTab },
        { label: 'Dataset', value: selectedDataset.label },
        { label: 'Rows to Append', value: `${rowsToWrite.length} rows` },
      ],
      confirmLabel: 'Append Rows Now',
      tone: 'primary',
      execute: async () => {
        const res = await appendRowsToSpreadsheet(
          accessToken,
          selectedSheetMeta.spreadsheetId,
          selectedSheetTab,
          rowsToWrite
        );
        await handleTabChange(selectedSheetTab);
        reportNotice(
          'success',
          `Appended ${res.updatedRows} rows to "${selectedSheetMeta.title}" (${selectedSheetTab}).`
        );
      },
    });
  };

  const requestSaveCsvToDrive = () => {
    if (!accessToken) return;
    const csvContent = rowsToCsv(selectedDataset.headers, selectedDataset.rows);
    const filename = `DailyJobs_${selectedDataset.tabName.replace(/\s+/g, '_')}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    setConfirmation({
      title: 'Confirm Upload to Google Drive',
      description: 'This will create and save a new CSV file directly in your Google Drive.',
      details: [
        { label: 'File Name', value: filename },
        { label: 'Format', value: 'CSV (text/csv)' },
        { label: 'Records Included', value: `${selectedDataset.rows.length} rows` },
      ],
      confirmLabel: 'Save to Google Drive',
      tone: 'primary',
      execute: async () => {
        const created = await createDriveTextFile(accessToken, filename, csvContent, 'text/csv');
        await fetchDriveList(accessToken);
        reportNotice('success', `Saved "${created.name}" to your Google Drive.`);
      },
    });
  };

  const requestTrashDriveFile = (file: DriveFileRecord) => {
    if (!accessToken) return;
    setConfirmation({
      title: 'Move Google Drive File to Trash?',
      description:
        'This file will be moved to your Google Drive Trash. You can restore it from Google Drive Trash if needed.',
      details: [
        { label: 'File Name', value: file.name },
        { label: 'Type', value: formatDriveMimeLabel(file.mimeType) },
        { label: 'Last Modified', value: formatDateShort(file.modifiedTime) },
      ],
      confirmLabel: 'Move to Trash',
      tone: 'danger',
      execute: async () => {
        await trashDriveFile(accessToken, file.id);
        setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
        setPickedFiles((prev) => prev.filter((p) => p.id !== file.id));
        if (selectedSheetMeta?.spreadsheetId === file.id) {
          setSelectedSheetMeta(null);
          setSheetPreviewRows([]);
        }
        reportNotice('success', `Moved "${file.name}" to Google Drive Trash.`);
      },
    });
  };

  const handleOpenEmail = async (messageId: string) => {
    if (!accessToken) return;
    setLoadingEmailBody(true);
    try {
      const detail = await getGmailMessageDetail(accessToken, messageId);
      setSelectedEmail(detail);
    } catch (err) {
      handleWorkspaceError(err, 'Unable to load email content.');
    } finally {
      setLoadingEmailBody(false);
    }
  };

  const applyEmailTemplate = (template: 'interview' | 'followup' | 'payout') => {
    if (template === 'interview') {
      const topJob = workspace.myEmployerJobs[0] || workspace.jobListings[0];
      setComposeSubject(
        `Interview Invitation — ${topJob?.title || 'Daily Jobs Opening'} (${topJob?.city || 'India'})`
      );
      setComposeBody(
        `Namaste,\n\nWe reviewed your application on Daily Jobs for the ${
          topJob?.title || 'open'
        } role at ${topJob?.companyName || 'our worksite'} (${topJob?.locality || ''}, ${
          topJob?.city || ''
        }).\n\nPlease reply with your convenient time for a quick phone or in-person interview, or call HR directly at ${
          topJob?.hrPhone || workspace.user.phone || ''
        }.\n\nBest regards,\n${workspace.user.displayName}\nDaily Jobs`
      );
    } else if (template === 'followup') {
      const topApp = workspace.myApplications[0];
      setComposeSubject(
        `Application Follow-Up — ${topApp?.job?.title || 'Daily Jobs Application'}`
      );
      setComposeBody(
        `Hello HR Team,\n\nI recently applied on Daily Jobs for the ${
          topApp?.job?.title || 'job'
        } position${topApp?.job?.companyName ? ` at ${topApp.job.companyName}` : ''}. I am available to join immediately and can share my verified ID/resume.\n\nName: ${
          workspace.user.displayName
        }\nPhone: ${workspace.user.phone || workspace.myWorkerProfile?.phone || ''}\n\nThank you!`
      );
    } else {
      const latestEscrow = workspace.escrowEntries[0];
      setComposeSubject(
        `Daily Jobs Shift Settlement Summary${
          latestEscrow?.shiftTitle ? ` — ${latestEscrow.shiftTitle}` : ''
        }`
      );
      setComposeBody(
        `Hello,\n\nHere is the Daily Jobs shift payout update:\n- Shift: ${
          latestEscrow?.shiftTitle || 'Daily Wage Shift'
        }\n- Amount: ₹${(latestEscrow?.amountInr ?? 850).toLocaleString('en-IN')}\n- Status: ${
          latestEscrow?.status || 'Verified'
        }\n${
          latestEscrow?.upiReference ? `- UPI Reference: ${latestEscrow.upiReference}\n` : ''
        }\nSent via Daily Jobs.`
      );
    }
  };

  const attachPickedFileToEmail = (file: PickedDriveFile) => {
    const fileUrl = file.url || `https://drive.google.com/file/d/${file.id}/view`;
    setComposeBody((prev) =>
      `${prev ? `${prev.trim()}\n\n` : ''}Shared Google Drive Document: ${file.name}\n${fileUrl}`
    );
    setSubTab('gmail');
    reportNotice('success', `Inserted Google Drive link for "${file.name}" into your Gmail draft.`);
  };

  const requestSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const to = composeTo.trim();
    const subject = composeSubject.trim();
    const body = composeBody.trim();
    if (!to || !subject || !body) {
      reportNotice('error', 'Please fill in Recipient (To), Subject, and Message before sending.');
      return;
    }

    setConfirmation({
      title: 'Confirm Sending Email via Gmail',
      description:
        'Please review the recipient and message details carefully. Once confirmed, this email will be sent immediately from your Gmail account.',
      details: [
        { label: 'To', value: to },
        { label: 'Subject', value: subject },
        {
          label: 'Message Preview',
          value: body.length > 220 ? `${body.slice(0, 220)}…` : body,
        },
      ],
      confirmLabel: 'Send Email Now',
      tone: 'primary',
      execute: async () => {
        await sendGmailMessage(accessToken, { to, subject, body });
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        await fetchGmailInbox(accessToken);
        reportNotice('success', `Email sent via Gmail to ${to}.`);
      },
    });
  };

  const runConfirmedAction = async () => {
    if (!confirmation) return;
    setExecutingConfirm(true);
    try {
      await confirmation.execute();
      setConfirmation(null);
    } catch (err) {
      setConfirmation(null);
      handleWorkspaceError(err, 'Google Workspace action failed.');
    } finally {
      setExecutingConfirm(false);
    }
  };

  const datasetOptions: { key: DatasetKey; label: string; count: number }[] = [
    { key: 'jobs', label: 'Pan-India Job Listings', count: workspace.jobListings.length },
    { key: 'my_jobs', label: 'My Posted Jobs', count: workspace.myEmployerJobs.length },
    {
      key: 'applicants',
      label: 'Employer Applicants',
      count: workspace.employerApplications.length,
    },
    {
      key: 'my_applications',
      label: 'My Applications',
      count: workspace.myApplications.length,
    },
    { key: 'escrow', label: 'Shift Escrow & Payouts', count: workspace.escrowEntries.length },
  ];

  return (
    <div className="space-y-5">
      {/* Colorful Photo-Backed Workspace Header Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-indigo-200 shadow-sm min-h-[156px]">
        <ValidatedImage
          src={HERO_IMAGES.office}
          alt="Indian office and operations team collaborating on Google Workspace"
          className="w-full h-full min-h-[156px] object-cover absolute inset-0"
          fallbackLabel="Google Workspace Hub"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-950/92 via-teal-900/85 to-emerald-800/80" />
        <div className="relative p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              Google Workspace · Firebase Cloud · Indian Labor Compliance
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Google Workspace, Firebase Cloud &amp; Indian Labor Compliance
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/95 max-w-2xl">
              Manage Google Sheets, Slides, Classroom training batches, Google Meet video briefings,
              Keep-style Firestore shift notes, Drive, Picker, Docs, Tasks, Gmail, Calendar shifts
              (with OSH Code 2020 &amp; Code on Wages 2019 checks), Forms, Contacts, and Firebase
              Firestore cloud logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {accessToken ? (
              <>
                <button
                  type="button"
                  disabled={launchingPicker}
                  onClick={() => void handleLaunchPicker('all')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-900 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 rounded-xl shadow-xs cursor-pointer disabled:opacity-60 min-h-[42px]"
                >
                  {launchingPicker ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderOpen className="w-4 h-4" />
                  )}
                  <span>Open Google Picker</span>
                </button>
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => void handleConnectWorkspace()}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-xl backdrop-blur-xs cursor-pointer disabled:opacity-60 min-h-[42px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${connecting ? 'animate-spin' : ''}`} />
                  <span>Refresh Access</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnectWorkspace()}
                className="inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#3C4043] bg-white hover:bg-[#F8FAFD] border border-[#DADCE0] rounded-xl shadow-sm cursor-pointer disabled:opacity-60 min-h-[44px]"
              >
                <GoogleGIcon className="w-[18px] h-[18px]" />
                <span>{connecting ? 'Connecting…' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Navigation Bar (Color-coded per Google Workspace & Firebase tool) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          {
            id: 'sheets' as const,
            label: 'Sheets',
            icon: FileSpreadsheet,
            activeClass:
              'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800',
          },
          {
            id: 'slides' as const,
            label: 'Slides',
            icon: Presentation,
            activeClass:
              'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-amber-500 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900',
          },
          {
            id: 'classroom' as const,
            label: 'Classroom',
            icon: GraduationCap,
            activeClass:
              'bg-gradient-to-r from-emerald-700 to-green-600 text-white border-emerald-700 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-900',
          },
          {
            id: 'meet' as const,
            label: 'Meet',
            icon: Video,
            activeClass:
              'bg-gradient-to-r from-teal-700 to-cyan-600 text-white border-teal-700 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-900',
          },
          {
            id: 'notes' as const,
            label: 'Shift Notes',
            icon: StickyNote,
            activeClass:
              'bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-amber-500 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900',
          },
          {
            id: 'drive' as const,
            label: 'Drive & Picker',
            icon: HardDrive,
            activeClass:
              'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-blue-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-800',
          },
          {
            id: 'docs' as const,
            label: 'Docs',
            icon: FileText,
            activeClass:
              'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-indigo-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-800',
          },
          {
            id: 'tasks' as const,
            label: 'Tasks',
            icon: ListTodo,
            activeClass:
              'bg-gradient-to-r from-teal-600 to-cyan-600 text-white border-teal-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-800',
          },
          {
            id: 'gmail' as const,
            label: 'Gmail',
            icon: Mail,
            activeClass:
              'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-rose-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-800',
          },
          {
            id: 'calendar' as const,
            label: 'Calendar',
            icon: Calendar,
            activeClass:
              'bg-gradient-to-r from-amber-600 to-orange-600 text-white border-amber-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900',
          },
          {
            id: 'forms' as const,
            label: 'Forms',
            icon: ClipboardList,
            activeClass:
              'bg-gradient-to-r from-violet-600 to-purple-600 text-white border-violet-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-violet-50 hover:border-violet-300 hover:text-violet-800',
          },
          {
            id: 'contacts' as const,
            label: 'Contacts',
            icon: Users,
            activeClass:
              'bg-gradient-to-r from-sky-600 to-cyan-600 text-white border-sky-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-800',
          },
          {
            id: 'firestore' as const,
            label: 'Firebase & Labor Laws',
            icon: Database,
            activeClass:
              'bg-gradient-to-r from-orange-600 to-rose-600 text-white border-orange-600 shadow-xs',
            idleClass:
              'bg-white text-slate-700 border-slate-200 hover:bg-orange-50 hover:border-orange-300 hover:text-orange-800',
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-all cursor-pointer min-h-[40px] ${
                active ? tab.activeClass : tab.idleClass
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Firebase Firestore & Shift Notes work directly via Firebase Auth */}
      {subTab === 'firestore' ? (
        <FirestoreCompliancePanel onNotify={reportNotice} />
      ) : subTab === 'notes' ? (
        <WorkspaceNotesKeepPanel
          workspace={workspace}
          role={role}
          onRequestConfirm={setConfirmation}
          onNotify={reportNotice}
        />
      ) : !accessToken ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-5 shadow-xs">
          <div className="max-w-lg mx-auto space-y-2">
            <h2 className="text-lg font-bold text-slate-900">
              Authorize Google Workspace for This Session
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              For your security, your Google Workspace OAuth token is kept strictly in browser
              memory and cleared on sign-out or page refresh. Sign in with Google to access Sheets,
              Slides, Classroom, Meet, Drive, Picker, Docs, Tasks, Gmail, Calendar, Forms, and
              Contacts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left max-w-4xl mx-auto">
            {[
              {
                icon: FileSpreadsheet,
                title: 'Sheets & Drive Picker',
                desc: 'Export jobs, applicants, or payouts and pick resumes or KYC PDFs.',
                color: 'text-emerald-700',
              },
              {
                icon: Calendar,
                title: 'Calendar + Labor Guard',
                desc: 'Schedule shifts with live OSH Code 2020 (8h/2× OT) compliance audits.',
                color: 'text-blue-700',
              },
              {
                icon: ClipboardList,
                title: 'Google Forms',
                desc: 'Generate Indian Labor Law 18+ intake forms and inspect responses.',
                color: 'text-indigo-700',
              },
              {
                icon: Users,
                title: 'Contacts & Gmail',
                desc: 'Sync HR & worker contacts and send confirmation-gated emails.',
                color: 'text-rose-700',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5"
                >
                  <div className={`flex items-center gap-2 text-xs font-bold ${item.color}`}>
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="pt-1">
            <button
              type="button"
              disabled={connecting}
              onClick={() => void handleConnectWorkspace()}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#3C4043] bg-white hover:bg-[#F8FAFD] border border-[#DADCE0] rounded-xl shadow-xs cursor-pointer disabled:opacity-60"
            >
              <GoogleGIcon className="w-5 h-5" />
              <span>{connecting ? 'Connecting Google Workspace…' : 'Sign in with Google'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>

          {/* ---------------------------------------------------------------
              TAB 1: GOOGLE SHEETS
          --------------------------------------------------------------- */}
          {subTab === 'sheets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Export / Sync Controls */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Export Daily Jobs Data to Google Sheets
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Choose a dataset to create a new spreadsheet or append to an existing sheet.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 block">
                      Daily Jobs Dataset
                    </label>
                    <select
                      value={datasetKey}
                      onChange={(e) => setDatasetKey(e.target.value as DatasetKey)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                    >
                      {datasetOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label} ({opt.count} records)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 block">
                      New Spreadsheet Name
                    </label>
                    <input
                      type="text"
                      value={newSheetTitle}
                      onChange={(e) => setNewSheetTitle(e.target.value)}
                      placeholder="e.g. Daily Jobs Hiring Tracker"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={requestCreateSpreadsheet}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer min-h-[42px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create New Sheet</span>
                    </button>
                    <button
                      type="button"
                      disabled={launchingPicker}
                      onClick={() => void handleLaunchPicker('spreadsheets')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl cursor-pointer min-h-[42px]"
                    >
                      <FolderOpen className="w-4 h-4 text-emerald-700" />
                      <span>Pick Existing Sheet</span>
                    </button>
                  </div>
                </div>

                {/* Recent Spreadsheets in Google Drive */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">Recent Google Sheets</h3>
                    <button
                      type="button"
                      onClick={() => void fetchRecentSpreadsheets(accessToken)}
                      className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>

                  {recentSpreadsheets.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      No spreadsheets listed yet. Create one above or choose one with Google Picker.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {recentSpreadsheets.map((file) => {
                        const isSelected = selectedSheetMeta?.spreadsheetId === file.id;
                        return (
                          <div
                            key={file.id}
                            className="py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {file.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Modified {formatDateShort(file.modifiedTime)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void loadSpreadsheetAndPreview(accessToken, file.id)}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer shrink-0 ${
                                isSelected
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {isSelected ? 'Loaded' : 'Inspect'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Live Spreadsheet Viewer & Append */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                {!selectedSheetMeta ? (
                  <div className="py-12 text-center space-y-3">
                    <Table2 className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="text-sm font-bold text-slate-900">
                      Select or Create a Google Sheet to Inspect Live Rows
                    </div>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Worksheet tab names are automatically discovered from the spreadsheet metadata
                      so you can read and append to the exact tab you want.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 truncate">
                          {selectedSheetMeta.title}
                        </h3>
                        <a
                          href={selectedSheetMeta.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline mt-0.5"
                        >
                          <span>Open in Google Sheets</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Select worksheet tab"
                          value={selectedSheetTab}
                          onChange={(e) => void handleTabChange(e.target.value)}
                          className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          {selectedSheetMeta.sheets.map((s) => (
                            <option key={s.sheetId} value={s.title}>
                              Tab: {s.title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={requestAppendToSheet}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Append {selectedDataset.label}</span>
                        </button>
                      </div>
                    </div>

                    {loadingSheet ? (
                      <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        <span>Loading worksheet rows…</span>
                      </div>
                    ) : sheetPreviewRows.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        This worksheet tab is currently empty. Use &ldquo;Append&rdquo; above to
                        populate it with Daily Jobs data.
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                              {sheetPreviewRows[0].map((header, idx) => (
                                <th
                                  key={idx}
                                  className="px-3 py-2 font-semibold text-slate-700 whitespace-nowrap"
                                >
                                  {header || `Col ${idx + 1}`}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sheetPreviewRows.slice(1, 26).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-50/70">
                                {sheetPreviewRows[0].map((_, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className="px-3 py-2 text-slate-700 whitespace-nowrap max-w-[220px] truncate font-mono tabular-nums"
                                  >
                                    {row[cIdx] ?? ''}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ---------------------------------------------------------------
              TAB 2: GOOGLE DRIVE & GOOGLE PICKER
          --------------------------------------------------------------- */}
          {subTab === 'drive' && (
            <div className="space-y-5">
              {/* Google Picker Action Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Google Picker — Select Resumes, KYC Docs &amp; Sheets
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Pick files directly from your Google Drive or upload new documents, then open
                      them in Sheets or attach links to Gmail messages.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={launchingPicker}
                      onClick={() => void handleLaunchPicker('all')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-xl cursor-pointer disabled:opacity-60 min-h-[42px]"
                    >
                      {launchingPicker ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <FolderOpen className="w-4 h-4" />
                      )}
                      <span>Pick from Google Drive</span>
                    </button>
                    <button
                      type="button"
                      onClick={requestSaveCsvToDrive}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl cursor-pointer min-h-[42px]"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Save {selectedDataset.label} CSV</span>
                    </button>
                  </div>
                </div>

                {pickedFiles.length > 0 && (
                  <div className="border-t border-slate-100 pt-3.5 space-y-2">
                    <div className="text-xs font-bold text-slate-700">
                      Selected via Google Picker ({pickedFiles.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {pickedFiles.map((file) => (
                        <div
                          key={file.id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {file.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {formatDriveMimeLabel(file.mimeType)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {file.mimeType === 'application/vnd.google-apps.spreadsheet' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSubTab('sheets');
                                  void loadSpreadsheetAndPreview(accessToken, file.id);
                                }}
                                className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                              >
                                Open Sheet
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => attachPickedFileToEmail(file)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>Email Link</span>
                            </button>
                            {file.url && (
                              <a
                                href={file.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 text-slate-600 hover:text-slate-900"
                                title="Open in Google Drive"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Browse & Search Google Drive Files */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchDriveList(accessToken, driveSearch, driveFilter);
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <div className="relative flex-1 flex items-center">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={driveSearch}
                      onChange={(e) => setDriveSearch(e.target.value)}
                      placeholder="Search your Google Drive files by name…"
                      className="w-full pl-10 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                    />
                  </div>
                  <select
                    value={driveFilter}
                    onChange={(e) => {
                      const next = e.target.value as 'all' | 'spreadsheets' | 'documents';
                      setDriveFilter(next);
                      void fetchDriveList(accessToken, driveSearch, next);
                    }}
                    className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
                  >
                    <option value="all">All Drive Files</option>
                    <option value="spreadsheets">Google Sheets Only</option>
                    <option value="documents">Docs, PDFs &amp; CSV</option>
                  </select>
                  <button
                    type="submit"
                    disabled={loadingDrive}
                    className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {loadingDrive ? 'Loading…' : 'Search Drive'}
                  </button>
                </form>

                {loadingDrive ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>Fetching Google Drive files…</span>
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No Google Drive files matched your current filter.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {file.name}
                            </div>
                            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                              <span>{formatDriveMimeLabel(file.mimeType)}</span>
                              <span aria-hidden="true">·</span>
                              <span>Modified {formatDateShort(file.modifiedTime)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {file.mimeType === 'application/vnd.google-apps.spreadsheet' && (
                            <button
                              type="button"
                              onClick={() => {
                                setSubTab('sheets');
                                void loadSpreadsheetAndPreview(accessToken, file.id);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                            >
                              Inspect in Sheets
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              attachPickedFileToEmail({
                                id: file.id,
                                name: file.name,
                                mimeType: file.mimeType,
                                url: file.webViewLink,
                              })
                            }
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                          >
                            Share via Gmail
                          </button>
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => requestTrashDriveFile(file)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Trash</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------------------------------------------------------
              TAB 3: GMAIL
          --------------------------------------------------------------- */}
          {subTab === 'gmail' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Inbox & Reader */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void fetchGmailInbox(accessToken, gmailQuery);
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <div className="relative flex-1 flex items-center">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        type="text"
                        value={gmailQuery}
                        onChange={(e) => setGmailQuery(e.target.value)}
                        placeholder="Search Gmail (e.g. interview, job, salary, from:hr)…"
                        className="w-full pl-10 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loadingGmail}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-xl cursor-pointer disabled:opacity-60"
                    >
                      {loadingGmail ? 'Searching…' : 'Search Mail'}
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: 'Recent Inbox', q: '' },
                      { label: 'Jobs & Hiring', q: 'job OR hiring OR interview' },
                      { label: 'Payouts & UPI', q: 'UPI OR salary OR invoice' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setGmailQuery(preset.q);
                          void fetchGmailInbox(accessToken, preset.q);
                        }}
                        className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {loadingGmail ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                      <span>Loading Gmail messages…</span>
                    </div>
                  ) : gmailMessages.length === 0 ? (
                    <div className="py-10 text-center space-y-2 text-xs text-slate-500">
                      <Inbox className="w-6 h-6 text-slate-400 mx-auto" />
                      <div>No Gmail messages matched this search.</div>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
                      {gmailMessages.map((msg) => {
                        const active = selectedEmail?.id === msg.id;
                        return (
                          <button
                            key={msg.id}
                            type="button"
                            onClick={() => void handleOpenEmail(msg.id)}
                            className={`w-full text-left py-3 px-2.5 rounded-lg transition-colors cursor-pointer ${
                              active ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {msg.subject}
                              </span>
                              <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                                {formatDateShort(msg.date)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 truncate mt-0.5">
                              {msg.from}
                            </div>
                            <div className="text-xs text-slate-500 truncate mt-1">
                              {msg.snippet}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Email Reading Pane */}
                {(loadingEmailBody || selectedEmail) && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
                    {loadingEmailBody ? (
                      <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-600">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        <span>Opening email…</span>
                      </div>
                    ) : selectedEmail ? (
                      <>
                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900">
                              {selectedEmail.subject}
                            </h3>
                            <div className="text-xs text-slate-600 mt-1">
                              From: <span className="font-medium">{selectedEmail.from}</span>
                            </div>
                            {selectedEmail.date && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {selectedEmail.date}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const emailMatch = selectedEmail.from.match(/<([^>]+)>/);
                              setComposeTo(emailMatch ? emailMatch[1] : selectedEmail.from);
                              setComposeSubject(
                                selectedEmail.subject.startsWith('Re:')
                                  ? selectedEmail.subject
                                  : `Re: ${selectedEmail.subject}`
                              );
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer shrink-0"
                          >
                            Reply
                          </button>
                        </div>
                        <div className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
                          {selectedEmail.bodyText}
                        </div>
                      </>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Right: Compose Email */}
              <form
                onSubmit={requestSendEmail}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900">Compose via Gmail</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Send interview invitations, application follow-ups, or shift receipts directly
                    from your Gmail account.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyEmailTemplate('interview')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer"
                  >
                    Interview Invite Template
                  </button>
                  <button
                    type="button"
                    onClick={() => applyEmailTemplate('followup')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                  >
                    Job Follow-Up Template
                  </button>
                  <button
                    type="button"
                    onClick={() => applyEmailTemplate('payout')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer"
                  >
                    Shift Payout Receipt
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Recipient Email (To)
                  </label>
                  <input
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="hr@company.in or applicant@gmail.com"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Subject</label>
                  <input
                    type="text"
                    required
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="Subject line…"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Message</label>
                    <button
                      type="button"
                      onClick={() => void handleLaunchPicker('documents')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      <Paperclip className="w-3 h-3" />
                      <span>Pick Drive Doc</span>
                    </button>
                  </div>
                  <textarea
                    required
                    rows={7}
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    placeholder="Write your email message…"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 resize-y"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Review &amp; Send via Gmail</span>
                </button>
              </form>
            </div>
          )}

          {subTab === 'slides' && (
            <WorkspaceSlidesPanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'classroom' && (
            <WorkspaceClassroomPanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'meet' && (
            <WorkspaceMeetPanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'docs' && (
            <DocsWorkspacePanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'tasks' && (
            <TasksWorkspacePanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'calendar' && (
            <CalendarWorkspacePanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'forms' && (
            <FormsWorkspacePanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
            />
          )}

          {subTab === 'contacts' && (
            <ContactsWorkspacePanel
              accessToken={accessToken}
              workspace={workspace}
              role={role}
              onRequestConfirm={setConfirmation}
              onNotify={reportNotice}
              onWorkspaceError={handleWorkspaceError}
              onComposeGmailTo={(emailAddr, name) => {
                setComposeTo(emailAddr);
                if (!composeSubject) {
                  setComposeSubject(`Daily Jobs Coordination — ${name}`);
                }
                setSubTab('gmail');
                reportNotice('success', `Prepared Gmail draft to ${name} (${emailAddr}).`);
              }}
            />
          )}
        </>
      )}

      {/* Explicit Confirmation Modal for All Mutating/Destructive Workspace Actions */}
      {confirmation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-confirm-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 ${
                    confirmation.tone === 'danger' ? 'text-red-600' : 'text-amber-600'
                  }`}
                />
                <h3
                  id="workspace-confirm-title"
                  className="text-base font-bold text-slate-900"
                >
                  {confirmation.title}
                </h3>
              </div>
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => setConfirmation(null)}
                aria-label="Close confirmation dialog"
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {confirmation.description}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
              {confirmation.details.map((row) => (
                <div key={row.label} className="flex flex-col sm:flex-row sm:justify-between gap-1">
                  <span className="font-semibold text-slate-600 shrink-0">{row.label}:</span>
                  <span className="text-slate-900 sm:text-right break-words whitespace-pre-wrap">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => setConfirmation(null)}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => void runConfirmedAction()}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-xl cursor-pointer disabled:opacity-60 ${
                  confirmation.tone === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {executingConfirm && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{executingConfirm ? 'Processing…' : confirmation.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
