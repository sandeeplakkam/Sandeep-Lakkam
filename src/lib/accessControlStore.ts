import fs from 'node:fs';
import path from 'node:path';
import type { AdminAccessConfig, AdminAccessRole, ViewerEntry } from '../types/kaamnear.ts';

const ACCESS_FILE_PATH = path.join('/tmp', 'dailyjobs-access-config.json');

export const MAX_CO_ADMINS = 2;
export const DEFAULT_MAX_VIEWERS: 3 | 4 = 4;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_PRIMARY_ADMIN = 'sandeep.lakkam@gmail.com';

const DEFAULT_ACCESS_CONFIG: AdminAccessConfig = {
  primaryAdminEmail: DEFAULT_PRIMARY_ADMIN,
  coAdminEmails: [],
  viewerEntries: [],
  viewerEmails: [],
  maxViewers: DEFAULT_MAX_VIEWERS,
  allowAnyUserAsViewer: false,
  coAdminCanEditBills: false,
  updatedAt: new Date().toISOString(),
  updatedBy: 'System Default',
};

declare global {
  var _dailyJobsAccessConfig: AdminAccessConfig | undefined;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeIndianPhone(raw: string): string | null {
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

export function getAccessConfig(): AdminAccessConfig {
  if (globalThis._dailyJobsAccessConfig) {
    return globalThis._dailyJobsAccessConfig;
  }
  try {
    if (fs.existsSync(ACCESS_FILE_PATH)) {
      const raw = fs.readFileSync(ACCESS_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AdminAccessConfig>;
      const primary =
        typeof parsed.primaryAdminEmail === 'string' &&
        EMAIL_REGEX.test(parsed.primaryAdminEmail.trim())
          ? normalizeEmail(parsed.primaryAdminEmail)
          : DEFAULT_PRIMARY_ADMIN;
      const maxViewers: 3 | 4 = parsed.maxViewers === 3 ? 3 : 4;
      const coAdmins = Array.isArray(parsed.coAdminEmails)
        ? Array.from(
            new Set(
              parsed.coAdminEmails
                .filter((e): e is string => typeof e === 'string' && EMAIL_REGEX.test(e.trim()))
                .map(normalizeEmail)
                .filter((e) => e !== primary)
            )
          ).slice(0, MAX_CO_ADMINS)
        : [];
      const viewerEntries: ViewerEntry[] = [];
      const seenPhones = new Set<string>();
      if (Array.isArray(parsed.viewerEntries)) {
        for (const item of parsed.viewerEntries) {
          if (!item || typeof item.phone !== 'string') continue;
          const phone = normalizeIndianPhone(item.phone);
          if (!phone || seenPhones.has(phone)) continue;
          seenPhones.add(phone);
          const cleanEmail =
            typeof item.email === 'string' && EMAIL_REGEX.test(item.email.trim())
              ? normalizeEmail(item.email)
              : undefined;
          viewerEntries.push({
            phone,
            name: typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 80) : 'Viewer',
            email: cleanEmail,
          });
          if (viewerEntries.length >= maxViewers) break;
        }
      }
      const viewerEmails = viewerEntries
        .map((v) => v.email)
        .filter((e): e is string => Boolean(e));

      globalThis._dailyJobsAccessConfig = {
        primaryAdminEmail: primary,
        coAdminEmails: coAdmins,
        viewerEntries,
        viewerEmails,
        maxViewers,
        allowAnyUserAsViewer: Boolean(parsed.allowAnyUserAsViewer),
        coAdminCanEditBills: Boolean(parsed.coAdminCanEditBills),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : 'System Default',
      };
      return globalThis._dailyJobsAccessConfig;
    }
  } catch {
    // Fall back to default access policy if disk read fails
  }
  globalThis._dailyJobsAccessConfig = { ...DEFAULT_ACCESS_CONFIG };
  return globalThis._dailyJobsAccessConfig;
}

function persistAccessConfig(cfg: AdminAccessConfig): void {
  globalThis._dailyJobsAccessConfig = cfg;
  try {
    const tmpPath = `${ACCESS_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(cfg, null, 2), 'utf8');
    fs.renameSync(tmpPath, ACCESS_FILE_PATH);
  } catch (err) {
    console.warn('Could not persist access config:', err);
  }
}

export function resolveAccessRoleForIdentity(identity: {
  email?: string | null;
  emailVerified?: boolean;
  phoneNumber?: string | null;
}): AdminAccessRole | null {
  const cfg = getAccessConfig();
  const envAdmins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (identity.email && identity.emailVerified !== false) {
    const email = normalizeEmail(identity.email);
    if (email === cfg.primaryAdminEmail) {
      return 'primary_admin';
    }
    if (cfg.coAdminEmails.includes(email) || envAdmins.includes(email)) {
      return 'co_admin';
    }
  }

  // Strictly match registered Viewers by phone number (or optional linked email)
  if (identity.phoneNumber) {
    const phone = normalizeIndianPhone(identity.phoneNumber);
    if (phone && cfg.viewerEntries.some((v) => v.phone === phone)) {
      return 'viewer';
    }
  }
  if (identity.email && identity.emailVerified !== false) {
    const email = normalizeEmail(identity.email);
    if (cfg.viewerEntries.some((v) => v.email === email)) {
      return 'viewer';
    }
  }

  if (cfg.allowAnyUserAsViewer) {
    return 'viewer';
  }
  return null;
}

export function canRoleEditData(role: AdminAccessRole | null): boolean {
  return role === 'primary_admin' || role === 'co_admin';
}

export function canRoleEditBills(role: AdminAccessRole | null): boolean {
  if (role === 'primary_admin') return true;
  if (role === 'co_admin') return getAccessConfig().coAdminCanEditBills;
  return false;
}

export function updateAccessConfig(
  input: Record<string, unknown>,
  updatedBy: string
): { ok: true; config: AdminAccessConfig } | { ok: false; error: string } {
  const current = getAccessConfig();

  // Primary Admin email (strictly 1)
  let primaryAdminEmail = current.primaryAdminEmail;
  if (typeof input.primaryAdminEmail === 'string') {
    const clean = normalizeEmail(input.primaryAdminEmail);
    if (!EMAIL_REGEX.test(clean)) {
      return { ok: false, error: 'Enter a valid email address for the Primary Admin.' };
    }
    primaryAdminEmail = clean;
  }

  // Max Viewers toggle (strictly 3 or 4)
  const maxViewers: 3 | 4 =
    input.maxViewers === 3 ? 3 : input.maxViewers === 4 ? 4 : current.maxViewers;

  // Co-Admins / Owners (strictly max 2)
  let coAdminEmails = [...current.coAdminEmails];
  if (Array.isArray(input.coAdminEmails)) {
    const cleaned: string[] = [];
    for (const raw of input.coAdminEmails) {
      if (typeof raw !== 'string') continue;
      const email = normalizeEmail(raw);
      if (!email) continue;
      if (!EMAIL_REGEX.test(email)) {
        return { ok: false, error: `Invalid Co-Admin/Owner email: "${raw}".` };
      }
      if (email === primaryAdminEmail) continue;
      if (!cleaned.includes(email)) cleaned.push(email);
    }
    if (cleaned.length > MAX_CO_ADMINS) {
      return {
        ok: false,
        error: `Maximum ${MAX_CO_ADMINS} Co-Admins/Owners allowed in addition to the 1 Primary Admin.`,
      };
    }
    coAdminEmails = cleaned;
  } else {
    coAdminEmails = coAdminEmails.filter((e) => e !== primaryAdminEmail).slice(0, MAX_CO_ADMINS);
  }

  // Viewers (strictly capped at 3 or 4, phone number REQUIRED)
  let viewerEntries = [...current.viewerEntries];
  if (Array.isArray(input.viewerEntries)) {
    const cleaned: ViewerEntry[] = [];
    const seenPhones = new Set<string>();
    for (const raw of input.viewerEntries) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as { phone?: unknown; name?: unknown; email?: unknown };
      const rawPhone = typeof obj.phone === 'string' ? obj.phone.trim() : '';
      const phone = normalizeIndianPhone(rawPhone);
      if (!phone) {
        return {
          ok: false,
          error: `Enter a valid 10-digit Indian mobile number for Viewer "${rawPhone || 'unknown'}".`,
        };
      }
      if (seenPhones.has(phone)) continue;
      seenPhones.add(phone);

      let email: string | undefined;
      if (typeof obj.email === 'string' && obj.email.trim()) {
        const normEmail = normalizeEmail(obj.email);
        if (!EMAIL_REGEX.test(normEmail)) {
          return { ok: false, error: `Invalid optional email for Viewer ${phone}: "${obj.email}".` };
        }
        email = normEmail;
      }

      cleaned.push({
        phone,
        name:
          typeof obj.name === 'string' && obj.name.trim()
            ? obj.name.trim().slice(0, 80)
            : 'Viewer',
        email,
      });
    }
    if (cleaned.length > maxViewers) {
      return {
        ok: false,
        error: `Viewers are strictly restricted to ${maxViewers} phone numbers. Remove a viewer before adding another.`,
      };
    }
    viewerEntries = cleaned;
  } else if (viewerEntries.length > maxViewers) {
    return {
      ok: false,
      error: `Remove ${viewerEntries.length - maxViewers} viewer(s) before lowering the limit to ${maxViewers}.`,
    };
  }

  const viewerEmails = viewerEntries
    .map((v) => v.email)
    .filter((e): e is string => Boolean(e));

  const allowAnyUserAsViewer =
    typeof input.allowAnyUserAsViewer === 'boolean'
      ? input.allowAnyUserAsViewer
      : current.allowAnyUserAsViewer;

  const coAdminCanEditBills =
    typeof input.coAdminCanEditBills === 'boolean'
      ? input.coAdminCanEditBills
      : current.coAdminCanEditBills;

  const next: AdminAccessConfig = {
    primaryAdminEmail,
    coAdminEmails,
    viewerEntries,
    viewerEmails,
    maxViewers,
    allowAnyUserAsViewer,
    coAdminCanEditBills,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy.trim().slice(0, 120) || 'Primary Admin',
  };

  persistAccessConfig(next);
  return { ok: true, config: next };
}
