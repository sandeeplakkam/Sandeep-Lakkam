import fs from 'node:fs';
import path from 'node:path';

export type GrievanceCategory =
  | 'fake_job_fee'
  | 'impersonation_takedown'
  | 'wage_dispute'
  | 'govt_order'
  | 'safety_harassment'
  | 'other';

export type GrievanceStatus = 'open' | 'acknowledged' | 'investigating' | 'resolved';

export interface GrievanceTicketRecord {
  id: string;
  ownerUid: string;
  reporterName: string;
  category: GrievanceCategory;
  subject: string;
  description: string;
  status: GrievanceStatus;
  aiDraftReply: string;
  slaAckDueAt: string;
  slaResolutionDueAt: string;
  slaTakedownDueAt: string | null;
  preservationUntil: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
}

const GRIEVANCE_FILE = path.join('/tmp', 'dailyjobs-grievances.json');

const ALLOWED_CATEGORIES = new Set<GrievanceCategory>([
  'fake_job_fee',
  'impersonation_takedown',
  'wage_dispute',
  'govt_order',
  'safety_harassment',
  'other',
]);

const ALLOWED_STATUSES = new Set<GrievanceStatus>([
  'open',
  'acknowledged',
  'investigating',
  'resolved',
]);

function readAllFromDisk(): GrievanceTicketRecord[] {
  try {
    if (!fs.existsSync(GRIEVANCE_FILE)) return [];
    const raw = fs.readFileSync(GRIEVANCE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GrievanceTicketRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAllToDisk(items: GrievanceTicketRecord[]): void {
  try {
    fs.writeFileSync(GRIEVANCE_FILE, JSON.stringify(items, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist grievances to /tmp:', err);
  }
}

function computeSlaDates(category: GrievanceCategory, baseMs: number) {
  const hour = 3600 * 1000;
  const day = 24 * hour;
  const slaAckDueAt = new Date(baseMs + 24 * hour).toISOString();
  const slaResolutionDueAt = new Date(
    baseMs + (category === 'govt_order' ? 36 * hour : 15 * day)
  ).toISOString();
  const slaTakedownDueAt =
    category === 'impersonation_takedown' ? new Date(baseMs + 24 * hour).toISOString() : null;
  const preservationUntil = new Date(baseMs + 72 * hour).toISOString();
  return { slaAckDueAt, slaResolutionDueAt, slaTakedownDueAt, preservationUntil };
}

export function listGrievanceTickets(params: {
  viewerUid: string;
  isConsoleUser: boolean;
}): GrievanceTicketRecord[] {
  const all = readAllFromDisk();
  const filtered = params.isConsoleUser
    ? all
    : all.filter((t) => t.ownerUid === params.viewerUid);
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createGrievanceTicket(input: {
  ownerUid: string;
  reporterName: string;
  category: string;
  subject: string;
  description: string;
}): { ok: true; ticket: GrievanceTicketRecord } | { ok: false; error: string } {
  const subject = input.subject.trim().slice(0, 160);
  const description = input.description.trim().slice(0, 1200);
  if (!subject || !description) {
    return { ok: false, error: 'Subject and complaint description are required.' };
  }
  const category = (ALLOWED_CATEGORIES.has(input.category as GrievanceCategory)
    ? input.category
    : 'other') as GrievanceCategory;

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const slas = computeSlaDates(category, nowMs);

  const ticket: GrievanceTicketRecord = {
    id: `grv_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    ownerUid: input.ownerUid,
    reporterName: input.reporterName.trim().slice(0, 120) || 'Platform Member',
    category,
    subject,
    description,
    status: 'open',
    aiDraftReply: '',
    ...slas,
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedBy: input.reporterName.trim().slice(0, 120) || 'Platform Member',
  };

  const all = readAllFromDisk();
  all.unshift(ticket);
  writeAllToDisk(all.slice(0, 200));
  return { ok: true, ticket };
}

export function updateGrievanceTicket(
  id: string,
  patch: { status?: string; aiDraftReply?: string },
  actor: string
): { ok: true; ticket: GrievanceTicketRecord } | { ok: false; error: string } {
  const all = readAllFromDisk();
  const idx = all.findIndex((t) => t.id === id);
  if (idx === -1) {
    return { ok: false, error: 'Grievance ticket not found.' };
  }
  const existing = all[idx];
  const nextStatus =
    patch.status && ALLOWED_STATUSES.has(patch.status as GrievanceStatus)
      ? (patch.status as GrievanceStatus)
      : existing.status;
  const nextDraft =
    typeof patch.aiDraftReply === 'string'
      ? patch.aiDraftReply.slice(0, 1600)
      : existing.aiDraftReply;

  const updated: GrievanceTicketRecord = {
    ...existing,
    status: nextStatus,
    aiDraftReply: nextDraft,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.slice(0, 120),
  };
  all[idx] = updated;
  writeAllToDisk(all);
  return { ok: true, ticket: updated };
}
