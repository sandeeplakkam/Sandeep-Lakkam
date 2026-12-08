// Client-side Google Workspace APIs: Google Sheets, Google Drive, Gmail, and Google Picker.
// All calls use the in-memory OAuth Bearer access token obtained from Firebase GoogleAuthProvider.

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SpreadsheetTabInfo[];
}

export interface DriveFileRecord {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
}

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  iconUrl?: string;
  sizeBytes?: number;
  lastEditedUtc?: number;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  snippet: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  labelIds: string[];
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
}

async function workspaceFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401 || res.status === 403) {
    let detail = 'Google Workspace authorization expired or missing permissions.';
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse failure
    }
    throw new WorkspaceAuthError(detail, res.status);
  }

  if (!res.ok) {
    let detail = `Google API request failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

function quoteSheetTab(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

// ---------------------------------------------------------------------------
// 1. GOOGLE SHEETS API
// ---------------------------------------------------------------------------

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const data = await workspaceFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties)`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets || []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title || `Tab ${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:L50'
): Promise<string[][]> {
  const fullRange = `${quoteSheetTab(sheetTitle)}!${cellRange}`;
  const data = await workspaceFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(fullRange)}`,
    accessToken
  );
  return data.values || [];
}

export async function createDailyJobsSpreadsheet(
  accessToken: string,
  title: string,
  sheetTitle: string,
  rows: (string | number)[][]
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetTitle: string;
  rowsWritten: number;
}> {
  const created = await workspaceFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: sheetTitle } }],
    }),
  });

  const actualTab = created.sheets?.[0]?.properties?.title || sheetTitle;

  if (rows.length > 0) {
    const targetRange = `${quoteSheetTab(actualTab)}!A1`;
    await workspaceFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        created.spreadsheetId
      )}/values/${encodeURIComponent(targetRange)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: rows }),
      }
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    title: created.properties?.title || title,
    sheetTitle: actualTab,
    rowsWritten: rows.length,
  };
}

export async function appendRowsToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: (string | number)[][]
): Promise<{ updatedRows: number }> {
  const targetRange = `${quoteSheetTab(sheetTitle)}!A1`;
  const data = await workspaceFetch<{
    updates?: { updatedRows?: number };
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(
      targetRange
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
  return { updatedRows: data.updates?.updatedRows ?? rows.length };
}

// ---------------------------------------------------------------------------
// 2. GOOGLE DRIVE API
// ---------------------------------------------------------------------------

export async function listDriveFiles(
  accessToken: string,
  options: { search?: string; filter?: 'all' | 'spreadsheets' | 'documents'; pageSize?: number } = {}
): Promise<DriveFileRecord[]> {
  const clauses = ['trashed = false'];
  if (options.search && options.search.trim()) {
    const escaped = options.search.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }
  if (options.filter === 'spreadsheets') {
    clauses.push("mimeType = 'application/vnd.google-apps.spreadsheet'");
  } else if (options.filter === 'documents') {
    clauses.push(
      "(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/pdf' or mimeType = 'text/csv' or mimeType = 'text/plain')"
    );
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(options.pageSize ?? 20),
    orderBy: 'modifiedTime desc',
    fields:
      'files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink,owners(displayName,emailAddress))',
  });

  const data = await workspaceFetch<{ files?: DriveFileRecord[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files || [];
}

export async function createDriveTextFile(
  accessToken: string,
  name: string,
  content: string,
  mimeType = 'text/csv'
): Promise<DriveFileRecord> {
  const boundary = 'daily_jobs_workspace_boundary_9274';
  const metadata = JSON.stringify({ name, mimeType });
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    `Content-Type: ${mimeType}; charset=UTF-8`,
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');

  return workspaceFetch<DriveFileRecord>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink,iconLink',
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
}

export async function trashDriveFile(accessToken: string, fileId: string): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export function formatDriveMimeLabel(mimeType: string): string {
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType === 'application/vnd.google-apps.folder') return 'Folder';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType === 'text/csv') return 'CSV';
  if (mimeType.startsWith('image/')) return 'Image';
  return 'File';
}

// ---------------------------------------------------------------------------
// 3. GMAIL API
// ---------------------------------------------------------------------------

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function extractHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  target: string
): string {
  const found = headers?.find((h) => h.name?.toLowerCase() === target.toLowerCase());
  return found?.value || '';
}

function stripHtmlTagsToPlainText(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return (doc.body?.textContent || '').replace(/\s+\n/g, '\n').trim();
}

function extractMessageBody(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractMessageBody(part);
      if (nested) return nested;
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlTagsToPlainText(decodeBase64Url(payload.body.data));
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  return '';
}

export async function listGmailMessages(
  accessToken: string,
  query = '',
  maxResults = 10
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (query.trim()) params.set('q', query.trim());

  const list = await workspaceFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    accessToken
  );

  const ids = list.messages || [];
  if (ids.length === 0) return [];

  const details = await Promise.all(
    ids.map(async (m) => {
      try {
        const msg = await workspaceFetch<{
          id: string;
          threadId: string;
          snippet?: string;
          labelIds?: string[];
          payload?: { headers?: Array<{ name?: string; value?: string }> };
        }>(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
            m.id
          )}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
          accessToken
        );
        return {
          id: msg.id,
          threadId: msg.threadId,
          snippet: msg.snippet || '',
          from: extractHeader(msg.payload?.headers, 'From') || 'Unknown sender',
          to: extractHeader(msg.payload?.headers, 'To'),
          subject: extractHeader(msg.payload?.headers, 'Subject') || '(No subject)',
          date: extractHeader(msg.payload?.headers, 'Date'),
          labelIds: msg.labelIds || [],
        } satisfies GmailMessageSummary;
      } catch {
        return null;
      }
    })
  );

  return details.filter((item): item is GmailMessageSummary => item !== null);
}

export async function getGmailMessageDetail(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const msg = await workspaceFetch<{
    id: string;
    threadId: string;
    snippet?: string;
    labelIds?: string[];
    payload?: any;
  }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}?format=full`,
    accessToken
  );

  const bodyText = extractMessageBody(msg.payload) || msg.snippet || '(No message content)';
  return {
    id: msg.id,
    threadId: msg.threadId,
    snippet: msg.snippet || '',
    from: extractHeader(msg.payload?.headers, 'From') || 'Unknown sender',
    to: extractHeader(msg.payload?.headers, 'To'),
    subject: extractHeader(msg.payload?.headers, 'Subject') || '(No subject)',
    date: extractHeader(msg.payload?.headers, 'Date'),
    labelIds: msg.labelIds || [],
    bodyText,
  };
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; body: string }
): Promise<{ id: string; threadId: string }> {
  const cleanTo = params.to.replace(/[\r\n]+/g, '').trim();
  const cleanSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
  const rfc2822 = [
    `To: ${cleanTo}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(cleanSubject)))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  return workspaceFetch<{ id: string; threadId: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ raw: encodeBase64Url(rfc2822) }),
    }
  );
}

// ---------------------------------------------------------------------------
// 4. GOOGLE PICKER API (Client-Side Widget — NO Developer Key)
// ---------------------------------------------------------------------------

declare global {
  interface Window {
    gapi?: {
      load: (moduleName: string, callback: () => void) => void;
    };
    google?: {
      picker?: any;
    };
  }
}

