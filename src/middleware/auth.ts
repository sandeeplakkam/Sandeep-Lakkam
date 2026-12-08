import type { Request, Response, NextFunction } from 'express';
import { adminAuth, type DecodedIdToken } from '../lib/firebase-admin.ts';
import { verifyPhoneSessionToken } from '../lib/phoneOtpAuth.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];

  // Fast-path for server-verified Phone OTP Bearer session tokens
  const phoneSession = verifyPhoneSessionToken(token);
  if (phoneSession) {
    req.user = {
      uid: phoneSession.uid,
      email: phoneSession.email,
      email_verified: false,
      phone_number: phoneSession.phoneNumber,
      name: phoneSession.displayName,
      aud: 'dailyjobs-phone-otp',
      auth_time: Math.floor(phoneSession.iat / 1000),
      exp: Math.floor(phoneSession.exp / 1000),
      iat: Math.floor(phoneSession.iat / 1000),
      iss: 'dailyjobs-phone-otp',
      sub: phoneSession.uid,
      firebase: {
        identities: { phone: [phoneSession.phoneNumber] },
        sign_in_provider: 'phone',
      },
    } as DecodedIdToken;
    next();
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

const DEFAULT_ADMIN_EMAILS = ['sandeep.lakkam@gmail.com'];

function getAllowedAdminEmails(): Set<string> {
  const fromEnv = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]);
}

export function isAdminUser(user?: DecodedIdToken | null): boolean {
  if (!user || !user.email) return false;
  if (user.email_verified === false) return false;
  const email = user.email.trim().toLowerCase();
  return getAllowedAdminEmails().has(email);
}

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: Sign in required.' });
  }
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Forbidden: Administrator access required.' });
  }
  next();
};

