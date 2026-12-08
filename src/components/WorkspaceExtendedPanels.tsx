import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Database,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  createCalendarEvent,
  createGoogleContact,
  createIndianLaborIntakeForm,
  deleteCalendarEvent,
  evaluateIndianLaborShiftCompliance,
  getGoogleForm,
  listCalendarEvents,
  listDriveForms,
  listGoogleContacts,
  listGoogleFormResponses,
  searchGoogleContacts,
  type CalendarEventRecord,
  type DriveFileRecord,
  type GoogleContactRecord,
  type GoogleFormResponseRow,
  type GoogleFormSummary,
} from '../lib/googleWorkspace.ts';
import {
  createWorkspaceRecord,
  deleteWorkspaceRecord,
  listMyWorkspaceRecords,
  updateWorkspaceRecordStatus,
  type FirestoreWorkspaceRecord,
  type WorkspaceRecordType,
} from '../lib/firestoreWorkspace.ts';
import { buildTelHref, buildWhatsAppUrl } from '../lib/contactUtils.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';

export interface ConfirmationRequest {
  title: string;
  description: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  tone: 'primary' | 'danger';
  execute: () => Promise<void>;
}

interface SharedPanelProps {
  accessToken: string;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: ConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onWorkspaceError: (err: unknown, fallback: string) => void;
}

function defaultShiftTimes(): { date: string; startTime: string; endTime: string } {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const yyyy = tomorrow.getFullYear();
  const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const dd = String(tomorrow.getDate()).padStart(2, '0');
  return { date: `${yyyy}-${mm}-${dd}`, startTime: '09:00', endTime: '17:00' };
}

