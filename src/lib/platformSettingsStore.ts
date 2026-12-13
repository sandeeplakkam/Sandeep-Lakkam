import fs from 'node:fs';
import path from 'node:path';
import type { PlatformBankGstConfig } from '../types/kaamnear.ts';
import {
  lookupIndianBankByIfsc,
  validateIndianUpiId,
  validatePanNumber,
} from './indianKycValidation.ts';

const SETTINGS_FILE_PATH = path.join('/tmp', 'dailyjobs-platform-settings.json');

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const DEFAULT_PLATFORM_SETTINGS: PlatformBankGstConfig = {
  companyLegalName: 'Daily Jobs Workforce Solutions Private Limited',
  tradeName: 'Daily Jobs — Connecting Careers',
  gstin: '27AAECD1234F1Z5',
  panNumber: 'AAECD1234F',
  tanNumber: 'MUMD12345E',
  cinOrUdyam: 'UDYAM-MH-19-0048291',
  registeredAddress: 'Plot 14, MIDC Central Road, Andheri East, Mumbai, Maharashtra 400093',
  stateName: 'Maharashtra',
  stateCode: '27',
  gstRatePct: 18,
  platformCommissionPct: 12,
  bankAccountHolderName: 'Daily Jobs Workforce Solutions Pvt Ltd',
  bankAccountNumber: '50200084912045',
  bankIfsc: 'HDFC0000240',
  bankName: 'HDFC Bank',
  bankBranch: 'Andheri East Corporate Branch, Mumbai',
  bankAccountType: 'Escrow Nodal',
  platformUpiId: 'dailyjobs.escrow@hdfcbank',
  escrowPartnerName: 'RBI-Regulated Virtual Escrow & NPCI UPI',
  invoicePrefix: 'DJ-INV-2026-',
  supportEmail: 'sandeep.lakkam@gmail.com',
  supportPhone: '+91 98200 11223',
  emergencyHelpline: '112',
  updatedAt: new Date().toISOString(),
  updatedBy: 'System Default',
};

declare global {
  var _dailyJobsPlatformSettings: PlatformBankGstConfig | undefined;
}

export function getPlatformSettings(): PlatformBankGstConfig {
  if (globalThis._dailyJobsPlatformSettings) {
    return globalThis._dailyJobsPlatformSettings;
  }
  try {
    if (fs.existsSync(SETTINGS_FILE_PATH)) {
      const raw = fs.readFileSync(SETTINGS_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PlatformBankGstConfig>;
      const merged: PlatformBankGstConfig = {
        ...DEFAULT_PLATFORM_SETTINGS,
        ...parsed,
      };
      globalThis._dailyJobsPlatformSettings = merged;
      return merged;
    }
  } catch {
    // Fall back to default settings if disk file is unavailable
  }
  globalThis._dailyJobsPlatformSettings = { ...DEFAULT_PLATFORM_SETTINGS };
  return globalThis._dailyJobsPlatformSettings;
}

function clampString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.trim().slice(0, maxLen);
}

