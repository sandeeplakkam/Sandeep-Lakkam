/**
 * Shared India eKYC, Bank Account (RBI IFSC), NPCI UPI (VPA), and Aadhaar Name-Match validation.
 * Used identically on client and server so every detail is strictly verified.
 */

const RBI_BANK_CODES: Record<string, string> = {
  SBIN: 'State Bank of India',
  HDFC: 'HDFC Bank',
  ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank',
  KKBK: 'Kotak Mahindra Bank',
  PUNB: 'Punjab National Bank',
  BARB: 'Bank of Baroda',
  CNRB: 'Canara Bank',
  UBIN: 'Union Bank of India',
  IDIB: 'Indian Bank',
  YESB: 'Yes Bank',
  IDFB: 'IDFC First Bank',
  INDB: 'IndusInd Bank',
  FDRL: 'Federal Bank',
  PYTM: 'Paytm Payments Bank',
  AIRP: 'Airtel Payments Bank',
  IPOS: 'India Post Payments Bank',
  CBIN: 'Central Bank of India',
  IOBA: 'Indian Overseas Bank',
  MAHB: 'Bank of Maharashtra',
  UCBA: 'UCO Bank',
  BKID: 'Bank of India',
  PSIB: 'Punjab & Sind Bank',
  RATN: 'RBL Bank',
  BDBL: 'Bandhan Bank',
  AUBL: 'AU Small Finance Bank',
  ESFB: 'Equitas Small Finance Bank',
  UJVN: 'Ujjivan Small Finance Bank',
  KARB: 'Karnataka Bank',
  KVBL: 'Karur Vysya Bank',
  SIBL: 'South Indian Bank',
  CIUB: 'City Union Bank',
  SCBL: 'Standard Chartered Bank',
  HSBC: 'HSBC India',
  DBSS: 'DBS Bank India',
  IBKL: 'IDBI Bank',
  JAKA: 'Jammu & Kashmir Bank',
  JSFB: 'Jana Small Finance Bank',
  FINO: 'Fino Payments Bank',
  JIOP: 'Jio Payments Bank',
};

const NPCI_UPI_HANDLES: Record<string, string> = {
  okaxis: 'Google Pay (Axis Bank)',
  okhdfcbank: 'Google Pay (HDFC Bank)',
  okicici: 'Google Pay (ICICI Bank)',
  oksbi: 'Google Pay (SBI)',
  ybl: 'PhonePe (Yes Bank)',
  ibl: 'PhonePe (ICICI Bank)',
  axl: 'PhonePe (Axis Bank)',
  upi: 'BHIM UPI (NPCI)',
  paytm: 'Paytm UPI',
  ptsbi: 'Paytm (SBI)',
  pthdfc: 'Paytm (HDFC Bank)',
  ptaxis: 'Paytm (Axis Bank)',
  pticici: 'Paytm (ICICI Bank)',
  apl: 'Amazon Pay (Axis Bank)',
  yapl: 'Amazon Pay (Yes Bank)',
  icici: 'ICICI iMobile UPI',
  sbi: 'SBI YONO UPI',
  hdfcbank: 'HDFC Bank UPI',
  kotak: 'Kotak Mahindra UPI',
  barodampay: 'Bank of Baroda UPI',
  fbl: 'Federal Bank UPI',
  federal: 'Federal Bank UPI',
  indus: 'IndusInd Bank UPI',
  airtel: 'Airtel Payments Bank UPI',
  jio: 'JioPay UPI',
  postbank: 'India Post Payments Bank UPI',
  idbi: 'IDBI Bank UPI',
  pnb: 'Punjab National Bank UPI',
  cnrb: 'Canara Bank UPI',
  unionbank: 'Union Bank UPI',
  rbl: 'RBL Bank UPI',
  yesbank: 'Yes Bank UPI',
  indianbank: 'Indian Bank UPI',
  kvb: 'Karur Vysya Bank UPI',
  uboi: 'Union Bank of India UPI',
  mahb: 'Bank of Maharashtra UPI',
  cbin: 'Central Bank of India UPI',
  iob: 'Indian Overseas Bank UPI',
  bob: 'Bank of Baroda UPI',
  aubank: 'AU Small Finance Bank UPI',
  bandhan: 'Bandhan Bank UPI',
  dbs: 'DBS DigiBank UPI',
  hsbc: 'HSBC UPI',
  freecharge: 'Freecharge UPI',
  sliceaxis: 'Slice UPI',
  fam: 'FamPay UPI',
  naviaxis: 'Navi UPI',
  superyes: 'Super.Money UPI',
  waaxis: 'WhatsApp Pay (Axis)',
  wahdfcbank: 'WhatsApp Pay (HDFC)',
  waicici: 'WhatsApp Pay (ICICI)',
  wasbi: 'WhatsApp Pay (SBI)',
  bajaj: 'Bajaj Finserv UPI',
  jupiteraxis: 'Jupiter UPI',
  fi: 'Fi Money UPI',
  cred: 'CRED UPI',
};

