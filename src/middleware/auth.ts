import type { Request, Response, NextFunction } from 'express';
import { adminAuth, type DecodedIdToken } from '../lib/firebase-admin.ts';
import { verifyPhoneSessionToken } from '../lib/phoneOtpAuth.ts';
import {
  canRoleEditBills,
  canRoleEditData,
  resolveAccessRoleForIdentity,
} from '../lib/accessControlStore.ts';
import type { AdminAccessRole } from '../types/kaamnear.ts';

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

export function getUserAccessRole(user?: DecodedIdToken | null): AdminAccessRole | null {
  if (!user) return null;
  return resolveAccessRoleForIdentity({
    email: user.email,
    emailVerified: user.email_verified,
    phoneNumber: user.phone_number,
  });
}

export function isAdminUser(user?: DecodedIdToken | null): boolean {
  const role = getUserAccessRole(user);
  return role === 'primary_admin' || role === 'co_admin';
}

export function canUserEditData(user?: DecodedIdToken | null): boolean {
  return canRoleEditData(getUserAccessRole(user));
}

export function canUserEditBills(user?: DecodedIdToken | null): boolean {
  return canRoleEditBills(getUserAccessRole(user));
}

// Allows Primary Admin (1), Co-Admins/Owners (max 2), and authorized Viewers (max 3-4 phone numbers) to read & download data.
export const requireConsoleRead = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: Sign in required.' });
  }
  const role = getUserAccessRole(req.user);
  if (!role) {
    return res.status(403).json({
      error:
        'Forbidden: Only the Primary Admin, up to 2 Co-Admins/Owners, and registered phone-number Viewers (max 3–4) can access this console.',
    });
  }
  next();
};

// Allows only Primary Admin & Co-Admins/Owners to edit operational data (Viewers strictly blocked).
export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: Sign in required.' });
  }
  if (!canUserEditData(req.user)) {
    return res.status(403).json({
      error: 'Forbidden: Only Admin and Owner can edit data. Viewers have read & download access only.',
    });
  }
  next();
};

// Allows only Primary Admin (or Co-Admin if Primary Admin explicitly delegates bill editing).
export const requireBillEditor = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: Sign in required.' });
  }
  if (!canUserEditBills(req.user)) {
    return res.status(403).json({
      error:
        'Forbidden: Only the single Primary Admin can edit bills, Bank & GST, and master configuration. Co-Admins and Viewers can view & download data.',
    });
  }
  next();
};

// Strictly only the 1 Primary Admin can change role assignments, Co-Admins, or Viewer phone numbers.
export const requirePrimaryAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: Sign in required.' });
  }
  if (getUserAccessRole(req.user) !== 'primary_admin') {
    return res.status(403).json({
      error:
        'Forbidden: Only the Primary Admin can manage Co-Admin/Owner seats (max 2) and Viewer phone numbers (max 3–4).',
    });
  }
  next();
};