function formatDateTimeIn(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ---------------------------------------------------------------------------
// 1. GOOGLE CALENDAR PANEL (With Indian Labor Laws OSH & Wage Code Audit)
// ---------------------------------------------------------------------------

export const CalendarWorkspacePanel: React.FC<SharedPanelProps> = ({
  accessToken,
  workspace,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const defaults = useMemo(() => defaultShiftTimes(), []);
  const topJob = workspace.myEmployerJobs[0] || workspace.jobListings[0];

  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  const [summary, setSummary] = useState(
    topJob ? `Shift / Interview: ${topJob.title} (${topJob.city})` : 'Daily Jobs Shift Schedule'
  );
  const [location, setLocation] = useState(
    topJob ? `${topJob.locality}, ${topJob.city}, ${topJob.state}` : 'Bengaluru, Karnataka'
  );
  const [date, setDate] = useState(defaults.date);
  const [startTime, setStartTime] = useState(defaults.startTime);
  const [endTime, setEndTime] = useState(defaults.endTime);
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [notes, setNotes] = useState(
    'Compliant with Indian Labor Laws: 18+ adult worker verified, minimum wage & timely UPI settlement under Code on Wages 2019, 30-min rest break after 5 hrs (OSH Code 2020).'
  );
  const [syncToFirestore, setSyncToFirestore] = useState(true);

  const startIso = `${date}T${startTime}:00+05:30`;
  const endIso = `${date}T${endTime}:00+05:30`;

  const laborAudit = useMemo(
    () => evaluateIndianLaborShiftCompliance(startIso, endIso),
    [startIso, endIso]
  );

  const fetchEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const list = await listCalendarEvents(accessToken, 15);
      setEvents(list);
    } catch (err) {
      onWorkspaceError(err, 'Unable to load Google Calendar events.');
    } finally {
      setLoadingEvents(false);
    }
  }, [accessToken, onWorkspaceError]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) {
      onNotify('error', 'Enter an event title before scheduling.');
      return;
    }
    if (laborAudit.durationHours <= 0) {
      onNotify('error', 'End time must be after start time.');
      return;
    }

    const enrichedDescription = [
      notes.trim(),
      '',
      `Indian Labor Law Audit (${laborAudit.durationHours} hrs):`,
      ...laborAudit.notices.map((n) => `- ${n}`),
    ].join('\n');

    onRequestConfirm({
      title: 'Confirm Google Calendar Shift / Interview Event',
      description:
        'This will create a live event on your primary Google Calendar (Asia/Kolkata IST) and optionally send an invite to the attendee.',
      details: [
        { label: 'Event Title', value: summary.trim() },
        { label: 'Date & Time (IST)', value: `${date} · ${startTime} – ${endTime} (${laborAudit.durationHours} hrs)` },
        { label: 'Location', value: location.trim() || 'Not specified' },
        { label: 'Attendee', value: attendeeEmail.trim() || 'Only you' },
        {
          label: 'Indian Labor Law Status',
          value: laborAudit.exceedsDailySpreadLimit
            ? 'Exceeds 12h OSH spread-over limit'
            : laborAudit.requiresOvertime2x
              ? 'Overtime (>8h) — 2× wage rate applies'
              : 'Standard 8h OSH Code 2020 compliant',
        },
      ],
      confirmLabel: 'Create Calendar Event',
      tone: 'primary',
      execute: async () => {
        const created = await createCalendarEvent(accessToken, {
          summary: summary.trim(),
          location: location.trim(),
          description: enrichedDescription,
          startIso,
          endIso,
          attendeeEmail: attendeeEmail.trim() || undefined,
        });
        if (syncToFirestore) {
          try {
            await createWorkspaceRecord({
              recordType: 'calendar_shift',
              title: created.summary,
              summary: `${date} ${startTime}–${endTime} (${laborAudit.durationHours}h) · ${location.trim() || 'India'}`,
              externalUrl: created.htmlLink,
              shiftHours: laborAudit.durationHours,
              laborLawChecked: !laborAudit.exceedsDailySpreadLimit,
            });
          } catch {
            // Calendar event succeeded even if Firestore log skipped
          }
        }
        await fetchEvents();
        onNotify('success', `Scheduled "${created.summary}" on Google Calendar.`);
      },
    });
  };

  const requestDeleteEvent = (ev: CalendarEventRecord) => {
    onRequestConfirm({
      title: 'Delete Google Calendar Event?',
      description: 'This permanently removes the event from your primary Google Calendar.',
      details: [
        { label: 'Event', value: ev.summary },
        { label: 'Start', value: formatDateTimeIn(ev.startIso) },
      ],
      confirmLabel: 'Delete Event',
      tone: 'danger',
      execute: async () => {
        await deleteCalendarEvent(accessToken, ev.id);
        setEvents((prev) => prev.filter((item) => item.id !== ev.id));
        onNotify('success', `Deleted "${ev.summary}" from Google Calendar.`);
      },
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Schedule Shift/Interview Form with Indian Labor Law Guard */}
      <form
        onSubmit={handleScheduleSubmit}
        className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Schedule Shift or Interview on Google Calendar
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Automatic real-time check against India&apos;s OSH Code 2020 &amp; Code on Wages 2019.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 block">Event Title</label>
          <input
            type="text"
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Start (IST)</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">End (IST)</label>
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        {/* Live Indian Labor Law Compliance Audit Box */}
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
            laborAudit.exceedsDailySpreadLimit
              ? 'bg-red-50 border-red-200 text-red-900'
              : laborAudit.requiresOvertime2x || laborAudit.isNightShift
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="font-bold flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 shrink-0" />
              Indian Labor Law Shift Check
            </span>
            <span className="font-mono tabular-nums">{laborAudit.durationHours} hrs</span>
          </div>
          <ul className="space-y-1 pl-1">
            {laborAudit.notices.map((n, idx) => (
              <li key={idx} className="leading-relaxed">
                • {n}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Worksite / Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Locality or PIN"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">
              Attendee Email (Optional)
            </label>
            <input
              type="email"
              value={attendeeEmail}
              onChange={(e) => setAttendeeEmail(e.target.value)}
              placeholder="worker@gmail.com or hr@company.in"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">Notes &amp; Safety Terms</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl resize-y"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={syncToFirestore}
            onChange={(e) => setSyncToFirestore(e.target.checked)}
            className="w-4 h-4 rounded accent-emerald-600"
          />
          <span>Also log this shift schedule &amp; labor-law check in Firebase Firestore</span>
        </label>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer min-h-[42px]"
        >
          <Calendar className="w-4 h-4" />
          <span>Review &amp; Add to Google Calendar</span>
        </button>
      </form>

      {/* Right: Upcoming Calendar Events */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">Upcoming Google Calendar Events</h3>
          <button
            type="button"
            onClick={() => void fetchEvents()}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {loadingEvents ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading Google Calendar…</span>
          </div>
        ) : events.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No upcoming shifts or interviews found on your primary Google Calendar.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {events.map((ev) => (
              <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900 truncate">{ev.summary}</div>
                  <div className="text-xs font-mono tabular-nums text-emerald-700">
                    {formatDateTimeIn(ev.startIso)} → {formatDateTimeIn(ev.endIso)}
                  </div>
                  {ev.location && (
                    <div className="text-xs text-slate-500 truncate">{ev.location}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {ev.htmlLink && (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => requestDeleteEvent(ev)}
                    className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                    title="Delete event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. GOOGLE FORMS PANEL (Indian Labor Law Hiring Intake & Responses)
// ---------------------------------------------------------------------------

export const FormsWorkspacePanel: React.FC<SharedPanelProps> = ({
  accessToken,
  workspace,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const topJob = workspace.myEmployerJobs[0] || workspace.jobListings[0];
  const [formTitle, setFormTitle] = useState(
    topJob
      ? `Daily Jobs Hiring & Labor Compliance Form — ${topJob.title}`
      : 'Daily Jobs — Indian Labor Law Worker Intake Form'
  );
  const [jobTitle, setJobTitle] = useState(topJob?.title || 'Delivery & Warehouse Associate');
  const [companyName, setCompanyName] = useState(topJob?.companyName || workspace.user.displayName);
  const [city, setCity] = useState(topJob?.city || 'Hyderabad');

  const [driveForms, setDriveForms] = useState<DriveFileRecord[]>([]);
  const [loadingForms, setLoadingForms] = useState(false);
  const [manualFormId, setManualFormId] = useState('');
  const [activeForm, setActiveForm] = useState<GoogleFormSummary | null>(null);
  const [responses, setResponses] = useState<GoogleFormResponseRow[]>([]);
  const [loadingFormDetail, setLoadingFormDetail] = useState(false);

  const loadFormsList = useCallback(async () => {
    setLoadingForms(true);
    try {
      const list = await listDriveForms(accessToken);
      setDriveForms(list);
    } catch (err) {
      onWorkspaceError(err, 'Unable to load Google Forms from Drive.');
    } finally {
      setLoadingForms(false);
    }
  }, [accessToken, onWorkspaceError]);

  useEffect(() => {
    void loadFormsList();
  }, [loadFormsList]);

  const inspectFormById = useCallback(
    async (formId: string) => {
      const cleanId = formId.trim();
      if (!cleanId) return;
      setLoadingFormDetail(true);
      try {
        const form = await getGoogleForm(accessToken, cleanId);
        setActiveForm(form);
        const qMap: Record<string, string> = {};
        for (const q of form.questions) qMap[q.questionId] = q.title;
        const resp = await listGoogleFormResponses(accessToken, cleanId, qMap);
        setResponses(resp);
      } catch (err) {
        onWorkspaceError(err, 'Could not inspect this Google Form or its responses.');
      } finally {
        setLoadingFormDetail(false);
      }
    },
    [accessToken, onWorkspaceError]
  );

  const handleCreateLaborForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      onNotify('error', 'Enter a form title first.');
      return;
    }

    onRequestConfirm({
      title: 'Confirm Creating Indian Labor Law Google Form',
      description:
        'This will create a new Google Form in your Drive pre-configured with 18+ age verification (Child Labour Act), e-Shram UAN, OSH Code 2020 shift consent, and DPDPA 2023 notice.',
      details: [
        { label: 'Form Title', value: formTitle.trim() },
        { label: 'Role & Company', value: `${jobTitle.trim()} · ${companyName.trim()} (${city.trim()})` },
        { label: 'Compliance Questions', value: '6 structured Indian Labor Law & KYC questions' },
      ],
      confirmLabel: 'Create Google Form',
      tone: 'primary',
      execute: async () => {
        const created = await createIndianLaborIntakeForm(accessToken, {
          title: formTitle.trim(),
          jobTitle: jobTitle.trim(),
          companyName: companyName.trim(),
          city: city.trim(),
        });
        setActiveForm(created);
        setResponses([]);
        try {
          await createWorkspaceRecord({
            recordType: 'google_form',
            title: created.title,
            summary: `Indian Labor Law Intake Form (${created.questionCount} questions) for ${jobTitle.trim()} in ${city.trim()}.`,
            externalUrl: created.responderUri,
            laborLawChecked: true,
          });
        } catch {
          // Form creation succeeded
        }
        await loadFormsList();
        onNotify('success', `Created Google Form "${created.title}".`);
      },
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Create Labor-Compliant Form + Existing Forms */}
      <div className="lg:col-span-5 space-y-4">
        <form
          onSubmit={handleCreateLaborForm}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Create Indian Labor Law Worker Intake Form
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Generates a Google Form with 18+ age declaration, e-Shram UAN, OSH shift consent,
              zero-fee notice, and DPDPA 2023 agreement.
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Form Title</label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">Job Role</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Company / Employer</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            <span>Create Compliant Google Form</span>
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Your Google Forms</h3>
            <button
              type="button"
              onClick={() => void loadFormsList()}
              className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={manualFormId}
              onChange={(e) => setManualFormId(e.target.value)}
              placeholder="Or paste Form ID…"
              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => void inspectFormById(manualFormId)}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer"
            >
              Load
            </button>
          </div>

          {loadingForms ? (
            <div className="py-4 text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading forms…
            </div>
          ) : driveForms.length === 0 ? (
            <p className="text-xs text-slate-500">
              No Google Forms found yet. Create one above to collect worker onboarding responses.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {driveForms.map((f) => (
                <div key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{f.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void inspectFormById(f.id)}
                    className="px-3 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer shrink-0"
                  >
                    Responses
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Active Form Details & Live Responses */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        {loadingFormDetail ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading Google Form &amp; responses…</span>
          </div>
        ) : !activeForm ? (
          <div className="py-12 text-center space-y-2">
            <ClipboardList className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-bold text-slate-900">
              Create or Select a Google Form to View Live Responses
            </div>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Share your Indian Labor Law intake form with applicants via WhatsApp or Gmail and
              inspect submissions right here.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="min-w-0 space-y-1">
                <h3 className="text-base font-bold text-slate-900">{activeForm.title}</h3>
                <div className="text-xs text-slate-600">
                  {activeForm.questionCount} questions · {responses.length} responses
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={activeForm.responderUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                >
                  <span>Open Live Form</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={`https://docs.google.com/forms/d/${encodeURIComponent(activeForm.formId)}/edit`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <span>Edit Form</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {activeForm.questions.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">Form Questions</div>
                <ol className="list-decimal list-inside text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {activeForm.questions.map((q) => (
                    <li key={q.questionId}>{q.title}</li>
                  ))}
                </ol>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-700">
                  Submitted Responses ({responses.length})
                </div>
                <button
                  type="button"
                  onClick={() => void inspectFormById(activeForm.formId)}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  Refresh Responses
                </button>
              </div>
              {responses.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  No responses submitted yet. Share the live form link with workers or applicants.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto">
                  {responses.map((r) => (
                    <div
                      key={r.responseId}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono">{r.respondentEmail || 'Applicant submission'}</span>
                        <span>{formatDateTimeIn(r.lastSubmittedTime)}</span>
                      </div>
                      {r.answers.map((ans, idx) => (
                        <div key={idx} className="flex flex-col sm:flex-row sm:justify-between gap-0.5">
                          <span className="font-semibold text-slate-700">{ans.questionTitle}:</span>
                          <span className="text-slate-900">{ans.value}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. GOOGLE CONTACTS (PEOPLE API) PANEL
// ---------------------------------------------------------------------------

interface ContactsPanelProps extends SharedPanelProps {
  onComposeGmailTo: (email: string, name: string) => void;
}

export const ContactsWorkspacePanel: React.FC<ContactsPanelProps> = ({
  accessToken,
  workspace,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
  onComposeGmailTo,
}) => {
  const [contacts, setContacts] = useState<GoogleContactRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('Daily Jobs India');
  const [jobTitle, setJobTitle] = useState('HR / Verified Staff');

  const fetchContacts = useCallback(
    async (q = '') => {
      setLoading(true);
      try {
        const list = q.trim()
          ? await searchGoogleContacts(accessToken, q)
          : await listGoogleContacts(accessToken, 25);
        setContacts(list);
      } catch (err) {
        onWorkspaceError(err, 'Unable to load Google Contacts.');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, onWorkspaceError]
  );

  useEffect(() => {
    void fetchContacts('');
  }, [fetchContacts]);

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!givenName.trim()) {
      onNotify('error', 'Enter a first name to save a contact.');
      return;
    }

    onRequestConfirm({
      title: 'Confirm Saving to Google Contacts',
      description:
        'This will add a new contact entry to your Google Contacts directory (DPDPA 2023 purpose-limited hiring contact).',
      details: [
        { label: 'Name', value: `${givenName.trim()} ${familyName.trim()}`.trim() },
        { label: 'Phone', value: phone.trim() || '—' },
        { label: 'Email', value: email.trim() || '—' },
        { label: 'Organization', value: `${organization.trim()} · ${jobTitle.trim()}` },
      ],
      confirmLabel: 'Save to Google Contacts',
      tone: 'primary',
      execute: async () => {
        const created = await createGoogleContact(accessToken, {
          givenName,
          familyName,
          phone,
          email,
          organization,
          jobTitle,
        });
        setGivenName('');
        setFamilyName('');
        setPhone('');
        setEmail('');
        await fetchContacts(searchQuery);
        onNotify('success', `Saved "${created.displayName}" to your Google Contacts.`);
      },
    });
  };

  const quickFillFromApplicant = () => {
    const app = workspace.employerApplications[0];
    const job = workspace.jobListings[0];
    if (app) {
      const parts = app.applicantName.split(' ');
      setGivenName(parts[0] || app.applicantName);
      setFamilyName(parts.slice(1).join(' '));
      setPhone(app.applicantPhone);
      setOrganization(app.applicantLocation);
      setJobTitle(app.preferredRole);
    } else if (job) {
      const parts = job.hrName.split(' ');
      setGivenName(parts[0] || job.hrName);
      setFamilyName(parts.slice(1).join(' '));
      setPhone(job.hrPhone);
      setOrganization(job.companyName);
      setJobTitle(`HR — ${job.title}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Search & Browse Google Contacts */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchContacts(searchQuery);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your Google Contacts by name, phone, or email…"
              className="w-full pl-10 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-xl cursor-pointer"
          >
            {loading ? 'Loading…' : 'Search'}
          </button>
        </form>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading Google Contacts…</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <Users className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
            No Google Contacts matched. Add an HR or worker contact on the right.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {contacts.map((c) => (
              <div
                key={c.resourceName || `${c.displayName}-${c.phone}`}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{c.displayName}</div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {c.organization && <span>{c.organization}</span>}
                    {c.phone && <span className="font-mono tabular-nums">{c.phone}</span>}
                    {c.email && <span className="truncate">{c.email}</span>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {c.phone && (
                    <>
                      <a
                        href={buildTelHref(c.phone)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-800 rounded-lg hover:bg-slate-100"
                      >
                        <Phone className="w-3 h-3 text-emerald-700" />
                        Call
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          c.phone,
                          `Namaste ${c.displayName}, reaching out via Daily Jobs regarding work coordination.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg hover:bg-emerald-100"
                      >
                        <MessageCircle className="w-3 h-3 text-emerald-600" />
                        WhatsApp
                      </a>
                    </>
                  )}
                  {c.email && (
                    <button
                      type="button"
                      onClick={() => onComposeGmailTo(c.email, c.displayName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-lg hover:bg-indigo-100 cursor-pointer"
                    >
                      <Mail className="w-3 h-3" />
                      Gmail
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Add Contact Form */}
      <form
        onSubmit={handleCreateContact}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Save HR / Staff to Google Contacts</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Keep verified hiring managers or workers synced across your phone &amp; Workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={quickFillFromApplicant}
            className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer shrink-0"
          >
            Auto-Fill
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">First Name</label>
            <input
              type="text"
              required
              value={givenName}
              onChange={(e) => setGivenName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Last Name</label>
            <input
              type="text"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">Phone (+91)</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.in"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Company / City</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Role / Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer min-h-[42px]"
        >
          <UserPlus className="w-4 h-4" />
          <span>Review &amp; Save Contact</span>
        </button>
      </form>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. FIREBASE FIRESTORE CLOUD & INDIAN LABOR LAWS COMPLIANCE TRACKER
// ---------------------------------------------------------------------------

interface FirestoreCompliancePanelProps {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const FirestoreCompliancePanel: React.FC<FirestoreCompliancePanelProps> = ({ onNotify }) => {
  const [records, setRecords] = useState<FirestoreWorkspaceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [recordType, setRecordType] = useState<WorkspaceRecordType>('labor_compliance');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [shiftHours, setShiftHours] = useState<string>('8');
  const [laborLawChecked, setLaborLawChecked] = useState(true);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listMyWorkspaceRecords();
      setRecords(items);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Unable to load Firebase Firestore records.'
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      onNotify('error', 'Enter both a title and details for the Firestore record.');
      return;
    }
    setSaving(true);
    try {
      const hrs = Number(shiftHours);
      await createWorkspaceRecord({
        recordType,
        title: title.trim(),
        summary: summary.trim(),
        shiftHours: Number.isFinite(hrs) && hrs > 0 ? hrs : undefined,
        laborLawChecked,
      });
      setTitle('');
      setSummary('');
      await loadRecords();
      onNotify('success', 'Saved compliance & workspace record to Firebase Firestore.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: 'completed' | 'archived') => {
    try {
      await updateWorkspaceRecordStatus(id, status);
      await loadRecords();
      onNotify('success', `Record marked as ${status}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update record status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteWorkspaceRecord(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      onNotify('success', 'Removed record from Firebase Firestore.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not delete record.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Indian Labor Laws Quick Reference Banner */}
      <div className="bg-gradient-to-r from-emerald-50 via-white to-amber-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Scale className="w-4 h-4 text-emerald-700" />
          <span>India Labor Law Safeguards Active Across Daily Jobs</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            {
              title: 'Code on Wages, 2019',
              desc: 'State minimum wages honored, equal pay for equal work, timely UPI/bank payout, and 2× rate for overtime.',
            },
            {
              title: 'OSH Code, 2020',
              desc: '8-hr standard daily shift, 48-hr weekly cap, 30-min rest after 5 hrs, weekly off & safe night-shift consent.',
            },
            {
              title: 'Social Security Code, 2020',
              desc: 'e-Shram UAN support for gig/unorganised workers plus EPF/ESI registration checklists for staffing firms.',
            },
            {
              title: '18+ & POSH Act, 2013',
              desc: 'Zero child labour (strictly 18+ adult shifts), safe harassment-free worksites, and 24×7 Police Helpline 112.',
            },
          ].map((law) => (
            <div key={law.title} className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
              <div className="font-bold text-emerald-900">{law.title}</div>
              <p className="text-slate-600 leading-relaxed">{law.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Add Firestore Record */}
        <form
          onSubmit={(e) => void handleAddRecord(e)}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-700" />
              <span>Save Record to Firebase Firestore</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Private owner-scoped cloud log protected by verified Firebase Auth &amp; Firestore
              security rules.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">Record Type</label>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value as WorkspaceRecordType)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
              >
                <option value="labor_compliance">Labor Law Compliance</option>
                <option value="calendar_shift">Shift Schedule Log</option>
                <option value="google_form">Hiring Form Note</option>
                <option value="workspace_note">General Workspace Note</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">Shift Hours</label>
              <input
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={shiftHours}
                onChange={(e) => setShiftHours(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Title</label>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Warehouse Shift Minimum Wage & Safety Audit"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Details</label>
            <textarea
              required
              maxLength={600}
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Record state minimum wage rate, 18+ ID check, safety gear, or payout status…"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl resize-y"
            />
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={laborLawChecked}
              onChange={(e) => setLaborLawChecked(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded accent-emerald-600"
            />
            <span>
              Confirmed compliant with Indian Labor Laws (18+ age, Code on Wages 2019, OSH Code
              2020, zero job-seeker fee)
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-xl cursor-pointer disabled:opacity-60 min-h-[42px]"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{saving ? 'Saving to Firestore…' : 'Save to Firebase Firestore'}</span>
          </button>
        </form>

        {/* Right: Cloud-Synced Records List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              My Cloud-Synced Records ({records.length})
            </h3>
            <button
              type="button"
              onClick={() => void loadRecords()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Syncing with Firebase Firestore…</span>
            </div>
          ) : records.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No Firestore records saved yet. Create a compliance note, Google Calendar shift, or
              Google Form to see it synced here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {records.map((rec) => (
                <div key={rec.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="text-indigo-700 uppercase tracking-wider">
                        {rec.recordType.replace('_', ' ')}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span
                        className={
                          rec.status === 'archived'
                            ? 'text-slate-500'
                            : rec.status === 'completed'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }
                      >
                        {rec.status}
                      </span>
                      {typeof rec.shiftHours === 'number' && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              rec.shiftHours > 8 ? 'text-amber-700' : 'text-slate-600'
                            }`}
                          >
                            {rec.shiftHours}h {rec.shiftHours > 8 ? '(2× OT)' : ''}
                          </span>
                        </>
                      )}
                      {rec.laborLawChecked && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-emerald-700">India Labor Verified</span>
                        </>
                      )}
                    </div>
                    <div className="text-sm font-bold text-slate-900">{rec.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{rec.summary}</p>
                    {rec.externalUrl && (
                      <a
                        href={rec.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        <span>Open Linked Google Resource</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {rec.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(rec.id, 'completed')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Done
                      </button>
                    )}
                    {rec.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(rec.id, 'archived')}
                        title="Lock record (terminal archived state)"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archive
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(rec.id)}
                      title="Delete Firestore record"
                      className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Reminder about security rules review */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          Records are stored in your provisioned Firebase Firestore database with strict owner-only
          security rules. Before broad commercial deployment, review your Firestore rules and
          consult a qualified Indian labour law advisor for state-specific minimum wage rates.
        </span>
      </div>
    </div>
  );
};
