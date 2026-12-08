import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  PhoneOff,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  StickyNote,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import {
  createGoogleMeetSpace,
  endActiveGoogleMeetConference,
  getGoogleMeetSpace,
  listGoogleMeetConferenceRecords,
  listGoogleMeetParticipants,
  updateGoogleMeetSpaceConfig,
  type GoogleMeetConferenceRecord,
  type GoogleMeetParticipant,
  type GoogleMeetSpace,
} from '../lib/googleWorkspace.ts';
import {
  createWorkspaceRecord,
  deleteWorkspaceRecord,
  listMyWorkspaceRecords,
  updateWorkspaceRecordStatus,
  type FirestoreWorkspaceRecord,
} from '../lib/firestoreWorkspace.ts';
import { auth } from '../lib/firebase.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { DocsTasksConfirmationRequest } from './WorkspaceDocsTasksPanels.tsx';

interface WorkspaceMeetPanelProps {
  accessToken: string;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: DocsTasksConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onWorkspaceError: (err: unknown, fallback: string) => void;
}

interface WorkspaceNotesKeepPanelProps {
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: DocsTasksConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

interface SavedMeetRoom {
  label: string;
  space: GoogleMeetSpace;
  createdAt: string;
}

const MEET_PRESETS: Array<{
  id: string;
  label: string;
  accessType: 'OPEN' | 'TRUSTED' | 'RESTRICTED';
  entryPointAccess: 'ALL' | 'CREATOR_APP_ONLY';
  summary: string;
}> = [
  {
    id: 'kyc_interview',
    label: 'Worker KYC & Shift Briefing',
    accessType: 'OPEN',
    entryPointAccess: 'ALL',
    summary: 'Open link so local workers can join from mobile browsers without a Workspace account.',
  },
  {
    id: 'supervisor_standup',
    label: '5 km Site Supervisor Stand-Up',
    accessType: 'TRUSTED',
    entryPointAccess: 'ALL',
    summary: 'Trusted access for operations supervisors, store managers, and dispatch leads.',
  },
  {
    id: 'clinical_handover',
    label: 'Home Nurse / Care Handover',
    accessType: 'RESTRICTED',
    entryPointAccess: 'ALL',
    summary: 'Host-approved entry for confidential patient care briefings and doctor Rx verification.',
  },
];

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const WorkspaceMeetPanel: React.FC<WorkspaceMeetPanelProps> = ({
  accessToken,
  workspace,
  role,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const [roomLabel, setRoomLabel] = useState('DailyJobs Shift Briefing');
  const [accessType, setAccessType] = useState<'OPEN' | 'TRUSTED' | 'RESTRICTED'>('OPEN');
  const [entryPointAccess, setEntryPointAccess] = useState<'ALL' | 'CREATOR_APP_ONLY'>('ALL');
  const [rooms, setRooms] = useState<SavedMeetRoom[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<GoogleMeetSpace | null>(null);
  const [lookupInput, setLookupInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [savingToCloud, setSavingToCloud] = useState(false);

  // Conference records & participants
  const [records, setRecords] = useState<GoogleMeetConferenceRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [expandedRecordName, setExpandedRecordName] = useState<string | null>(null);
  const [participantsByRec, setParticipantsByRec] = useState<
    Record<string, GoogleMeetParticipant[]>
  >({});
  const [loadingParticipantsRec, setLoadingParticipantsRec] = useState<string | null>(null);

  const loadConferenceRecords = useCallback(async () => {
    setLoadingRecords(true);
    try {
      const list = await listGoogleMeetConferenceRecords(accessToken, 15);
      setRecords(list);
    } catch (err) {
      onWorkspaceError(err, 'Could not load Google Meet conference history.');
    } finally {
      setLoadingRecords(false);
    }
  }, [accessToken, onWorkspaceError]);

  useEffect(() => {
    void loadConferenceRecords();
  }, [loadConferenceRecords]);

  const handleCreateMeetSpace = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = roomLabel.trim() || 'DailyJobs Shift Briefing';
    onRequestConfirm({
      title: `Create Google Meet room "${cleanLabel}"?`,
      description:
        'This will provision a live Google Meet space under your signed-in Google account with the selected access controls.',
      details: [
        { label: 'Briefing Label', value: cleanLabel },
        { label: 'Access Policy', value: accessType },
        { label: 'Entry Points', value: entryPointAccess },
        { label: 'Host Account', value: workspace.user.email },
      ],
      confirmLabel: 'Create Meet Room',
      tone: 'primary',
      execute: async () => {
        const space = await createGoogleMeetSpace(accessToken, {
          accessType,
          entryPointAccess,
        });
        setRooms((prev) => [
          { label: cleanLabel, space, createdAt: new Date().toISOString() },
          ...prev,
        ]);
        setSelectedSpace(space);
        onNotify('success', `Created Google Meet space (${space.meetingCode || space.meetingUri}).`);
      },
    });
  };

  const handleLookupSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setLookingUp(true);
    try {
      const space = await getGoogleMeetSpace(accessToken, lookupInput.trim());
      setSelectedSpace(space);
      setAccessType(
        space.accessType === 'TRUSTED' || space.accessType === 'RESTRICTED'
          ? space.accessType
          : 'OPEN'
      );
      onNotify('success', `Loaded Google Meet space ${space.meetingCode || space.name}.`);
    } catch (err) {
      onWorkspaceError(err, 'Could not find that Google Meet space code.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleUpdateSpaceConfig = (space: GoogleMeetSpace) => {
    onRequestConfirm({
      title: `Update access settings for ${space.meetingCode || space.name}?`,
      description:
        'This updates who can join the Google Meet room without knocking and which entry points are permitted.',
      details: [
        { label: 'Meeting Code', value: space.meetingCode || space.name },
        { label: 'New Access Type', value: accessType },
        { label: 'Entry Points', value: entryPointAccess },
      ],
      confirmLabel: 'Save Meet Settings',
      tone: 'primary',
      execute: async () => {
        const updated = await updateGoogleMeetSpaceConfig(accessToken, space.name, {
          accessType,
          entryPointAccess,
        });
        setSelectedSpace(updated);
        setRooms((prev) =>
          prev.map((item) => (item.space.name === updated.name ? { ...item, space: updated } : item))
        );
        onNotify('success', `Updated Meet access policy to ${updated.accessType}.`);
      },
    });
  };

  const handleEndConference = (space: GoogleMeetSpace) => {
    onRequestConfirm({
      title: `End active call in ${space.meetingCode || space.name}?`,
      description:
        'This immediately disconnects all participants currently inside the active Google Meet call.',
      details: [
        { label: 'Meet Space', value: space.meetingCode || space.name },
        { label: 'Meeting URL', value: space.meetingUri || '—' },
      ],
      confirmLabel: 'End Active Call',
      tone: 'danger',
      execute: async () => {
        await endActiveGoogleMeetConference(accessToken, space.name);
        onNotify('success', `Ended active conference in ${space.meetingCode || space.name}.`);
        void loadConferenceRecords();
      },
    });
  };

  const handleSaveMeetToFirestore = async (space: GoogleMeetSpace, label: string) => {
    if (!auth.currentUser) {
      onNotify('error', 'Sign in with Google to save this Meet room to Firebase Firestore.');
      return;
    }
    setSavingToCloud(true);
    try {
      await createWorkspaceRecord({
        recordType: 'workspace_note',
        title: `Google Meet: ${label}`,
        summary: `Meet Code: ${space.meetingCode || space.name} · Access: ${space.accessType} · Created for DailyJobs ${role} briefings.`,
        externalUrl: space.meetingUri || undefined,
        laborLawChecked: true,
      });
      onNotify('success', `Saved "${label}" Meet link to Firebase Firestore cloud notes.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save to Firestore.');
    } finally {
      setSavingToCloud(false);
    }
  };

  const handleToggleParticipants = async (record: GoogleMeetConferenceRecord) => {
    if (expandedRecordName === record.name) {
      setExpandedRecordName(null);
      return;
    }
    setExpandedRecordName(record.name);
    if (participantsByRec[record.name]) return;
    setLoadingParticipantsRec(record.name);
    try {
      const list = await listGoogleMeetParticipants(accessToken, record.name);
      setParticipantsByRec((prev) => ({ ...prev, [record.name]: list }));
    } catch (err) {
      onWorkspaceError(err, 'Could not load conference participants.');
    } finally {
      setLoadingParticipantsRec(null);
    }
  };

  const copyLink = (uri: string) => {
    if (!uri) return;
    void navigator.clipboard?.writeText(uri);
    setCopiedUri(uri);
    setTimeout(() => setCopiedUri((curr) => (curr === uri ? null : curr)), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Header & Instant Room Creator */}
      <div className="bg-gradient-to-r from-teal-50 via-cyan-50/70 to-white border border-teal-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-teal-800">
              <Video className="w-4 h-4 text-teal-700" />
              <span>Google Meet · Instant Shift Briefings &amp; KYC Video Calls</span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              Provision Live Video Rooms, Manage Access &amp; Inspect Attendance Logs
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Powered by <span className="font-mono">meet.googleapis.com/v2</span>. Create instant rooms for worker
              interviews, supervisor stand-ups, or home-nurse care handovers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadConferenceRecords()}
            disabled={loadingRecords}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRecords ? 'animate-spin' : ''}`} />
            <span>Refresh Call Logs</span>
          </button>
        </div>

        {/* 1-Click Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-teal-200/70">
          <span className="text-[11px] font-bold text-teal-900">Quick Presets:</span>
          {MEET_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setRoomLabel(preset.label);
                setAccessType(preset.accessType);
                setEntryPointAccess(preset.entryPointAccess);
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-teal-900 bg-white hover:bg-teal-100 border border-teal-200 rounded-lg cursor-pointer transition-colors"
            >
              {preset.label} ({preset.accessType})
            </button>
          ))}
        </div>

        <form onSubmit={handleCreateMeetSpace} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Briefing / Room Label
            </label>
            <input
              type="text"
              value={roomLabel}
              onChange={(e) => setRoomLabel(e.target.value)}
              placeholder="e.g. Morning 5 km Delivery Briefing"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Access Policy</label>
            <select
              value={accessType}
              onChange={(e) => setAccessType(e.target.value as 'OPEN' | 'TRUSTED' | 'RESTRICTED')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-teal-600"
            >
              <option value="OPEN">OPEN (Anyone with link)</option>
              <option value="TRUSTED">TRUSTED (Org &amp; invited)</option>
              <option value="RESTRICTED">RESTRICTED (Host knocks)</option>
            </select>
          </div>
          <div className="sm:col-span-4 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-extrabold text-white bg-teal-700 hover:bg-teal-800 rounded-xl cursor-pointer shadow-xs min-h-[36px]"
            >
              <Plus className="w-4 h-4" />
              <span>Review &amp; Create Meet Room</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Active / Created Room Inspector + Lookup */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Inspect Any Meet Space by Code or URL
            </div>
            <form onSubmit={handleLookupSpace} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="abc-defg-hij or https://meet.google.com/abc-defg-hij"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={lookingUp || !lookupInput.trim()}
                className="px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {lookingUp ? 'Loading…' : 'Lookup'}
              </button>
            </form>

            {selectedSpace ? (
              <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800">
                      Active Space Ready
                    </div>
                    <div className="text-base font-mono font-extrabold text-slate-900 mt-0.5">
                      {selectedSpace.meetingCode || selectedSpace.name}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Policy: <strong>{selectedSpace.accessType}</strong> · Entry:{' '}
                      <strong>{selectedSpace.entryPointAccess}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedSpace.meetingUri && (
                      <>
                        <button
                          type="button"
                          onClick={() => copyLink(selectedSpace.meetingUri)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          {copiedUri === selectedSpace.meetingUri ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>
                        <a
                          href={selectedSpace.meetingUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-extrabold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                        >
                          <span>Join Meet</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-teal-200">
                  <button
                    type="button"
                    disabled={savingToCloud}
                    onClick={() => void handleSaveMeetToFirestore(selectedSpace, roomLabel)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-indigo-900 bg-white hover:bg-indigo-50 border border-indigo-200 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{savingToCloud ? 'Saving…' : 'Save to Firestore Notes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateSpaceConfig(selectedSpace)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Apply {accessType} Policy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEndConference(selectedSpace)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-lg cursor-pointer"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    <span>End Active Call</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                Create a room above or enter an existing Meet code to inspect controls and copy its join link.
              </div>
            )}

            {rooms.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Rooms Created This Session ({rooms.length})
                </div>
                {rooms.map((item) => (
                  <div
                    key={item.space.name}
                    className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSpace(item.space)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] font-mono text-teal-800">
                        {item.space.meetingCode || item.space.meetingUri}
                      </div>
                    </button>
                    {item.space.meetingUri && (
                      <a
                        href={item.space.meetingUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 text-[11px] font-bold text-teal-800 bg-white border border-teal-200 rounded-lg hover:bg-teal-50 shrink-0"
                      >
                        Join →
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Conference Records & Participant History */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Recent Conference Records ({records.length})
            </div>
            <span className="text-[11px] text-slate-500">Click any call to view attendees</span>
          </div>

          {loadingRecords ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>Loading conference records…</span>
            </div>
          ) : records.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
              No past Google Meet conference records returned for this account yet. Create a room and host a call to
              see attendance logs here.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {records.map((rec) => {
                const isOpen = expandedRecordName === rec.name;
                const people = participantsByRec[rec.name] ?? [];
                return (
                  <div
                    key={rec.name}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {rec.spaceName || rec.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-600 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>
                            {formatDateTime(rec.startTime)}
                            {rec.endTime ? ` – ${formatDateTime(rec.endTime)}` : ' (Live)'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleParticipants(rec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-teal-900 bg-white hover:bg-teal-50 border border-teal-200 rounded-lg cursor-pointer shrink-0"
                      >
                        <Users className="w-3 h-3" />
                        <span>{isOpen ? 'Hide' : 'Attendees'}</span>
                      </button>
                    </div>

                    {isOpen && (
                      <div className="pt-2 border-t border-slate-200">
                        {loadingParticipantsRec === rec.name ? (
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 py-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                            <span>Fetching participant list…</span>
                          </div>
                        ) : people.length === 0 ? (
                          <div className="text-[11px] text-slate-500">No participant logs available.</div>
                        ) : (
                          <div className="space-y-1.5">
                            {people.map((person) => (
                              <div
                                key={person.name}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px]"
                              >
                                <span className="font-bold text-slate-800 truncate">
                                  {person.displayName}
                                </span>
                                <span className="text-[10px] text-slate-500 shrink-0">
                                  {person.participantType} · {formatDateTime(person.earliestStartTime)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// KEEP-STYLE CLOUD SHIFT NOTES & CHECKLISTS (BACKED BY FIREBASE FIRESTORE)
// ============================================================================

const NOTE_TEMPLATES = [
  {
    label: 'Shift Handover Checklist',
    title: 'Daily Shift Handover & Attendance Checklist',
    summary:
      '1) Verify 150 m outer / 50 m inner geofence check-in. 2) Confirm 4-digit OTP handshake. 3) Release UPI escrow within 2 hours.',
  },
  {
    label: 'Nurse / Care Rx Checklist',
    title: 'Tier 3 Home Care & Prescription Verification Note',
    summary:
      'Verify INC nursing registration, doctor signed prescription (Rx), sharps disposal container, and 15-min post-injection observation.',
  },
  {
    label: 'Petrol Advance & e-Shram',
    title: 'Worker Petrol Advance & e-Shram UAN Follow-Up',
    summary:
      'Log ₹150–₹300 petrol advance UPI reference and verify worker e-Shram UAN ₹2L PMSBY accidental insurance card.',
  },
];

export const WorkspaceNotesKeepPanel: React.FC<WorkspaceNotesKeepPanelProps> = ({
  workspace,
  role,
  onRequestConfirm,
  onNotify,
}) => {
  const [notes, setNotes] = useState<FirestoreWorkspaceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'archived'>('all');
  const [search, setSearch] = useState('');

  const loadNotes = useCallback(async () => {
    if (!auth.currentUser) {
      setNotes([]);
      return;
    }
    setLoading(true);
    try {
      const all = await listMyWorkspaceRecords();
      setNotes(all.filter((r) => r.recordType === 'workspace_note'));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not load cloud shift notes.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      onNotify('error', 'Please enter both a note title and details.');
      return;
    }
    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanUrl = externalUrl.trim();

    onRequestConfirm({
      title: `Save cloud shift note "${cleanTitle}"?`,
      description:
        'This stores an owner-private sticky note in your provisioned Firebase Firestore database.',
      details: [
        { label: 'Title', value: cleanTitle },
        { label: 'Owner', value: workspace.user.email },
        { label: 'Role', value: role },
      ],
      confirmLabel: 'Save to Firestore',
      tone: 'primary',
      execute: async () => {
        await createWorkspaceRecord({
          recordType: 'workspace_note',
          title: cleanTitle,
          summary: cleanSummary,
          externalUrl: cleanUrl.startsWith('https://') ? cleanUrl : undefined,
          laborLawChecked: true,
        });
        setTitle('');
        setSummary('');
        setExternalUrl('');
        await loadNotes();
        onNotify('success', `Saved note "${cleanTitle}" to Firebase Firestore.`);
      },
    });
  };

  const handleStatusChange = (
    note: FirestoreWorkspaceRecord,
    nextStatus: 'completed' | 'archived'
  ) => {
    onRequestConfirm({
      title: `${nextStatus === 'completed' ? 'Mark note done' : 'Archive note'} "${note.title}"?`,
      description:
        nextStatus === 'archived'
          ? 'Archived notes become read-only in Firestore per your security rules.'
          : 'Marks this shift checklist note as completed in Firebase Firestore.',
      details: [
        { label: 'Note', value: note.title },
        { label: 'New Status', value: nextStatus },
      ],
      confirmLabel: nextStatus === 'completed' ? 'Mark Done' : 'Archive Note',
      tone: 'primary',
      execute: async () => {
        await updateWorkspaceRecordStatus(note.id, nextStatus);
        await loadNotes();
        onNotify('success', `Updated "${note.title}" to ${nextStatus}.`);
      },
    });
  };

  const handleDeleteNote = (note: FirestoreWorkspaceRecord) => {
    onRequestConfirm({
      title: `Delete note "${note.title}" from Firebase Firestore?`,
      description: 'This permanently deletes the note from your cloud database.',
      details: [{ label: 'Note Title', value: note.title }],
      confirmLabel: 'Delete Permanently',
      tone: 'danger',
      execute: async () => {
        await deleteWorkspaceRecord(note.id);
        setNotes((prev) => prev.filter((n) => n.id !== note.id));
        onNotify('success', `Deleted note "${note.title}".`);
      },
    });
  };

  const filteredNotes = notes.filter((n) => {
    if (statusFilter !== 'all' && n.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      {/* Enterprise Keep API Explanation + Firestore Sync Header */}
      <div className="bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
              <StickyNote className="w-4 h-4 text-amber-600" />
              <span>Keep-Style Shift Notes &amp; Checklists · Firebase Firestore Cloud</span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              Pin Shift Handovers, Meet Links &amp; Safety Checklists Across Devices
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadNotes()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Firestore</span>
          </button>
        </div>

        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-white/90 border border-amber-200 text-[11px] text-amber-950">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Google Keep API notice:</strong> Google restricts <span className="font-mono">keep.googleapis.com</span>{' '}
            strictly to Workspace Enterprise Admin accounts with domain-wide delegation (consumer{' '}
            <span className="font-mono">@gmail.com</span> OAuth brands reject Keep scopes). Your notes here sync
            securely to your own owner-scoped <strong>Firebase Firestore</strong> database instead.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-bold text-amber-900">Quick Templates:</span>
          {NOTE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setTitle(tpl.title);
                setSummary(tpl.summary);
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-amber-950 bg-white hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
            >
              + {tpl.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSaveNote} className="bg-white border border-amber-200 rounded-xl p-3.5 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              maxLength={160}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title (max 160 chars)…"
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
            />
            <input
              type="url"
              maxLength={500}
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="Optional https:// Google Meet, Drive, or Classroom link"
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
            />
          </div>
          <textarea
            rows={2}
            maxLength={600}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Write shift checklists, site landmarks, petrol advance memos, or handover steps (max 600 chars)…"
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500 resize-y"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500">{summary.length}/600 chars · Private to your Firebase UID</span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save Shift Note</span>
            </button>
          </div>
        </form>
      </div>

      {/* Filter & Sticky Note Grid */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'completed', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs font-bold rounded-lg border capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes…"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
          <span>Syncing your Firestore shift notes…</span>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500 bg-white border border-dashed border-slate-200 rounded-2xl">
          No cloud shift notes match your filter yet. Create one above or save a Google Meet room link directly to
          Firestore.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 shadow-xs ${
                note.status === 'completed'
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : note.status === 'archived'
                  ? 'bg-slate-50 border-slate-200 opacity-80'
                  : 'bg-amber-50/50 border-amber-200'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-slate-900 leading-snug">{note.title}</h4>
                  <span className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase rounded bg-white border border-slate-200 text-slate-700 shrink-0">
                    {note.status}
                  </span>
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {note.summary}
                </p>
                {note.externalUrl && (
                  <a
                    href={note.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 hover:underline pt-1"
                  >
                    <span>Open Linked Resource</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/10">
                <span className="text-[10px] text-slate-500">{formatDateTime(note.updatedAtIso)}</span>
                <div className="flex items-center gap-1">
                  {note.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(note, 'completed')}
                      title="Mark completed"
                      className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {note.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(note, 'archived')}
                      title="Archive note"
                      className="p-1.5 text-amber-800 hover:bg-amber-100 rounded-lg cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note)}
                    title="Delete note"
                    className="p-1.5 text-rose-600 hover:bg-rose-100 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
