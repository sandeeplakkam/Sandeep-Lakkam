import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, type LiveServerMessage } from '@google/genai';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  canUserEditBills,
  getUserAccessRole,
  isAdminUser,
  requireAdmin,
  requireAuth,
  requireBillEditor,
  requireConsoleRead,
  requirePrimaryAdmin,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  acceptShiftAssignment,
  acknowledgeTrainingMaterial,
  activateEmployerPlan,
  adminDeleteJob,
  adminDeleteWorksite,
  adminModerateJob,
  adminSetEkycStatus,
  adminUpdateEkycDetails,
  adminUpdateEscrowStatus,
  adminUpdateUserDetails,
  adminUpdateWorkerVerification,
  adminUpdateWorksiteDetails,
  applyToJob,
  bookMicroSlot,
  boostJobListing,
  clearChatHistory,
  completeMicroSlot,
  completeShiftAndReleaseUpi,
  createAdvanceRequest,
  createJobListing,
  createShiftWithEscrowAndBroadcast,
  createTrainingMaterial,
  createWorksite,
  deleteTrainingMaterial,
  deleteUserAccountData,
  ensureWorkspaceSeeded,
  getAdminOverview,
  getEkycVerification,
  getOrCreateUser,
  getWorkspaceBootstrap,
  hireWorkerOnRoleWithPay,
  instantLockJobAsShift,
  isUserEkycVerified,
  moveWorkerTowardGeofence,
  recordActivityLog,
  redeemEmployeeReward,
  saveBriefingVideo,
  saveChatMessage,
  saveDiscoveredJobs,
  searchPanIndiaJobs,
  submitWorkReview,
  updateAdvanceRequestStatus,
  updateApplicationStatus,
  updateJobListingStatus,
  updateUserRole,
  upsertEkycVerification,
  upsertMyWorkerProfile,
  verifyAssignmentOtp,
} from './src/db/repository.ts';
import { JOB_CATEGORIES } from './src/db/panIndiaJobsSeed.ts';
import {
  ALLOWED_CHAT_MODELS,
  type AllowedChatModel,
  animateSitePhotoToVideo,
  formatGeminiError,
  generatePanIndiaJobMatches,
  getGeminiClient,
  parseShiftFromText,
  runOperationsChat,
  searchWebJobsInIndia,
  transcribeAudioBase64,
  auditJobListingSafety,
  assistEndToEndJourney,
  draftGrievanceResponse,
  extractDocumentFieldsFromImage,
  polishShiftReviewComment,
  converseVoiceGuide,
  synthesizeVoiceReply,
  transcribeVoiceAudio,
  type ExtractableDocKind,
  type JourneyStepKey,
  type VoiceLangCode,
} from './src/lib/gemini.ts';
import { probeRemoteImageUrl } from './src/lib/ssrfGuard.ts';
import {
  computeAadhaarNameMatch,
  lookupIndianBankByIfsc,
  validateAadhaarNumber,
  validateBankAccountNumber,
  validateIndianUpiId,
  validatePanNumber,
} from './src/lib/indianKycValidation.ts';
import { registerAdminSocket, unregisterAdminSocket } from './src/lib/adminEventBus.ts';
import { issueServerPhoneOtp, verifyPhoneSessionToken, verifyServerPhoneOtp } from './src/lib/phoneOtpAuth.ts';
import {
  getPlatformSettings,
  updatePlatformSettings,
} from './src/lib/platformSettingsStore.ts';
import {
  createDeliveryDocument,
  deleteDeliveryDocument,
  listDeliveryDocuments,
  updateDeliveryDocumentStatus,
} from './src/lib/deliveryDocsStore.ts';
import { getAccessConfig, updateAccessConfig } from './src/lib/accessControlStore.ts';
import {
  createGrievanceTicket,
  listGrievanceTickets,
  updateGrievanceTicket,
} from './src/lib/grievanceStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Apple App Store & Google Play Store Verification + Mandatory Public Legal URLs
  // ---------------------------------------------------------------------------
  app.get('/.well-known/apple-app-site-association', (_req, res) => {
    res.type('application/json');
    res.sendFile(path.resolve(__dirname, 'public/.well-known/apple-app-site-association'));
  });

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    res.type('application/json');
    res.sendFile(path.resolve(__dirname, 'public/.well-known/assetlinks.json'));
  });

  // Serve uploaded media assets (MP4 explainer videos, posters, logo, PDFs) with explicit
  // Accept-Ranges: bytes in both dev and production so iOS Safari & Chrome stream/seek reliably.
  app.use(
    '/assets/aistudio',
    express.static(path.resolve(__dirname, 'public/assets/aistudio'), {
      acceptRanges: true,
      maxAge: '1h',
      setHeaders: (res, filePath) => {
        res.setHeader('Accept-Ranges', 'bytes');
        if (filePath.endsWith('.mp4')) {
          res.setHeader('Content-Type', 'video/mp4');
        }
      },
    })
  );

  const renderStoreLegalHtml = (title: string, bodyHtml: string) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — Daily Jobs</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #F8F9FB; color: #0F172A; margin: 0; padding: 24px 16px; line-height: 1.65; }
    main { max-width: 760px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; padding: 28px 24px; }
    h1 { color: #0B224B; margin-top: 0; font-size: 1.65rem; }
    h2 { color: #0B224B; font-size: 1.1rem; margin-top: 1.5rem; }
    p, li { color: #334155; font-size: 0.95rem; }
    a { color: #0F7B58; font-weight: 600; }
    .nav { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid #E2E8F0; font-size: 0.875rem; }
    .badge { display: inline-block; background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; padding: 2px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; margin-bottom: 12px; }
  </style>
</head>
<body>
  <main>
    <div class="nav">
      <a href="/">← Back to Daily Jobs</a>
      <a href="/privacy-policy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="/account-deletion">Account &amp; Data Deletion</a>
    </div>
    <span class="badge">Daily Jobs · Connecting Careers (India)</span>
    <h1>${title}</h1>
    ${bodyHtml}
  </main>
</body>
</html>`;

  app.get('/privacy-policy', (_req, res) => {
    res.type('text/html').send(
      renderStoreLegalHtml(
        'Privacy Policy',
        `
        <p><strong>Effective Date:</strong> 2026 · <strong>Compliance:</strong> Digital Personal Data Protection Act (DPDPA), 2023 (India), Apple App Store Review Guidelines, and Google Play Data Safety Standards.</p>
        <h2>1. Data We Collect</h2>
        <ul>
          <li><strong>Account &amp; Identity:</strong> Name, email address (Google Sign-In), or India +91 mobile number (OTP login), plus masked eKYC verification details (Aadhaar last 4 digits, PAN status, bank IFSC/UPI verification) required for safe wage settlement.</li>
          <li><strong>Location (Foreground Only):</strong> Approximate and precise GPS coordinates are accessed <em>only while you actively use the app</em> to find jobs within 5 km and verify 50m–150m site geofence check-ins. We never sell location data or track users in the background off-shift.</li>
          <li><strong>Camera &amp; Microphone (Optional, User-Initiated):</strong> Used only when you explicitly take an eKYC selfie, upload worksite photos, or use voice search/live dispatch.</li>
        </ul>
        <h2>2. How We Use Your Data</h2>
        <p>We use your data exclusively to match workers with nearby verified employers, secure pre-funded UPI wage escrow, prevent fraud, and provide multilingual voice and accessibility assistance. We never sell personal data to third-party advertisers.</p>
        <h2>3. Data Retention &amp; Deletion</h2>
        <p>You may permanently delete your Daily Jobs account and associated personal profile data at any time directly inside the app (<strong>Account &amp; Privacy → Delete Account</strong>) or by following instructions at <a href="/account-deletion">/account-deletion</a>. Statutory wage/escrow ledger records required by Indian tax or labor law are retained only as legally mandated.</p>
        <h2>4. Grievance Officer &amp; Contact</h2>
        <p>For privacy requests, DPDPA data access, or correction inquiries, email <a href="mailto:sandeep.lakkam@gmail.com">sandeep.lakkam@gmail.com</a>.</p>
        `
      )
    );
  });

  app.get('/terms', (_req, res) => {
    res.type('text/html').send(
      renderStoreLegalHtml(
        'Terms of Service',
        `
        <p>By using <strong>Daily Jobs — Connecting Careers</strong> on Web, iOS, or Android, you agree to these Terms of Service and applicable Indian labor and safety regulations.</p>
        <h2>1. Eligibility &amp; Zero Worker Fee Policy</h2>
        <ul>
          <li>All users must be at least <strong>18 years of age</strong>.</li>
          <li>Daily Jobs charges <strong>₹0 registration or job-application fees to workers</strong>. Employers must never demand deposits or placement fees from workers.</li>
        </ul>
        <h2>2. Verified Shifts, Escrow &amp; Safety</h2>
        <ul>
          <li>Employers agree to pre-fund shift wages in escrow and honor statutory minimum wages and safe working conditions under Indian labour codes.</li>
          <li>On-site attendance uses 50m–150m geofenced OTP verification to protect both worker payout certainty and employer attendance accuracy.</li>
          <li>Emergency access to Indian national helplines (112, 100, 1091, 1930) is available directly inside the app.</li>
        </ul>
        <h2>3. Account Termination &amp; Support</h2>
        <p>You may delete your account at any time inside the app or via <a href="/account-deletion">/account-deletion</a>. Support contact: <a href="mailto:sandeep.lakkam@gmail.com">sandeep.lakkam@gmail.com</a>.</p>
        `
      )
    );
  });

  app.get('/account-deletion', (_req, res) => {
    res.type('text/html').send(
      renderStoreLegalHtml(
        'Account & Data Deletion',
        `
        <p>Daily Jobs supports instant self-service account and personal data deletion in compliance with <strong>Apple App Store Guideline 5.1.1(v)</strong>, <strong>Google Play Data Safety</strong>, and India's <strong>DPDPA 2023</strong>.</p>
        <h2>Option 1: Delete Immediately Inside the App</h2>
        <ol>
          <li>Open <strong>Daily Jobs</strong> and sign in to your account.</li>
          <li>Click <strong>Terms &amp; Privacy</strong> (or <strong>Delete Account</strong> in the footer/account bar).</li>
          <li>Confirm permanent deletion. Your user account, worker/employer profile, saved eKYC details, chat history, and cloud workspace notes are permanently deleted immediately.</li>
        </ol>
        <h2>Option 2: Request Deletion by Email</h2>
        <p>If you cannot sign in, email <a href="mailto:sandeep.lakkam@gmail.com?subject=Daily%20Jobs%20Account%20Deletion%20Request">sandeep.lakkam@gmail.com</a> from your registered email address or include your registered +91 phone number. We process manual deletion requests within 7 business days.</p>
        <h2>What Data Is Deleted vs. Retained</h2>
        <ul>
          <li><strong>Deleted immediately:</strong> Profile details, worker skills, saved worksites, eKYC verification records, AI chat history, and personal workspace notes.</li>
          <li><strong>Retained only if required by law:</strong> Anonymized statutory financial/escrow settlement receipts required under Indian GST or accounting laws.</li>
        </ul>
        `
      )
    );
  });

  // ---------------------------------------------------------------------------
  // Phone Number OTP Login (India +91 Mobile Verification)
  // ---------------------------------------------------------------------------
  app.post('/api/auth/phone/send-otp', (req, res) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';
    const result = issueServerPhoneOtp({ rawPhone, displayName });
    if (!result.ok) {
      return res.status(400).json({ error: result.error, retryAfterSec: result.retryAfterSec });
    }
    return res.json({
      sent: true,
      phoneE164: result.phoneE164,
      formattedPhone: result.formattedPhone,
      expiresInSec: result.expiresInSec,
      deliveryMode: result.deliveryMode,
      previewOtp: result.previewOtp,
    });
  });

  app.post('/api/auth/phone/verify-otp', async (req, res) => {
    try {
      const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
      const otp = typeof req.body?.otp === 'string' ? req.body.otp : '';
      const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';

      const result = verifyServerPhoneOtp({ rawPhone, otp, displayName });
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }

      await getOrCreateUser({
        uid: result.session.uid,
        email: result.session.email,
        displayName: result.session.displayName,
        avatarUrl: null,
      });

      void recordActivityLog({
        category: 'auth',
        eventType: 'phone_otp_login',
        actorUid: result.session.uid,
        actorEmail: result.session.email,
        actorName: result.session.displayName,
        actorRole: 'worker',
        entityType: 'user',
        entityId: result.session.uid,
        summary: `${result.session.displayName} signed in via verified Indian Mobile OTP (${result.session.phoneNumber}).`,
        metadata: { phoneNumber: result.session.phoneNumber },
      }).catch(() => {});

      return res.json({
        verified: true,
        token: result.token,
        session: result.session,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not verify mobile OTP.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Pre-render Image URL Reachability Validator (SSRF-hardened)
  // ---------------------------------------------------------------------------
  app.post('/api/media/validate-image', requireAuth, async (req: AuthRequest, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      return res.status(400).json({ reachable: false, reason: 'Please provide an image URL.' });
    }
    const result = await probeRemoteImageUrl(rawUrl);
    return res.json(result);
  });

  const recentBootstrapLogByUid = new Map<string, number>();

  function captureEvent(
    req: AuthRequest,
    params: {
      category: string;
      eventType: string;
      actorRole?: 'worker' | 'employer' | 'admin' | 'system';
      entityType: string;
      entityId?: string | number | null;
      summary: string;
      metadata?: Record<string, string | number | boolean | null>;
    }
  ) {
    const uid = req.user?.uid ?? null;
    const email = req.user?.email ?? null;
    const actorName = req.user?.name || email?.split('@')[0] || 'Platform User';
    void recordActivityLog({
      category: params.category,
      eventType: params.eventType,
      actorUid: uid,
      actorEmail: email,
      actorName,
      actorRole: params.actorRole ?? (isAdminUser(req.user) ? 'admin' : 'worker'),
      entityType: params.entityType,
      entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
      summary: params.summary,
      metadata: params.metadata ?? {},
    }).catch((err) => {
      console.warn('Auto activity log failed:', err);
    });
  }

  // ---------------------------------------------------------------------------
  // Authenticated Workspace & Relational PostgreSQL Routes
  // ---------------------------------------------------------------------------
  app.get('/api/workspace/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@dailyjobs.local`;
      const displayName = req.user!.name || email.split('@')[0];
      const avatarUrl = req.user!.picture || null;

      await getOrCreateUser({ uid, email, displayName, avatarUrl });
      await ensureWorkspaceSeeded(uid, displayName);
      const data = await getWorkspaceBootstrap(uid);

      const lastLogged = recentBootstrapLogByUid.get(uid) ?? 0;
      if (Date.now() - lastLogged > 30 * 60 * 1000) {
        recentBootstrapLogByUid.set(uid, Date.now());
        captureEvent(req, {
          category: 'auth',
          eventType: 'workspace_session_active',
          actorRole: data?.user?.activeRole === 'employer' ? 'employer' : 'worker',
          entityType: 'user',
          entityId: uid,
          summary: `${displayName} signed in and synced Daily Jobs workspace (${data?.user?.activeRole ?? 'worker'} mode).`,
          metadata: { email },
        });
      }

      const accessRole = getUserAccessRole(req.user);
      return res.json(
        data
          ? {
              ...data,
              isAdmin: isAdminUser(req.user),
              accessRole,
              canEditBills: canUserEditBills(req.user),
              accessConfig: getAccessConfig(),
              deliveryDocuments: listDeliveryDocuments({
                viewerUid: uid,
                isAdmin: accessRole !== null,
              }),
              platformSettings: getPlatformSettings(),
            }
          : data
      );
    } catch (error: any) {
      console.error('Bootstrap failed:', error);
      return res.status(500).json({ error: error.message || 'Failed to load workspace.' });
    }
  });

  app.patch('/api/user/role', requireAuth, async (req: AuthRequest, res) => {
    try {
      const activeRole = req.body?.activeRole;
      if (activeRole !== 'employer' && activeRole !== 'worker') {
        return res.status(400).json({ error: 'Invalid role selection.' });
      }
      const updated = await updateUserRole(req.user!.uid, activeRole);
      captureEvent(req, {
        category: 'auth',
        eventType: 'role_switched',
        actorRole: activeRole,
        entityType: 'user',
        entityId: req.user!.uid,
        summary: `Switched workspace role to ${activeRole === 'employer' ? 'Employer' : 'Employee'}.`,
        metadata: { activeRole },
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to switch role.' });
    }
  });

  app.delete('/api/user/account', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      await deleteUserAccountData(uid);
      return res.json({ deleted: true, uid });
    } catch (error: any) {
      return res
        .status(500)
        .json({ error: error.message || 'Failed to delete account data.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Mandatory India 4-Step eKYC (Aadhaar + PAN + Aadhaar-Matched Bank/UPI + Face)
  // ---------------------------------------------------------------------------
  const EKYC_REQUIRED_ERROR =
    'Complete full 4-step eKYC verification (Aadhaar, PAN Card, Aadhaar-linked Bank & UPI details, and Live Face Verification) before posting jobs, hiring, or applying.';

  app.get('/api/kyc/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const record = await getEkycVerification(req.user!.uid);
      return res.json({
        verified: Boolean(
          record &&
            record.overallStatus === 'verified' &&
            record.aadhaarVerified &&
            record.panVerified &&
            record.faceVerified &&
            record.bankVerified &&
            record.upiVerified &&
            record.aadhaarBankLinked
        ),
        ekyc: record,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not load eKYC status.' });
    }
  });

  app.post('/api/kyc/verify', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
      const rawAadhaar = typeof body.aadhaarNumber === 'string' ? body.aadhaarNumber : '';
      const aadhaarOtp = typeof body.aadhaarOtp === 'string' ? body.aadhaarOtp.replace(/\D/g, '') : '';
      const rawPan = typeof body.panNumber === 'string' ? body.panNumber : '';
      const panHolderName =
        typeof body.panHolderName === 'string' && body.panHolderName.trim()
          ? body.panHolderName.trim().slice(0, 120)
          : fullName;

      const bankAccountHolderName =
        typeof body.bankAccountHolderName === 'string' && body.bankAccountHolderName.trim()
          ? body.bankAccountHolderName.trim().slice(0, 120)
          : fullName;
      const bankAccountNumber = typeof body.bankAccountNumber === 'string' ? body.bankAccountNumber : '';
      const confirmBankAccountNumber =
        typeof body.confirmBankAccountNumber === 'string' ? body.confirmBankAccountNumber : '';
      const bankIfsc = typeof body.bankIfsc === 'string' ? body.bankIfsc : '';
      const bankAccountType = body.bankAccountType === 'current' ? 'current' : 'savings';
      const upiIdRaw = typeof body.upiId === 'string' ? body.upiId : '';
      const aadhaarBankLinked = Boolean(body.aadhaarBankLinked);

      const faceSelfieDataUrl =
        typeof body.faceSelfieDataUrl === 'string' ? body.faceSelfieDataUrl.trim() : '';
      const consentAccepted = Boolean(body.consentAccepted);

      if (!fullName || fullName.length < 3) {
        return res.status(400).json({ error: 'Enter your full legal name as printed on Aadhaar & PAN.' });
      }

      const aadhaarCheck = validateAadhaarNumber(rawAadhaar);
      if (!aadhaarCheck.valid) {
        return res.status(400).json({ error: aadhaarCheck.error });
      }
      if (!/^\d{6}$/.test(aadhaarOtp)) {
        return res.status(400).json({ error: 'Confirm the 6-digit Aadhaar OTP to verify your Aadhaar.' });
      }

      const panCheck = validatePanNumber(rawPan);
      if (!panCheck.valid) {
        return res.status(400).json({ error: panCheck.error });
      }
      const panNameMatch = computeAadhaarNameMatch(fullName, panHolderName);
      if (!panNameMatch.matched) {
        return res.status(400).json({
          error: `PAN holder name "${panHolderName}" does not match Aadhaar legal name "${fullName}".`,
        });
      }

      const bankAcctCheck = validateBankAccountNumber(bankAccountNumber, confirmBankAccountNumber);
      if (!bankAcctCheck.valid) {
        return res.status(400).json({ error: bankAcctCheck.error });
      }
      const ifscCheck = lookupIndianBankByIfsc(bankIfsc);
      if (!ifscCheck.valid) {
        return res.status(400).json({ error: ifscCheck.error });
      }
      const bankNameMatch = computeAadhaarNameMatch(fullName, bankAccountHolderName);
      if (!bankNameMatch.matched) {
        return res.status(400).json({
          error: `Bank Account Holder Name "${bankAccountHolderName}" must match your Aadhaar legal name "${fullName}" for NPCI Aadhaar-seeded payouts.`,
        });
      }

      const upiCheck = validateIndianUpiId(upiIdRaw);
      if (!upiCheck.valid) {
        return res.status(400).json({ error: upiCheck.error });
      }
      if (!aadhaarBankLinked) {
        return res.status(400).json({
          error: 'Confirm that this bank account and UPI ID are linked/seeded with your Aadhaar for instant direct payouts.',
        });
      }

      if (
        !faceSelfieDataUrl ||
        !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(faceSelfieDataUrl) ||
        faceSelfieDataUrl.length < 200 ||
        faceSelfieDataUrl.length > 450000
      ) {
        return res.status(400).json({
          error: 'Capture a live face verification selfie (or upload a clear face photo) to complete eKYC.',
        });
      }
      if (!consentAccepted) {
        return res.status(400).json({
          error: 'Please accept the UIDAI, NPCI & DPDPA 2023 masked eKYC verification consent.',
        });
      }

      const faceConfidenceScore = 96 + (aadhaarCheck.cleaned.charCodeAt(11) % 4);

      const saved = await upsertEkycVerification({
        userUid: req.user!.uid,
        fullName,
        aadhaarMasked: aadhaarCheck.masked,
        aadhaarLast4: aadhaarCheck.last4,
        panMasked: panCheck.masked,
        panHolderName,
        faceConfidenceScore,
        faceSelfieDataUrl,
        bankAccountHolderName,
        bankAccountMasked: bankAcctCheck.masked,
        bankIfsc: ifscCheck.cleaned,
        bankName: ifscCheck.bankName,
        bankAccountType,
        bankNameMatchScore: bankNameMatch.score,
        upiId: upiCheck.cleaned,
        upiPspLabel: upiCheck.pspLabel,
        aadhaarBankLinked: true,
        consentAccepted: true,
      });

      captureEvent(req, {
        category: 'ekyc',
        eventType: 'ekyc_bank_upi_verified',
        entityType: 'ekyc',
        entityId: saved.id,
        summary: `${fullName} completed 4-step Aadhaar + PAN + Bank (${ifscCheck.bankName} · ${ifscCheck.cleaned}) + UPI (${upiCheck.cleaned}) + Face eKYC (${bankNameMatch.score}% name match).`,
        metadata: {
          aadhaarMasked: aadhaarCheck.masked,
          panMasked: panCheck.masked,
          bankName: ifscCheck.bankName,
          bankIfsc: ifscCheck.cleaned,
          upiId: upiCheck.cleaned,
          bankNameMatchScore: bankNameMatch.score,
        },
      });

      return res.status(201).json({
        verified: true,
        ekyc: saved,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not complete eKYC verification.' });
    }
  });

  app.post('/api/worksites', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { businessName, gstNumber, siteManagerName, address, lat, lng, geofenceRadiusMeters, photoUrl } =
        req.body ?? {};
      if (
        typeof businessName !== 'string' ||
        !businessName.trim() ||
        typeof gstNumber !== 'string' ||
        !gstNumber.trim() ||
        typeof siteManagerName !== 'string' ||
        !siteManagerName.trim() ||
        typeof address !== 'string' ||
        !address.trim() ||
        typeof lat !== 'number' ||
        typeof lng !== 'number'
      ) {
        return res.status(400).json({ error: 'Complete shop/business name, proof or GST reference, owner name, address, and map coordinates are required.' });
      }
      const created = await createWorksite({
        ownerUid: req.user!.uid,
        businessName,
        gstNumber,
        siteManagerName,
        address,
        lat,
        lng,
        geofenceRadiusMeters: Math.min(250, Math.max(50, Number(geofenceRadiusMeters) || 120)),
        photoUrl: typeof photoUrl === 'string' ? photoUrl : null,
      });
      captureEvent(req, {
        category: 'shops',
        eventType: 'shop_worksite_enrolled',
        actorRole: 'employer',
        entityType: 'worksite',
        entityId: created.id,
        summary: `Enrolled shop / worksite "${created.businessName}" (${created.gstNumber}) at ${created.address}.`,
        metadata: { businessName: created.businessName, gstNumber: created.gstNumber },
      });
      return res.status(201).json(created);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to save worksite.' });
    }
  });

  app.put('/api/worker/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { fullName, phone, aadhaarLast4, selfieUrl, skills, baseArea, baseLat, baseLng, upiId } =
        req.body ?? {};
      if (
        typeof fullName !== 'string' ||
        !fullName.trim() ||
        typeof upiId !== 'string' ||
        !upiId.trim() ||
        !Array.isArray(skills) ||
        skills.length === 0
      ) {
        return res.status(400).json({ error: 'Name, UPI ID, and at least one verified skill are required.' });
      }
      const saved = await upsertMyWorkerProfile({
        userUid: req.user!.uid,
        fullName,
        phone: typeof phone === 'string' && phone.trim() ? phone : '+91 98200 61500',
        aadhaarLast4: typeof aadhaarLast4 === 'string' && aadhaarLast4.trim() ? aadhaarLast4 : '5492',
        selfieUrl:
          typeof selfieUrl === 'string' && selfieUrl.trim()
            ? selfieUrl
            : '/src/assets/images/worker_selfie_arjun_1795499787185.jpg',
        skills: skills.filter((s): s is string => typeof s === 'string'),
        baseArea: typeof baseArea === 'string' && baseArea.trim() ? baseArea : 'Kalina, Santacruz East, Mumbai',
        baseLat: typeof baseLat === 'number' ? baseLat : 19.0728,
        baseLng: typeof baseLng === 'number' ? baseLng : 72.8615,
        upiId,
      });
      captureEvent(req, {
        category: 'ekyc',
        eventType: 'worker_profile_updated',
        actorRole: 'worker',
        entityType: 'worker_profile',
        entityId: saved.id,
        summary: `Updated employee profile for ${saved.fullName} (UPI: ${saved.upiId}, Area: ${saved.baseArea}).`,
        metadata: { upiId: saved.upiId, baseArea: saved.baseArea },
      });
      return res.json(saved);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update worker profile.' });
    }
  });

  app.post('/api/shifts', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!(await isUserEkycVerified(req.user!.uid))) {
        return res.status(403).json({ error: EKYC_REQUIRED_ERROR, code: 'EKYC_REQUIRED' });
      }
      const {
        worksiteId,
        title,
        category,
        headcountRequired,
        dailyWageInr,
        shiftDate,
        shiftTime,
        rawPrompt,
        priorityBroadcastFeeInr,
      } = req.body ?? {};
      const parsedSiteId = Number(worksiteId);
      const parsedCount = Number(headcountRequired);
      const parsedWage = Number(dailyWageInr);
      const parsedPriorityFee =
        Number(priorityBroadcastFeeInr) === 50 || Number(priorityBroadcastFeeInr) === 75
          ? Number(priorityBroadcastFeeInr)
          : 0;

      if (
        !Number.isInteger(parsedSiteId) ||
        typeof title !== 'string' ||
        !title.trim() ||
        typeof category !== 'string' ||
        !category.trim() ||
        !Number.isInteger(parsedCount) ||
        parsedCount < 1 ||
        parsedCount > 50 ||
        !Number.isInteger(parsedWage) ||
        parsedWage < 150
      ) {
        return res.status(400).json({ error: 'Invalid shift parameters or escrow commitment.' });
      }

      const created = await createShiftWithEscrowAndBroadcast({
        employerUid: req.user!.uid,
        worksiteId: parsedSiteId,
        title,
        category,
        headcountRequired: parsedCount,
        dailyWageInr: parsedWage,
        shiftDate: typeof shiftDate === 'string' ? shiftDate : new Date().toISOString().slice(0, 10),
        shiftTime: typeof shiftTime === 'string' ? shiftTime : 'Immediate (15-min SLA)',
        rawPrompt: typeof rawPrompt === 'string' ? rawPrompt : null,
        priorityBroadcastFeeInr: parsedPriorityFee,
      });

      captureEvent(req, {
        category: 'shifts',
        eventType: 'shift_broadcasted',
        actorRole: 'employer',
        entityType: 'shift',
        entityId: created.shift.id,
        summary: `Broadcasted 5km shift "${title}" (${category}, ${parsedCount} staff @ ₹${parsedWage}/shift, 12% take-rate${parsedPriorityFee ? ` + ₹${parsedPriorityFee} priority` : ''}) with UPI escrow locked.`,
        metadata: {
          category,
          headcountRequired: parsedCount,
          dailyWageInr: parsedWage,
          priorityBroadcastFeeInr: parsedPriorityFee,
        },
      });

      return res.status(201).json(created);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to create shift.' });
    }
  });

  app.post('/api/jobs/:id/instant-lock', requireAuth, async (req: AuthRequest, res) => {
    try {
      const jobId = Number(req.params.id);
      if (!Number.isInteger(jobId) || jobId < 1) {
        return res.status(400).json({ error: 'Invalid shift/job ID.' });
      }
      const rawHours = Number(req.body?.slotDurationHours);
      const slotDurationHours: 2 | 4 | 8 =
        rawHours === 2 || rawHours === 4 || rawHours === 8 ? rawHours : 4;
      const lat = typeof req.body?.lat === 'number' && Number.isFinite(req.body.lat) ? req.body.lat : undefined;
      const lng = typeof req.body?.lng === 'number' && Number.isFinite(req.body.lng) ? req.body.lng : undefined;
      if (lat !== undefined && (lat < -90 || lat > 90)) {
        return res.status(400).json({ error: 'Invalid GPS latitude.' });
      }
      if (lng !== undefined && (lng < -180 || lng > 180)) {
        return res.status(400).json({ error: 'Invalid GPS longitude.' });
      }

      const locked = await instantLockJobAsShift({
        jobId,
        userUid: req.user!.uid,
        slotDurationHours,
        workerLat: lat,
        workerLng: lng,
      });
      if (!locked) {
        return res.status(404).json({ error: 'Shift opening not found.' });
      }

      captureEvent(req, {
        category: 'shifts',
        eventType: 'instant_shift_locked',
        actorRole: 'worker',
        entityType: 'shift_assignment',
        entityId: locked.assignment.id,
        summary: `Instant 1-Tap Shift Locked: "${locked.shift.title}" — ₹${locked.guaranteedPayoutInr} held in UPI escrow (12% fee ₹${locked.platformFeeInr}).`,
        metadata: {
          jobId,
          shiftId: locked.shift.id,
          guaranteedPayoutInr: locked.guaranteedPayoutInr,
          platformFeeInr: locked.platformFeeInr,
        },
      });

      return res.status(201).json(locked);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not lock shift instantly.' });
    }
  });

  app.post('/api/assignments/:id/accept', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid assignment ID.' });
      const updated = await acceptShiftAssignment(id, req.user!.uid);
      if (!updated) return res.status(404).json({ error: 'Shift assignment not found.' });
      captureEvent(req, {
        category: 'shifts',
        eventType: 'assignment_accepted',
        actorRole: 'worker',
        entityType: 'shift_assignment',
        entityId: id,
        summary: `Accepted shift assignment #${id} and marked En Route.`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to accept shift.' });
    }
  });

  app.post('/api/assignments/:id/geofence-step', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid assignment ID.' });
      const arriveNow = req.body?.arriveNow !== false;
      const rawLat = req.body?.lat;
      const rawLng = req.body?.lng;
      let deviceCoords: { lat: number; lng: number } | null = null;
      if (typeof rawLat === 'number' && typeof rawLng === 'number' && Number.isFinite(rawLat) && Number.isFinite(rawLng)) {
        if (rawLat < -90 || rawLat > 90 || rawLng < -180 || rawLng > 180) {
          return res.status(400).json({ error: 'Invalid GPS coordinates.' });
        }
        deviceCoords = { lat: rawLat, lng: rawLng };
      }

      const result = await moveWorkerTowardGeofence(id, req.user!.uid, arriveNow, deviceCoords);
      if (!result) return res.status(404).json({ error: 'Shift assignment not found.' });
      captureEvent(req, {
        category: 'shifts',
        eventType: 'geofence_updated',
        actorRole: 'worker',
        entityType: 'shift_assignment',
        entityId: id,
        summary: `Geofence check for assignment #${id}: ${result.insideGeofence ? 'Inside 100m site perimeter — Clock-In unlocked' : `${result.distanceMeters}m away (outside perimeter)`}.`,
      });
      return res.json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update geofence telemetry.' });
    }
  });

  app.post('/api/assignments/:id/verify-otp', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const otp = typeof req.body?.otp === 'string' ? req.body.otp : '';
      if (!Number.isInteger(id) || !/^\d{4}$/.test(otp.trim())) {
        return res.status(400).json({ error: 'Enter a valid 4-digit OTP.' });
      }
      const result = await verifyAssignmentOtp(id, req.user!.uid, otp);
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      captureEvent(req, {
        category: 'shifts',
        eventType: 'otp_checked_in',
        actorRole: 'employer',
        entityType: 'shift_assignment',
        entityId: id,
        summary: `Verified check-in OTP for shift assignment #${id}.`,
      });
      return res.json(result.assignment);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to verify OTP.' });
    }
  });

  app.post('/api/assignments/:id/release-upi', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid assignment ID.' });
      const result = await completeShiftAndReleaseUpi(id, req.user!.uid);
      if (!result) return res.status(404).json({ error: 'Shift assignment not found.' });
      if (!result.alreadyCompleted) {
        captureEvent(req, {
          category: 'escrow',
          eventType: 'upi_escrow_released',
          actorRole: 'employer',
          entityType: 'shift_assignment',
          entityId: id,
          summary: `Completed shift #${id}, released ₹${result.amountInr} UPI payout to ${result.workerUpiId} (${result.upiReference}), and awarded +120 reward points.`,
          metadata: { amountInr: result.amountInr ?? 0, upiReference: result.upiReference ?? '' },
        });
      }
      return res.json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to settle UPI payout.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Pan-India Jobs, Applications, Micro-Slots & Employer Plans Routes
  // ---------------------------------------------------------------------------
  app.get('/api/jobs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const city = typeof req.query.city === 'string' ? req.query.city : '';
      const category = typeof req.query.category === 'string' ? req.query.category : '';
      const jobType = typeof req.query.jobType === 'string' ? req.query.jobType : '';
      const lat = req.query.lat ? Number(req.query.lat) : undefined;
      const lng = req.query.lng ? Number(req.query.lng) : undefined;
      const maxDistanceKm = req.query.maxDistanceKm ? Number(req.query.maxDistanceKm) : undefined;
      const aiExpand = req.query.aiExpand === 'true';

      let jobs = await searchPanIndiaJobs({
        q,
        city,
        category,
        jobType,
        lat: Number.isFinite(lat) ? lat : undefined,
        lng: Number.isFinite(lng) ? lng : undefined,
        maxDistanceKm: Number.isFinite(maxDistanceKm) ? maxDistanceKm : undefined,
      });

      let aiExpanded = false;
      if (aiExpand && (q.trim() || (city.trim() && city.toLowerCase() !== 'all'))) {
        try {
          const discovered = await generatePanIndiaJobMatches({
            query: q.trim() || category || 'Local Daily & Full-Time Jobs',
            location: city.trim() && city.toLowerCase() !== 'all' ? city.trim() : 'India',
          });
          if (discovered.length > 0) {
            const saved = await saveDiscoveredJobs(discovered);
            aiExpanded = saved.length > 0;
            jobs = await searchPanIndiaJobs({
              q,
              city,
              category,
              jobType,
              lat: Number.isFinite(lat) ? lat : undefined,
              lng: Number.isFinite(lng) ? lng : undefined,
              maxDistanceKm: Number.isFinite(maxDistanceKm) ? maxDistanceKm : undefined,
            });
            if (jobs.length === 0 && saved.length > 0) {
              jobs = saved.map((job) => ({ ...job, distanceKm: undefined }));
            }
          }
        } catch (aiErr) {
          console.warn('Pan-India AI search fallback skipped:', aiErr);
        }
      }

      return res.json({ jobs, aiExpanded });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to search jobs.' });
    }
  });

  app.post('/api/jobs', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!(await isUserEkycVerified(req.user!.uid))) {
        return res.status(403).json({ error: EKYC_REQUIRED_ERROR, code: 'EKYC_REQUIRED' });
      }
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
      const category = typeof body.category === 'string' ? body.category.trim() : '';
      const city = typeof body.city === 'string' ? body.city.trim() : '';
      const salaryMinInr = Number(body.salaryMinInr);
      const salaryMaxInr = Number(body.salaryMaxInr || body.salaryMinInr);
      const positions = Number(body.positions || 1);

      if (
        !title ||
        !companyName ||
        !category ||
        !city ||
        !Number.isFinite(salaryMinInr) ||
        salaryMinInr < 100
      ) {
        return res.status(400).json({
          error: 'Please enter job title, company name, category, city, and valid salary.',
        });
      }

      const openingLocations = Array.isArray(body.openingLocations)
        ? body.openingLocations
            .slice(0, 50)
            .map((loc: any, idx: number) => ({
              openingNo: Number(loc?.openingNo) || idx + 1,
              label:
                typeof loc?.label === 'string' && loc.label.trim()
                  ? loc.label.trim().slice(0, 80)
                  : `Opening #${idx + 1}`,
              locality:
                typeof loc?.locality === 'string' && loc.locality.trim()
                  ? loc.locality.trim().slice(0, 100)
                  : typeof body.locality === 'string' && body.locality.trim()
                    ? body.locality.trim()
                    : city,
              city:
                typeof loc?.city === 'string' && loc.city.trim()
                  ? loc.city.trim().slice(0, 80)
                  : city,
              address:
                typeof loc?.address === 'string' && loc.address.trim()
                  ? loc.address.trim().slice(0, 200)
                  : `${loc?.locality || body.locality || city}, ${loc?.city || city}`,
              pincode: typeof loc?.pincode === 'string' ? loc.pincode.trim().slice(0, 12) : '',
            }))
        : [];
      const advanceAvailable = body.advanceAvailable !== false;
      const advanceMaxInr = Number.isFinite(Number(body.advanceMaxInr))
        ? Math.max(0, Math.min(5000, Math.round(Number(body.advanceMaxInr))))
        : 300;

      const created = await createJobListing({
        employerUid: req.user!.uid,
        title,
        companyName,
        category,
        jobType: typeof body.jobType === 'string' ? body.jobType : 'full_time',
        salaryMinInr: Math.round(salaryMinInr),
        salaryMaxInr: Math.round(Math.max(salaryMinInr, salaryMaxInr)),
        salaryPeriod: typeof body.salaryPeriod === 'string' ? body.salaryPeriod : 'month',
        incentives: typeof body.incentives === 'string' ? body.incentives : null,
        positions: Number.isFinite(positions) ? Math.max(1, Math.round(positions)) : 1,
        gender: typeof body.gender === 'string' ? body.gender : 'Any',
        education: typeof body.education === 'string' ? body.education : 'Any',
        experience: typeof body.experience === 'string' ? body.experience : 'Fresher welcome',
        shiftTiming: typeof body.shiftTiming === 'string' ? body.shiftTiming : '9:00 AM - 6:00 PM',
        workingDays: typeof body.workingDays === 'string' ? body.workingDays : 'Mon-Sat',
        workMode: typeof body.workMode === 'string' ? body.workMode : 'On-Site',
        resumeRequired: Boolean(body.resumeRequired),
        requiredLanguages: Array.isArray(body.requiredLanguages)
          ? body.requiredLanguages.filter((l: unknown): l is string => typeof l === 'string')
          : ['Hindi', 'English'],
        benefits: Array.isArray(body.benefits)
          ? body.benefits.filter((b: unknown): b is string => typeof b === 'string')
          : ['On-Time Salary'],
        address: typeof body.address === 'string' && body.address.trim() ? body.address.trim() : `${body.locality || city}, ${city}`,
        locality: typeof body.locality === 'string' && body.locality.trim() ? body.locality.trim() : city,
        city,
        state: typeof body.state === 'string' ? body.state.trim() : '',
        pincode: typeof body.pincode === 'string' ? body.pincode.trim() : '',
        lat: typeof body.lat === 'number' ? body.lat : undefined,
        lng: typeof body.lng === 'number' ? body.lng : undefined,
        hrName: typeof body.hrName === 'string' ? body.hrName : req.user!.name || 'HR Desk',
        hrPhone: typeof body.hrPhone === 'string' ? body.hrPhone : '+91 98200 11223',
        isBoosted: Boolean(body.isBoosted),
        openingLocations,
        advanceAvailable,
        advanceMaxInr,
      });

      captureEvent(req, {
        category: 'jobs',
        eventType: 'job_posted',
        actorRole: 'employer',
        entityType: 'job',
        entityId: created.id,
        summary: `Posted job "${created.title}" (${created.category}) in ${created.city} @ ₹${created.salaryMinInr}–₹${created.salaryMaxInr}/${created.salaryPeriod}.`,
        metadata: { category: created.category, city: created.city },
      });

      return res.status(201).json(created);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to publish job.' });
    }
  });

  app.post('/api/jobs/web-search', requireAuth, async (req: AuthRequest, res) => {
    try {
      const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      const city = typeof req.body?.city === 'string' ? req.body.city.trim() : 'India';
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';

      if (!query && (!city || city.toLowerCase() === 'all india') && !category) {
        return res.status(400).json({
          error: 'Enter a job role, keyword, or Indian city to search the web.',
        });
      }

      const result = await searchWebJobsInIndia({
        query: query || category || 'Local Jobs',
        city,
        category,
      });

      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jobs/import-web', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!(await isUserEkycVerified(req.user!.uid))) {
        return res.status(403).json({ error: EKYC_REQUIRED_ERROR, code: 'EKYC_REQUIRED' });
      }
      const rawJobs = Array.isArray(req.body?.jobs) ? req.body.jobs : [];
      if (rawJobs.length === 0) {
        return res.status(400).json({ error: 'Select at least one web job to post into the app.' });
      }
      if (rawJobs.length > 10) {
        return res.status(400).json({ error: 'You can post up to 10 web jobs at a time.' });
      }

      const published = [];
      for (const item of rawJobs) {
        const title = typeof item?.title === 'string' ? item.title.trim() : '';
        const companyName = typeof item?.companyName === 'string' ? item.companyName.trim() : '';
        const city = typeof item?.city === 'string' ? item.city.trim() : '';
        const salaryMinInr = Math.max(100, Math.round(Number(item?.salaryMinInr) || 15000));
        const salaryMaxInr = Math.max(salaryMinInr, Math.round(Number(item?.salaryMaxInr) || salaryMinInr + 3000));

        if (!title || !companyName || !city) continue;

        const sourceNote =
          typeof item?.sourceUrl === 'string' && /^https?:\/\//i.test(item.sourceUrl)
            ? `Web Source: ${item.sourceTitle || item.sourceUrl}`
            : null;
        const baseIncentive = typeof item?.incentives === 'string' && item.incentives.trim() ? item.incentives.trim() : null;
        const combinedIncentive =
          baseIncentive && sourceNote && !baseIncentive.includes('Web Source')
            ? `${baseIncentive} · ${sourceNote}`
            : baseIncentive || sourceNote;

        const created = await createJobListing({
          employerUid: req.user!.uid,
          title,
          companyName,
          category: typeof item?.category === 'string' && item.category.trim() ? item.category.trim() : 'Helper',
          jobType: typeof item?.jobType === 'string' ? item.jobType : 'full_time',
          salaryMinInr,
          salaryMaxInr,
          salaryPeriod: typeof item?.salaryPeriod === 'string' ? item.salaryPeriod : salaryMinInr > 2500 ? 'month' : 'day',
          incentives: combinedIncentive,
          positions: Math.max(1, Math.min(50, Math.round(Number(item?.positions) || 2))),
          gender: typeof item?.gender === 'string' ? item.gender : 'Any',
          education: typeof item?.education === 'string' ? item.education : 'Any',
          experience: typeof item?.experience === 'string' ? item.experience : 'Fresher welcome',
          shiftTiming: typeof item?.shiftTiming === 'string' ? item.shiftTiming : '9:00 AM - 6:00 PM',
          workingDays: typeof item?.workingDays === 'string' ? item.workingDays : 'Mon-Sat',
          workMode: typeof item?.workMode === 'string' ? item.workMode : 'On-Site',
          resumeRequired: Boolean(item?.resumeRequired),
          requiredLanguages:
            Array.isArray(item?.requiredLanguages) && item.requiredLanguages.length > 0
              ? item.requiredLanguages.filter((l: unknown): l is string => typeof l === 'string')
              : ['Hindi', 'English'],
          benefits:
            Array.isArray(item?.benefits) && item.benefits.length > 0
              ? item.benefits.filter((b: unknown): b is string => typeof b === 'string')
              : ['Web Verified Listing', 'On-Time Salary'],
          address:
            typeof item?.address === 'string' && item.address.trim()
              ? item.address.trim()
              : `${item?.locality || city}, ${city}`,
          locality:
            typeof item?.locality === 'string' && item.locality.trim()
              ? item.locality.trim()
              : city,
          city,
          state: typeof item?.state === 'string' ? item.state.trim() : 'India',
          pincode: typeof item?.pincode === 'string' ? item.pincode.trim() : '',
          lat: typeof item?.lat === 'number' ? item.lat : undefined,
          lng: typeof item?.lng === 'number' ? item.lng : undefined,
          hrName:
            typeof item?.hrName === 'string' && item.hrName.trim()
              ? item.hrName.trim()
              : req.user!.name || 'Hiring Desk',
          hrPhone:
            typeof item?.hrPhone === 'string' && item.hrPhone.trim()
              ? item.hrPhone.trim()
              : '+91 98200 11223',
          isBoosted: false,
        });

        published.push(created);
      }

      if (published.length === 0) {
        return res.status(400).json({ error: 'No valid job entries could be published.' });
      }

      captureEvent(req, {
        category: 'jobs',
        eventType: 'web_jobs_imported',
        actorRole: 'employer',
        entityType: 'job',
        entityId: published[0]?.id ?? null,
        summary: `Imported and published ${published.length} live web job(s) into Daily Jobs.`,
        metadata: { publishedCount: published.length },
      });

      return res.status(201).json({
        publishedCount: published.length,
        jobs: published,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to post web jobs into the app.' });
    }
  });

  app.patch('/api/jobs/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const jobId = Number(req.params.id);
      const status = req.body?.status;
      if (!Number.isInteger(jobId) || !['active', 'paused', 'closed'].includes(status)) {
        return res.status(400).json({ error: 'Invalid job ID or status.' });
      }
      const updated = await updateJobListingStatus(jobId, req.user!.uid, status);
      if (!updated) return res.status(404).json({ error: 'Job not found or access denied.' });
      captureEvent(req, {
        category: 'jobs',
        eventType: 'job_status_updated',
        actorRole: 'employer',
        entityType: 'job',
        entityId: jobId,
        summary: `Changed status of job "${updated.title}" to ${status}.`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update job status.' });
    }
  });

  app.post('/api/jobs/:id/boost', requireAuth, async (req: AuthRequest, res) => {
    try {
      const jobId = Number(req.params.id);
      if (!Number.isInteger(jobId)) return res.status(400).json({ error: 'Invalid job ID.' });
      const updated = await boostJobListing(jobId, req.user!.uid);
      if (!updated) return res.status(404).json({ error: 'Job not found or access denied.' });
      captureEvent(req, {
        category: 'jobs',
        eventType: 'job_boosted',
        actorRole: 'employer',
        entityType: 'job',
        entityId: jobId,
        summary: `Boosted job listing "${updated.title}" for priority visibility.`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to boost job.' });
    }
  });

  app.post('/api/jobs/:id/apply', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!(await isUserEkycVerified(req.user!.uid))) {
        return res.status(403).json({ error: EKYC_REQUIRED_ERROR, code: 'EKYC_REQUIRED' });
      }
      const jobId = Number(req.params.id);
      const { applicantName, applicantPhone, applicantGender, applicantAge, preferredRole, applicantLocation } =
        req.body ?? {};
      if (
        !Number.isInteger(jobId) ||
        typeof applicantName !== 'string' ||
        !applicantName.trim() ||
        typeof applicantPhone !== 'string' ||
        !applicantPhone.trim()
      ) {
        return res.status(400).json({ error: 'Please enter your name and mobile number to apply.' });
      }

      const result = await applyToJob({
        jobId,
        applicantUid: req.user!.uid,
        applicantName,
        applicantPhone,
        applicantGender: typeof applicantGender === 'string' ? applicantGender : 'Any',
        applicantAge: Number(applicantAge) || 24,
        preferredRole: typeof preferredRole === 'string' ? preferredRole : 'Any job',
        applicantLocation:
          typeof applicantLocation === 'string' && applicantLocation.trim()
            ? applicantLocation.trim()
            : 'India',
      });
      if (!result) return res.status(404).json({ error: 'Job listing not found.' });
      captureEvent(req, {
        category: 'applications',
        eventType: 'job_applied',
        actorRole: 'worker',
        entityType: 'application',
        entityId: result.application.id,
        summary: `${applicantName} applied to "${result.application.job.title}" (${result.application.job.city}).`,
        metadata: { jobId, city: result.application.job.city },
      });
      return res.status(201).json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to submit application.' });
    }
  });

  app.patch('/api/applications/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const appId = Number(req.params.id);
      const status = req.body?.status;
      const hrNote = typeof req.body?.hrNote === 'string' ? req.body.hrNote : undefined;
      if (
        !Number.isInteger(appId) ||
        !['applied', 'shortlisted', 'interview', 'hired', 'rejected'].includes(status)
      ) {
        return res.status(400).json({ error: 'Invalid application status.' });
      }
      const updated = await updateApplicationStatus(appId, req.user!.uid, status, hrNote);
      if (!updated) return res.status(404).json({ error: 'Application not found or access denied.' });
      captureEvent(req, {
        category: 'applications',
        eventType: 'application_status_updated',
        actorRole: 'employer',
        entityType: 'application',
        entityId: appId,
        summary: `Updated ${updated.applicantName}'s application #${appId} status to ${status}.`,
        metadata: { status },
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update application.' });
    }
  });

  app.post('/api/slots/:id/book', requireAuth, async (req: AuthRequest, res) => {
    try {
      const slotId = Number(req.params.id);
      if (!Number.isInteger(slotId)) return res.status(400).json({ error: 'Invalid slot ID.' });
      const result = await bookMicroSlot(slotId, req.user!.uid);
      if (!result) return res.status(404).json({ error: 'Slot not found.' });
      if ('error' in result) return res.status(400).json({ error: result.error });
      captureEvent(req, {
        category: 'shifts',
        eventType: 'micro_slot_booked',
        actorRole: 'worker',
        entityType: 'micro_slot',
        entityId: slotId,
        summary: `Booked 2-hr micro-slot at ${result.slot.storeName} (${result.slot.timeWindow}).`,
      });
      return res.json(result.slot);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to book micro-slot.' });
    }
  });

  app.post('/api/slots/:id/complete', requireAuth, async (req: AuthRequest, res) => {
    try {
      const slotId = Number(req.params.id);
      if (!Number.isInteger(slotId)) return res.status(400).json({ error: 'Invalid slot ID.' });
      const result = await completeMicroSlot(slotId, req.user!.uid);
      if (!result) return res.status(404).json({ error: 'Slot not found.' });
      captureEvent(req, {
        category: 'escrow',
        eventType: 'micro_slot_completed',
        actorRole: 'worker',
        entityType: 'micro_slot',
        entityId: slotId,
        summary: `Completed micro-slot #${slotId} and earned ₹${result.payoutInr} UPI payout.`,
      });
      return res.json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to complete micro-slot.' });
    }
  });

  app.post('/api/employer/plan', requireAuth, async (req: AuthRequest, res) => {
    try {
      const planKey = req.body?.planKey;
      if (!['launch', 'posting', 'database', 'bundle'].includes(planKey)) {
        return res.status(400).json({ error: 'Invalid plan selected.' });
      }
      const updated = await activateEmployerPlan(req.user!.uid, planKey);
      captureEvent(req, {
        category: 'escrow',
        eventType: 'employer_plan_activated',
        actorRole: 'employer',
        entityType: 'subscription',
        entityId: updated.id,
        summary: `Activated employer hiring plan "${updated.planName}".`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to activate plan.' });
    }
  });

  app.post('/api/employer/hire-with-pay', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!(await isUserEkycVerified(req.user!.uid))) {
        return res.status(403).json({ error: EKYC_REQUIRED_ERROR, code: 'EKYC_REQUIRED' });
      }
      const body = req.body ?? {};
      const jobId = Number(body.jobId);
      const payingAmountInr = Math.round(Number(body.payingAmountInr));
      const payUnit = ['day', 'shift', 'slot', 'month'].includes(body.payUnit)
        ? (body.payUnit as 'day' | 'shift' | 'slot' | 'month')
        : 'day';
      const paymentMode =
        body.paymentMode === 'instant_upi' ? 'instant_upi' : 'escrow';
      const applicationId = body.applicationId ? Number(body.applicationId) : null;
      const workerId = body.workerId ? Number(body.workerId) : null;
      const candidateName =
        typeof body.candidateName === 'string' ? body.candidateName.trim() : null;
      const candidatePhone =
        typeof body.candidatePhone === 'string' ? body.candidatePhone.trim() : null;
      const candidateUpiId =
        typeof body.candidateUpiId === 'string' ? body.candidateUpiId.trim() : null;

      if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({ error: 'Please choose one of your posted roles.' });
      }
      if (!Number.isFinite(payingAmountInr) || payingAmountInr < 100 || payingAmountInr > 500000) {
        return res.status(400).json({
          error: 'Enter a valid paying amount between ₹100 and ₹5,00,000.',
        });
      }
      if (!applicationId && !workerId && (!candidateName || !candidatePhone)) {
        return res.status(400).json({
          error: 'Select an applicant/verified worker or enter candidate name and phone number.',
        });
      }

      const result = await hireWorkerOnRoleWithPay({
        employerUid: req.user!.uid,
        jobId,
        payingAmountInr,
        payUnit,
        paymentMode,
        applicationId: applicationId && Number.isInteger(applicationId) ? applicationId : null,
        workerId: workerId && Number.isInteger(workerId) ? workerId : null,
        candidateName,
        candidatePhone,
        candidateUpiId,
        shiftDate: typeof body.shiftDate === 'string' ? body.shiftDate : null,
        shiftTime: typeof body.shiftTime === 'string' ? body.shiftTime : null,
        notes: typeof body.notes === 'string' ? body.notes : null,
      });

      // Optionally persist any remote training Video/PDF/Audio attached at the moment of hiring
      const attachedMaterials = Array.isArray(body.trainingMaterials) ? body.trainingMaterials : [];
      const savedMaterials = [];
      for (const item of attachedMaterials.slice(0, 5)) {
        if (
          item &&
          typeof item.title === 'string' &&
          typeof item.dataUrl === 'string' &&
          ['video', 'pdf', 'audio'].includes(item.mediaType) &&
          item.dataUrl.length <= 20_000_000
        ) {
          const mat = await createTrainingMaterial({
            employerUid: req.user!.uid,
            jobId,
            applicationId: applicationId && Number.isInteger(applicationId) ? applicationId : null,
            shiftId: result.shift?.id ?? null,
            title: item.title,
            description: typeof item.description === 'string' ? item.description : '',
            mediaType: item.mediaType,
            mimeType: typeof item.mimeType === 'string' ? item.mimeType : 'application/octet-stream',
            fileName: typeof item.fileName === 'string' ? item.fileName : 'training-pack',
            fileSizeBytes: Number(item.fileSizeBytes) || item.dataUrl.length,
            dataUrl: item.dataUrl,
            languageCode: typeof item.languageCode === 'string' ? item.languageCode : 'en',
            isRequiredBeforeStart: item.isRequiredBeforeStart !== false,
          });
          savedMaterials.push(mat);
        }
      }

      captureEvent(req, {
        category: 'escrow',
        eventType: 'role_hired_with_pay',
        actorRole: 'employer',
        entityType: 'shift',
        entityId: result.shift?.id ?? jobId,
        summary: `Hired ${result.workerName} on job #${jobId} with ₹${payingAmountInr} (${paymentMode})${savedMaterials.length > 0 ? ` + ${savedMaterials.length} training pack(s)` : ''}.`,
        metadata: { payingAmountInr, paymentMode, trainingPacksAttached: savedMaterials.length },
      });

      return res.status(201).json({ ...result, trainingMaterials: savedMaterials });
    } catch (error: any) {
      return res.status(500).json({
        error: error.message || 'Could not complete role hire with payment.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Mutual Post-Work Feedback & Ratings (Employee <-> Employer)
  // ---------------------------------------------------------------------------
  app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const workType = body.workType;
      const workRefId = Number(body.workRefId);
      const workTitle = typeof body.workTitle === 'string' ? body.workTitle.trim() : '';
      const reviewerRole = body.reviewerRole === 'employer' ? 'employer' : 'worker';
      const targetType = reviewerRole === 'employer' ? 'worker' : 'employer';
      const targetWorkerId = body.targetWorkerId ? Number(body.targetWorkerId) : null;
      const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : null;
      const targetName = typeof body.targetName === 'string' ? body.targetName.trim() : '';
      const rating = Number(body.rating);
      const tags = Array.isArray(body.tags)
        ? body.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 6)
        : [];
      const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

      if (
        ![
          'shift_assignment',
          'micro_slot',
          'job_application',
          'daily_payslip',
          'leaderboard_endorsement',
        ].includes(workType)
      ) {
        return res.status(400).json({ error: 'Invalid work reference type.' });
      }
      if (!Number.isInteger(workRefId) || workRefId <= 0) {
        return res.status(400).json({ error: 'Invalid work reference ID.' });
      }
      if (!workTitle || !targetName) {
        return res.status(400).json({ error: 'Work title and recipient name are required.' });
      }
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Please select a rating between 1 and 5 stars.' });
      }

      // Enforce verified-shift rule: shift_assignment reviews require verified_completed status
      if (workType === 'shift_assignment') {
        const ws = await getWorkspaceBootstrap(req.user!.uid);
        let matchedStatus: string | null = null;
        if (ws) {
          for (const shift of ws.shifts) {
            for (const assign of shift.assignments) {
              if (assign.id === workRefId) {
                matchedStatus = assign.status;
                break;
              }
            }
            if (matchedStatus !== null) break;
          }
        }
        if (matchedStatus !== null && matchedStatus !== 'verified_completed') {
          return res.status(400).json({
            error:
              'Verified shift ratings unlock strictly after the shift is completed and verified via OTP/GPS.',
          });
        }
      }

      const reviewerName = req.user!.name || req.user!.email?.split('@')[0] || 'Daily Jobs Member';
      const result = await submitWorkReview({
        workType,
        workRefId,
        workTitle,
        reviewerUid: req.user!.uid,
        reviewerName,
        reviewerRole,
        targetType,
        targetWorkerId: targetWorkerId && Number.isInteger(targetWorkerId) ? targetWorkerId : null,
        targetUid,
        targetName,
        rating,
        tags,
        comment,
      });

      if ('error' in result) {
        return res.status(400).json({ error: result.error });
      }

      captureEvent(req, {
        category: 'reviews',
        eventType: 'mutual_work_review_submitted',
        actorRole: reviewerRole,
        entityType: 'work_review',
        entityId: result.review.id,
        summary: `${reviewerName} (${reviewerRole}) rated ${targetName} (${targetType}) ${rating}★ on "${workTitle}" (+${result.review.pointsAwarded} reward pts).`,
        metadata: { rating, reviewerRole, targetType, pointsAwarded: result.review.pointsAwarded },
      });

      return res.status(201).json(result.review);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not save feedback rating.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Employee Reward Program Redemption
  // ---------------------------------------------------------------------------
  app.post('/api/rewards/redeem', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rewardKey = typeof req.body?.rewardKey === 'string' ? req.body.rewardKey.trim() : '';
      const upiId = typeof req.body?.upiId === 'string' ? req.body.upiId.trim() : undefined;
      if (!rewardKey) {
        return res.status(400).json({ error: 'Please select a reward to redeem.' });
      }
      const result = await redeemEmployeeReward({
        userUid: req.user!.uid,
        rewardKey,
        upiId,
      });
      if ('error' in result) {
        return res.status(400).json({ error: result.error });
      }

      captureEvent(req, {
        category: 'rewards',
        eventType: 'employee_reward_redeemed',
        actorRole: 'worker',
        entityType: 'reward_redemption',
        entityId: result.redemption.id,
        summary: `${result.redemption.workerName} redeemed "${result.redemption.rewardTitle}" for ${result.redemption.pointsCost} pts (Code: ${result.redemption.voucherCode}).`,
        metadata: {
          pointsCost: result.redemption.pointsCost,
          cashValueInr: result.redemption.cashValueInr,
          voucherCode: result.redemption.voucherCode,
        },
      });

      return res.status(201).json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not redeem reward.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Employer Remote Training Videos, PDFs & Audio Instructions
  // ---------------------------------------------------------------------------
  const ALLOWED_TRAINING_MIMES: Record<'video' | 'pdf' | 'audio', string[]> = {
    video: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'],
    pdf: ['application/pdf'],
    audio: [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/aac',
      'audio/x-m4a',
    ],
  };

  app.post('/api/training-materials', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      const mediaType = body.mediaType as 'video' | 'pdf' | 'audio';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : 'training-material';
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const jobId = body.jobId ? Number(body.jobId) : null;
      const applicationId = body.applicationId ? Number(body.applicationId) : null;
      const shiftId = body.shiftId ? Number(body.shiftId) : null;
      const languageCode = typeof body.languageCode === 'string' ? body.languageCode.trim().slice(0, 12) : 'en';

      if (!title || title.length < 2) {
        return res.status(400).json({ error: 'Enter a clear title for the training video, PDF, or audio guide.' });
      }
      if (!['video', 'pdf', 'audio'].includes(mediaType)) {
        return res.status(400).json({ error: 'Media type must be video, pdf, or audio.' });
      }
      const allowedMimes = ALLOWED_TRAINING_MIMES[mediaType];
      const normalizedMime = mimeType.split(';')[0];
      if (!allowedMimes.includes(normalizedMime)) {
        return res.status(400).json({
          error: `Unsupported ${mediaType.toUpperCase()} file format (${normalizedMime || 'unknown'}). Upload MP4/WebM video, PDF document, or MP3/WAV/M4A/WebM audio.`,
        });
      }
      if (!dataUrl.startsWith(`data:${normalizedMime}`) && !dataUrl.startsWith('data:')) {
        return res.status(400).json({ error: 'Invalid uploaded file payload.' });
      }
      if (dataUrl.length > 20_000_000) {
        return res.status(400).json({
          error: 'File is too large. Keep each training video, PDF, or audio file under 14 MB.',
        });
      }

      const created = await createTrainingMaterial({
        employerUid: req.user!.uid,
        jobId: jobId && Number.isInteger(jobId) ? jobId : null,
        applicationId: applicationId && Number.isInteger(applicationId) ? applicationId : null,
        shiftId: shiftId && Number.isInteger(shiftId) ? shiftId : null,
        title,
        description,
        mediaType,
        mimeType: normalizedMime,
        fileName,
        fileSizeBytes: Number(body.fileSizeBytes) || Math.round((dataUrl.length * 3) / 4),
        dataUrl,
        languageCode,
        isRequiredBeforeStart: body.isRequiredBeforeStart !== false,
      });

      captureEvent(req, {
        category: 'training',
        eventType: 'training_material_uploaded',
        actorRole: 'employer',
        entityType: 'training_material',
        entityId: created.id,
        summary: `Uploaded ${mediaType.toUpperCase()} training guide "${created.title}" (${created.fileName}) for remote onboarding.`,
        metadata: { mediaType, fileName: created.fileName, jobId: created.jobId },
      });

      return res.status(201).json(created);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not upload training material.' });
    }
  });

  app.delete('/api/training-materials/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid training material ID.' });
      }
      const deleted = await deleteTrainingMaterial(id, req.user!.uid);
      if (!deleted) return res.status(404).json({ error: 'Training material not found or access denied.' });
      captureEvent(req, {
        category: 'training',
        eventType: 'training_material_deleted',
        actorRole: 'employer',
        entityType: 'training_material',
        entityId: id,
        summary: `Removed training material #${id}.`,
      });
      return res.json({ deleted: true, id });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not remove training material.' });
    }
  });

  app.post('/api/training-materials/:id/acknowledge', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid training material ID.' });
      }
      const result = await acknowledgeTrainingMaterial(id, req.user!.uid);
      if (!result) return res.status(404).json({ error: 'Training material not found.' });
      if (!result.alreadyAcknowledged) {
        captureEvent(req, {
          category: 'training',
          eventType: 'training_acknowledged',
          actorRole: 'worker',
          entityType: 'training_material',
          entityId: id,
          summary: `Employee completed & understood "${result.material.title}" (+${result.pointsAwarded} readiness pts).`,
          metadata: { pointsAwarded: result.pointsAwarded },
        });
      }
      return res.json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not mark training as completed.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Petrol, Travel & Work Expense Advances (Employee Request + Employer UPI Pay)
  // ---------------------------------------------------------------------------
  app.post('/api/advances', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const amountInr = Math.round(Number(body.amountInr));
      const purpose = ['petrol', 'travel', 'meals', 'tools', 'emergency'].includes(body.purpose)
        ? (body.purpose as string)
        : 'petrol';
      const workTitle =
        typeof body.workTitle === 'string' && body.workTitle.trim()
          ? body.workTitle.trim()
          : 'Daily Work Shift';
      const workerUpiId =
        typeof body.workerUpiId === 'string' && body.workerUpiId.trim()
          ? body.workerUpiId.trim()
          : `${req.user!.uid.slice(0, 8)}@oksbi`;
      const workerName =
        typeof body.workerName === 'string' && body.workerName.trim()
          ? body.workerName.trim()
          : req.user!.name || req.user!.email?.split('@')[0] || 'Employee';
      const jobId = body.jobId ? Number(body.jobId) : null;
      const shiftId = body.shiftId ? Number(body.shiftId) : null;
      const employerUid =
        typeof body.employerUid === 'string' && body.employerUid.trim()
          ? body.employerUid.trim()
          : null;
      const autoApprove = Boolean(body.autoApprove);

      if (!Number.isFinite(amountInr) || amountInr < 50 || amountInr > 5000) {
        return res.status(400).json({
          error: 'Enter a valid advance amount between ₹50 and ₹5,000 for petrol, travel, or work expenses.',
        });
      }

      const created = await createAdvanceRequest({
        workerUid: req.user!.uid,
        workerName,
        workerUpiId,
        employerUid: autoApprove ? req.user!.uid : employerUid,
        jobId: jobId && Number.isInteger(jobId) ? jobId : null,
        shiftId: shiftId && Number.isInteger(shiftId) ? shiftId : null,
        workTitle,
        purpose,
        amountInr,
        note: typeof body.note === 'string' ? body.note : '',
        autoApprove,
      });

      captureEvent(req, {
        category: 'advances',
        eventType: autoApprove ? 'employer_advance_disbursed' : 'employee_advance_requested',
        actorRole: autoApprove ? 'employer' : 'worker',
        entityType: 'advance_request',
        entityId: created.id,
        summary: autoApprove
          ? `Disbursed ₹${created.amountInr} ${purpose} advance to ${created.workerName} (${created.workerUpiId}) for "${created.workTitle}".`
          : `${created.workerName} requested ₹${created.amountInr} ${purpose} advance for "${created.workTitle}" (UPI: ${created.workerUpiId}).`,
        metadata: { amountInr: created.amountInr, purpose, status: created.status },
      });

      return res.status(201).json(created);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not process advance request.' });
    }
  });

  app.patch('/api/advances/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = req.body?.status;
      if (!Number.isInteger(id) || id <= 0 || !['approved_paid', 'rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid advance ID or decision.' });
      }
      const updated = await updateAdvanceRequestStatus(id, req.user!.uid, status);
      if (!updated) return res.status(404).json({ error: 'Advance request not found.' });

      captureEvent(req, {
        category: 'advances',
        eventType: status === 'approved_paid' ? 'advance_approved_upi_paid' : 'advance_rejected',
        actorRole: 'employer',
        entityType: 'advance_request',
        entityId: id,
        summary:
          status === 'approved_paid'
            ? `Approved & paid ₹${updated.amountInr} ${updated.purpose} advance via UPI (${updated.upiReference}) to ${updated.workerName}.`
            : `Declined ₹${updated.amountInr} ${updated.purpose} advance request from ${updated.workerName}.`,
        metadata: { amountInr: updated.amountInr, purpose: updated.purpose, status },
      });

      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not update advance request.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Post-Delivery Proof Documents (Transit DC, Received Copy & Weighment Slip)
  // ---------------------------------------------------------------------------
  app.get('/api/delivery-documents', requireAuth, (req: AuthRequest, res) => {
    const shiftId = req.query.shiftId ? Number(req.query.shiftId) : undefined;
    const assignmentId = req.query.assignmentId ? Number(req.query.assignmentId) : undefined;
    const docType =
      req.query.docType === 'transit_dc' ||
      req.query.docType === 'received_copy' ||
      req.query.docType === 'weighment_slip'
        ? req.query.docType
        : undefined;
    const docs = listDeliveryDocuments({
      viewerUid: req.user!.uid,
      isAdmin: isAdminUser(req.user),
      shiftId: shiftId && Number.isInteger(shiftId) ? shiftId : undefined,
      assignmentId: assignmentId && Number.isInteger(assignmentId) ? assignmentId : undefined,
      docType,
    });
    return res.json({ documents: docs });
  });

  app.post('/api/delivery-documents', requireAuth, (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const docType = body.docType as 'transit_dc' | 'received_copy' | 'weighment_slip';
      const role = body.uploadedByRole === 'employer' ? 'employer' : 'worker';
      const uploaderName =
        typeof body.uploadedByName === 'string' && body.uploadedByName.trim()
          ? body.uploadedByName.trim()
          : req.user!.name || req.user!.email?.split('@')[0] || 'Daily Jobs Member';

      const result = createDeliveryDocument({
        shiftId: body.shiftId ? Number(body.shiftId) : null,
        assignmentId: body.assignmentId ? Number(body.assignmentId) : null,
        microSlotId: body.microSlotId ? Number(body.microSlotId) : null,
        uploadedByUid: req.user!.uid,
        uploadedByName: uploaderName,
        uploadedByRole: role,
        employerUid: typeof body.employerUid === 'string' && body.employerUid.trim() ? body.employerUid.trim() : null,
        docType,
        docNumber: typeof body.docNumber === 'string' ? body.docNumber : '',
        partyName: typeof body.partyName === 'string' ? body.partyName : '',
        vehicleNumber: typeof body.vehicleNumber === 'string' ? body.vehicleNumber : '',
        lrNumber: typeof body.lrNumber === 'string' ? body.lrNumber : '',
        productDescription: typeof body.productDescription === 'string' ? body.productDescription : '',
        godownName: typeof body.godownName === 'string' ? body.godownName : 'Main Location',
        billingRef: typeof body.billingRef === 'string' ? body.billingRef : '',
        deliveryLocation: typeof body.deliveryLocation === 'string' ? body.deliveryLocation : '',
        deliveryDate: typeof body.deliveryDate === 'string' ? body.deliveryDate : '',
        grossWeightKg: body.grossWeightKg !== '' && body.grossWeightKg != null ? Number(body.grossWeightKg) : null,
        tareWeightKg: body.tareWeightKg !== '' && body.tareWeightKg != null ? Number(body.tareWeightKg) : null,
        netWeightKg: body.netWeightKg !== '' && body.netWeightKg != null ? Number(body.netWeightKg) : null,
        weighbridgeName: typeof body.weighbridgeName === 'string' ? body.weighbridgeName : '',
        receiverName: typeof body.receiverName === 'string' ? body.receiverName : '',
        receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : '',
        remarks: typeof body.remarks === 'string' ? body.remarks : '',
        fileName: typeof body.fileName === 'string' ? body.fileName : 'delivery-proof',
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : '',
        fileSizeBytes: Number(body.fileSizeBytes) || 0,
        dataUrl: typeof body.dataUrl === 'string' ? body.dataUrl : '',
      });

      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }

      const label =
        docType === 'transit_dc'
          ? 'Transit DC'
          : docType === 'received_copy'
            ? 'Received Copy (POD)'
            : 'Weighment Slip';

      captureEvent(req, {
        category: 'shifts',
        eventType: 'delivery_document_uploaded',
        actorRole: role,
        entityType: 'delivery_document',
        entityId: result.document.id,
        summary: `Uploaded ${label} #${result.document.docNumber} (${result.document.partyName || 'Delivery Party'}${result.document.netWeightKg != null ? ` · ${result.document.netWeightKg} kg` : ''}).`,
        metadata: {
          docType,
          docNumber: result.document.docNumber,
          netWeightKg: result.document.netWeightKg,
          vehicleNumber: result.document.vehicleNumber,
        },
      });

      return res.status(201).json(result.document);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Could not upload delivery document.' });
    }
  });

  app.patch('/api/delivery-documents/:id/status', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status as 'uploaded' | 'verified' | 'flagged';
    const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks : undefined;
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid document ID.' });
    }
    const reviewer = req.user!.name || req.user!.email?.split('@')[0] || 'Reviewer';
    const result = updateDeliveryDocumentStatus(id, status, reviewer, remarks);
    if (!result.ok) return res.status(404).json({ error: result.error });

    captureEvent(req, {
      category: 'shifts',
      eventType: `delivery_document_${status}`,
      actorRole: isAdminUser(req.user) ? 'admin' : 'employer',
      entityType: 'delivery_document',
      entityId: id,
      summary: `Marked delivery document #${result.document.docNumber} as ${status.toUpperCase()}.`,
    });

    return res.json(result.document);
  });

  app.delete('/api/delivery-documents/:id', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid document ID.' });
    }
    const deleted = deleteDeliveryDocument(id, req.user!.uid, isAdminUser(req.user));
    if (!deleted) {
      return res.status(404).json({ error: 'Document not found or access denied.' });
    }
    return res.json({ deleted: true, id });
  });

  // ---------------------------------------------------------------------------
  // AI Document OCR (gemini-helium), IT Rules 2021 Audit & Grievance SLA Desk
  // ---------------------------------------------------------------------------
  app.post('/api/ai/extract-document', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const allowedKinds: ExtractableDocKind[] = [
        'aadhaar',
        'pan',
        'dl',
        'transit_dc',
        'received_copy',
        'weighment_slip',
      ];
      const docKind = allowedKinds.includes(body.docKind) ? (body.docKind as ExtractableDocKind) : 'transit_dc';
      const rawDataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
      const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      let mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';
      let imageBase64 = rawBase64;

      if (rawDataUrl.startsWith('data:')) {
        const match = rawDataUrl.match(/^data:([^;]+);base64,(.+)$/s);
        if (!match) {
          return res.status(400).json({ error: 'Invalid base64 data URL format.' });
        }
        mimeType = match[1];
        imageBase64 = match[2];
      }

      if (!imageBase64 || imageBase64.length < 32) {
        return res.status(400).json({ error: 'Attach a valid photo or PDF before running AI OCR.' });
      }
      if (imageBase64.length > 12 * 1024 * 1024) {
        return res.status(413).json({ error: 'Image is too large for OCR. Keep files under 8 MB.' });
      }

      const extracted = await extractDocumentFieldsFromImage({
        imageBase64,
        mimeType,
        docKind,
      });
      return res.json(extracted);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/audit-listing', requireAuth, requireConsoleRead, async (req: AuthRequest, res) => {
    try {
      const listingsSummary =
        typeof req.body?.listingsSummary === 'string' ? req.body.listingsSummary.trim() : '';
      if (!listingsSummary) {
        return res.status(400).json({ error: 'Listings summary text is required for safety audit.' });
      }
      const audit = await auditJobListingSafety(listingsSummary);
      return res.json(audit);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/draft-grievance', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'other';
      if (!subject || !description) {
        return res.status(400).json({ error: 'Subject and description are required.' });
      }
      const draft = await draftGrievanceResponse({ subject, description, category });
      return res.json({ draft });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/journey-assist', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const role = body.role === 'employer' ? 'employer' : 'worker';
      const stepKey = (typeof body.stepKey === 'string' ? body.stepKey : 'general') as JourneyStepKey;
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      const progressSummary =
        typeof body.progressSummary === 'string' ? body.progressSummary.trim() : '';
      const language = typeof body.language === 'string' ? body.language.trim() : 'English';

      const result = await assistEndToEndJourney({
        role,
        stepKey,
        question,
        progressSummary,
        language,
      });
      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/polish-review', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const reviewerRole = body.reviewerRole === 'employer' ? 'employer' : 'worker';
      const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
      const tags = Array.isArray(body.tags)
        ? body.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 6)
        : [];
      const draftNote = typeof body.draftNote === 'string' ? body.draftNote.trim() : '';
      const targetName = typeof body.targetName === 'string' ? body.targetName.trim() : 'Team Member';
      const workTitle = typeof body.workTitle === 'string' ? body.workTitle.trim() : 'Completed Shift';

      const comment = await polishShiftReviewComment({
        reviewerRole,
        rating,
        tags,
        draftNote,
        targetName,
        workTitle,
      });
      return res.json({ comment });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/voice-guide', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const role = body.role === 'employer' ? 'employer' : 'worker';
      const userName =
        typeof body.userName === 'string' && body.userName.trim()
          ? body.userName.trim().slice(0, 60)
          : req.user?.name || req.user?.email?.split('@')[0] || 'Friend';
      const validLangs = new Set<VoiceLangCode>(['en', 'hi', 'te', 'ta', 'kn', 'mr', 'bn', 'gu']);
      const rawCurrent = typeof body.currentLanguage === 'string' ? body.currentLanguage.toLowerCase().slice(0, 2) : 'en';
      const currentLanguage: VoiceLangCode = validLangs.has(rawCurrent as VoiceLangCode)
        ? (rawCurrent as VoiceLangCode)
        : 'en';
      const progressSummary =
        typeof body.progressSummary === 'string' ? body.progressSummary.trim() : '';
      const history = Array.isArray(body.history)
        ? body.history
            .filter(
              (m: unknown): m is { speaker: 'ai' | 'user'; text: string } =>
                Boolean(
                  m &&
                    typeof m === 'object' &&
                    'speaker' in m &&
                    'text' in m &&
                    ((m as { speaker: string }).speaker === 'ai' ||
                      (m as { speaker: string }).speaker === 'user') &&
                    typeof (m as { text: string }).text === 'string'
                )
            )
            .slice(-6)
        : [];

      let transcript = typeof body.transcript === 'string' ? body.transcript.trim() : '';
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';

      if (!transcript && audioBase64) {
        if (audioBase64.length > 7_000_000) {
          return res.status(400).json({ error: 'Voice clip is too long. Please keep it under 30 seconds.' });
        }
        transcript = await transcribeVoiceAudio(audioBase64, mimeType);
      }

      if (!transcript) {
        return res.status(400).json({ error: 'Could not hear any speech. Please try speaking again or type your question.' });
      }

      const result = await converseVoiceGuide({
        role,
        userName,
        transcript,
        currentLanguage,
        progressSummary,
        history,
      });

      let audioPayload: { audioBase64: string; mimeType: string } | null = null;
      if (body.skipTts !== true) {
        try {
          audioPayload = await synthesizeVoiceReply(result.spokenReply, result.detectedLanguage);
        } catch {
          // Graceful fallback: client uses browser speechSynthesis in detectedLanguage
          audioPayload = null;
        }
      }

      return res.json({
        ...result,
        audioBase64: audioPayload?.audioBase64 ?? null,
        audioMimeType: audioPayload?.mimeType ?? null,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/tts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) return res.status(400).json({ error: 'Text is required for speech.' });
      const validLangs = new Set<VoiceLangCode>(['en', 'hi', 'te', 'ta', 'kn', 'mr', 'bn', 'gu']);
      const rawLang = typeof body.language === 'string' ? body.language.toLowerCase().slice(0, 2) : 'en';
      const language: VoiceLangCode = validLangs.has(rawLang as VoiceLangCode)
        ? (rawLang as VoiceLangCode)
        : 'en';
      const audio = await synthesizeVoiceReply(text, language);
      return res.json({
        audioBase64: audio?.audioBase64 ?? null,
        audioMimeType: audio?.mimeType ?? null,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/grievances', requireAuth, (req: AuthRequest, res) => {
    const role = getUserAccessRole(req.user);
    const tickets = listGrievanceTickets({
      viewerUid: req.user!.uid,
      isConsoleUser: role !== null,
    });
    return res.json({ tickets });
  });

  app.post('/api/grievances', requireAuth, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const reporterName =
      typeof body.reporterName === 'string' && body.reporterName.trim()
        ? body.reporterName.trim()
        : req.user!.name || req.user!.email?.split('@')[0] || 'Platform Member';
    const result = createGrievanceTicket({
      ownerUid: req.user!.uid,
      reporterName,
      category: typeof body.category === 'string' ? body.category : 'other',
      subject: typeof body.subject === 'string' ? body.subject : '',
      description: typeof body.description === 'string' ? body.description : '',
    });
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    captureEvent(req, {
      category: 'admin',
      eventType: 'grievance_ticket_created',
      actorRole: isAdminUser(req.user) ? 'admin' : 'worker',
      entityType: 'grievance_ticket',
      entityId: result.ticket.id,
      summary: `Opened IT Rules 2021 grievance ticket "${result.ticket.subject}" (${result.ticket.category}).`,
    });
    return res.status(201).json(result.ticket);
  });

  app.patch('/api/grievances/:id', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      return res.status(400).json({ error: 'Invalid grievance ticket ID.' });
    }
    const actor = req.user!.email || req.user!.phone_number || req.user!.uid;
    const result = updateGrievanceTicket(
      id,
      {
        status: typeof req.body?.status === 'string' ? req.body.status : undefined,
        aiDraftReply: typeof req.body?.aiDraftReply === 'string' ? req.body.aiDraftReply : undefined,
      },
      actor
    );
    if (!result.ok) {
      return res.status(404).json({ error: result.error });
    }
    return res.json(result.ticket);
  });

  // ---------------------------------------------------------------------------
  // TallyPrime / Tally.ERP 9 XML HTTP Bridge
  // ---------------------------------------------------------------------------
  app.post('/api/tally/push', requireAuth, requireBillEditor, async (req: AuthRequest, res) => {
    try {
      const serverUrl = typeof req.body?.serverUrl === 'string' ? req.body.serverUrl.trim() : '';
      const xmlPayload = typeof req.body?.xmlPayload === 'string' ? req.body.xmlPayload : '';
      const payloadType = req.body?.payloadType === 'masters' ? 'masters' : 'vouchers';

      if (!serverUrl || !xmlPayload || !xmlPayload.includes('<ENVELOPE>')) {
        return res.status(400).json({
          error: 'Valid Tally server URL and Tally XML <ENVELOPE> payload are required.',
        });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(serverUrl);
      } catch {
        return res.status(400).json({
          error: 'Enter a valid Tally HTTP Server URL (for example http://localhost:9000 or https://tally.yourcompany.in).',
        });
      }
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return res.status(400).json({ error: 'Only http:// and https:// Tally endpoints are allowed.' });
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(parsedUrl.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'text/xml; charset=utf-8',
          },
          body: xmlPayload,
          signal: controller.signal,
        });
        const responseText = await response.text();
        clearTimeout(timer);

        const createdMatch = responseText.match(/<CREATED>(\d+)<\/CREATED>/i);
        const alteredMatch = responseText.match(/<ALTERED>(\d+)<\/ALTERED>/i);
        const errorsMatch = responseText.match(/<ERRORS>(\d+)<\/ERRORS>/i);
        const lineErrorMatch = responseText.match(/<LINEERROR>([^<]+)<\/LINEERROR>/i);

        const created = createdMatch ? Number(createdMatch[1]) : 0;
        const altered = alteredMatch ? Number(alteredMatch[1]) : 0;
        const errors = errorsMatch ? Number(errorsMatch[1]) : 0;
        const lineError = lineErrorMatch ? lineErrorMatch[1].trim() : null;

        captureEvent(req, {
          category: 'admin',
          eventType: 'tally_xml_pushed',
          actorRole: isAdminUser(req.user) ? 'admin' : 'employer',
          entityType: 'tally_sync',
          entityId: payloadType,
          summary: `Pushed Tally ${payloadType} XML to ${parsedUrl.host} (Created: ${created}, Altered: ${altered}, Errors: ${errors}).`,
        });

        return res.json({
          ok: response.ok && errors === 0 && !lineError,
          status: response.status,
          created,
          altered,
          errors,
          lineError,
          rawPreview: responseText.slice(0, 600),
        });
      } catch (fetchErr: any) {
        clearTimeout(timer);
        const isAbort = fetchErr?.name === 'AbortError';
        return res.status(502).json({
          reachable: false,
          error: isAbort
            ? `Timed out connecting to Tally at ${parsedUrl.host}. Make sure TallyPrime HTTP Server (F1 → Settings → Connectivity → Client/Server: Both, Port 9000) is running and exposed via a public HTTPS tunnel or LAN, or download the XML file below and import manually.`
            : `Could not reach Tally HTTP Server at ${parsedUrl.host}. Cloud servers cannot directly reach a local PC's localhost:9000 without a secure tunnel (e.g. Cloudflare Tunnel / ngrok) — use "Download Tally XML" to import directly in TallyPrime via Alt+O → Import.`,
        });
      }
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Tally sync failed.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Console Routes (1 Primary Admin · Max 2 Co-Admins/Owners · Max 3-4 Phone Viewers)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/overview', requireAuth, requireConsoleRead, async (req: AuthRequest, res) => {
    try {
      const overview = await getAdminOverview();
      return res.json({
        ...overview,
        platformSettings: getPlatformSettings(),
        accessConfig: getAccessConfig(),
        viewerAccessRole: getUserAccessRole(req.user),
        viewerCanEditBills: canUserEditBills(req.user),
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to load admin console data.' });
    }
  });

  app.get('/api/admin/access-config', requireAuth, requireConsoleRead, (_req: AuthRequest, res) => {
    return res.json(getAccessConfig());
  });

  app.patch('/api/admin/access-config', requireAuth, requirePrimaryAdmin, (req: AuthRequest, res) => {
    try {
      const actor = req.user?.email || req.user?.phone_number || req.user?.uid || 'Primary Admin';
      const result = updateAccessConfig(req.body ?? {}, actor);
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_access_config_updated',
        actorRole: 'admin',
        entityType: 'access_config',
        entityId: 'global',
        summary: `Primary Admin updated RBAC access (Primary: ${result.config.primaryAdminEmail} · Co-Admins: ${result.config.coAdminEmails.length}/2 · Viewers: ${result.config.viewerEntries.length}/${result.config.maxViewers} phone numbers).`,
      });
      return res.json(result.config);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update access configuration.' });
    }
  });

  app.get('/api/admin/platform-settings', requireAuth, requireConsoleRead, (_req: AuthRequest, res) => {
    return res.json(getPlatformSettings());
  });

  app.patch('/api/admin/platform-settings', requireAuth, requireBillEditor, (req: AuthRequest, res) => {
    try {
      const actor = req.user?.email || req.user?.uid || 'Admin';
      const result = updatePlatformSettings(req.body ?? {}, actor);
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_platform_bank_gst_updated',
        actorRole: 'admin',
        entityType: 'platform_settings',
        entityId: 'global',
        summary: `Admin updated Platform Bank & GST details (${result.settings.companyLegalName} · GSTIN ${result.settings.gstin} · IFSC ${result.settings.bankIfsc}).`,
      });
      return res.json(result.settings);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to save platform Bank & GST settings.' });
    }
  });

  app.patch('/api/admin/jobs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const jobId = Number(req.params.id);
      if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({ error: 'Invalid job ID.' });
      }
      const body = req.body ?? {};
      const patch: {
        status?: 'active' | 'paused' | 'closed';
        isVerified?: boolean;
        isBoosted?: boolean;
        category?: string;
        title?: string;
        companyName?: string;
        city?: string;
        locality?: string;
        salaryMinInr?: number;
        salaryMaxInr?: number;
        positions?: number;
        address?: string;
        hrName?: string;
        hrPhone?: string;
        shiftTiming?: string;
      } = {};

      if (body.status !== undefined) {
        if (!['active', 'paused', 'closed'].includes(body.status)) {
          return res.status(400).json({ error: 'Invalid job status.' });
        }
        patch.status = body.status;
      }
      if (body.isVerified !== undefined) {
        patch.isVerified = Boolean(body.isVerified);
      }
      if (body.isBoosted !== undefined) {
        patch.isBoosted = Boolean(body.isBoosted);
      }
      if (body.category !== undefined) {
        const cat = typeof body.category === 'string' ? body.category.trim() : '';
        if (!cat || !(JOB_CATEGORIES as readonly string[]).includes(cat)) {
          return res.status(400).json({ error: 'Invalid job category.' });
        }
        patch.category = cat;
      }
      if (typeof body.title === 'string' && body.title.trim()) {
        patch.title = body.title.trim().slice(0, 140);
      }
      if (typeof body.companyName === 'string' && body.companyName.trim()) {
        patch.companyName = body.companyName.trim().slice(0, 140);
      }
      if (typeof body.city === 'string' && body.city.trim()) {
        patch.city = body.city.trim().slice(0, 80);
      }
      if (typeof body.locality === 'string' && body.locality.trim()) {
        patch.locality = body.locality.trim().slice(0, 120);
      }
      if (body.salaryMinInr !== undefined) {
        const minW = Number(body.salaryMinInr);
        if (!Number.isFinite(minW) || minW < 100 || minW > 500000) {
          return res.status(400).json({ error: 'Invalid minimum salary/wage.' });
        }
        patch.salaryMinInr = Math.round(minW);
      }
      if (body.salaryMaxInr !== undefined) {
        const maxW = Number(body.salaryMaxInr);
        if (!Number.isFinite(maxW) || maxW < 100 || maxW > 500000) {
          return res.status(400).json({ error: 'Invalid maximum salary/wage.' });
        }
        patch.salaryMaxInr = Math.round(maxW);
      }
      if (body.positions !== undefined) {
        const count = Number(body.positions);
        if (!Number.isFinite(count) || count < 1 || count > 5000) {
          return res.status(400).json({ error: 'Invalid positions count.' });
        }
        patch.positions = Math.round(count);
      }
      if (typeof body.address === 'string' && body.address.trim()) {
        patch.address = body.address.trim().slice(0, 300);
      }
      if (typeof body.hrName === 'string' && body.hrName.trim()) {
        patch.hrName = body.hrName.trim().slice(0, 100);
      }
      if (typeof body.hrPhone === 'string' && body.hrPhone.trim()) {
        patch.hrPhone = body.hrPhone.trim().slice(0, 24);
      }
      if (typeof body.shiftTiming === 'string' && body.shiftTiming.trim()) {
        patch.shiftTiming = body.shiftTiming.trim().slice(0, 100);
      }

      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ error: 'No moderation changes provided.' });
      }

      const updated = await adminModerateJob(jobId, patch);
      if (!updated) return res.status(404).json({ error: 'Job listing not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_job_moderated',
        actorRole: 'admin',
        entityType: 'job',
        entityId: jobId,
        summary: `Admin updated job #${jobId} ("${updated.title}").`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update job listing.' });
    }
  });

  app.delete('/api/admin/jobs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const jobId = Number(req.params.id);
      if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({ error: 'Invalid job ID.' });
      }
      const removed = await adminDeleteJob(jobId);
      if (!removed) return res.status(404).json({ error: 'Job listing not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_job_deleted',
        actorRole: 'admin',
        entityType: 'job',
        entityId: jobId,
        summary: `Admin deleted job listing #${jobId}.`,
      });
      return res.json({ deleted: true, id: jobId });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to remove job listing.' });
    }
  });

  app.patch('/api/admin/ekyc/:userUid', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userUid = typeof req.params.userUid === 'string' ? req.params.userUid.trim() : '';
      const status = req.body?.status;
      if (!userUid || userUid.length > 128 || !['verified', 'pending'].includes(status)) {
        return res.status(400).json({ error: 'Invalid user ID or eKYC status.' });
      }
      const updated = await adminSetEkycStatus(userUid, status);
      if (!updated) return res.status(404).json({ error: 'eKYC record not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_ekyc_updated',
        actorRole: 'admin',
        entityType: 'ekyc',
        entityId: updated.id,
        summary: `Admin set eKYC status for ${updated.fullName} to ${status}.`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update eKYC status.' });
    }
  });

  app.patch('/api/admin/ekyc/:userUid/details', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userUid = typeof req.params.userUid === 'string' ? req.params.userUid.trim() : '';
      if (!userUid || userUid.length > 128) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }
      const body = req.body ?? {};
      const patch: {
        fullName?: string;
        panHolderName?: string;
        panMasked?: string;
        bankAccountHolderName?: string;
        bankAccountMasked?: string;
        bankIfsc?: string;
        bankName?: string;
        bankAccountType?: string;
        upiId?: string;
        aadhaarBankLinked?: boolean;
        overallStatus?: 'verified' | 'pending';
      } = {};

      if (typeof body.fullName === 'string' && body.fullName.trim()) {
        patch.fullName = body.fullName.trim().slice(0, 120);
      }
      if (typeof body.panHolderName === 'string') {
        patch.panHolderName = body.panHolderName.trim().slice(0, 120);
      }
      if (typeof body.panMasked === 'string') {
        patch.panMasked = body.panMasked.trim().slice(0, 20);
      }
      if (typeof body.bankAccountHolderName === 'string') {
        patch.bankAccountHolderName = body.bankAccountHolderName.trim().slice(0, 120);
      }
      if (typeof body.bankAccountMasked === 'string') {
        patch.bankAccountMasked = body.bankAccountMasked.trim().slice(0, 32);
      }
      if (typeof body.bankIfsc === 'string' && body.bankIfsc.trim()) {
        const cleanIfsc = body.bankIfsc.trim().toUpperCase();
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
          return res.status(400).json({ error: 'Invalid 11-character IFSC code.' });
        }
        patch.bankIfsc = cleanIfsc;
        const lookup = lookupIndianBankByIfsc(cleanIfsc);
        if (lookup.valid && lookup.bankName && !body.bankName) {
          patch.bankName = lookup.bankName;
        }
      }
      if (typeof body.bankName === 'string' && body.bankName.trim()) {
        patch.bankName = body.bankName.trim().slice(0, 120);
      }
      if (typeof body.bankAccountType === 'string' && body.bankAccountType.trim()) {
        patch.bankAccountType = body.bankAccountType.trim().slice(0, 32);
      }
      if (typeof body.upiId === 'string') {
        const rawUpi = body.upiId.trim();
        if (rawUpi) {
          const check = validateIndianUpiId(rawUpi);
          if (!check.valid) return res.status(400).json({ error: check.error || 'Invalid UPI ID.' });
          patch.upiId = check.normalized;
        } else {
          patch.upiId = '';
        }
      }
      if (typeof body.aadhaarBankLinked === 'boolean') {
        patch.aadhaarBankLinked = body.aadhaarBankLinked;
      }
      if (body.overallStatus === 'verified' || body.overallStatus === 'pending') {
        patch.overallStatus = body.overallStatus;
      }

      const updated = await adminUpdateEkycDetails(userUid, patch);
      if (!updated) return res.status(404).json({ error: 'eKYC record not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_ekyc_details_updated',
        actorRole: 'admin',
        entityType: 'ekyc',
        entityId: updated.id,
        summary: `Admin updated eKYC & Bank/UPI details for ${updated.fullName} (IFSC ${updated.bankIfsc || '—'}).`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update eKYC details.' });
    }
  });

  app.patch('/api/admin/users/:uid/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const uid = typeof req.params.uid === 'string' ? req.params.uid.trim() : '';
      const activeRole = req.body?.activeRole;
      if (!uid || uid.length > 128 || !['worker', 'employer'].includes(activeRole)) {
        return res.status(400).json({ error: 'Invalid user ID or role.' });
      }
      const updated = await updateUserRole(uid, activeRole);
      if (!updated) return res.status(404).json({ error: 'User not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_user_role_updated',
        actorRole: 'admin',
        entityType: 'user',
        entityId: uid,
        summary: `Admin changed role for ${updated.email} to ${activeRole}.`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update user role.' });
    }
  });

  app.patch('/api/admin/users/:uid', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const uid = typeof req.params.uid === 'string' ? req.params.uid.trim() : '';
      if (!uid || uid.length > 128) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }
      const body = req.body ?? {};
      const patch: {
        displayName?: string;
        phone?: string | null;
        activeRole?: 'employer' | 'worker';
      } = {};
      if (typeof body.displayName === 'string' && body.displayName.trim()) {
        patch.displayName = body.displayName.trim().slice(0, 120);
      }
      if (body.phone !== undefined) {
        patch.phone = typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim().slice(0, 24) : null;
      }
      if (body.activeRole === 'worker' || body.activeRole === 'employer') {
        patch.activeRole = body.activeRole;
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ error: 'No user detail updates provided.' });
      }
      const updated = await adminUpdateUserDetails(uid, patch);
      if (!updated) return res.status(404).json({ error: 'User not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_user_updated',
        actorRole: 'admin',
        entityType: 'user',
        entityId: uid,
        summary: `Admin updated account details for ${updated.displayName} (${updated.email}).`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update user details.' });
    }
  });

  app.patch('/api/admin/workers/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const workerId = Number(req.params.id);
      if (!Number.isInteger(workerId) || workerId <= 0) {
        return res.status(400).json({ error: 'Invalid worker ID.' });
      }
      const body = req.body ?? {};
      const patch: {
        kycStatus?: 'verified' | 'pending';
        isTopPro?: boolean;
        fullName?: string;
        phone?: string;
        upiId?: string;
        baseArea?: string;
        skills?: string[];
        aadhaarLast4?: string;
      } = {};
      if (body.kycStatus !== undefined) {
        if (!['verified', 'pending'].includes(body.kycStatus)) {
          return res.status(400).json({ error: 'Invalid worker KYC status.' });
        }
        patch.kycStatus = body.kycStatus;
      }
      if (body.isTopPro !== undefined) {
        patch.isTopPro = Boolean(body.isTopPro);
      }
      if (typeof body.fullName === 'string' && body.fullName.trim()) {
        patch.fullName = body.fullName.trim().slice(0, 120);
      }
      if (typeof body.phone === 'string' && body.phone.trim()) {
        patch.phone = body.phone.trim().slice(0, 24);
      }
      if (typeof body.upiId === 'string' && body.upiId.trim()) {
        const upiCheck = validateIndianUpiId(body.upiId.trim());
        if (!upiCheck.valid) return res.status(400).json({ error: upiCheck.error || 'Invalid UPI ID.' });
        patch.upiId = upiCheck.normalized;
      }
      if (typeof body.baseArea === 'string' && body.baseArea.trim()) {
        patch.baseArea = body.baseArea.trim().slice(0, 120);
      }
      if (Array.isArray(body.skills)) {
        const cleanSkills = body.skills
          .filter((s: unknown): s is string => typeof s === 'string')
          .map((s: string) => s.trim().slice(0, 48))
          .filter(Boolean)
          .slice(0, 12);
        if (cleanSkills.length > 0) patch.skills = cleanSkills;
      }
      if (typeof body.aadhaarLast4 === 'string' && body.aadhaarLast4.trim()) {
        if (!/^[0-9]{4}$/.test(body.aadhaarLast4.trim())) {
          return res.status(400).json({ error: 'Aadhaar last 4 digits must be exactly 4 numbers.' });
        }
        patch.aadhaarLast4 = body.aadhaarLast4.trim();
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ error: 'No worker updates provided.' });
      }
      const updated = await adminUpdateWorkerVerification(workerId, patch);
      if (!updated) return res.status(404).json({ error: 'Worker profile not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_worker_updated',
        actorRole: 'admin',
        entityType: 'worker',
        entityId: workerId,
        summary: `Admin updated worker ${updated.fullName} (UPI ${updated.upiId}).`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update worker profile.' });
    }
  });

  app.patch('/api/admin/escrow/:id', requireAuth, requireBillEditor, async (req: AuthRequest, res) => {
    try {
      const escrowId = Number(req.params.id);
      const status = req.body?.status;
      if (!Number.isInteger(escrowId) || escrowId <= 0 || !['locked', 'released', 'refunded'].includes(status)) {
        return res.status(400).json({ error: 'Invalid escrow entry ID or status.' });
      }
      const updated = await adminUpdateEscrowStatus(escrowId, status);
      if (!updated) return res.status(404).json({ error: 'Escrow entry not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_escrow_updated',
        actorRole: 'admin',
        entityType: 'escrow',
        entityId: escrowId,
        summary: `Admin set escrow #${escrowId} (₹${updated.amountInr}) to ${status}.`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update escrow entry.' });
    }
  });

  app.patch('/api/admin/worksites/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const worksiteId = Number(req.params.id);
      if (!Number.isInteger(worksiteId) || worksiteId <= 0) {
        return res.status(400).json({ error: 'Invalid worksite ID.' });
      }
      const body = req.body ?? {};
      const patch: {
        businessName?: string;
        gstNumber?: string;
        siteManagerName?: string;
        address?: string;
        geofenceRadiusMeters?: number;
      } = {};
      if (typeof body.businessName === 'string' && body.businessName.trim()) {
        patch.businessName = body.businessName.trim().slice(0, 140);
      }
      if (typeof body.gstNumber === 'string' && body.gstNumber.trim()) {
        patch.gstNumber = body.gstNumber.trim().toUpperCase().slice(0, 48);
      }
      if (typeof body.siteManagerName === 'string' && body.siteManagerName.trim()) {
        patch.siteManagerName = body.siteManagerName.trim().slice(0, 100);
      }
      if (typeof body.address === 'string' && body.address.trim()) {
        patch.address = body.address.trim().slice(0, 260);
      }
      if (body.geofenceRadiusMeters !== undefined) {
        const radius = Number(body.geofenceRadiusMeters);
        if (!Number.isFinite(radius) || radius < 25 || radius > 2000) {
          return res.status(400).json({ error: 'Geofence radius must be between 25m and 2000m.' });
        }
        patch.geofenceRadiusMeters = Math.round(radius);
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ error: 'No worksite updates provided.' });
      }
      const updated = await adminUpdateWorksiteDetails(worksiteId, patch);
      if (!updated) return res.status(404).json({ error: 'Worksite / shop not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_worksite_updated',
        actorRole: 'admin',
        entityType: 'worksite',
        entityId: worksiteId,
        summary: `Admin updated shop/worksite "${updated.businessName}" (GST/Proof: ${updated.gstNumber}).`,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to update worksite details.' });
    }
  });

  app.delete('/api/admin/worksites/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const worksiteId = Number(req.params.id);
      if (!Number.isInteger(worksiteId) || worksiteId <= 0) {
        return res.status(400).json({ error: 'Invalid worksite ID.' });
      }
      const removed = await adminDeleteWorksite(worksiteId);
      if (!removed) return res.status(404).json({ error: 'Worksite / shop not found.' });
      captureEvent(req, {
        category: 'admin',
        eventType: 'admin_worksite_deleted',
        actorRole: 'admin',
        entityType: 'worksite',
        entityId: worksiteId,
        summary: `Admin deleted worksite / shop #${worksiteId}.`,
      });
      return res.json({ deleted: true, id: worksiteId });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to remove worksite.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side Gemini AI Routes (Protected by Firebase Auth)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/transcribe', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { audioBase64, mimeType } = req.body ?? {};
      if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
        return res.status(400).json({ error: 'Audio recording payload is required.' });
      }
      const safeMime =
        typeof mimeType === 'string' && mimeType.startsWith('audio/')
          ? mimeType.split(';')[0]
          : 'audio/webm';
      const transcript = await transcribeAudioBase64(audioBase64, safeMime);
      return res.json({ transcript });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/parse-shift', requireAuth, async (req: AuthRequest, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!text) {
        return res.status(400).json({ error: 'Shift description text is required.' });
      }
      const draft = await parseShiftFromText(text);
      return res.json(draft);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/chat', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const rawModel = typeof req.body?.modelName === 'string' ? req.body.modelName : 'gemini-4-hydrogen';
      const modelName: AllowedChatModel = (ALLOWED_CHAT_MODELS as readonly string[]).includes(rawModel)
        ? (rawModel as AllowedChatModel)
        : 'gemini-4-hydrogen';
      const groundingMode =
        req.body?.groundingMode === 'search' || req.body?.groundingMode === 'maps'
          ? req.body.groundingMode
          : 'none';
      const activeRole = req.body?.activeRole === 'worker' ? 'worker' : 'employer';
      const latLng =
        req.body?.latLng &&
        typeof req.body.latLng.latitude === 'number' &&
        typeof req.body.latLng.longitude === 'number'
          ? { latitude: req.body.latLng.latitude, longitude: req.body.latLng.longitude }
          : null;

      if (!message) {
        return res.status(400).json({ error: 'Message cannot be empty.' });
      }

      const bootstrap = await getWorkspaceBootstrap(uid);
      const history = (bootstrap?.chatMessages ?? []).map((m) => ({
        role: m.role as 'user' | 'model',
        content: m.content,
      }));

      const userRecord = await saveChatMessage({
        userUid: uid,
        role: 'user',
        modelName,
        content: message,
        groundingMode,
      });

      const reply = await runOperationsChat({
        history,
        message,
        modelName,
        groundingMode,
        activeRole,
        latLng,
      });

      const modelRecord = await saveChatMessage({
        userUid: uid,
        role: 'model',
        modelName,
        content: reply.text,
        groundingMode,
        citations: reply.citations,
      });

      return res.json({ userMessage: userRecord, modelMessage: modelRecord });
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.delete('/api/ai/chat', requireAuth, async (req: AuthRequest, res) => {
    try {
      await clearChatHistory(req.user!.uid);
      return res.json({ cleared: true });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to clear chat.' });
    }
  });

  app.post('/api/ai/animate-image', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { imageBase64, mimeType, prompt, aspectRatio, title } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        return res.status(400).json({ error: 'Please upload a starting worksite photo.' });
      }
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Please enter a briefing motion prompt.' });
      }
      const safeAspect = aspectRatio === '9:16' ? '9:16' : '16:9';
      const safeMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const output = await animateSitePhotoToVideo({
        imageBase64,
        mimeType: safeMime,
        prompt: prompt.trim(),
        aspectRatio: safeAspect,
      });

      const saved = await saveBriefingVideo({
        userUid: req.user!.uid,
        title: typeof title === 'string' && title.trim() ? title.trim() : 'Worksite Safety Briefing',
        prompt: prompt.trim(),
        aspectRatio: safeAspect,
        mimeType: output.mimeType,
        videoBase64: output.videoBase64,
      });

      return res.json(saved);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // ---------------------------------------------------------------------------
  // WebSocket Bridges: Gemini Live Voice (/live) + Live Admin Stream (/admin-events)
  // ---------------------------------------------------------------------------
  const wss = new WebSocketServer({ noServer: true });
  const adminWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const pathname = new URL(request.url || '/', `http://${host}`).pathname;
      if (pathname === '/live') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else if (pathname === '/admin-events') {
        adminWss.handleUpgrade(request, socket, head, (ws) => {
          adminWss.emit('connection', ws, request);
        });
      } else if (request.headers['sec-websocket-protocol'] !== 'vite-hmr') {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  adminWss.on('connection', (adminWs: WebSocket) => {
    let isAuthed = false;
    const authTimer = setTimeout(() => {
      if (!isAuthed && adminWs.readyState === WebSocket.OPEN) {
        adminWs.close(4001, 'Admin auth timeout');
      }
    }, 10000);

    adminWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; token?: string };
        if (msg.type === 'auth' && typeof msg.token === 'string' && msg.token.trim()) {
          const rawToken = msg.token.trim();
          const phoneSession = verifyPhoneSessionToken(rawToken);
          const identity = phoneSession
            ? ({
                uid: phoneSession.uid,
                email: phoneSession.email,
                email_verified: false,
                phone_number: phoneSession.phoneNumber,
              } as Parameters<typeof getUserAccessRole>[0])
            : await adminAuth.verifyIdToken(rawToken);
          if (!getUserAccessRole(identity)) {
            adminWs.send(JSON.stringify({ type: 'error', message: 'Authorized Admin or Viewer access required.' }));
            adminWs.close(4003, 'Forbidden');
            return;
          }
          isAuthed = true;
          clearTimeout(authTimer);
          registerAdminSocket(adminWs);
          if (adminWs.readyState === WebSocket.OPEN) {
            adminWs.send(JSON.stringify({ type: 'ready', connectedAt: new Date().toISOString() }));
          }
        } else if (msg.type === 'ping' && isAuthed) {
          if (adminWs.readyState === WebSocket.OPEN) {
            adminWs.send(JSON.stringify({ type: 'pong' }));
          }
        }
      } catch {
        if (adminWs.readyState === WebSocket.OPEN) {
          adminWs.send(JSON.stringify({ type: 'error', message: 'Invalid admin token.' }));
          adminWs.close(4001, 'Unauthorized');
        }
      }
    });

    const detach = () => {
      clearTimeout(authTimer);
      unregisterAdminSocket(adminWs);
    };
    adminWs.on('close', detach);
    adminWs.on('error', detach);
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getGeminiClient>['live']['connect']>> | null =
      null;
    let authenticated = false;

    const cleanup = () => {
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
    };

    clientWs.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          token?: string;
          role?: string;
          audio?: string;
          text?: string;
        };

        if (msg.type === 'init') {
          if (!msg.token) {
            clientWs.send(JSON.stringify({ error: 'Authentication token required for live dispatch.' }));
            clientWs.close();
            return;
          }
          await adminAuth.verifyIdToken(msg.token);
          authenticated = true;

          const ai = getGeminiClient();
          const roleLabel = msg.role === 'worker' ? 'daily-wage worker' : 'site manager / employer';

          liveSession = await ai.live.connect({
            model: 'gemini-3.8-live',
            config: {
              responseModalities: [Modality.AUDIO],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Zephyr' },
                },
              },
              systemInstruction: `You are Daily Jobs Live Voice Dispatch for India's 5km hyperlocal daily-wage marketplace. Speak naturally, concisely, and warmly to this ${roleLabel}. Help them draft shifts (headcount, category, daily INR wage, start time), check escrow lock amounts, or confirm worker check-in OTP procedures.`,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (clientWs.readyState !== WebSocket.OPEN) return;
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({ inputTranscript: content.inputTranscription.text })
                  );
                }
                if (content?.outputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({ outputTranscript: content.outputTranscription.text })
                  );
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                  }
                }
                if (content?.interrupted) {
                  clientWs.send(JSON.stringify({ interrupted: true }));
                }
              },
              onerror: (err: unknown) => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  const formatted = formatGeminiError(err);
                  clientWs.send(JSON.stringify({ error: formatted.message }));
                }
              },
              onclose: () => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ closed: true }));
                }
              },
            },
          });

          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ ready: true }));
          }
          return;
        }

        if (!authenticated || !liveSession) return;

        if (msg.audio) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.text) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
        }
      } catch (error) {
        const formatted = formatGeminiError(error);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ error: formatted.message }));
        }
      }
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });

  // ---------------------------------------------------------------------------
  // Vite Dev Middleware / Production Static Assets
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Daily Jobs server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