let pickerLoadPromise: Promise<void> | null = null;

function loadGooglePickerApi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Picker is only available in the browser.'));
  }
  if (window.google?.picker?.PickerBuilder) {
    return Promise.resolve();
  }
  if (pickerLoadPromise) return pickerLoadPromise;

  pickerLoadPromise = new Promise<void>((resolve, reject) => {
    const onGapiReady = () => {
      if (!window.gapi) {
        pickerLoadPromise = null;
        reject(new Error('Google API loader did not initialize.'));
        return;
      }
      window.gapi.load('picker', () => {
        if (window.google?.picker?.PickerBuilder) {
          resolve();
        } else {
          pickerLoadPromise = null;
          reject(new Error('Google Picker module failed to load.'));
        }
      });
    };

    if (window.gapi) {
      onGapiReady();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://apis.google.com/js/api.js"]'
    );
    if (existing) {
      existing.addEventListener('load', onGapiReady, { once: true });
      existing.addEventListener(
        'error',
        () => {
          pickerLoadPromise = null;
          reject(new Error('Could not load Google Picker script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = onGapiReady;
    script.onerror = () => {
      pickerLoadPromise = null;
      reject(new Error('Could not load Google Picker script.'));
    };
    document.head.appendChild(script);
  });

  return pickerLoadPromise;
}

export async function openGooglePicker(
  accessToken: string,
  options: { mode?: 'all' | 'spreadsheets' | 'documents'; title?: string } = {}
): Promise<{ action: 'picked' | 'cancel'; docs: PickedDriveFile[] }> {
  await loadGooglePickerApi();

  return new Promise((resolve) => {
    const pickerNs = window.google!.picker!;
    const pickerOrigin =
      window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
        ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
        : window.location.origin;

    const builder = new pickerNs.PickerBuilder()
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setCallback((data: any) => {
        if (data?.action === pickerNs.Action.PICKED) {
          const docs: PickedDriveFile[] = (data.docs || []).map((doc: any) => ({
            id: String(doc.id || ''),
            name: String(doc.name || 'Untitled File'),
            mimeType: String(doc.mimeType || 'application/octet-stream'),
            url: doc.url ? String(doc.url) : undefined,
            iconUrl: doc.iconUrl ? String(doc.iconUrl) : undefined,
            sizeBytes: typeof doc.sizeBytes === 'number' ? doc.sizeBytes : undefined,
            lastEditedUtc: typeof doc.lastEditedUtc === 'number' ? doc.lastEditedUtc : undefined,
          }));
          resolve({ action: 'picked', docs });
        } else if (data?.action === pickerNs.Action.CANCEL) {
          resolve({ action: 'cancel', docs: [] });
        }
      });

    if (options.title) {
      builder.setTitle(options.title);
    }

    if (options.mode === 'spreadsheets') {
      builder.addView(pickerNs.ViewId.SPREADSHEETS);
    } else if (options.mode === 'documents') {
      builder.addView(pickerNs.ViewId.DOCUMENTS);
      builder.addView(pickerNs.ViewId.PDFS);
    } else {
      builder.addView(pickerNs.ViewId.DOCS);
      builder.addView(pickerNs.ViewId.SPREADSHEETS);
      builder.addView(new pickerNs.DocsUploadView());
    }

    const picker = builder.build();
    picker.setVisible(true);
  });
}

// ---------------------------------------------------------------------------
// 5. GOOGLE CALENDAR API & INDIAN LABOR LAW SHIFT COMPLIANCE
// ---------------------------------------------------------------------------

export interface CalendarEventRecord {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  startIso: string;
  endIso: string;
  status?: string;
  attendees: string[];
}

export interface IndianLaborShiftAudit {
  durationHours: number;
  isStandardShift: boolean;
  requiresOvertime2x: boolean;
  exceedsDailySpreadLimit: boolean;
  requiresRestInterval: boolean;
  isNightShift: boolean;
  notices: string[];
}

/**
 * Evaluates a shift schedule against Indian Labor Laws:
 * - OSH Code 2020 & Factories/Shops Acts: 8 hours standard daily shift, max 48 hrs/week,
 *   minimum 30-min rest break after 5 continuous hours, max ~10.5–12 hr daily spread-over.
 * - Code on Wages 2019: Overtime beyond standard hours requires minimum 2x ordinary wage rate.
 * - Night shift (19:00–06:00): Requires explicit worker consent, transport & workplace safety.
 */
export function evaluateIndianLaborShiftCompliance(
  startIso: string,
  endIso: string
): IndianLaborShiftAudit {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const durationHours = Number((diffMs / (1000 * 60 * 60)).toFixed(2));

  const startHour = start.getHours();
  const endHour = end.getHours();
  const isNightShift = startHour >= 19 || startHour < 6 || endHour > 22 || endHour < 6;
  const requiresRestInterval = durationHours > 5;
  const requiresOvertime2x = durationHours > 8;
  const exceedsDailySpreadLimit = durationHours > 12;
  const isStandardShift = durationHours > 0 && durationHours <= 8;

  const notices: string[] = [];
  if (exceedsDailySpreadLimit) {
    notices.push(
      'OSH Code 2020 Alert: Shift exceeds 12-hour daily spread-over limit. Split into two shifts or shorten duration.'
    );
  } else if (requiresOvertime2x) {
    notices.push(
      `Code on Wages 2019: Shift is ${durationHours} hrs (>8 hrs standard). Overtime hours require worker consent and minimum 2× ordinary hourly wage rate.`
    );
  } else {
    notices.push(
      `OSH Code 2020 Aligned: ${durationHours} hr shift fits within India's standard 8-hour daily / 48-hour weekly limit.`
    );
  }

  if (requiresRestInterval) {
    notices.push(
      'Mandatory Break: Provide at least a 30-minute rest interval after 5 hours of continuous work.'
    );
  }
  if (isNightShift) {
    notices.push(
      'Night-Shift Safeguard (7 PM – 6 AM): Ensure explicit worker consent, safe worksite lighting, and safe return transport (POSH & OSH compliance).'
    );
  }

  return {
    durationHours,
    isStandardShift,
    requiresOvertime2x,
    exceedsDailySpreadLimit,
    requiresRestInterval,
    isNightShift,
    notices,
  };
}

export async function listCalendarEvents(
  accessToken: string,
  maxResults = 15
): Promise<CalendarEventRecord[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  });

  const data = await workspaceFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      status?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
      attendees?: Array<{ email?: string }>;
    }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    accessToken
  );

  return (data.items || []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || '(Untitled Event)',
    description: ev.description,
    location: ev.location,
    htmlLink: ev.htmlLink,
    status: ev.status,
    startIso: ev.start?.dateTime || ev.start?.date || '',
    endIso: ev.end?.dateTime || ev.end?.date || '',
    attendees: (ev.attendees || [])
      .map((a) => a.email)
      .filter((e): e is string => Boolean(e)),
  }));
}