export function updatePlatformSettings(
  input: Record<string, unknown>,
  updatedBy: string
): { ok: true; settings: PlatformBankGstConfig } | { ok: false; error: string } {
  const current = getPlatformSettings();
  const next: PlatformBankGstConfig = { ...current };

  const companyLegalName = clampString(input.companyLegalName, 160);
  if (companyLegalName !== undefined) {
    if (!companyLegalName) return { ok: false, error: 'Company legal name cannot be empty.' };
    next.companyLegalName = companyLegalName;
  }

  const tradeName = clampString(input.tradeName, 120);
  if (tradeName !== undefined) next.tradeName = tradeName || current.tradeName;

  const gstin = clampString(input.gstin, 20);
  if (gstin !== undefined) {
    const cleanGst = gstin.toUpperCase().replace(/\s+/g, '');
    if (cleanGst && cleanGst !== 'UNREGISTERED' && !GSTIN_REGEX.test(cleanGst)) {
      return {
        ok: false,
        error: 'Invalid GSTIN format. Expected 15-character Indian GSTIN (e.g. 27AAECD1234F1Z5) or UNREGISTERED.',
      };
    }
    next.gstin = cleanGst || 'UNREGISTERED';
    if (GSTIN_REGEX.test(cleanGst)) {
      next.stateCode = cleanGst.slice(0, 2);
    }
  }

  const panNumber = clampString(input.panNumber, 16);
  if (panNumber !== undefined) {
    const cleanPan = panNumber.toUpperCase().replace(/\s+/g, '');
    if (cleanPan) {
      const panCheck = validatePanNumber(cleanPan);
      if (!panCheck.valid) {
        return { ok: false, error: panCheck.error || 'Invalid Indian PAN format.' };
      }
      next.panNumber = cleanPan;
    } else {
      next.panNumber = '';
    }
  }

  const tanNumber = clampString(input.tanNumber, 16);
  if (tanNumber !== undefined) {
    const cleanTan = tanNumber.toUpperCase().replace(/\s+/g, '');
    if (cleanTan && !TAN_REGEX.test(cleanTan)) {
      return { ok: false, error: 'Invalid TAN format. Expected 10 characters (e.g. MUMD12345E).' };
    }
    next.tanNumber = cleanTan;
  }

  const cinOrUdyam = clampString(input.cinOrUdyam, 60);
  if (cinOrUdyam !== undefined) next.cinOrUdyam = cinOrUdyam.toUpperCase();

  const registeredAddress = clampString(input.registeredAddress, 320);
  if (registeredAddress !== undefined) next.registeredAddress = registeredAddress;

  const stateName = clampString(input.stateName, 64);
  if (stateName !== undefined) next.stateName = stateName;

  const stateCode = clampString(input.stateCode, 4);
  if (stateCode !== undefined && /^[0-9]{2}$/.test(stateCode)) {
    next.stateCode = stateCode;
  }

  if (input.gstRatePct !== undefined) {
    const rate = Number(input.gstRatePct);
    if (!Number.isFinite(rate) || rate < 0 || rate > 28) {
      return { ok: false, error: 'GST rate must be between 0% and 28%.' };
    }
    next.gstRatePct = Math.round(rate * 100) / 100;
  }

  if (input.platformCommissionPct !== undefined) {
    const comm = Number(input.platformCommissionPct);
    if (!Number.isFinite(comm) || comm < 0 || comm > 35) {
      return { ok: false, error: 'Platform commission rate must be between 0% and 35%.' };
    }
    next.platformCommissionPct = Math.round(comm * 100) / 100;
  }

  const bankAccountHolderName = clampString(input.bankAccountHolderName, 140);
  if (bankAccountHolderName !== undefined) {
    if (!bankAccountHolderName) {
      return { ok: false, error: 'Bank account holder name cannot be empty.' };
    }
    next.bankAccountHolderName = bankAccountHolderName;
  }

  const bankAccountNumber = clampString(input.bankAccountNumber, 24);
  if (bankAccountNumber !== undefined) {
    const digits = bankAccountNumber.replace(/\s+/g, '');
    if (!/^[0-9]{9,18}$/.test(digits)) {
      return { ok: false, error: 'Bank account number must be 9 to 18 digits.' };
    }
    next.bankAccountNumber = digits;
  }

  const bankIfsc = clampString(input.bankIfsc, 16);
  if (bankIfsc !== undefined) {
    const cleanIfsc = bankIfsc.toUpperCase().replace(/\s+/g, '');
    if (!IFSC_REGEX.test(cleanIfsc)) {
      return { ok: false, error: 'Invalid IFSC code. Expected 11 characters (e.g. HDFC0000240).' };
    }
    next.bankIfsc = cleanIfsc;
    const lookup = lookupIndianBankByIfsc(cleanIfsc);
    if (lookup.valid && lookup.bankName && !input.bankName) {
      next.bankName = lookup.bankName;
    }
  }

  const bankName = clampString(input.bankName, 120);
  if (bankName !== undefined && bankName) next.bankName = bankName;

  const bankBranch = clampString(input.bankBranch, 160);
  if (bankBranch !== undefined) next.bankBranch = bankBranch;

  if (input.bankAccountType !== undefined) {
    const acctType = String(input.bankAccountType);
    if (acctType === 'Current' || acctType === 'Escrow Nodal' || acctType === 'Savings') {
      next.bankAccountType = acctType;
    } else {
      return { ok: false, error: 'Invalid bank account type.' };
    }
  }

  const platformUpiId = clampString(input.platformUpiId, 100);
  if (platformUpiId !== undefined) {
    if (platformUpiId) {
      const upiCheck = validateIndianUpiId(platformUpiId);
      if (!upiCheck.valid) {
        return { ok: false, error: upiCheck.error || 'Invalid Indian UPI ID format.' };
      }
      next.platformUpiId = upiCheck.normalized;
    } else {
      next.platformUpiId = '';
    }
  }

  const escrowPartnerName = clampString(input.escrowPartnerName, 120);
  if (escrowPartnerName !== undefined) next.escrowPartnerName = escrowPartnerName;

  const invoicePrefix = clampString(input.invoicePrefix, 32);
  if (invoicePrefix !== undefined) next.invoicePrefix = invoicePrefix;

  const supportEmail = clampString(input.supportEmail, 120);
  if (supportEmail !== undefined) {
    if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
      return { ok: false, error: 'Invalid support email address.' };
    }
    next.supportEmail = supportEmail;
  }

  const supportPhone = clampString(input.supportPhone, 32);
  if (supportPhone !== undefined) next.supportPhone = supportPhone;

  const emergencyHelpline = clampString(input.emergencyHelpline, 24);
  if (emergencyHelpline !== undefined) next.emergencyHelpline = emergencyHelpline;

  next.updatedAt = new Date().toISOString();
  next.updatedBy = updatedBy;

  globalThis._dailyJobsPlatformSettings = next;
  try {
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Keep in-memory settings active if /tmp write fails
  }

  return { ok: true, settings: next };
}