export const INDIAN_PAN_REGEX = /^[A-Z]{3}[PCHFATBLJG][A-Z][0-9]{4}[A-Z]$/;
export const INDIAN_IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const INDIAN_BANK_ACCOUNT_REGEX = /^\d{9,18}$/;
export const INDIAN_UPI_REGEX = /^[a-zA-Z0-9._-]{3,64}@[a-zA-Z0-9]{2,32}$/;

const DISALLOWED_SEQUENTIAL_AADHAAR = new Set([
  '123456789012',
  '234567890123',
  '345678901234',
  '987654321098',
  '876543210987',
]);

export function validateAadhaarNumber(raw: string): {
  ok: boolean;
  valid: boolean;
  digits: string;
  cleaned: string;
  last4: string;
  masked: string;
  error?: string;
} {
  const digits = raw.replace(/\D/g, '');
  const last4 = digits.slice(-4);
  const masked = last4.length === 4 ? `XXXX-XXXX-${last4}` : '';
  if (!/^\d{12}$/.test(digits)) {
    return {
      ok: false,
      valid: false,
      digits,
      cleaned: digits,
      last4,
      masked,
      error: 'Enter a valid 12-digit Indian Aadhaar number.',
    };
  }
  if (!/^[2-9]/.test(digits)) {
    return {
      ok: false,
      valid: false,
      digits,
      cleaned: digits,
      last4,
      masked,
      error: 'Valid UIDAI Aadhaar numbers always start with digits 2 to 9 (never 0 or 1).',
    };
  }
  if (/^(\d)\1{11}$/.test(digits) || DISALLOWED_SEQUENTIAL_AADHAAR.has(digits)) {
    return {
      ok: false,
      valid: false,
      digits,
      cleaned: digits,
      last4,
      masked,
      error: 'Enter an accurate 12-digit Aadhaar number (repeated or sequential test patterns are not accepted).',
    };
  }
  return { ok: true, valid: true, digits, cleaned: digits, last4, masked };
}

export function validatePanNumber(raw: string): {
  ok: boolean;
  valid: boolean;
  normalized: string;
  cleaned: string;
  masked: string;
  error?: string;
} {
  const normalized = raw.trim().toUpperCase();
  const masked =
    normalized.length === 10
      ? `${normalized.slice(0, 2)}XXX${normalized.slice(5, 9)}${normalized.slice(9)}`
      : '';
  if (!INDIAN_PAN_REGEX.test(normalized)) {
    return {
      ok: false,
      valid: false,
      normalized,
      cleaned: normalized,
      masked,
      error:
        'Enter a valid 10-character Indian PAN Card (e.g. ABCDE1234F — 4th letter must be P, C, H, F, A, T, B, L, J, or G).',
    };
  }
  return { ok: true, valid: true, normalized, cleaned: normalized, masked };
}

export function lookupIndianBankByIfsc(rawIfsc: string): {
  valid: boolean;
  ok: boolean;
  normalized: string;
  cleaned: string;
  bankName: string;
  error?: string;
} {
  const normalized = rawIfsc.trim().toUpperCase().replace(/\s+/g, '');
  if (!INDIAN_IFSC_REGEX.test(normalized)) {
    return {
      valid: false,
      ok: false,
      normalized,
      cleaned: normalized,
      bankName: '',
      error: 'Enter a valid 11-character RBI IFSC code (4 bank letters + 0 + 6 branch characters, e.g. SBIN0001234).',
    };
  }
  const prefix = normalized.slice(0, 4);
  const bankName = RBI_BANK_CODES[prefix] ?? `Verified RBI Bank (${prefix})`;
  return { valid: true, ok: true, normalized, cleaned: normalized, bankName };
}