export async function createCalendarEvent(
  accessToken: string,
  params: {
    summary: string;
    location?: string;
    description?: string;
    startIso: string;
    endIso: string;
    attendeeEmail?: string;
  }
): Promise<CalendarEventRecord> {
  const body: Record<string, unknown> = {
    summary: params.summary.trim(),
    location: params.location?.trim() || undefined,
    description: params.description?.trim() || undefined,
    start: { dateTime: params.startIso, timeZone: 'Asia/Kolkata' },
    end: { dateTime: params.endIso, timeZone: 'Asia/Kolkata' },
  };
  if (params.attendeeEmail && params.attendeeEmail.trim()) {
    body.attendees = [{ email: params.attendeeEmail.trim() }];
  }

  const ev = await workspaceFetch<{
    id: string;
    summary?: string;
    description?: string;
    location?: string;
    htmlLink?: string;
    status?: string;
    start?: { dateTime?: string; date?: string };
    end?: { dateTime?: string; date?: string };
    attendees?: Array<{ email?: string }>;
  }>('https://www.googleapis.com/calendar/v3/calendars/primary/events', accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  return {
    id: ev.id,
    summary: ev.summary || params.summary,
    description: ev.description,
    location: ev.location,
    htmlLink: ev.htmlLink,
    status: ev.status,
    startIso: ev.start?.dateTime || ev.start?.date || params.startIso,
    endIso: ev.end?.dateTime || ev.end?.date || params.endIso,
    attendees: (ev.attendees || [])
      .map((a) => a.email)
      .filter((e): e is string => Boolean(e)),
  };
}

export async function deleteCalendarEvent(accessToken: string, eventId: string): Promise<void> {
  const safeId = encodeURIComponent(eventId.trim());
  await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${safeId}`,
    accessToken,
    { method: 'DELETE' }
  );
}

// ---------------------------------------------------------------------------
// 6. GOOGLE FORMS API (Indian Labor Law Intake & Responses)
// ---------------------------------------------------------------------------

export interface GoogleFormSummary {
  formId: string;
  title: string;
  documentTitle: string;
  description: string;
  responderUri: string;
  questionCount: number;
  questions: { questionId: string; title: string }[];
}

export interface GoogleFormResponseRow {
  responseId: string;
  lastSubmittedTime: string;
  respondentEmail?: string;
  answers: { questionTitle: string; value: string }[];
}

export async function listDriveForms(accessToken: string): Promise<DriveFileRecord[]> {
  const params = new URLSearchParams({
    q: "trashed = false and mimeType = 'application/vnd.google-apps.form'",
    pageSize: '15',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
  });
  const data = await workspaceFetch<{ files?: DriveFileRecord[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files || [];
}

export async function getGoogleForm(
  accessToken: string,
  formId: string
): Promise<GoogleFormSummary> {
  const safeFormId = encodeURIComponent(formId.trim());
  const data = await workspaceFetch<{
    formId: string;
    responderUri?: string;
    info?: { title?: string; documentTitle?: string; description?: string };
    items?: Array<{
      title?: string;
      questionItem?: { question?: { questionId?: string } };
    }>;
  }>(`https://forms.googleapis.com/v1/forms/${safeFormId}`, accessToken);

  const questions = (data.items || [])
    .filter((item) => item.questionItem?.question?.questionId)
    .map((item) => ({
      questionId: item.questionItem!.question!.questionId!,
      title: item.title || 'Question',
    }));

  return {
    formId: data.formId,
    title: data.info?.title || 'Untitled Form',
    documentTitle: data.info?.documentTitle || data.info?.title || 'Untitled Form',
    description: data.info?.description || '',
    responderUri: data.responderUri || `https://docs.google.com/forms/d/${data.formId}/viewform`,
    questionCount: questions.length,
    questions,
  };
}

export async function listGoogleFormResponses(
  accessToken: string,
  formId: string,
  questionMap: Record<string, string> = {}
): Promise<GoogleFormResponseRow[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const data = await workspaceFetch<{
    responses?: Array<{
      responseId: string;
      lastSubmittedTime?: string;
      respondentEmail?: string;
      answers?: Record<
        string,
        {
          questionId?: string;
          textAnswers?: { answers?: Array<{ value?: string }> };
        }
      >;
    }>;
  }>(`https://forms.googleapis.com/v1/forms/${safeFormId}/responses?pageSize=20`, accessToken);

  return (data.responses || []).map((resp) => {
    const answersList = Object.entries(resp.answers || {}).map(([qId, ans]) => {
      const vals = (ans.textAnswers?.answers || [])
        .map((a) => a.value || '')
        .filter(Boolean)
        .join(', ');
      return {
        questionTitle: questionMap[qId] || qId,
        value: vals || '—',
      };
    });
    return {
      responseId: resp.responseId,
      lastSubmittedTime: resp.lastSubmittedTime || '',
      respondentEmail: resp.respondentEmail,
      answers: answersList,
    };
  });
}

export async function createIndianLaborIntakeForm(
  accessToken: string,
  params: {
    title: string;
    jobTitle: string;
    city: string;
    companyName: string;
  }
): Promise<GoogleFormSummary> {
  const created = await workspaceFetch<{ formId: string }>(
    'https://forms.googleapis.com/v1/forms',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        info: {
          title: params.title.trim(),
          documentTitle: params.title.trim(),
        },
      }),
    }
  );

  const safeFormId = encodeURIComponent(created.formId.trim());
  const description = [
    `Daily Jobs Hiring & Indian Labor Law Compliance Intake — ${params.jobTitle} at ${params.companyName} (${params.city}).`,
    '100% Free for Job Seekers (Zero Registration/Placement Fee). Compliant with Child & Adolescent Labour Prohibition Act (18+ strictly required), Code on Wages 2019 (minimum wages & 2x overtime), OSH Code 2020, Social Security Code 2020 (e-Shram), POSH Act 2013, and DPDPA 2023.',
  ].join('\n');

  const requests = [
    {
      updateFormInfo: {
        info: { description },
        updateMask: 'description',
      },
    },
    {
      createItem: {
        item: {
          title: 'Full Name (as per Government ID)',
          questionItem: { question: { required: true, textQuestion: { paragraph: false } } },
        },
        location: { index: 0 },
      },
    },
    {
      createItem: {
        item: {
          title: 'Mobile / WhatsApp Number (India +91)',
          questionItem: { question: { required: true, textQuestion: { paragraph: false } } },
        },
        location: { index: 1 },
      },
    },
    {
      createItem: {
        item: {
          title:
            'Age Declaration (Child & Adolescent Labour Prohibition Act, 1986 — Adult Shifts Strictly 18+)',
          questionItem: {
            question: {
              required: true,
              choiceQuestion: {
                type: 'RADIO',
                options: [
                  { value: 'I confirm I am 18 years or older' },
                  { value: 'Under 18 (Not eligible for adult / hazardous / night shifts)' },
                ],
              },
            },
          },
        },
        location: { index: 2 },
      },
    },
    {
      createItem: {
        item: {
          title: 'e-Shram UAN / Relevant Skills & Driving Licence (Optional)',
          questionItem: { question: { required: false, textQuestion: { paragraph: false } } },
        },
        location: { index: 3 },
      },
    },
    {
      createItem: {
        item: {
          title:
            'Preferred Shift Window & Weekly Rest Day (OSH Code 2020: Standard 8-hr shift, 2x overtime consent)',
          questionItem: {
            question: {
              required: true,
              choiceQuestion: {
                type: 'RADIO',
                options: [
                  { value: 'Day Shift (8 hrs standard)' },
                  { value: '2-Hour Micro-Slots / Part-Time' },
                  { value: 'Night Shift (with explicit safety & transport consent)' },
                ],
              },
            },
          },
        },
        location: { index: 4 },
      },
    },
    {
      createItem: {
        item: {
          title:
            'DPDPA 2023 & Indian Labor Law Consent (Zero Job-Seeker Fee, Safe Workplace & Emergency Helpline 112)',
          questionItem: {
            question: {
              required: true,
              choiceQuestion: {
                type: 'CHECKBOX',
                options: [
                  {
                    value:
                      'I confirm no upfront fee was demanded and consent to hiring/KYC verification under DPDPA 2023',
                  },
                ],
              },
            },
          },
        },
        location: { index: 5 },
      },
    },
  ];

  await workspaceFetch(
    `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );

  return getGoogleForm(accessToken, created.formId);
}

// ---------------------------------------------------------------------------
// 7. GOOGLE CONTACTS / PEOPLE API
// ---------------------------------------------------------------------------

export interface GoogleContactRecord {
  resourceName: string;
  displayName: string;
  email: string;
  phone: string;
  organization: string;
  jobTitle: string;
}

function mapPersonToContact(person: any): GoogleContactRecord {
  return {
    resourceName: String(person?.resourceName || ''),
    displayName: String(
      person?.names?.[0]?.displayName ||
        person?.emailAddresses?.[0]?.value ||
        person?.phoneNumbers?.[0]?.value ||
        'Unnamed Contact'
    ),
    email: String(person?.emailAddresses?.[0]?.value || ''),
    phone: String(person?.phoneNumbers?.[0]?.value || ''),
    organization: String(person?.organizations?.[0]?.name || ''),
    jobTitle: String(person?.organizations?.[0]?.title || ''),
  };
}

export async function listGoogleContacts(
  accessToken: string,
  pageSize = 25
): Promise<GoogleContactRecord[]> {
  const params = new URLSearchParams({
    personFields: 'names,emailAddresses,phoneNumbers,organizations',
    pageSize: String(pageSize),
    sortOrder: 'LAST_MODIFIED_DESCENDING',
  });
  const data = await workspaceFetch<{ connections?: any[] }>(
    `https://people.googleapis.com/v1/people/me/connections?${params.toString()}`,
    accessToken
  );
  return (data.connections || []).map(mapPersonToContact);
}

