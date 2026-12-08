import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FilePlus2,
  FileText,
  ListTodo,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  appendTextToGoogleDoc,
  createGoogleDoc,
  createGoogleTask,
  createGoogleTaskList,
  deleteGoogleTask,
  getGoogleDoc,
  listGoogleDocs,
  listGoogleTaskLists,
  listGoogleTasks,
  updateGoogleTaskStatus,
  type GoogleDocDetail,
  type GoogleDocSummary,
  type GoogleTaskListRecord,
  type GoogleTaskRecord,
} from '../lib/googleWorkspace.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';

export interface DocsTasksConfirmationRequest {
  title: string;
  description: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  tone: 'primary' | 'danger';
  execute: () => Promise<void>;
}

interface DocsWorkspacePanelProps {
  accessToken: string;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: DocsTasksConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onWorkspaceError: (err: unknown, fallback: string) => void;
}

export const DocsWorkspacePanel: React.FC<DocsWorkspacePanelProps> = ({
  accessToken,
  workspace,
  role,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const [docs, setDocs] = useState<GoogleDocSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedDoc, setSelectedDoc] = useState<GoogleDocDetail | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);
  const [appendText, setAppendText] = useState('');

  const defaultJob = workspace.myEmployerJobs[0] ?? workspace.jobListings[0];
  const [docTitle, setDocTitle] = useState(
    role === 'employer'
      ? `Daily Jobs Offer & Shift Agreement — ${defaultJob?.title || 'Verified Staff'}`
      : `Daily Jobs Worker Experience & Compliance Record — ${workspace.user.displayName}`
  );
  const [docBody, setDocBody] = useState(() => {
    const today = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    if (role === 'employer') {
      return [
        `DAILY JOBS — INDIAN LABOR LAW COMPLIANT SHIFT & ENGAGEMENT RECORD`,
        `Date: ${today}`,
        `Employer: ${workspace.user.displayName}`,
        `Role: ${defaultJob?.title || 'Verified Daily Wage / Shift Role'}`,
        `Location: ${defaultJob ? `${defaultJob.locality}, ${defaultJob.city}, ${defaultJob.state}` : 'Pan-India'}`,
        `Compensation: ₹${defaultJob?.salaryMinInr ?? 650}–₹${defaultJob?.salaryMaxInr ?? 850}/${defaultJob?.salaryPeriod ?? 'day'}`,
        ``,
        `STATUTORY INDIAN LABOR LAW SAFEGUARDS:`,
        `1. Code on Wages, 2019: Wages meet or exceed applicable State/Central minimum wage rates with timely UPI/bank payout and zero unauthorized deductions.`,
        `2. OSH Code, 2020: Standard 8-hour daily shift (max 48 hrs/week), mandatory 30-min rest break after 5 continuous hours, and 2× ordinary rate for consented overtime.`,
        `3. Child & Adolescent Labour Prohibition Act, 1986: Strictly 18+ verified workforce.`,
        `4. POSH Act, 2013 & Workplace Safety: Harassment-free worksite; Emergency Police 112 & Women Helpline 1091 accessible at all times.`,
        `5. Zero Placement Fee Policy: Zero fees charged to job seekers.`,
      ].join('\n');
    }
    return [
      `DAILY JOBS — VERIFIED WORKER PROFILE & SHIFT LOG`,
      `Date: ${today}`,
      `Worker Name: ${workspace.user.displayName}`,
      `Email: ${workspace.user.email}`,
      `Skills: ${(workspace.myWorkerProfile?.skills ?? ['Delivery', 'Warehouse', 'Electrical']).join(', ')}`,
      `Base Area: ${workspace.myWorkerProfile?.baseArea || 'India'}`,
      `Completed Shifts: ${workspace.myWorkerProfile?.completedShifts ?? 0}`,
      ``,
      `DECLARATION:`,
      `Age 18+ verified. All shifts tracked under Indian Code on Wages (2019) & OSH Code (2020) protections with zero placement fees.`,
    ].join('\n');
  });

  const loadDocs = useCallback(
    async (q = searchQuery) => {
      setLoadingDocs(true);
      try {
        const list = await listGoogleDocs(accessToken, q);
        setDocs(list);
      } catch (err) {
        onWorkspaceError(err, 'Could not load Google Docs.');
      } finally {
        setLoadingDocs(false);
      }
    },
    [accessToken, searchQuery, onWorkspaceError]
  );

  useEffect(() => {
    void loadDocs('');
  }, [accessToken]);

  const handleOpenDoc = async (docId: string) => {
    setLoadingDocId(docId);
    try {
      const detail = await getGoogleDoc(accessToken, docId);
      setSelectedDoc(detail);
    } catch (err) {
      onWorkspaceError(err, 'Could not open Google Doc content.');
    } finally {
      setLoadingDocId(null);
    }
  };

  const handleCreateDocSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) {
      onNotify('error', 'Please enter a document title.');
      return;
    }
    onRequestConfirm({
      title: 'Create New Google Doc?',
      description:
        'This will create a new Google Doc in your Google Drive and insert the drafted content.',
      details: [
        { label: 'Document Title', value: docTitle.trim() },
        { label: 'Content Length', value: `${docBody.trim().length} characters` },
      ],
      confirmLabel: 'Create Google Doc',
      tone: 'primary',
      execute: async () => {
        const created = await createGoogleDoc(accessToken, docTitle.trim(), docBody);
        setSelectedDoc(created);
        await loadDocs(searchQuery);
        onNotify('success', `Created Google Doc "${created.title}".`);
      },
    });
  };

  const handleAppendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !appendText.trim()) {
      onNotify('error', 'Select a document and enter text to append.');
      return;
    }
    const targetDoc = selectedDoc;
    const text = appendText.trim();
    onRequestConfirm({
      title: 'Append Content to Google Doc?',
      description: `This will modify "${targetDoc.title}" by appending a new section at the end of the document.`,
      details: [
        { label: 'Target Document', value: targetDoc.title },
        { label: 'Text to Append', value: text.slice(0, 220) },
      ],
      confirmLabel: 'Append to Document',
      tone: 'primary',
      execute: async () => {
        const updated = await appendTextToGoogleDoc(accessToken, targetDoc.documentId, text);
        setSelectedDoc(updated);
        setAppendText('');
        onNotify('success', `Appended update to "${updated.title}".`);
      },
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Browse & Inspect Google Docs */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>Your Google Docs</span>
              </h2>
              <p className="text-xs text-slate-500">
                Browse offer letters, shift contracts, resumes, and safety SOPs in Google Docs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadDocs(searchQuery)}
              disabled={loadingDocs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadDocs(searchQuery);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Google Docs by title…"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={loadingDocs}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer min-h-[38px]"
            >
              Search
            </button>
          </form>

          {loadingDocs ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Loading Google Docs…</span>
            </div>
          ) : docs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No Google Docs matched your search. Create a new compliant offer letter or shift record on the right.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {docs.map((item) => {
                const isSelected = selectedDoc?.documentId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`py-2.5 px-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleOpenDoc(item.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                        {item.name}
                      </div>
                      {item.modifiedTime && (
                        <div className="text-[11px] text-slate-500">
                          Updated {new Date(item.modifiedTime).toLocaleString('en-IN')}
                        </div>
                      )}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleOpenDoc(item.id)}
                        disabled={loadingDocId === item.id}
                        className="px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg cursor-pointer"
                      >
                        {loadingDocId === item.id ? 'Opening…' : 'Preview'}
                      </button>
                      <a
                        href={item.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-slate-500 hover:text-indigo-700 rounded-lg border border-slate-200 bg-white"
                        title="Open in Google Docs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Doc Reader & Append Editor */}
        {selectedDoc && (
          <div className="bg-white border border-indigo-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Live Google Doc Preview
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {selectedDoc.title}
                </h3>
              </div>
              <a
                href={selectedDoc.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Docs</span>
              </a>
            </div>

            <pre className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 whitespace-pre-wrap font-sans max-h-60 overflow-y-auto leading-relaxed">
              {selectedDoc.bodyText || '(Empty document)'}
            </pre>

            <form onSubmit={handleAppendSubmit} className="space-y-2 pt-1">
              <label className="block text-xs font-semibold text-slate-700">
                Append Note / Amendment to Document
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={appendText}
                  onChange={(e) => setAppendText(e.target.value)}
                  placeholder="e.g. Shift completed & UPI wage released under Code on Wages 2019…"
                  className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer shrink-0 min-h-[38px]"
                >
                  Review &amp; Append
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Right: Create Indian Labor Law Compliant Google Doc */}
      <div className="lg:col-span-5">
        <form
          onSubmit={handleCreateDocSubmit}
          className="bg-gradient-to-br from-indigo-50/55 via-white to-sky-50/40 border border-indigo-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Create Google Doc
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5 flex items-center gap-2">
              <FilePlus2 className="w-4 h-4 text-indigo-600" />
              <span>Draft Offer Letter or Shift Record</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pre-loaded with Indian Code on Wages (2019), OSH Code (2020), and zero placement fee clauses.
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Document Title</label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              required
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Document Content</label>
            <textarea
              rows={11}
              value={docBody}
              onChange={(e) => setDocBody(e.target.value)}
              className="w-full px-3 py-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600 leading-relaxed resize-y"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-xs cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Review &amp; Create Google Doc</span>
          </button>
        </form>
      </div>
    </div>
  );
};

interface TasksWorkspacePanelProps {
  accessToken: string;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: DocsTasksConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onWorkspaceError: (err: unknown, fallback: string) => void;
}

export const TasksWorkspacePanel: React.FC<TasksWorkspacePanelProps> = ({
  accessToken,
  role,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const [taskLists, setTaskLists] = useState<GoogleTaskListRecord[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTaskRecord[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const [newListName, setNewListName] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskDue, setTaskDue] = useState(() => new Date().toISOString().slice(0, 10));

  const fetchTasksForList = useCallback(
    async (listId: string) => {
      if (!listId) return;
      setLoadingTasks(true);
      try {
        const items = await listGoogleTasks(accessToken, listId);
        setTasks(items);
      } catch (err) {
        onWorkspaceError(err, 'Could not load Google Tasks.');
      } finally {
        setLoadingTasks(false);
      }
    },
    [accessToken, onWorkspaceError]
  );

  const loadTaskLists = useCallback(async () => {
    setLoadingLists(true);
    try {
      const lists = await listGoogleTaskLists(accessToken);
      setTaskLists(lists);
      const nextId =
        lists.some((l) => l.id === selectedListId) ? selectedListId : lists[0]?.id || '';
      setSelectedListId(nextId);
      if (nextId) {
        await fetchTasksForList(nextId);
      }
    } catch (err) {
      onWorkspaceError(err, 'Could not load Google Task lists.');
    } finally {
      setLoadingLists(false);
    }
  }, [accessToken, selectedListId, fetchTasksForList, onWorkspaceError]);

  useEffect(() => {
    void loadTaskLists();
  }, [accessToken]);

  const handleSelectList = (id: string) => {
    setSelectedListId(id);
    void fetchTasksForList(id);
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newListName.trim();
    if (!title) {
      onNotify('error', 'Enter a name for the new Google Task list.');
      return;
    }
    onRequestConfirm({
      title: 'Create New Google Task List?',
      description: 'This will create a new task list in your Google Tasks account.',
      details: [{ label: 'List Name', value: title }],
      confirmLabel: 'Create Task List',
      tone: 'primary',
      execute: async () => {
        const created = await createGoogleTaskList(accessToken, title);
        setNewListName('');
        setTaskLists((prev) => [...prev, created]);
        setSelectedListId(created.id);
        setTasks([]);
        onNotify('success', `Created Google Task list "${created.title}".`);
      },
    });
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListId) {
      onNotify('error', 'Select or create a Google Task list first.');
      return;
    }
    if (!taskTitle.trim()) {
      onNotify('error', 'Enter a task title.');
      return;
    }
    const listTitle = taskLists.find((l) => l.id === selectedListId)?.title || 'Selected List';
    const title = taskTitle.trim();
    const notes = taskNotes.trim();
    const due = taskDue.trim();

    onRequestConfirm({
      title: 'Add Task to Google Tasks?',
      description: `This will add a new task to your "${listTitle}" Google Task list.`,
      details: [
        { label: 'Task List', value: listTitle },
        { label: 'Task', value: title },
        ...(due ? [{ label: 'Due Date', value: due }] : []),
        ...(notes ? [{ label: 'Notes', value: notes }] : []),
      ],
      confirmLabel: 'Add Google Task',
      tone: 'primary',
      execute: async () => {
        await createGoogleTask(accessToken, selectedListId, {
          title,
          notes,
          dueDateYmd: due || undefined,
        });
        setTaskTitle('');
        setTaskNotes('');
        await fetchTasksForList(selectedListId);
        onNotify('success', `Added "${title}" to Google Tasks.`);
      },
    });
  };

  const handleToggleTask = (task: GoogleTaskRecord) => {
    if (!selectedListId) return;
    const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';
    onRequestConfirm({
      title: nextStatus === 'completed' ? 'Mark Task Complete?' : 'Reopen Google Task?',
      description: `Update "${task.title}" in Google Tasks to ${
        nextStatus === 'completed' ? 'Completed' : 'Needs Action'
      }.`,
      details: [
        { label: 'Task', value: task.title },
        { label: 'New Status', value: nextStatus === 'completed' ? 'Completed' : 'Pending' },
      ],
      confirmLabel: nextStatus === 'completed' ? 'Mark Completed' : 'Reopen Task',
      tone: 'primary',
      execute: async () => {
        await updateGoogleTaskStatus(accessToken, selectedListId, task.id, nextStatus);
        await fetchTasksForList(selectedListId);
        onNotify('success', `Updated task "${task.title}".`);
      },
    });
  };

  const handleDeleteTask = (task: GoogleTaskRecord) => {
    if (!selectedListId) return;
    onRequestConfirm({
      title: 'Delete Google Task?',
      description: 'This permanently removes the task from your Google Tasks list.',
      details: [{ label: 'Task to Delete', value: task.title }],
      confirmLabel: 'Delete Task',
      tone: 'danger',
      execute: async () => {
        await deleteGoogleTask(accessToken, selectedListId, task.id);
        await fetchTasksForList(selectedListId);
        onNotify('success', `Deleted task "${task.title}".`);
      },
    });
  };

  const templates =
    role === 'employer'
      ? [
          {
            title: 'Verify worker Aadhaar KYC & 18+ age compliance before shift',
            notes: 'Child & Adolescent Labour Prohibition Act 1986 check + OTP readiness.',
          },
          {
            title: 'Confirm 8-hour shift break & release same-day UPI wage payout',
            notes: 'Code on Wages 2019 & OSH Code 2020 compliance checklist.',
          },
          {
            title: 'Share Emergency Helpline 112 & worksite safety briefing with crew',
            notes: 'Verify PPE, safe lighting, and POSH workplace safety guidelines.',
          },
        ]
      : [
          {
            title: 'Check shift reporting address & keep 4-digit check-in OTP ready',
            notes: 'Arrive within worksite geofence and verify zero placement fees.',
          },
          {
            title: 'Confirm UPI ID for same-day wage payout',
            notes: 'Check daily wage rate and 2× overtime rate before accepting extra hours.',
          },
          {
            title: 'Update skills & availability for 2-hour micro-slots',
            notes: 'Keep WhatsApp and phone reachable for direct HR callbacks.',
          },
        ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Task Lists & Active Tasks */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-teal-600" />
                <span>Google Tasks Checklists</span>
              </h2>
              <p className="text-xs text-slate-500">
                Track hiring checklists, worker onboarding, KYC verification, and daily shift tasks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadTaskLists()}
              disabled={loadingLists || loadingTasks}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingLists || loadingTasks ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
          </div>

          {/* Task Lists Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {taskLists.map((list) => (
              <button
                key={list.id}
                type="button"
                onClick={() => handleSelectList(list.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  selectedListId === list.id
                    ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white border-teal-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50'
                }`}
              >
                {list.title}
              </button>
            ))}
          </div>

          {/* Create New List Row */}
          <form onSubmit={handleCreateList} className="flex items-center gap-2">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New task list name (e.g. Daily Jobs Shifts)…"
              className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New List</span>
            </button>
          </form>

          {/* Tasks Items */}
          {loadingTasks ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>Loading tasks…</span>
            </div>
          ) : tasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No tasks in this list yet. Add a shift checklist item or use a quick template on the right.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto pr-1">
              {tasks.map((task) => {
                const done = task.status === 'completed';
                return (
                  <div
                    key={task.id}
                    className="py-3 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        title={done ? 'Reopen task' : 'Mark completed'}
                        className="mt-0.5 text-teal-600 hover:text-teal-800 cursor-pointer shrink-0"
                      >
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-semibold ${
                            done ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                        {task.notes && (
                          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                            {task.notes}
                          </p>
                        )}
                        {task.due && (
                          <div className="text-[11px] font-medium text-teal-700 mt-1">
                            Due {new Date(task.due).toLocaleDateString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task)}
                      title="Delete task"
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Add Task + Quick Compliance Templates */}
      <div className="lg:col-span-5 space-y-4">
        <form
          onSubmit={handleCreateTask}
          className="bg-gradient-to-br from-teal-50/55 via-white to-cyan-50/40 border border-teal-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Add Google Task
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">
              Create Shift or Hiring Checklist Item
            </h2>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Task Title</label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Call shortlisted electrician candidates at 4 PM"
              required
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Due Date</label>
            <input
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Notes (Optional)</label>
            <textarea
              rows={3}
              value={taskNotes}
              onChange={(e) => setTaskNotes(e.target.value)}
              placeholder="Add worksite address, HR phone, or Indian labor compliance reminders…"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-teal-600 resize-y"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 rounded-xl shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Review &amp; Add to Google Tasks</span>
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Quick Indian Labor &amp; Shift Templates
          </div>
          <div className="space-y-2">
            {templates.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => {
                  setTaskTitle(tpl.title);
                  setTaskNotes(tpl.notes);
                }}
                className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-900">{tpl.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{tpl.notes}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