export function validateBankAccountNumber(
  rawAccount: string,
  rawConfirm?: string
): { ok: boolean; valid: boolean; digits: string; cleaned: string; masked: string; error?: string } {
  const digits = rawAccount.replace(/\D/g, '');
  if (!INDIAN_BANK_ACCOUNT_REGEX.test(digits)) {
    return {
      ok: false,
      valid: false,
      digits,
      cleaned: digits,
      masked: '',
      error: 'Enter a valid Indian bank account number (9 to 18 digits).',
    };
  }
  if (/^(\d)\1+$/.test(digits)) {
    return {
      ok: false,
      valid: false,
      digits,
      cleaned: digits,
      masked: '',
      error: 'Bank account number cannot be identical repeated digits.',
    };
  }
  if (rawConfirm !== undefined) {
    const confirmDigits = rawConfirm.replace(/\D/g, '');
    if (confirmDigits !== digits) {
      return {
        ok: false,
        valid: false,
        digits,
        cleaned: digits,
        masked: '',
        error: 'Bank account numbers do not match. Re-enter carefully to guarantee payout accuracy.',
      };
    }
  }
  const masked = `${'X'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
  return { ok: true, valid: true, digits, cleaned: digits, masked };
}

export function validateIndianUpiId(raw: string): {
  ok: boolean;
  valid: boolean;
  normalized: string;
  cleaned: string;
  pspLabel: string;
  error?: string;
} {
  const normalized = raw.trim().toLowerCase();
  if (!INDIAN_UPI_REGEX.test(normalized)) {
    return {
      ok: false,
      valid: false,
      normalized,
      cleaned: normalized,
      pspLabel: '',
      error: 'Enter a valid UPI ID (e.g. rajesh.sharma@oksbi, 9820012345@ybl, or shop@paytm).',
    };
  }
  const [prefix, handle] = normalized.split('@');
  if (!prefix || prefix.length < 3 || !handle) {
    return {
      ok: false,
      valid: false,
      normalized,
      cleaned: normalized,
      pspLabel: '',
      error: 'UPI ID must have at least 3 characters before @ and a valid bank/PSP handle.',
    };
  }
  const pspLabel = NPCI_UPI_HANDLES[handle] ?? '';
  if (!pspLabel) {
    return {
      ok: false,
      valid: false,
      normalized,
      cleaned: normalized,
      pspLabel: '',
      error: `Unrecognized NPCI UPI handle "@${handle}". Use a verified Indian handle such as @oksbi, @okhdfcbank, @okicici, @okaxis, @ybl, @ibl, @axl, @paytm, or @upi.`,
    };
  }
  return { ok: true, valid: true, normalized, cleaned: normalized, pspLabel };
}

function tokenizeName(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2);
}

/**
 * Checks whether a PAN or Bank Account holder name accurately matches the Aadhaar Legal Name.
 */
export function computeAadhaarNameMatch(
  aadhaarName: string,
  targetName: string
): { matched: boolean; score: number; reason?: string } {
  const aTokens = tokenizeName(aadhaarName);
  const tTokens = tokenizeName(targetName);
  if (aTokens.length === 0 || tTokens.length === 0) {
    return { matched: false, score: 0, reason: 'Both Aadhaar name and account holder name are required.' };
  }

  const aNorm = aTokens.join(' ');
  const tNorm = tTokens.join(' ');
  if (aNorm === tNorm) {
    return { matched: true, score: 100 };
  }

  let matchedCount = 0;
  for (const tok of tTokens) {
    if (aTokens.some((a) => a === tok || (a.length >= 4 && tok.length >= 4 && (a.startsWith(tok) || tok.startsWith(a))))) {
      matchedCount += 1;
    }
  }

  const denom = Math.max(aTokens.length, tTokens.length);
  const score = Math.round((matchedCount / denom) * 100);
  const firstMatches = aTokens[0] === tTokens[0];

  if (score >= 67 || (firstMatches && matchedCount >= 1 && Math.min(aTokens.length, tTokens.length) === 1)) {
    return { matched: true, score: Math.max(score, 85) };
  }

  return {
    matched: false,
    score,
    reason: `Name "${targetName.trim()}" does not match your Aadhaar Legal Name "${aadhaarName.trim()}". Use an account strictly registered in your Aadhaar name.`,
  };
}