export async function searchGoogleContacts(
  accessToken: string,
  query: string
): Promise<GoogleContactRecord[]> {
  const params = new URLSearchParams({
    query: query.trim(),
    readMask: 'names,emailAddresses,phoneNumbers,organizations',
    pageSize: '20',
  });
  const data = await workspaceFetch<{ results?: Array<{ person?: any }> }>(
    `https://people.googleapis.com/v1/people:searchContacts?${params.toString()}`,
    accessToken
  );
  return (data.results || [])
    .map((r) => r.person)
    .filter(Boolean)
    .map(mapPersonToContact);
}

export async function createGoogleContact(
  accessToken: string,
  params: {
    givenName: string;
    familyName?: string;
    email?: string;
    phone?: string;
    organization?: string;
    jobTitle?: string;
  }
): Promise<GoogleContactRecord> {
  const body: Record<string, unknown> = {
    names: [
      {
        givenName: params.givenName.trim(),
        familyName: params.familyName?.trim() || '',
      },
    ],
  };
  if (params.email?.trim()) {
    body.emailAddresses = [{ value: params.email.trim(), type: 'work' }];
  }
  if (params.phone?.trim()) {
    body.phoneNumbers = [{ value: params.phone.trim(), type: 'mobile' }];
  }
  if (params.organization?.trim() || params.jobTitle?.trim()) {
    body.organizations = [
      {
        name: params.organization?.trim() || 'Daily Jobs',
        title: params.jobTitle?.trim() || '',
      },
    ];
  }

  const created = await workspaceFetch<any>(
    'https://people.googleapis.com/v1/people:createContact',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
  return mapPersonToContact(created);
}

// ---------------------------------------------------------------------------
// 8. GOOGLE DOCS API (docs.googleapis.com/v1)
// ---------------------------------------------------------------------------

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink: string;
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  bodyText: string;
  revisionId?: string;
  webViewLink: string;
}

function extractDocPlainText(docData: any): string {
  const elements = docData?.body?.content;
  if (!Array.isArray(elements)) return '';
  const chunks: string[] = [];
  for (const el of elements) {
    if (el?.paragraph?.elements && Array.isArray(el.paragraph.elements)) {
      const line = el.paragraph.elements
        .map((pe: any) => pe?.textRun?.content ?? '')
        .join('');
      chunks.push(line);
    } else if (el?.table?.tableRows && Array.isArray(el.table.tableRows)) {
      for (const row of el.table.tableRows) {
        const cells = (row.tableCells || []).map((cell: any) =>
          (cell.content || [])
            .flatMap((c: any) => c?.paragraph?.elements || [])
            .map((pe: any) => (pe?.textRun?.content ?? '').trim())
            .join(' ')
        );
        chunks.push(cells.join(' | ') + '\n');
      }
    }
  }
  return chunks.join('').trim();
}

export async function listGoogleDocs(
  accessToken: string,
  query?: string
): Promise<GoogleDocSummary[]> {
  const parts = [
    "mimeType = 'application/vnd.google-apps.document'",
    'trashed = false',
  ];
  if (query?.trim()) {
    const escaped = query.trim().replace(/'/g, "\\'");
    parts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: parts.join(' and '),
    pageSize: '20',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });

  const data = await workspaceFetch<{ files?: Array<any> }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name || 'Untitled Document',
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink || `https://docs.google.com/document/d/${f.id}/edit`,
  }));
}

export async function getGoogleDoc(
  accessToken: string,
  documentId: string
): Promise<GoogleDocDetail> {
  const docData = await workspaceFetch<any>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    accessToken
  );
  return {
    documentId: docData.documentId || documentId,
    title: docData.title || 'Untitled Document',
    bodyText: extractDocPlainText(docData),
    revisionId: docData.revisionId,
    webViewLink: `https://docs.google.com/document/d/${docData.documentId || documentId}/edit`,
  };
}

export async function createGoogleDoc(
  accessToken: string,
  title: string,
  initialBodyText: string
): Promise<GoogleDocDetail> {
  const created = await workspaceFetch<{ documentId: string; title: string; revisionId?: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() }),
    }
  );

  const cleanBody = initialBodyText.trim();
  if (cleanBody) {
    await workspaceFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: `${cleanBody}\n`,
              },
            },
          ],
        }),
      }
    );
  }

  return getGoogleDoc(accessToken, created.documentId);
}

export async function appendTextToGoogleDoc(
  accessToken: string,
  documentId: string,
  textToAppend: string
): Promise<GoogleDocDetail> {
  const cleanText = textToAppend.trim();
  if (!cleanText) {
    return getGoogleDoc(accessToken, documentId);
  }
  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              endOfSegmentLocation: { segmentId: '' },
              text: `\n${cleanText}\n`,
            },
          },
        ],
      }),
    }
  );
  return getGoogleDoc(accessToken, documentId);
}

