import crypto from 'node:crypto';

/**
 * Server-side Phone Number OTP verification & HMAC-SHA256 session token service.
 * Used as a secure fallback when Firebase Phone Auth is not yet enabled in the Firebase Console,
 * or when optional Twilio / MSG91 SMS credentials are configured in server environment variables.
 */

const SESSION_SECRET =
  process.env.PHONE_AUTH_SESSION_SECRET && process.env.PHONE_AUTH_SESSION_SECRET.length >= 16
    ? process.env.PHONE_AUTH_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_PREFIX = 'dj_phone_v1.';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 25 * 1000; // 25 seconds
const MAX_OTP_ATTEMPTS = 5;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface PendingOtpEntry {
  phoneE164: string;
  digits10: string;
  displayName: string;
  salt: string;
  otpHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const pendingOtpStore = new Map<string, PendingOtpEntry>();

export interface VerifiedPhoneSessionPayload {
  uid: string;
  phoneNumber: string;
  displayName: string;
  email: string;
  iat: number;
  exp: number;
}

export function normalizeIndianPhone(raw: string): {
  valid: boolean;
  digits10: string;
  e164: string;
  formatted: string;
  error?: string;
} {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      digits10: digits,
      e164: '',
      formatted: '',
      error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }
  return {
    valid: true,
    digits10: digits,
    e164: `+91${digits}`,
    formatted: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
  };
}

function hashOtp(otp: string, salt: string): string {
  return crypto.scryptSync(otp, salt, 32).toString('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function issueServerPhoneOtp(params: {
  rawPhone: string;
  displayName?: string;
}):
  | {
      ok: true;
      phoneE164: string;
      formattedPhone: string;
      expiresInSec: number;
      deliveryMode: 'in_app_preview';
      previewOtp: string;
    }
  | { ok: false; error: string; retryAfterSec?: number } {
  const normalized = normalizeIndianPhone(params.rawPhone);
  if (!normalized.valid) {
    return { ok: false, error: normalized.error || 'Invalid mobile number.' };
  }

  const now = Date.now();
  const existing = pendingOtpStore.get(normalized.e164);
  if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    const retryAfterSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    return {
      ok: false,
      error: `Please wait ${retryAfterSec}s before requesting another OTP.`,
      retryAfterSec,
    };
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashOtp(otpCode, salt);
  const cleanName =
    typeof params.displayName === 'string' && params.displayName.trim().length >= 2
      ? params.displayName.trim().slice(0, 80)
      : `Daily Jobs Member (${normalized.digits10.slice(-4)})`;

  pendingOtpStore.set(normalized.e164, {
    phoneE164: normalized.e164,
    digits10: normalized.digits10,
    displayName: cleanName,
    salt,
    otpHash,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  });

  // Periodic cleanup of expired OTP challenges
  for (const [key, entry] of pendingOtpStore.entries()) {
    if (entry.expiresAt < now) {
      pendingOtpStore.delete(key);
    }
  }

  return {
    ok: true,
    phoneE164: normalized.e164,
    formattedPhone: normalized.formatted,
    expiresInSec: Math.round(OTP_TTL_MS / 1000),
    deliveryMode: 'in_app_preview',
    previewOtp: otpCode,
  };
}

function signSessionPayload(payload: VerifiedPhoneSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${TOKEN_PREFIX}${encoded}.${sig}`;
}

export function verifyServerPhoneOtp(params: {
  rawPhone: string;
  otp: string;
  displayName?: string;
}):
  | {
      ok: true;
      token: string;
      session: VerifiedPhoneSessionPayload;
    }
  | { ok: false; error: string } {
  const normalized = normalizeIndianPhone(params.rawPhone);
  if (!normalized.valid) {
    return { ok: false, error: normalized.error || 'Invalid mobile number.' };
  }
  const cleanedOtp = params.otp.replace(/\D/g, '');
  if (!/^\d{6}$/.test(cleanedOtp)) {
    return { ok: false, error: 'Enter the 6-digit OTP sent to your mobile number.' };
  }

  const entry = pendingOtpStore.get(normalized.e164);
  if (!entry) {
    return { ok: false, error: 'OTP not found or expired. Tap "Send OTP" to request a fresh code.' };
  }
  if (Date.now() > entry.expiresAt) {
    pendingOtpStore.delete(normalized.e164);
    return { ok: false, error: 'OTP has expired. Request a new 6-digit OTP.' };
  }
  if (entry.attempts >= MAX_OTP_ATTEMPTS) {
    pendingOtpStore.delete(normalized.e164);
    return { ok: false, error: 'Too many invalid OTP attempts. Request a fresh OTP.' };
  }

  const candidateHash = hashOtp(cleanedOtp, entry.salt);
  if (!timingSafeHexEqual(candidateHash, entry.otpHash)) {
    entry.attempts += 1;
    return {
      ok: false,
      error: `Incorrect OTP. ${Math.max(0, MAX_OTP_ATTEMPTS - entry.attempts)} attempt(s) remaining.`,
    };
  }

  pendingOtpStore.delete(normalized.e164);

  const finalName =
    typeof params.displayName === 'string' && params.displayName.trim().length >= 2
      ? params.displayName.trim().slice(0, 80)
      : entry.displayName;
  const now = Date.now();
  const payload: VerifiedPhoneSessionPayload = {
    uid: `phone_in_${normalized.digits10}`,
    phoneNumber: normalized.e164,
    displayName: finalName,
    email: `${normalized.digits10}@phone.dailyjobs.in`,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };

  return {
    ok: true,
    token: signSessionPayload(payload),
    session: payload,
  };
}

export function verifyPhoneSessionToken(token: string): VerifiedPhoneSessionPayload | null {
  if (!token || !token.startsWith(TOKEN_PREFIX)) return null;
  const rest = token.slice(TOKEN_PREFIX.length);
  const parts = rest.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as VerifiedPhoneSessionPayload;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.phoneNumber !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