// ---------------------------------------------------------------------------
// 9. GOOGLE TASKS API (tasks.googleapis.com/tasks/v1)
// ---------------------------------------------------------------------------

export interface GoogleTaskListRecord {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTaskRecord {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  completed?: string;
  updated?: string;
}

export async function listGoogleTaskLists(
  accessToken: string
): Promise<GoogleTaskListRecord[]> {
  const data = await workspaceFetch<{ items?: Array<any> }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=25',
    accessToken
  );
  return (data.items || []).map((item) => ({
    id: item.id,
    title: item.title || 'My Tasks',
    updated: item.updated,
  }));
}

export async function createGoogleTaskList(
  accessToken: string,
  title: string
): Promise<GoogleTaskListRecord> {
  const created = await workspaceFetch<any>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() }),
    }
  );
  return {
    id: created.id,
    title: created.title,
    updated: created.updated,
  };
}

export async function listGoogleTasks(
  accessToken: string,
  taskListId: string
): Promise<GoogleTaskRecord[]> {
  const params = new URLSearchParams({
    maxResults: '50',
    showCompleted: 'true',
    showHidden: 'true',
  });
  const data = await workspaceFetch<{ items?: Array<any> }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`,
    accessToken
  );
  return (data.items || []).map((t) => ({
    id: t.id,
    title: t.title || '(Untitled Task)',
    notes: t.notes,
    status: t.status === 'completed' ? 'completed' : 'needsAction',
    due: t.due,
    completed: t.completed,
    updated: t.updated,
  }));
}

export async function createGoogleTask(
  accessToken: string,
  taskListId: string,
  params: {
    title: string;
    notes?: string;
    dueDateYmd?: string;
  }
): Promise<GoogleTaskRecord> {
  const body: Record<string, unknown> = {
    title: params.title.trim(),
  };
  if (params.notes?.trim()) {
    body.notes = params.notes.trim();
  }
  if (params.dueDateYmd?.trim()) {
    body.due = `${params.dueDateYmd.trim()}T00:00:00.000Z`;
  }
  const created = await workspaceFetch<any>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
  return {
    id: created.id,
    title: created.title,
    notes: created.notes,
    status: created.status === 'completed' ? 'completed' : 'needsAction',
    due: created.due,
    completed: created.completed,
    updated: created.updated,
  };
}

export async function updateGoogleTaskStatus(
  accessToken: string,
  taskListId: string,
  taskId: string,
  nextStatus: 'needsAction' | 'completed'
): Promise<GoogleTaskRecord> {
  const body: Record<string, unknown> = {
    status: nextStatus,
    completed: nextStatus === 'completed' ? new Date().toISOString() : null,
  };
  const updated = await workspaceFetch<any>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  );
  return {
    id: updated.id,
    title: updated.title,
    notes: updated.notes,
    status: updated.status === 'completed' ? 'completed' : 'needsAction',
    due: updated.due,
    completed: updated.completed,
    updated: updated.updated,
  };
}

export async function deleteGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'DELETE',
    }
  );
}

// ---------------------------------------------------------------------------
// 10. GOOGLE SLIDES API (slides.googleapis.com/v1)
// ---------------------------------------------------------------------------

export interface GooglePresentationSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink: string;
}

export interface GoogleSlidePageInfo {
  objectId: string;
  index: number;
  title: string;
  bodyLines: string[];
}

export interface GooglePresentationDetail {
  presentationId: string;
  title: string;
  revisionId?: string;
  webViewLink: string;
  slides: GoogleSlidePageInfo[];
}

function extractSlideTextElements(slide: any): { title: string; bodyLines: string[] } {
  const pageElements = Array.isArray(slide?.pageElements) ? slide.pageElements : [];
  let title = '';
  const bodyLines: string[] = [];

  for (const el of pageElements) {
    const textElements = el?.shape?.text?.textElements;
    if (!Array.isArray(textElements)) continue;
    const raw = textElements
      .map((te: any) => te?.textRun?.content ?? '')
      .join('')
      .trim();
    if (!raw) continue;

    const placeholderType = el?.shape?.placeholder?.type;
    if (
      !title &&
      (placeholderType === 'TITLE' || placeholderType === 'CENTERED_TITLE')
    ) {
      title = raw.replace(/\s+/g, ' ').trim();
    } else {
      const lines = raw
        .split('\n')
        .map((line: string) => line.trim())
        .filter(Boolean);
      bodyLines.push(...lines);
    }
  }

  if (!title && bodyLines.length > 0) {
    title = bodyLines.shift() || 'Untitled Slide';
  }
  return { title: title || 'Untitled Slide', bodyLines };
}

export async function listGooglePresentations(
  accessToken: string,
  query?: string
): Promise<GooglePresentationSummary[]> {
  const parts = [
    "mimeType = 'application/vnd.google-apps.presentation'",
    'trashed = false',
  ];
  if (query?.trim()) {
    const escaped = query.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    parts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: parts.join(' and '),
    pageSize: '20',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });

  const data = await workspaceFetch<{ files?: Array<any> }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return (data.files || []).map((f) => ({
    id: String(f.id),
    name: String(f.name || 'Untitled Presentation'),
    modifiedTime: f.modifiedTime,
    webViewLink:
      f.webViewLink || `https://docs.google.com/presentation/d/${encodeURIComponent(f.id)}/edit`,
  }));
}

export async function getGooglePresentation(
  accessToken: string,
  presentationId: string
): Promise<GooglePresentationDetail> {
  const safeId = encodeURIComponent(presentationId.trim());
  const data = await workspaceFetch<any>(
    `https://slides.googleapis.com/v1/presentations/${safeId}`,
    accessToken
  );

  const slides: GoogleSlidePageInfo[] = (Array.isArray(data.slides) ? data.slides : []).map(
    (slide: any, idx: number) => {
      const extracted = extractSlideTextElements(slide);
      return {
        objectId: String(slide?.objectId || `slide_${idx + 1}`),
        index: idx + 1,
        title: extracted.title,
        bodyLines: extracted.bodyLines,
      };
    }
  );

  const resolvedId = String(data.presentationId || presentationId);
  return {
    presentationId: resolvedId,
    title: String(data.title || 'Untitled Presentation'),
    revisionId: data.revisionId,
    webViewLink: `https://docs.google.com/presentation/d/${encodeURIComponent(resolvedId)}/edit`,
    slides,
  };
}

export async function createGooglePresentation(
  accessToken: string,
  title: string,
  slidesData: { heading: string; bullets: string[] }[]
): Promise<GooglePresentationDetail> {
  const created = await workspaceFetch<any>(
    'https://slides.googleapis.com/v1/presentations',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() }),
    }
  );

  const presentationId = String(created.presentationId);
  const requests: Record<string, unknown>[] = [];
  const firstSlide = Array.isArray(created.slides) ? created.slides[0] : null;

  // Populate the default cover slide title & subtitle if present
  if (firstSlide && Array.isArray(firstSlide.pageElements)) {
    for (const el of firstSlide.pageElements) {
      const pType = el?.shape?.placeholder?.type;
      if ((pType === 'CENTERED_TITLE' || pType === 'TITLE') && el.objectId) {
        requests.push({
          insertText: {
            objectId: el.objectId,
            insertionIndex: 0,
            text: title.trim(),
          },
        });
      } else if (pType === 'SUBTITLE' && el.objectId) {
        requests.push({
          insertText: {
            objectId: el.objectId,
            insertionIndex: 0,
            text: `Generated via Daily Jobs · ${new Date().toLocaleDateString('en-IN')}`,
          },
        });
      }
    }
  }

  const stamp = Date.now().toString(36);
  slidesData.forEach((slideItem, idx) => {
    const slideId = `dj_s_${stamp}_${idx}`;
    const titleId = `dj_t_${stamp}_${idx}`;
    const bodyId = `dj_b_${stamp}_${idx}`;
    const cleanHeading = slideItem.heading.trim() || `Slide ${idx + 2}`;
    const cleanBody = slideItem.bullets
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) => `• ${b}`)
      .join('\n');

    requests.push({
      createSlide: {
        objectId: slideId,
        insertionIndex: idx + 1,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
        placeholderIdMappings: [
          {
            layoutPlaceholder: { type: 'TITLE', index: 0 },
            objectId: titleId,
          },
          {
            layoutPlaceholder: { type: 'BODY', index: 0 },
            objectId: bodyId,
          },
        ],
      },
    });
    requests.push({
      insertText: {
        objectId: titleId,
        insertionIndex: 0,
        text: cleanHeading,
      },
    });
    if (cleanBody) {
      requests.push({
        insertText: {
          objectId: bodyId,
          insertionIndex: 0,
          text: cleanBody,
        },
      });
    }
  });

  if (requests.length > 0) {
    await workspaceFetch(
      `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }

  return getGooglePresentation(accessToken, presentationId);
}

export async function appendSlideToPresentation(
  accessToken: string,
  presentationId: string,
  heading: string,
  bullets: string[]
): Promise<GooglePresentationDetail> {
  const stamp = Date.now().toString(36);
  const slideId = `dj_add_s_${stamp}`;
  const titleId = `dj_add_t_${stamp}`;
  const bodyId = `dj_add_b_${stamp}`;
  const cleanHeading = heading.trim() || 'New Shift Update';
  const cleanBody = bullets
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => `• ${b}`)
    .join('\n');

  const requests: Record<string, unknown>[] = [
    {
      createSlide: {
        objectId: slideId,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
        placeholderIdMappings: [
          {
            layoutPlaceholder: { type: 'TITLE', index: 0 },
            objectId: titleId,
          },
          {
            layoutPlaceholder: { type: 'BODY', index: 0 },
            objectId: bodyId,
          },
        ],
      },
    },
    {
      insertText: {
        objectId: titleId,
        insertionIndex: 0,
        text: cleanHeading,
      },
    },
  ];

  if (cleanBody) {
    requests.push({
      insertText: {
        objectId: bodyId,
        insertionIndex: 0,
        text: cleanBody,
      },
    });
  }

  await workspaceFetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId.trim())}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );

  return getGooglePresentation(accessToken, presentationId);
}

// ============================================================================
// 11. GOOGLE CLASSROOM API (classroom.googleapis.com/v1)
// ============================================================================

export type ClassroomCourseState =
  | 'ACTIVE'
  | 'ARCHIVED'
  | 'PROVISIONED'
  | 'DECLINED'
  | 'SUSPENDED';

export interface GoogleClassroomCourse {
  id: string;
  name: string;
  section: string;
  descriptionHeading: string;
  description: string;
  room: string;
  courseState: ClassroomCourseState;
  enrollmentCode: string;
  alternateLink: string;
  updateTime: string;
}

export interface GoogleClassroomAnnouncement {
  id: string;
  courseId: string;
  text: string;
  state: string;
  creationTime: string;
  updateTime: string;
  alternateLink: string;
}

export interface GoogleClassroomCourseWork {
  id: string;
  courseId: string;
  title: string;
  description: string;
  state: string;
  workType: string;
  maxPoints: number | null;
  dueLabel: string;
  alternateLink: string;
  updateTime: string;
}

export interface GoogleClassroomMaterial {
  id: string;
  courseId: string;
  title: string;
  description: string;
  state: string;
  alternateLink: string;
  updateTime: string;
}

export interface GoogleClassroomTopic {
  topicId: string;
  courseId: string;
  name: string;
  updateTime: string;
}

export interface GoogleClassroomRosterMember {
  userId: string;
  fullName: string;
  emailAddress: string;
  photoUrl: string;
  role: 'teacher' | 'student';
}

export interface GoogleClassroomSubmission {
  id: string;
  courseWorkId: string;
  userId: string;
  state: string;
  assignedGrade: number | null;
  draftGrade: number | null;
  late: boolean;
  updateTime: string;
  alternateLink: string;
}

function mapClassroomCourse(raw: Record<string, unknown>): GoogleClassroomCourse {
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? 'Untitled Course'),
    section: String(raw.section ?? ''),
    descriptionHeading: String(raw.descriptionHeading ?? ''),
    description: String(raw.description ?? ''),
    room: String(raw.room ?? ''),
    courseState: (String(raw.courseState ?? 'ACTIVE') as ClassroomCourseState) || 'ACTIVE',
    enrollmentCode: String(raw.enrollmentCode ?? ''),
    alternateLink: String(raw.alternateLink ?? ''),
    updateTime: String(raw.updateTime ?? ''),
  };
}

export async function listClassroomCourses(
  accessToken: string,
  pageSize = 30
): Promise<GoogleClassroomCourse[]> {
  const params = new URLSearchParams({
    pageSize: String(Math.min(Math.max(pageSize, 1), 100)),
  });
  const data = await workspaceFetch<{ courses?: Record<string, unknown>[] }>(
    `https://classroom.googleapis.com/v1/courses?${params.toString()}`,
    accessToken
  );
  return (Array.isArray(data.courses) ? data.courses : []).map(mapClassroomCourse);
}

export async function createClassroomCourse(
  accessToken: string,
  input: {
    name: string;
    section?: string;
    descriptionHeading?: string;
    description?: string;
    room?: string;
  }
): Promise<GoogleClassroomCourse> {
  const created = await workspaceFetch<Record<string, unknown>>(
    'https://classroom.googleapis.com/v1/courses',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: input.name.trim(),
        section: input.section?.trim() || undefined,
        descriptionHeading: input.descriptionHeading?.trim() || undefined,
        description: input.description?.trim() || undefined,
        room: input.room?.trim() || undefined,
        ownerId: 'me',
        courseState: 'PROVISIONED',
      }),
    }
  );
  return mapClassroomCourse(created);
}

export async function updateClassroomCourseState(
  accessToken: string,
  courseId: string,
  courseState: 'ACTIVE' | 'ARCHIVED'
): Promise<GoogleClassroomCourse> {
  const updated = await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}?updateMask=courseState`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ courseState }),
    }
  );
  return mapClassroomCourse(updated);
}

export async function deleteClassroomCourse(
  accessToken: string,
  courseId: string
): Promise<void> {
  await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export async function listClassroomAnnouncements(
  accessToken: string,
  courseId: string
): Promise<GoogleClassroomAnnouncement[]> {
  const data = await workspaceFetch<{ announcements?: Record<string, unknown>[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements?pageSize=25`,
    accessToken
  );
  return (Array.isArray(data.announcements) ? data.announcements : []).map((a) => ({
    id: String(a.id ?? ''),
    courseId: String(a.courseId ?? courseId),
    text: String(a.text ?? ''),
    state: String(a.state ?? 'PUBLISHED'),
    creationTime: String(a.creationTime ?? ''),
    updateTime: String(a.updateTime ?? ''),
    alternateLink: String(a.alternateLink ?? ''),
  }));
}

export async function createClassroomAnnouncement(
  accessToken: string,
  courseId: string,
  text: string
): Promise<GoogleClassroomAnnouncement> {
  const created = await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        text: text.trim(),
        state: 'PUBLISHED',
      }),
    }
  );
  return {
    id: String(created.id ?? ''),
    courseId: String(created.courseId ?? courseId),
    text: String(created.text ?? text.trim()),
    state: String(created.state ?? 'PUBLISHED'),
    creationTime: String(created.creationTime ?? ''),
    updateTime: String(created.updateTime ?? ''),
    alternateLink: String(created.alternateLink ?? ''),
  };
}

export async function deleteClassroomAnnouncement(
  accessToken: string,
  courseId: string,
  announcementId: string
): Promise<void> {
  await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements/${encodeURIComponent(announcementId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export async function listClassroomCourseWork(
  accessToken: string,
  courseId: string
): Promise<GoogleClassroomCourseWork[]> {
  const data = await workspaceFetch<{ courseWork?: Record<string, unknown>[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork?pageSize=25`,
    accessToken
  );
  return (Array.isArray(data.courseWork) ? data.courseWork : []).map((w) => {
    const due = w.dueDate as { year?: number; month?: number; day?: number } | undefined;
    const dueLabel =
      due && due.year && due.month && due.day
        ? `${String(due.day).padStart(2, '0')}/${String(due.month).padStart(2, '0')}/${due.year}`
        : '';
    return {
      id: String(w.id ?? ''),
      courseId: String(w.courseId ?? courseId),
      title: String(w.title ?? 'Untitled Assignment'),
      description: String(w.description ?? ''),
      state: String(w.state ?? 'PUBLISHED'),
      workType: String(w.workType ?? 'ASSIGNMENT'),
      maxPoints: typeof w.maxPoints === 'number' ? w.maxPoints : null,
      dueLabel,
      alternateLink: String(w.alternateLink ?? ''),
      updateTime: String(w.updateTime ?? ''),
    };
  });
}

export async function createClassroomCourseWork(
  accessToken: string,
  courseId: string,
  input: {
    title: string;
    description?: string;
    maxPoints?: number;
  }
): Promise<GoogleClassroomCourseWork> {
  const body: Record<string, unknown> = {
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED',
  };
  if (typeof input.maxPoints === 'number' && Number.isFinite(input.maxPoints) && input.maxPoints >= 0) {
    body.maxPoints = input.maxPoints;
  }
  const created = await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
  return {
    id: String(created.id ?? ''),
    courseId: String(created.courseId ?? courseId),
    title: String(created.title ?? input.title.trim()),
    description: String(created.description ?? ''),
    state: String(created.state ?? 'PUBLISHED'),
    workType: String(created.workType ?? 'ASSIGNMENT'),
    maxPoints: typeof created.maxPoints === 'number' ? created.maxPoints : null,
    dueLabel: '',
    alternateLink: String(created.alternateLink ?? ''),
    updateTime: String(created.updateTime ?? ''),
  };
}

export async function listClassroomMaterials(
  accessToken: string,
  courseId: string
): Promise<GoogleClassroomMaterial[]> {
  const data = await workspaceFetch<{ courseWorkMaterial?: Record<string, unknown>[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWorkMaterials?pageSize=25`,
    accessToken
  );
  return (Array.isArray(data.courseWorkMaterial) ? data.courseWorkMaterial : []).map((m) => ({
    id: String(m.id ?? ''),
    courseId: String(m.courseId ?? courseId),
    title: String(m.title ?? 'Untitled Material'),
    description: String(m.description ?? ''),
    state: String(m.state ?? 'PUBLISHED'),
    alternateLink: String(m.alternateLink ?? ''),
    updateTime: String(m.updateTime ?? ''),
  }));
}

export async function createClassroomMaterial(
  accessToken: string,
  courseId: string,
  input: { title: string; description?: string }
): Promise<GoogleClassroomMaterial> {
  const created = await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWorkMaterials`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        title: input.title.trim(),
        description: input.description?.trim() || undefined,
        state: 'PUBLISHED',
      }),
    }
  );
  return {
    id: String(created.id ?? ''),
    courseId: String(created.courseId ?? courseId),
    title: String(created.title ?? input.title.trim()),
    description: String(created.description ?? ''),
    state: String(created.state ?? 'PUBLISHED'),
    alternateLink: String(created.alternateLink ?? ''),
    updateTime: String(created.updateTime ?? ''),
  };
}

export async function listClassroomTopics(
  accessToken: string,
  courseId: string
): Promise<GoogleClassroomTopic[]> {
  const data = await workspaceFetch<{ topic?: Record<string, unknown>[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/topics?pageSize=30`,
    accessToken
  );
  return (Array.isArray(data.topic) ? data.topic : []).map((t) => ({
    topicId: String(t.topicId ?? ''),
    courseId: String(t.courseId ?? courseId),
    name: String(t.name ?? 'Untitled Topic'),
    updateTime: String(t.updateTime ?? ''),
  }));
}

export async function createClassroomTopic(
  accessToken: string,
  courseId: string,
  name: string
): Promise<GoogleClassroomTopic> {
  const created = await workspaceFetch<Record<string, unknown>>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/topics`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ name: name.trim() }),
    }
  );
  return {
    topicId: String(created.topicId ?? ''),
    courseId: String(created.courseId ?? courseId),
    name: String(created.name ?? name.trim()),
    updateTime: String(created.updateTime ?? ''),
  };
}

export async function listClassroomRoster(
  accessToken: string,
  courseId: string
): Promise<{ teachers: GoogleClassroomRosterMember[]; students: GoogleClassroomRosterMember[] }> {
  const mapMember = (
    raw: Record<string, unknown>,
    role: 'teacher' | 'student'
  ): GoogleClassroomRosterMember => {
    const profile = (raw.profile as Record<string, unknown> | undefined) ?? {};
    const nameObj = (profile.name as Record<string, unknown> | undefined) ?? {};
    const rawPhoto = String(profile.photoUrl ?? '');
    const photoUrl = rawPhoto.startsWith('//') ? `https:${rawPhoto}` : rawPhoto;
    return {
      userId: String(raw.userId ?? profile.id ?? ''),
      fullName: String(nameObj.fullName ?? profile.emailAddress ?? 'Classroom Member'),
      emailAddress: String(profile.emailAddress ?? ''),
      photoUrl,
      role,
    };
  };

  const [teachersRes, studentsRes] = await Promise.allSettled([
    workspaceFetch<{ teachers?: Record<string, unknown>[] }>(
      `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/teachers?pageSize=30`,
      accessToken
    ),
    workspaceFetch<{ students?: Record<string, unknown>[] }>(
      `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/students?pageSize=50`,
      accessToken
    ),
  ]);

  const teachers =
    teachersRes.status === 'fulfilled' && Array.isArray(teachersRes.value.teachers)
      ? teachersRes.value.teachers.map((t) => mapMember(t, 'teacher'))
      : [];
  const students =
    studentsRes.status === 'fulfilled' && Array.isArray(studentsRes.value.students)
      ? studentsRes.value.students.map((s) => mapMember(s, 'student'))
      : [];

  return { teachers, students };
}

export async function listClassroomSubmissions(
  accessToken: string,
  courseId: string,
  courseWorkId: string
): Promise<GoogleClassroomSubmission[]> {
  const data = await workspaceFetch<{ studentSubmissions?: Record<string, unknown>[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork/${encodeURIComponent(courseWorkId)}/studentSubmissions?pageSize=30`,
    accessToken
  );
  return (Array.isArray(data.studentSubmissions) ? data.studentSubmissions : []).map((sub) => ({
    id: String(sub.id ?? ''),
    courseWorkId: String(sub.courseWorkId ?? courseWorkId),
    userId: String(sub.userId ?? ''),
    state: String(sub.state ?? 'NEW'),
    assignedGrade: typeof sub.assignedGrade === 'number' ? sub.assignedGrade : null,
    draftGrade: typeof sub.draftGrade === 'number' ? sub.draftGrade : null,
    late: Boolean(sub.late),
    updateTime: String(sub.updateTime ?? ''),
    alternateLink: String(sub.alternateLink ?? ''),
  }));
}

// ============================================================================
// 12. GOOGLE MEET API (meet.googleapis.com/v2)
// ============================================================================

export type MeetAccessType = 'ACCESS_TYPE_UNSPECIFIED' | 'OPEN' | 'TRUSTED' | 'RESTRICTED';
export type MeetEntryPointAccess = 'ENTRY_POINT_ACCESS_UNSPECIFIED' | 'ALL' | 'CREATOR_APP_ONLY';

export interface GoogleMeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
  accessType: MeetAccessType;
  entryPointAccess: MeetEntryPointAccess;
  activeConferenceName: string;
}

export interface GoogleMeetConferenceRecord {
  name: string;
  startTime: string;
  endTime: string;
  spaceName: string;
}

export interface GoogleMeetParticipant {
  name: string;
  displayName: string;
  earliestStartTime: string;
  latestEndTime: string;
  participantType: 'signedin' | 'anonymous' | 'phone';
}

function mapMeetSpace(raw: Record<string, unknown>): GoogleMeetSpace {
  const config = (raw.config as Record<string, unknown> | undefined) ?? {};
  const activeConf = (raw.activeConference as Record<string, unknown> | undefined) ?? {};
  return {
    name: String(raw.name ?? ''),
    meetingUri: String(raw.meetingUri ?? ''),
    meetingCode: String(raw.meetingCode ?? ''),
    accessType: (String(config.accessType ?? 'ACCESS_TYPE_UNSPECIFIED') as MeetAccessType) || 'OPEN',
    entryPointAccess:
      (String(config.entryPointAccess ?? 'ALL') as MeetEntryPointAccess) || 'ALL',
    activeConferenceName: String(activeConf.conferenceRecord ?? ''),
  };
}

export async function createGoogleMeetSpace(
  accessToken: string,
  config?: {
    accessType?: 'OPEN' | 'TRUSTED' | 'RESTRICTED';
    entryPointAccess?: 'ALL' | 'CREATOR_APP_ONLY';
  }
): Promise<GoogleMeetSpace> {
  const body =
    config && (config.accessType || config.entryPointAccess)
      ? {
          config: {
            ...(config.accessType ? { accessType: config.accessType } : {}),
            ...(config.entryPointAccess ? { entryPointAccess: config.entryPointAccess } : {}),
          },
        }
      : {};
  const created = await workspaceFetch<Record<string, unknown>>(
    'https://meet.googleapis.com/v2/spaces',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
  return mapMeetSpace(created);
}

export async function getGoogleMeetSpace(
  accessToken: string,
  spaceIdOrCode: string
): Promise<GoogleMeetSpace> {
  const clean = spaceIdOrCode.trim().replace(/^https?:\/\/meet\.google\.com\//i, '').split('?')[0];
  const resourceName = clean.startsWith('spaces/') ? clean : `spaces/${clean}`;
  const data = await workspaceFetch<Record<string, unknown>>(
    `https://meet.googleapis.com/v2/${resourceName}`,
    accessToken
  );
  return mapMeetSpace(data);
}

export async function updateGoogleMeetSpaceConfig(
  accessToken: string,
  spaceName: string,
  config: {
    accessType: 'OPEN' | 'TRUSTED' | 'RESTRICTED';
    entryPointAccess: 'ALL' | 'CREATOR_APP_ONLY';
  }
): Promise<GoogleMeetSpace> {
  const resource = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const updated = await workspaceFetch<Record<string, unknown>>(
    `https://meet.googleapis.com/v2/${resource}?updateMask=config.accessType,config.entryPointAccess`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ config }),
    }
  );
  return mapMeetSpace(updated);
}

export async function endActiveGoogleMeetConference(
  accessToken: string,
  spaceName: string
): Promise<void> {
  const resource = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  await workspaceFetch<Record<string, unknown>>(
    `https://meet.googleapis.com/v2/${resource}:endActiveConference`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export async function listGoogleMeetConferenceRecords(
  accessToken: string,
  pageSize = 15
): Promise<GoogleMeetConferenceRecord[]> {
  const params = new URLSearchParams({
    pageSize: String(Math.min(Math.max(pageSize, 1), 50)),
  });
  const data = await workspaceFetch<{ conferenceRecords?: Record<string, unknown>[] }>(
    `https://meet.googleapis.com/v2/conferenceRecords?${params.toString()}`,
    accessToken
  );
  return (Array.isArray(data.conferenceRecords) ? data.conferenceRecords : []).map((rec) => ({
    name: String(rec.name ?? ''),
    startTime: String(rec.startTime ?? ''),
    endTime: String(rec.endTime ?? ''),
    spaceName: String(rec.space ?? ''),
  }));
}

export async function listGoogleMeetParticipants(
  accessToken: string,
  conferenceRecordName: string
): Promise<GoogleMeetParticipant[]> {
  const data = await workspaceFetch<{ participants?: Record<string, unknown>[] }>(
    `https://meet.googleapis.com/v2/${conferenceRecordName}/participants?pageSize=50`,
    accessToken
  );
  return (Array.isArray(data.participants) ? data.participants : []).map((p) => {
    const signedin = p.signedinUser as { displayName?: string } | undefined;
    const anon = p.anonymousUser as { displayName?: string } | undefined;
    const phone = p.phoneUser as { displayName?: string } | undefined;
    const participantType: GoogleMeetParticipant['participantType'] = signedin
      ? 'signedin'
      : phone
      ? 'phone'
      : 'anonymous';
    const displayName =
      signedin?.displayName || anon?.displayName || phone?.displayName || 'Meeting Participant';
    return {
      name: String(p.name ?? ''),
      displayName: String(displayName),
      earliestStartTime: String(p.earliestStartTime ?? ''),
      latestEndTime: String(p.latestEndTime ?? ''),
      participantType,
    };
  });
}



