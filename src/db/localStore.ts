import fs from 'node:fs';
import path from 'node:path';
import type { GroundingCitation, OpeningLocationItem } from './schema.ts';
import {
  BEAUTICIAN_SPA_SPY_SEED_JOBS,
  buildSeedMicroSlots,
  INDIA_CITIES,
  PAN_INDIA_SEED_JOBS,
} from './panIndiaJobsSeed.ts';
import {
  computeMatchScore,
  estimateEtaMinutes,
  generateFourDigitOtp,
  haversineKm,
  haversineMeters,
  interpolateCoordinates,
} from '../lib/geo.ts';
import {
  calculateReviewPoints,
  computeLeaderboardScore,
  getRewardTier,
  REWARD_PROGRAM_CATALOG,
} from '../lib/rewardsCatalog.ts';

const SITE_IMG_CONSTRUCTION =
  '/src/assets/images/site_construction_bhiwandi_1795499799531.jpg';
const SITE_IMG_WAREHOUSE =
  '/src/assets/images/site_warehouse_andheri_1795499788381.jpg';
const WORKER_IMG_RAMESH =
  '/src/assets/images/worker_selfie_ramesh_1795499821700.jpg';
const WORKER_IMG_PRIYA =
  '/src/assets/images/worker_selfie_priya_1795499776965.jpg';
const WORKER_IMG_ARJUN =
  '/src/assets/images/worker_selfie_arjun_1795499787185.jpg';

const STORE_FILE_PATH = path.join('/tmp', 'dailyjobs-workspace-store.json');

interface StoredUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  activeRole: 'employer' | 'worker';
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

interface StoredWorksite {
  id: number;
  ownerUid: string;
  businessName: string;
  gstNumber: string;
  siteManagerName: string;
  address: string;
  lat: number;
  lng: number;
  geofenceRadiusMeters: number;
  photoUrl: string | null;
  createdAt: string;
}

interface StoredWorkerProfile {
  id: number;
  userUid: string | null;
  fullName: string;
  phone: string;
  kycStatus: string;
  aadhaarLast4: string;
  selfieUrl: string;
  skills: string[];
  baseLat: number;
  baseLng: number;
  baseArea: string;
  attendancePct: number;
  onTimePct: number;
  rating: number;
  completedShifts: number;
  streakCount: number;
  isTopPro: boolean;
  upiId: string;
  totalEarningsInr: number;
  rewardPoints?: number;
  lifetimePoints?: number;
  createdAt: string;
}

interface StoredShift {
  id: number;
  worksiteId: number;
  employerUid: string;
  title: string;
  category: string;
  headcountRequired: number;
  dailyWageInr: number;
  shiftDate: string;
  shiftTime: string;
  rawPrompt: string | null;
  radiusKm: number;
  slaDeadlineAt: string;
  status: string;
  createdAt: string;
}

interface StoredShiftAssignment {
  id: number;
  shiftId: number;
  workerId: number;
  distanceKm: number;
  etaMins: number;
  matchScore: number;
  status: string;
  otpCode: string;
  currentLat: number;
  currentLng: number;
  geofenceCheckedInAt: string | null;
  otpVerifiedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

interface StoredEscrowEntry {
  id: number;
  shiftId: number;
  assignmentId: number | null;
  employerUid: string;
  workerId: number | null;
  amountInr: number;
  platformFeeInr: number;
  status: string;
  upiReference: string | null;
  createdAt: string;
  releasedAt: string | null;
}

interface StoredChatMessage {
  id: number;
  userUid: string;
  role: string;
  modelName: string;
  content: string;
  groundingMode: string;
  citations: GroundingCitation[];
  createdAt: string;
}

interface StoredBriefingVideo {
  id: number;
  userUid: string;
  title: string;
  prompt: string;
  aspectRatio: string;
  status: string;
  mimeType: string;
  videoBase64: string | null;
  createdAt: string;
}

interface StoredJobListing {
  id: number;
  employerUid: string | null;
  title: string;
  companyName: string;
  category: string;
  jobType: string;
  salaryMinInr: number;
  salaryMaxInr: number;
  salaryPeriod: string;
  incentives: string | null;
  positions: number;
  gender: string;
  education: string;
  experience: string;
  shiftTiming: string;
  workingDays: string;
  workMode: string;
  resumeRequired: boolean;
  requiredLanguages: string[];
  benefits: string[];
  address: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  hrName: string;
  hrPhone: string;
  isBoosted: boolean;
  isVerified: boolean;
  viewsCount: number;
  openingLocations?: OpeningLocationItem[];
  advanceAvailable?: boolean;
  advanceMaxInr?: number;
  status: string;
  createdAt: string;
}

interface StoredJobApplication {
  id: number;
  jobId: number;
  applicantUid: string;
  applicantName: string;
  applicantPhone: string;
  applicantGender: string;
  applicantAge: number;
  preferredRole: string;
  applicantLocation: string;
  status: string;
  hrNote: string | null;
  appliedAt: string;
  updatedAt: string;
}

interface StoredMicroSlot {
  id: number;
  storeName: string;
  area: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  slotDate: string;
  timeWindow: string;
  payoutMinInr: number;
  payoutMaxInr: number;
  isOvertime: boolean;
  roleCategory: string;
  bookedByUid: string | null;
  status: string;
  createdAt: string;
}

interface StoredEmployerSubscription {
  id: number;
  employerUid: string;
  planName: string;
  postsRemaining: number;
  postsUsed: number;
  creditsRemaining: number;
  creditsUsed: number;
  validUntil: string;
  autoRenew: boolean;
  updatedAt: string;
}

export interface StoredEkycVerification {
  id: number;
  userUid: string;
  fullName: string;
  aadhaarMasked: string;
  aadhaarVerified: boolean;
  aadhaarVerifiedAt: string | null;
  panMasked: string;
  panHolderName: string;
  panVerified: boolean;
  panVerifiedAt: string | null;
  faceVerified: boolean;
  faceConfidenceScore: number;
  faceSelfieDataUrl: string | null;
  faceVerifiedAt: string | null;
  bankAccountHolderName: string;
  bankAccountMasked: string;
  bankIfsc: string;
  bankName: string;
  bankAccountType: string;
  bankVerified: boolean;
  bankNameMatchScore: number;
  upiId: string;
  upiPspLabel: string;
  upiVerified: boolean;
  aadhaarBankLinked: boolean;
  consentAccepted: boolean;
  overallStatus: 'pending' | 'verified';
  verifiedAt: string | null;
  updatedAt: string;
}

export interface StoredActivityLog {
  id: number;
  category: string;
  eventType: string;
  actorUid: string | null;
  actorEmail: string | null;
  actorName: string;
  actorRole: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface StoredWorkReview {
  id: number;
  workType:
    | 'shift_assignment'
    | 'micro_slot'
    | 'job_application'
    | 'daily_payslip'
    | 'leaderboard_endorsement';
  workRefId: number;
  workTitle: string;
  reviewerUid: string;
  reviewerName: string;
  reviewerRole: 'employer' | 'worker';
  targetType: 'worker' | 'employer';
  targetWorkerId: number | null;
  targetUid: string | null;
  targetName: string;
  rating: number;
  tags: string[];
  comment: string;
  pointsAwarded: number;
  createdAt: string;
}

export interface StoredRewardRedemption {
  id: number;
  userUid: string;
  workerId: number | null;
  workerName: string;
  rewardKey: string;
  rewardTitle: string;
  pointsCost: number;
  cashValueInr: number;
  upiId: string;
  voucherCode: string;
  status: string;
  createdAt: string;
}

export interface StoredWorkTrainingMaterial {
  id: number;
  employerUid: string;
  jobId: number | null;
  applicationId: number | null;
  shiftId: number | null;
  title: string;
  description: string;
  mediaType: 'video' | 'pdf' | 'audio';
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
  dataUrl: string;
  languageCode: string;
  isRequiredBeforeStart: boolean;
  acknowledgedByUids: string[];
  createdAt: string;
}

export interface StoredAdvanceRequest {
  id: number;
  workerUid: string;
  workerName: string;
  workerUpiId: string;
  employerUid: string | null;
  jobId: number | null;
  shiftId: number | null;
  workTitle: string;
  purpose: string;
  amountInr: number;
  note: string;
  status: 'pending' | 'approved_paid' | 'rejected';
  upiReference: string | null;
  approvedAt: string | null;
  createdAt: string;
}

interface StoreState {
  counters: Record<string, number>;
  users: StoredUser[];
  worksites: StoredWorksite[];
  workerProfiles: StoredWorkerProfile[];
  shifts: StoredShift[];
  shiftAssignments: StoredShiftAssignment[];
  escrowLedger: StoredEscrowEntry[];
  chatMessages: StoredChatMessage[];
  briefingVideos: StoredBriefingVideo[];
  jobListings: StoredJobListing[];
  jobApplications: StoredJobApplication[];
  microSlots: StoredMicroSlot[];
  employerSubscriptions: StoredEmployerSubscription[];
  ekycVerifications: StoredEkycVerification[];
  activityLogs: StoredActivityLog[];
  workReviews: StoredWorkReview[];
  rewardRedemptions: StoredRewardRedemption[];
  workTrainingMaterials: StoredWorkTrainingMaterial[];
  advanceRequests: StoredAdvanceRequest[];
}

declare global {
  var _dailyJobsLocalStore: StoreState | undefined;
}

function createEmptyStore(): StoreState {
  return {
    counters: {},
    users: [],
    worksites: [],
    workerProfiles: [],
    shifts: [],
    shiftAssignments: [],
    escrowLedger: [],
    chatMessages: [],
    briefingVideos: [],
    jobListings: [],
    jobApplications: [],
    microSlots: [],
    employerSubscriptions: [],
    ekycVerifications: [],
    activityLogs: [],
    workReviews: [],
    rewardRedemptions: [],
    workTrainingMaterials: [],
    advanceRequests: [],
  };
}

function loadStore(): StoreState {
  if (global._dailyJobsLocalStore) {
    return global._dailyJobsLocalStore;
  }
  try {
    if (fs.existsSync(STORE_FILE_PATH)) {
      const raw = fs.readFileSync(STORE_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      global._dailyJobsLocalStore = {
        ...createEmptyStore(),
        ...parsed,
      };
      return global._dailyJobsLocalStore;
    }
  } catch (err) {
    console.warn('Could not load existing local store; initializing fresh store:', err);
  }
  global._dailyJobsLocalStore = createEmptyStore();
  return global._dailyJobsLocalStore;
}

function persistStore(state: StoreState): void {
  try {
    const tmpPath = `${STORE_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state), 'utf-8');
    fs.renameSync(tmpPath, STORE_FILE_PATH);
  } catch (err) {
    console.warn('Could not flush local store to /tmp:', err);
  }
}

function nextId(state: StoreState, table: string): number {
  const next = (state.counters[table] ?? 0) + 1;
  state.counters[table] = next;
  return next;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function localGetOrCreateUser(params: {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
}): StoredUser {
  const state = loadStore();
  const existing = state.users.find((u) => u.uid === params.uid);
  const safeDisplayName = params.displayName || params.email.split('@')[0];
  if (existing) {
    existing.email = params.email;
    existing.displayName = safeDisplayName;
    if (params.avatarUrl) {
      existing.avatarUrl = params.avatarUrl;
    }
    persistStore(state);
    return existing;
  }

  const created: StoredUser = {
    id: nextId(state, 'users'),
    uid: params.uid,
    email: params.email,
    displayName: safeDisplayName,
    activeRole: 'employer',
    phone: null,
    avatarUrl: params.avatarUrl ?? null,
    createdAt: nowIso(),
  };
  state.users.push(created);
  persistStore(state);
  return created;
}

export function localUpdateUserRole(
  uid: string,
  activeRole: 'employer' | 'worker'
): StoredUser | null {
  const state = loadStore();
  const user = state.users.find((u) => u.uid === uid);
  if (!user) return null;
  user.activeRole = activeRole;
  persistStore(state);
  return user;
}

export function localDeleteUserAccountData(uid: string): { deleted: boolean } {
  const state = loadStore();
  const ownedShiftIds = new Set(
    state.shifts.filter((s) => s.employerUid === uid).map((s) => s.id)
  );
  const ownedWorkerIds = new Set(
    state.workerProfiles.filter((w) => w.userUid === uid).map((w) => w.id)
  );

  state.users = state.users.filter((u) => u.uid !== uid);
  state.ekycVerifications = state.ekycVerifications.filter((e) => e.userUid !== uid);
  state.workerProfiles = state.workerProfiles.filter((w) => w.userUid !== uid);
  state.worksites = state.worksites.filter((w) => w.ownerUid !== uid);
  state.shifts = state.shifts.filter((s) => s.employerUid !== uid);
  state.shiftAssignments = state.shiftAssignments.filter(
    (a) => !ownedShiftIds.has(a.shiftId) && !ownedWorkerIds.has(a.workerId)
  );
  state.escrowLedger = state.escrowLedger.filter((e) => e.employerUid !== uid);
  state.chatMessages = state.chatMessages.filter((c) => c.userUid !== uid);
  state.briefingVideos = state.briefingVideos.filter((b) => b.userUid !== uid);
  state.jobListings = state.jobListings.filter((j) => j.employerUid !== uid);
  state.jobApplications = state.jobApplications.filter((a) => a.applicantUid !== uid);
  state.employerSubscriptions = state.employerSubscriptions.filter(
    (s) => s.employerUid !== uid
  );
  state.rewardRedemptions = state.rewardRedemptions.filter((r) => r.userUid !== uid);
  state.advanceRequests = state.advanceRequests.filter(
    (r) => r.workerUid !== uid && r.employerUid !== uid
  );
  state.workTrainingMaterials = state.workTrainingMaterials.filter(
    (m) => m.employerUid !== uid
  );
  state.workReviews = state.workReviews.filter(
    (r) => r.reviewerUid !== uid && r.targetUid !== uid
  );
  state.activityLogs = state.activityLogs.filter((l) => l.actorUid !== uid);

  persistStore(state);
  return { deleted: true };
}

export function localEnsureWorkspaceSeeded(userUid: string, displayName: string): void {
  const state = loadStore();
  let dirty = false;

  // 1. Seed shared hyperlocal Mumbai worker pool once
  if (state.workerProfiles.length === 0) {
    const seededWorkers: Array<Omit<StoredWorkerProfile, 'id' | 'createdAt'>> = [
      {
        userUid: null,
        fullName: 'Ramesh Patil',
        phone: '+91 98201 44120',
        kycStatus: 'verified',
        aadhaarLast4: '4821',
        selfieUrl: WORKER_IMG_RAMESH,
        skills: ['Construction', 'Carpentry'],
        baseLat: 19.0695,
        baseLng: 72.8712,
        baseArea: 'Kurla West, Mumbai',
        attendancePct: 98,
        onTimePct: 96,
        rating: 4.9,
        completedShifts: 42,
        streakCount: 9,
        isTopPro: true,
        upiId: 'ramesh.patil@okicici',
        totalEarningsInr: 28400,
      },
      {
        userUid: null,
        fullName: 'Priya Deshmukh',
        phone: '+91 98204 77319',
        kycStatus: 'verified',
        aadhaarLast4: '7194',
        selfieUrl: WORKER_IMG_PRIYA,
        skills: ['Warehouse', 'Catering'],
        baseLat: 19.1102,
        baseLng: 72.8735,
        baseArea: 'Andheri East MIDC, Mumbai',
        attendancePct: 100,
        onTimePct: 98,
        rating: 4.9,
        completedShifts: 37,
        streakCount: 12,
        isTopPro: true,
        upiId: 'priya.deshmukh@okhdfcbank',
        totalEarningsInr: 24100,
      },
      {
        userUid: null,
        fullName: 'Arjun Sharma',
        phone: '+91 98192 55308',
        kycStatus: 'verified',
        aadhaarLast4: '3309',
        selfieUrl: WORKER_IMG_ARJUN,
        skills: ['Electrical', 'Carpentry', 'Construction'],
        baseLat: 19.0604,
        baseLng: 72.8528,
        baseArea: 'Bandra East, Mumbai',
        attendancePct: 97,
        onTimePct: 95,
        rating: 4.8,
        completedShifts: 31,
        streakCount: 6,
        isTopPro: true,
        upiId: 'arjun.sharma@oksbi',
        totalEarningsInr: 21750,
      },
      {
        userUid: null,
        fullName: 'Sunil Jadhav',
        phone: '+91 98670 11294',
        kycStatus: 'verified',
        aadhaarLast4: '6052',
        selfieUrl: WORKER_IMG_RAMESH,
        skills: ['Construction', 'Painting', 'Warehouse'],
        baseLat: 19.0772,
        baseLng: 72.8511,
        baseArea: 'Santacruz East, Mumbai',
        attendancePct: 94,
        onTimePct: 92,
        rating: 4.7,
        completedShifts: 19,
        streakCount: 4,
        isTopPro: false,
        upiId: 'sunil.jadhav@ybl',
        totalEarningsInr: 12900,
      },
      {
        userUid: null,
        fullName: 'Kavita Sawant',
        phone: '+91 97691 88402',
        kycStatus: 'verified',
        aadhaarLast4: '8920',
        selfieUrl: WORKER_IMG_PRIYA,
        skills: ['Catering', 'Warehouse'],
        baseLat: 19.0928,
        baseLng: 72.8856,
        baseArea: 'Sakinaka, Mumbai',
        attendancePct: 96,
        onTimePct: 95,
        rating: 4.8,
        completedShifts: 26,
        streakCount: 7,
        isTopPro: true,
        upiId: 'kavita.sawant@okaxis',
        totalEarningsInr: 16800,
      },
    ];
    for (const w of seededWorkers) {
      state.workerProfiles.push({
        id: nextId(state, 'workerProfiles'),
        ...w,
        createdAt: nowIso(),
      });
    }
    dirty = true;
  }

  // 2. Ensure this user has their own linked worker profile
  if (!state.workerProfiles.some((w) => w.userUid === userUid)) {
    const safeHandle =
      displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'worker';
    state.workerProfiles.push({
      id: nextId(state, 'workerProfiles'),
      userUid,
      fullName: displayName || 'Verified Daily Jobs Worker',
      phone: '+91 98200 61500',
      kycStatus: 'verified',
      aadhaarLast4: '5492',
      selfieUrl: WORKER_IMG_ARJUN,
      skills: ['Construction', 'Warehouse', 'Electrical'],
      baseLat: 19.0728,
      baseLng: 72.8615,
      baseArea: 'Kalina, Santacruz East, Mumbai',
      attendancePct: 100,
      onTimePct: 97,
      rating: 4.8,
      completedShifts: 25,
      streakCount: 8,
      isTopPro: true,
      upiId: `${safeHandle}@okaxis`,
      totalEarningsInr: 12500,
      createdAt: nowIso(),
    });
    dirty = true;
  }

  // 3. Ensure this employer has initial worksites, shifts, escrow locks, and live assignments
  if (!state.worksites.some((s) => s.ownerUid === userUid)) {
    const bkcSite: StoredWorksite = {
      id: nextId(state, 'worksites'),
      ownerUid: userUid,
      businessName: 'Bharat Infraworks — BKC Tower C',
      gstNumber: '27AABCB4819K1Z5',
      siteManagerName: displayName || 'Vikram Kulkarni',
      address: 'Plot G-42, Bandra Kurla Complex, Mumbai 400051',
      lat: 19.0653,
      lng: 72.8681,
      geofenceRadiusMeters: 120,
      photoUrl: SITE_IMG_CONSTRUCTION,
      createdAt: nowIso(),
    };
    const andheriSite: StoredWorksite = {
      id: nextId(state, 'worksites'),
      ownerUid: userUid,
      businessName: 'Logistix India — Andheri East Fulfillment Bay',
      gstNumber: '27AADCL9021M1Z2',
      siteManagerName: 'Meera Nair',
      address: 'SEEPZ Central Road, MIDC Andheri East, Mumbai 400093',
      lat: 19.1155,
      lng: 72.8697,
      geofenceRadiusMeters: 130,
      photoUrl: SITE_IMG_WAREHOUSE,
      createdAt: nowIso(),
    };
    state.worksites.push(bkcSite, andheriSite);

    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const shift1: StoredShift = {
      id: nextId(state, 'shifts'),
      worksiteId: bkcSite.id,
      employerUid: userUid,
      title: '3 Construction Helpers — Shuttering & Slab Prep',
      category: 'Construction',
      headcountRequired: 3,
      dailyWageInr: 650,
      shiftDate: todayStr,
      shiftTime: '09:00 AM',
      rawPrompt: 'Need 3 construction helpers at BKC Tower C today at 9 AM, ₹650/day',
      radiusKm: 5,
      slaDeadlineAt: new Date(Date.now() + 14 * 60 * 1000).toISOString(),
      status: 'active',
      createdAt: nowIso(),
    };
    const shift2: StoredShift = {
      id: nextId(state, 'shifts'),
      worksiteId: andheriSite.id,
      employerUid: userUid,
      title: '2 Warehouse Loaders — Bay 12 Dispatch Sort',
      category: 'Warehouse',
      headcountRequired: 2,
      dailyWageInr: 700,
      shiftDate: tomorrow,
      shiftTime: '08:00 AM',
      rawPrompt: 'Need 2 warehouse loaders at Andheri East Bay 12 tomorrow 8 AM, ₹700/day',
      radiusKm: 5,
      slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      status: 'broadcasting',
      createdAt: nowIso(),
    };
    state.shifts.push(shift1, shift2);

    const allWorkers = state.workerProfiles;
    const myWorker = allWorkers.find((w) => w.userUid === userUid) ?? allWorkers[0];
    const ramesh = allWorkers.find((w) => w.fullName.includes('Ramesh')) ?? allWorkers[0];
    const arjun =
      allWorkers.find((w) => w.fullName.includes('Arjun')) ?? allWorkers[1] ?? allWorkers[0];
    const priya =
      allWorkers.find((w) => w.fullName.includes('Priya')) ?? allWorkers[1] ?? allWorkers[0];

    const rameshDist = haversineKm(bkcSite.lat, bkcSite.lng, ramesh.baseLat, ramesh.baseLng);
    const arjunDist = haversineKm(bkcSite.lat, bkcSite.lng, arjun.baseLat, arjun.baseLng);
    const myDist = haversineKm(bkcSite.lat, bkcSite.lng, myWorker.baseLat, myWorker.baseLng);
    const arjunMid = interpolateCoordinates(
      arjun.baseLat,
      arjun.baseLng,
      bkcSite.lat,
      bkcSite.lng,
      0.45
    );
    const priyaDist = haversineKm(andheriSite.lat, andheriSite.lng, priya.baseLat, priya.baseLng);

    const a1: StoredShiftAssignment = {
      id: nextId(state, 'shiftAssignments'),
      shiftId: shift1.id,
      workerId: ramesh.id,
      distanceKm: rameshDist,
      etaMins: 1,
      matchScore: computeMatchScore({
        distanceKm: rameshDist,
        attendancePct: ramesh.attendancePct,
        onTimePct: ramesh.onTimePct,
        rating: ramesh.rating,
        hasSkill: true,
      }),
      status: 'arrived_geofence',
      otpCode: '4827',
      currentLat: Number((bkcSite.lat + 0.0004).toFixed(6)),
      currentLng: Number((bkcSite.lng + 0.0003).toFixed(6)),
      geofenceCheckedInAt: nowIso(),
      otpVerifiedAt: null,
      completedAt: null,
      createdAt: nowIso(),
    };
    const a2: StoredShiftAssignment = {
      id: nextId(state, 'shiftAssignments'),
      shiftId: shift1.id,
      workerId: arjun.id,
      distanceKm: arjunDist,
      etaMins: estimateEtaMinutes(arjunDist),
      matchScore: computeMatchScore({
        distanceKm: arjunDist,
        attendancePct: arjun.attendancePct,
        onTimePct: arjun.onTimePct,
        rating: arjun.rating,
        hasSkill: true,
      }),
      status: 'en_route',
      otpCode: '6391',
      currentLat: arjunMid.lat,
      currentLng: arjunMid.lng,
      geofenceCheckedInAt: null,
      otpVerifiedAt: null,
      completedAt: null,
      createdAt: nowIso(),
    };
    const a3: StoredShiftAssignment = {
      id: nextId(state, 'shiftAssignments'),
      shiftId: shift1.id,
      workerId: myWorker.id,
      distanceKm: myDist,
      etaMins: estimateEtaMinutes(myDist),
      matchScore: computeMatchScore({
        distanceKm: myDist,
        attendancePct: myWorker.attendancePct,
        onTimePct: myWorker.onTimePct,
        rating: myWorker.rating,
        hasSkill: true,
      }),
      status: 'sent',
      otpCode: '7514',
      currentLat: myWorker.baseLat,
      currentLng: myWorker.baseLng,
      geofenceCheckedInAt: null,
      otpVerifiedAt: null,
      completedAt: null,
      createdAt: nowIso(),
    };
    const a4: StoredShiftAssignment = {
      id: nextId(state, 'shiftAssignments'),
      shiftId: shift2.id,
      workerId: priya.id,
      distanceKm: priyaDist,
      etaMins: estimateEtaMinutes(priyaDist),
      matchScore: 96,
      status: 'accepted',
      otpCode: '2940',
      currentLat: priya.baseLat,
      currentLng: priya.baseLng,
      geofenceCheckedInAt: null,
      otpVerifiedAt: null,
      completedAt: null,
      createdAt: nowIso(),
    };
    const a5: StoredShiftAssignment = {
      id: nextId(state, 'shiftAssignments'),
      shiftId: shift2.id,
      workerId: myWorker.id,
      distanceKm: Math.min(
        4.8,
        haversineKm(andheriSite.lat, andheriSite.lng, myWorker.baseLat, myWorker.baseLng)
      ),
      etaMins: 16,
      matchScore: 91,
      status: 'sent',
      otpCode: '8421',
      currentLat: myWorker.baseLat,
      currentLng: myWorker.baseLng,
      geofenceCheckedInAt: null,
      otpVerifiedAt: null,
      completedAt: null,
      createdAt: nowIso(),
    };
    state.shiftAssignments.push(a1, a2, a3, a4, a5);

    const escrowSeed: Array<Omit<StoredEscrowEntry, 'id' | 'createdAt'>> = [
      {
        shiftId: shift1.id,
        assignmentId: a1.id,
        employerUid: userUid,
        workerId: ramesh.id,
        amountInr: 650,
        platformFeeInr: 65,
        status: 'locked',
        upiReference: null,
        releasedAt: null,
      },
      {
        shiftId: shift1.id,
        assignmentId: a2.id,
        employerUid: userUid,
        workerId: arjun.id,
        amountInr: 650,
        platformFeeInr: 65,
        status: 'locked',
        upiReference: null,
        releasedAt: null,
      },
      {
        shiftId: shift1.id,
        assignmentId: a3.id,
        employerUid: userUid,
        workerId: myWorker.id,
        amountInr: 650,
        platformFeeInr: 65,
        status: 'locked',
        upiReference: null,
        releasedAt: null,
      },
      {
        shiftId: shift2.id,
        assignmentId: a4.id,
        employerUid: userUid,
        workerId: priya.id,
        amountInr: 700,
        platformFeeInr: 70,
        status: 'locked',
        upiReference: null,
        releasedAt: null,
      },
    ];
    for (const e of escrowSeed) {
      state.escrowLedger.push({
        id: nextId(state, 'escrowLedger'),
        ...e,
        createdAt: nowIso(),
      });
    }
    dirty = true;
  }

  // 4. Seed global Pan-India jobs catalog once
  if (state.jobListings.length === 0) {
    for (const job of PAN_INDIA_SEED_JOBS) {
      state.jobListings.push({
        id: nextId(state, 'jobListings'),
        employerUid: null,
        title: job.title,
        companyName: job.companyName,
        category: job.category,
        jobType: job.jobType,
        salaryMinInr: job.salaryMinInr,
        salaryMaxInr: job.salaryMaxInr,
        salaryPeriod: job.salaryPeriod,
        incentives: job.incentives ?? null,
        positions: job.positions,
        gender: job.gender,
        education: job.education,
        experience: job.experience,
        shiftTiming: job.shiftTiming,
        workingDays: job.workingDays,
        workMode: job.workMode,
        resumeRequired: job.resumeRequired,
        requiredLanguages: job.requiredLanguages,
        benefits: job.benefits,
        address: job.address,
        locality: job.locality,
        city: job.city,
        state: job.state,
        pincode: job.pincode,
        lat: job.lat,
        lng: job.lng,
        hrName: job.hrName,
        hrPhone: job.hrPhone,
        isBoosted: job.isBoosted,
        isVerified: job.isVerified,
        viewsCount: job.viewsCount,
        status: job.status,
        createdAt: nowIso(),
      });
    }
    dirty = true;
  } else {
    const existingTitles = new Set(state.jobListings.map((j) => j.title));
    const missingJobs = BEAUTICIAN_SPA_SPY_SEED_JOBS.filter(
      (job) => !existingTitles.has(job.title)
    );
    if (missingJobs.length > 0) {
      for (const job of missingJobs) {
        state.jobListings.push({
          id: nextId(state, 'jobListings'),
          employerUid: null,
          title: job.title,
          companyName: job.companyName,
          category: job.category,
          jobType: job.jobType,
          salaryMinInr: job.salaryMinInr,
          salaryMaxInr: job.salaryMaxInr,
          salaryPeriod: job.salaryPeriod,
          incentives: job.incentives ?? null,
          positions: job.positions,
          gender: job.gender,
          education: job.education,
          experience: job.experience,
          shiftTiming: job.shiftTiming,
          workingDays: job.workingDays,
          workMode: job.workMode,
          resumeRequired: job.resumeRequired,
          requiredLanguages: job.requiredLanguages,
          benefits: job.benefits,
          address: job.address,
          locality: job.locality,
          city: job.city,
          state: job.state,
          pincode: job.pincode,
          lat: job.lat,
          lng: job.lng,
          hrName: job.hrName,
          hrPhone: job.hrPhone,
          isBoosted: job.isBoosted,
          isVerified: job.isVerified,
          viewsCount: job.viewsCount,
          status: job.status,
          createdAt: nowIso(),
        });
      }
      dirty = true;
    }
  }

  // 5. Ensure this employer owns 2 active jobs
  if (!state.jobListings.some((j) => j.employerUid === userUid)) {
    const job1: StoredJobListing = {
      id: nextId(state, 'jobListings'),
      employerUid: userUid,
      title: 'Delivery Partner & Local Runner (5km Zone)',
      companyName: `${displayName || 'Daily Jobs'} Logistics Hub`,
      category: 'Delivery Boy',
      jobType: 'full_time',
      salaryMinInr: 15500,
      salaryMaxInr: 21000,
      salaryPeriod: 'month',
      incentives: '₹2,000 joining bonus + petrol allowance',
      positions: 8,
      gender: 'Any',
      education: 'Any',
      experience: 'Fresher welcome',
      shiftTiming: '9:00 AM - 6:00 PM',
      workingDays: 'Mon-Sat',
      workMode: 'Field / 5km Radius',
      resumeRequired: false,
      requiredLanguages: ['Hindi', 'English'],
      benefits: ['Weekly Payout', 'Fuel Support', 'No Resume Needed'],
      address: 'Plot G-42, Bandra Kurla Complex, Mumbai',
      locality: 'BKC',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400051',
      lat: 19.0653,
      lng: 72.8681,
      hrName: displayName || 'HR Desk',
      hrPhone: '+91 98201 44120',
      isBoosted: true,
      isVerified: true,
      viewsCount: 58,
      status: 'active',
      createdAt: nowIso(),
    };
    const job2: StoredJobListing = {
      id: nextId(state, 'jobListings'),
      employerUid: userUid,
      title: 'Warehouse Picker & Store Helper (Daily Payout)',
      companyName: `${displayName || 'Daily Jobs'} Fulfillment Centre`,
      category: 'Warehouse',
      jobType: 'daily_wage',
      salaryMinInr: 680,
      salaryMaxInr: 820,
      salaryPeriod: 'day',
      incentives: 'Same-day UPI payout + ₹150 OT bonus',
      positions: 6,
      gender: 'Any',
      education: '8th / 10th Pass',
      experience: 'Fresher welcome',
      shiftTiming: '8:30 AM - 5:30 PM',
      workingDays: 'Mon-Sat',
      workMode: 'Warehouse / On-Site',
      resumeRequired: false,
      requiredLanguages: ['Hindi', 'Marathi', 'English'],
      benefits: ['Instant UPI', 'Free Tea & Snacks', 'Escrow Protected'],
      address: 'SEEPZ Central Road, MIDC Andheri East, Mumbai',
      locality: 'Andheri East',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400093',
      lat: 19.1155,
      lng: 72.8697,
      hrName: displayName || 'HR Desk',
      hrPhone: '+91 98204 77319',
      isBoosted: false,
      isVerified: true,
      viewsCount: 34,
      status: 'active',
      createdAt: nowIso(),
    };
    state.jobListings.push(job1, job2);

    state.jobApplications.push(
      {
        id: nextId(state, 'jobApplications'),
        jobId: job1.id,
        applicantUid: userUid,
        applicantName: 'Ramesh Patil',
        applicantPhone: '+91 98201 44120',
        applicantGender: 'Male',
        applicantAge: 26,
        preferredRole: 'Delivery Boy',
        applicantLocation: 'Kurla West, Mumbai',
        status: 'shortlisted',
        hrNote: 'Verified Aadhaar KYC · 98% attendance score',
        appliedAt: nowIso(),
        updatedAt: nowIso(),
      },
      {
        id: nextId(state, 'jobApplications'),
        jobId: job1.id,
        applicantUid: userUid,
        applicantName: 'Priya Deshmukh',
        applicantPhone: '+91 98204 77319',
        applicantGender: 'Female',
        applicantAge: 24,
        preferredRole: 'Warehouse',
        applicantLocation: 'Andheri East, Mumbai',
        status: 'applied',
        hrNote: 'Available for immediate start',
        appliedAt: nowIso(),
        updatedAt: nowIso(),
      }
    );
    dirty = true;
  }

  // 6. Seed 2-hour micro-slots once globally
  if (state.microSlots.length === 0) {
    const todayDate = new Date().toISOString().slice(0, 10);
    const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    for (const slot of buildSeedMicroSlots(todayDate, tomorrowDate)) {
      state.microSlots.push({
        id: nextId(state, 'microSlots'),
        ...slot,
        bookedByUid: null,
        status: slot.status ?? 'open',
        createdAt: nowIso(),
      });
    }
    dirty = true;
  }

  // 7. Ensure employer subscription exists
  if (!state.employerSubscriptions.some((s) => s.employerUid === userUid)) {
    state.employerSubscriptions.push({
      id: nextId(state, 'employerSubscriptions'),
      employerUid: userUid,
      planName: 'Launch Offer',
      postsRemaining: 5,
      postsUsed: 2,
      creditsRemaining: 49,
      creditsUsed: 1,
      validUntil: '2026-12-31',
      autoRenew: true,
      updatedAt: nowIso(),
    });
    dirty = true;
  }

  if (dirty) {
    persistStore(state);
  }
}

export function localGetWorkspaceBootstrap(userUid: string) {
  const state = loadStore();
  const userRow = state.users.find((u) => u.uid === userUid);
  if (!userRow) return null;

  const userWorksites = state.worksites
    .filter((s) => s.ownerUid === userUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const allWorkers = [...state.workerProfiles].sort((a, b) => {
    if (a.isTopPro !== b.isTopPro) return a.isTopPro ? -1 : 1;
    return b.rating - a.rating;
  });

  const myWorkerProfile = allWorkers.find((w) => w.userUid === userUid) ?? null;

  const userShifts = state.shifts
    .filter((s) => s.employerUid === userUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const workerById: Record<number, StoredWorkerProfile> = {};
  for (const w of allWorkers) workerById[w.id] = w;

  const worksiteById: Record<number, StoredWorksite> = {};
  for (const s of userWorksites) worksiteById[s.id] = s;

  const shiftById: Record<number, StoredShift> = {};
  for (const s of userShifts) shiftById[s.id] = s;

  const hydratedShifts = userShifts
    .map((shift) => {
      const site = worksiteById[shift.worksiteId];
      if (!site) return null;
      const shiftAssigns = state.shiftAssignments
        .filter((a) => a.shiftId === shift.id && workerById[a.workerId])
        .sort((a, b) => b.matchScore - a.matchScore)
        .map((a) => ({
          ...a,
          worker: workerById[a.workerId],
        }));
      return {
        ...shift,
        worksite: site,
        assignments: shiftAssigns,
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const hydratedEscrow = state.escrowLedger
    .filter((e) => e.employerUid === userUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((entry) => ({
      ...entry,
      shiftTitle: shiftById[entry.shiftId]?.title ?? `Shift #${entry.shiftId}`,
      workerName: entry.workerId ? workerById[entry.workerId]?.fullName ?? null : null,
    }));

  const messages = state.chatMessages
    .filter((m) => m.userUid === userUid)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const videos = state.briefingVideos
    .filter((v) => v.userUid === userUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const allJobs = [...state.jobListings].sort((a, b) => {
    if (a.isBoosted !== b.isBoosted) return a.isBoosted ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const allApps = [...state.jobApplications].sort((a, b) =>
    b.appliedAt.localeCompare(a.appliedAt)
  );

  const appCountByJobId: Record<number, number> = {};
  for (const app of allApps) {
    appCountByJobId[app.jobId] = (appCountByJobId[app.jobId] ?? 0) + 1;
  }

  const hydratedJobs = allJobs.map((j) => ({
    ...j,
    applicantCount: appCountByJobId[j.id] ?? 0,
  }));

  const jobById: Record<number, (typeof hydratedJobs)[number]> = {};
  for (const j of hydratedJobs) jobById[j.id] = j;

  const activePublicJobs = hydratedJobs.filter((j) => j.status === 'active');
  const myEmployerJobs = hydratedJobs.filter((j) => j.employerUid === userUid);
  const myEmployerJobIds = new Set(myEmployerJobs.map((j) => j.id));

  const myApplications = allApps
    .filter((a) => a.applicantUid === userUid && !myEmployerJobIds.has(a.jobId))
    .map((a) => ({
      ...a,
      job: jobById[a.jobId],
    }));

  const employerApplications = allApps
    .filter((a) => myEmployerJobIds.has(a.jobId))
    .map((a) => ({
      ...a,
      job: jobById[a.jobId],
    }));

  const slotsRows = [...state.microSlots].sort((a, b) => {
    const cmp = a.slotDate.localeCompare(b.slotDate);
    return cmp !== 0 ? cmp : a.id - b.id;
  });

  const subRow = state.employerSubscriptions.find((s) => s.employerUid === userUid) ?? null;
  const ekycRow = (state.ekycVerifications ?? []).find((k) => k.userUid === userUid) ?? null;

  const reviewsList = [...(state.workReviews ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const leaderboard = buildLocalLeaderboard(allWorkers, reviewsList);
  const myRewardRedemptions = [...(state.rewardRedemptions ?? [])]
    .filter((r) => r.userUid === userUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const userByUid = new Map(state.users.map((u) => [u.uid, u]));
  const trainingMaterials = [...(state.workTrainingMaterials ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((m) => ({
      ...m,
      jobTitle: m.jobId ? jobById[m.jobId]?.title ?? null : null,
      companyName: m.jobId ? jobById[m.jobId]?.companyName ?? null : null,
      employerName: userByUid.get(m.employerUid)?.displayName ?? 'Employer',
    }));

  const advanceRequestsList = [...(state.advanceRequests ?? [])]
    .filter((a) => a.workerUid === userUid || a.employerUid === userUid || !a.employerUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    user: userRow,
    ekyc: ekycRow,
    worksites: userWorksites,
    workers: allWorkers,
    myWorkerProfile,
    shifts: hydratedShifts,
    escrowEntries: hydratedEscrow,
    chatMessages: messages,
    briefingVideos: videos,
    jobListings: activePublicJobs,
    myEmployerJobs,
    myApplications,
    employerApplications,
    microSlots: slotsRows,
    employerSubscription: subRow,
    workReviews: reviewsList,
    leaderboard,
    myRewardRedemptions,
    trainingMaterials,
    advanceRequests: advanceRequestsList,
  };
}

export function localCreateWorksite(params: {
  ownerUid: string;
  businessName: string;
  gstNumber: string;
  siteManagerName: string;
  address: string;
  lat: number;
  lng: number;
  geofenceRadiusMeters?: number;
  photoUrl?: string | null;
}): StoredWorksite {
  const state = loadStore();
  const created: StoredWorksite = {
    id: nextId(state, 'worksites'),
    ownerUid: params.ownerUid,
    businessName: params.businessName.trim(),
    gstNumber: params.gstNumber.trim().toUpperCase(),
    siteManagerName: params.siteManagerName.trim(),
    address: params.address.trim(),
    lat: params.lat,
    lng: params.lng,
    geofenceRadiusMeters: params.geofenceRadiusMeters ?? 120,
    photoUrl: params.photoUrl?.trim() || SITE_IMG_CONSTRUCTION,
    createdAt: nowIso(),
  };
  state.worksites.push(created);
  persistStore(state);
  return created;
}

export function localUpsertMyWorkerProfile(params: {
  userUid: string;
  fullName: string;
  phone: string;
  aadhaarLast4: string;
  selfieUrl: string;
  skills: string[];
  baseArea: string;
  baseLat: number;
  baseLng: number;
  upiId: string;
}): StoredWorkerProfile {
  const state = loadStore();
  const existing = state.workerProfiles.find((w) => w.userUid === params.userUid);
  if (existing) {
    existing.fullName = params.fullName.trim();
    existing.phone = params.phone.trim();
    existing.aadhaarLast4 = params.aadhaarLast4.slice(-4);
    existing.kycStatus = 'verified';
    existing.selfieUrl = params.selfieUrl.trim();
    existing.skills = params.skills;
    existing.baseArea = params.baseArea.trim();
    existing.baseLat = params.baseLat;
    existing.baseLng = params.baseLng;
    existing.upiId = params.upiId.trim();
    persistStore(state);
    return existing;
  }

  const inserted: StoredWorkerProfile = {
    id: nextId(state, 'workerProfiles'),
    userUid: params.userUid,
    fullName: params.fullName.trim(),
    phone: params.phone.trim(),
    kycStatus: 'verified',
    aadhaarLast4: params.aadhaarLast4.slice(-4),
    selfieUrl: params.selfieUrl.trim(),
    skills: params.skills,
    baseArea: params.baseArea.trim(),
    baseLat: params.baseLat,
    baseLng: params.baseLng,
    attendancePct: 98,
    onTimePct: 95,
    rating: 4.8,
    completedShifts: 24,
    streakCount: 5,
    isTopPro: true,
    upiId: params.upiId.trim(),
    totalEarningsInr: 12500,
    createdAt: nowIso(),
  };
  state.workerProfiles.push(inserted);
  persistStore(state);
  return inserted;
}

export function localCreateShiftWithEscrowAndBroadcast(params: {
  employerUid: string;
  worksiteId: number;
  title: string;
  category: string;
  headcountRequired: number;
  dailyWageInr: number;
  shiftDate: string;
  shiftTime: string;
  rawPrompt?: string | null;
}) {
  const state = loadStore();
  const site = state.worksites.find(
    (s) => s.id === params.worksiteId && s.ownerUid === params.employerUid
  );
  if (!site) {
    throw new Error('Selected worksite was not found.');
  }

  const newShift: StoredShift = {
    id: nextId(state, 'shifts'),
    worksiteId: site.id,
    employerUid: params.employerUid,
    title: params.title.trim(),
    category: params.category.trim(),
    headcountRequired: params.headcountRequired,
    dailyWageInr: params.dailyWageInr,
    shiftDate: params.shiftDate,
    shiftTime: params.shiftTime,
    rawPrompt: params.rawPrompt ?? null,
    radiusKm: 5,
    slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    status: 'broadcasting',
    createdAt: nowIso(),
  };
  state.shifts.push(newShift);

  const ranked = state.workerProfiles
    .map((worker) => {
      const rawDist = haversineKm(site.lat, site.lng, worker.baseLat, worker.baseLng);
      const effectiveDist =
        rawDist <= 5 ? rawDist : Number((0.6 + (worker.id % 4) * 0.9).toFixed(2));
      const hasSkill = worker.skills.some(
        (sk) => sk.toLowerCase() === params.category.toLowerCase()
      );
      const matchScore = computeMatchScore({
        distanceKm: effectiveDist,
        attendancePct: worker.attendancePct,
        onTimePct: worker.onTimePct,
        rating: worker.rating,
        hasSkill,
      });
      const startLat =
        rawDist <= 5
          ? worker.baseLat
          : Number((site.lat + ((worker.id % 2 === 0 ? 1 : -1) * effectiveDist) / 111).toFixed(6));
      const startLng =
        rawDist <= 5
          ? worker.baseLng
          : Number((site.lng + ((worker.id % 3 === 0 ? -1 : 1) * effectiveDist) / 111).toFixed(6));

      return {
        worker,
        distanceKm: effectiveDist,
        etaMins: estimateEtaMinutes(effectiveDist),
        matchScore,
        startLat,
        startLng,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  const targetCount = Math.min(ranked.length, Math.max(params.headcountRequired + 1, 3));
  const selected = ranked.slice(0, targetCount);
  const myWorkerEntry = ranked.find((r) => r.worker.userUid === params.employerUid);
  if (
    myWorkerEntry &&
    selected.length > 0 &&
    !selected.some((s) => s.worker.id === myWorkerEntry.worker.id)
  ) {
    selected[selected.length - 1] = myWorkerEntry;
  }

  const createdAssignments: StoredShiftAssignment[] = selected.map((item) => {
    const a: StoredShiftAssignment = {
      id: nextId(state, 'shiftAssignments'),
      shiftId: newShift.id,
      workerId: item.worker.id,
      distanceKm: item.distanceKm,
      etaMins: item.etaMins,
      matchScore: item.matchScore,
      status: 'sent',
      otpCode: generateFourDigitOtp(),
      currentLat: item.startLat,
      currentLng: item.startLng,
      geofenceCheckedInAt: null,
      otpVerifiedAt: null,
      completedAt: null,
      createdAt: nowIso(),
    };
    state.shiftAssignments.push(a);
    return a;
  });

  const totalWageCommitment = params.headcountRequired * params.dailyWageInr;
  const platformFee = Math.round(totalWageCommitment * 0.1);

  state.escrowLedger.push({
    id: nextId(state, 'escrowLedger'),
    shiftId: newShift.id,
    assignmentId: createdAssignments[0]?.id ?? null,
    employerUid: params.employerUid,
    workerId: null,
    amountInr: totalWageCommitment,
    platformFeeInr: platformFee,
    status: 'locked',
    upiReference: null,
    createdAt: nowIso(),
    releasedAt: null,
  });

  persistStore(state);
  return { shift: newShift, assignmentsCount: createdAssignments.length };
}

function getLocalOwnedAssignmentContext(
  state: StoreState,
  assignmentId: number,
  userUid: string
) {
  const assignment = state.shiftAssignments.find((a) => a.id === assignmentId);
  if (!assignment) return null;
  const shift = state.shifts.find((s) => s.id === assignment.shiftId);
  if (!shift || shift.employerUid !== userUid) return null;
  const site = state.worksites.find((w) => w.id === shift.worksiteId) ?? null;
  const worker = state.workerProfiles.find((w) => w.id === assignment.workerId) ?? null;
  return { assignment, shift, site, worker };
}

export function localAcceptShiftAssignment(assignmentId: number, userUid: string) {
  const state = loadStore();
  const ctx = getLocalOwnedAssignmentContext(state, assignmentId, userUid);
  if (!ctx) return null;
  ctx.assignment.status = 'en_route';
  ctx.shift.status = 'active';
  persistStore(state);
  return ctx.assignment;
}

export function localMoveWorkerTowardGeofence(
  assignmentId: number,
  userUid: string,
  arriveNow = true
) {
  const state = loadStore();
  const ctx = getLocalOwnedAssignmentContext(state, assignmentId, userUid);
  if (!ctx || !ctx.site) return null;

  const nextCoord = arriveNow
    ? {
        lat: Number((ctx.site.lat + 0.00035).toFixed(6)),
        lng: Number((ctx.site.lng - 0.00025).toFixed(6)),
      }
    : interpolateCoordinates(
        ctx.assignment.currentLat,
        ctx.assignment.currentLng,
        ctx.site.lat,
        ctx.site.lng,
        0.6
      );

  const meters = haversineMeters(ctx.site.lat, ctx.site.lng, nextCoord.lat, nextCoord.lng);
  const insideGeofence = meters <= ctx.site.geofenceRadiusMeters;

  ctx.assignment.currentLat = nextCoord.lat;
  ctx.assignment.currentLng = nextCoord.lng;
  ctx.assignment.distanceKm = Number((meters / 1000).toFixed(2));
  ctx.assignment.etaMins = insideGeofence ? 0 : estimateEtaMinutes(meters / 1000);
  ctx.assignment.status = insideGeofence ? 'arrived_geofence' : 'en_route';
  if (insideGeofence) {
    ctx.assignment.geofenceCheckedInAt = nowIso();
  }

  persistStore(state);
  return { assignment: ctx.assignment, distanceMeters: meters, insideGeofence };
}

export function localVerifyAssignmentOtp(
  assignmentId: number,
  userUid: string,
  otpInput: string
) {
  const state = loadStore();
  const ctx = getLocalOwnedAssignmentContext(state, assignmentId, userUid);
  if (!ctx) return { ok: false as const, error: 'Assignment not found.' };
  if (ctx.assignment.otpCode !== otpInput.trim()) {
    return {
      ok: false as const,
      error: 'Incorrect 4-digit OTP. Confirm code verbally with the worker.',
    };
  }
  ctx.assignment.status = 'checked_in';
  ctx.assignment.otpVerifiedAt = nowIso();
  ctx.assignment.geofenceCheckedInAt = ctx.assignment.geofenceCheckedInAt ?? nowIso();
  persistStore(state);
  return { ok: true as const, assignment: ctx.assignment };
}

export function localCompleteShiftAndReleaseUpi(assignmentId: number, userUid: string) {
  const state = loadStore();
  const ctx = getLocalOwnedAssignmentContext(state, assignmentId, userUid);
  if (!ctx || !ctx.worker) return null;

  if (ctx.assignment.status === 'verified_completed') {
    return { alreadyCompleted: true, assignment: ctx.assignment };
  }

  const upiRef = `UPI${Date.now().toString().slice(-8)}${assignmentId}`;
  const now = nowIso();

  ctx.assignment.status = 'verified_completed';
  ctx.assignment.completedAt = now;

  const existingEntry = state.escrowLedger.find(
    (e) => e.shiftId === ctx.shift.id && e.assignmentId === assignmentId
  );

  if (existingEntry) {
    existingEntry.workerId = ctx.worker.id;
    existingEntry.amountInr = ctx.shift.dailyWageInr;
    existingEntry.status = 'released';
    existingEntry.upiReference = upiRef;
    existingEntry.releasedAt = now;
  } else {
    state.escrowLedger.push({
      id: nextId(state, 'escrowLedger'),
      shiftId: ctx.shift.id,
      assignmentId,
      employerUid: userUid,
      workerId: ctx.worker.id,
      amountInr: ctx.shift.dailyWageInr,
      platformFeeInr: Math.round(ctx.shift.dailyWageInr * 0.1),
      status: 'released',
      upiReference: upiRef,
      createdAt: now,
      releasedAt: now,
    });
  }

  ctx.worker.completedShifts += 1;
  ctx.worker.streakCount += 1;
  ctx.worker.totalEarningsInr += ctx.shift.dailyWageInr;
  ctx.worker.rewardPoints = (ctx.worker.rewardPoints ?? 1250) + 120;
  ctx.worker.lifetimePoints = (ctx.worker.lifetimePoints ?? 1850) + 120;
  ctx.worker.isTopPro = ctx.worker.attendancePct >= 95 && ctx.worker.completedShifts >= 20;

  persistStore(state);
  return {
    alreadyCompleted: false,
    assignment: ctx.assignment,
    upiReference: upiRef,
    amountInr: ctx.shift.dailyWageInr,
    workerUpiId: ctx.worker.upiId,
  };
}

export function localSaveChatMessage(params: {
  userUid: string;
  role: 'user' | 'model';
  modelName: string;
  content: string;
  groundingMode: 'none' | 'search' | 'maps';
  citations?: GroundingCitation[];
}): StoredChatMessage {
  const state = loadStore();
  const inserted: StoredChatMessage = {
    id: nextId(state, 'chatMessages'),
    userUid: params.userUid,
    role: params.role,
    modelName: params.modelName,
    content: params.content,
    groundingMode: params.groundingMode,
    citations: params.citations ?? [],
    createdAt: nowIso(),
  };
  state.chatMessages.push(inserted);
  persistStore(state);
  return inserted;
}

export function localClearChatHistory(userUid: string): void {
  const state = loadStore();
  state.chatMessages = state.chatMessages.filter((m) => m.userUid !== userUid);
  persistStore(state);
}

export function localSaveBriefingVideo(params: {
  userUid: string;
  title: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  mimeType: string;
  videoBase64: string;
}): StoredBriefingVideo {
  const state = loadStore();
  const inserted: StoredBriefingVideo = {
    id: nextId(state, 'briefingVideos'),
    userUid: params.userUid,
    title: params.title,
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    status: 'completed',
    mimeType: params.mimeType,
    videoBase64: params.videoBase64,
    createdAt: nowIso(),
  };
  state.briefingVideos.push(inserted);
  persistStore(state);
  return inserted;
}

export function localSearchPanIndiaJobs(params: {
  q?: string;
  city?: string;
  category?: string;
  jobType?: string;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
}) {
  const state = loadStore();
  const rows = state.jobListings
    .filter((j) => j.status === 'active')
    .sort((a, b) => {
      if (a.isBoosted !== b.isBoosted) return a.isBoosted ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });

  const appCount: Record<number, number> = {};
  for (const a of state.jobApplications) {
    appCount[a.jobId] = (appCount[a.jobId] ?? 0) + 1;
  }

  const qNorm = (params.q ?? '').trim().toLowerCase();
  const cityNorm = (params.city ?? '').trim().toLowerCase();
  const catNorm = (params.category ?? '').trim().toLowerCase();
  const typeNorm = (params.jobType ?? '').trim().toLowerCase();

  const filtered = rows
    .map((job) => {
      const distanceKm =
        typeof params.lat === 'number' && typeof params.lng === 'number'
          ? Number(haversineKm(params.lat, params.lng, job.lat, job.lng).toFixed(1))
          : undefined;
      return {
        ...job,
        createdAt: new Date(job.createdAt),
        applicantCount: appCount[job.id] ?? 0,
        distanceKm,
      };
    })
    .filter((job) => {
      if (cityNorm && cityNorm !== 'all' && cityNorm !== 'all india') {
        const locHaystack =
          `${job.city} ${job.state} ${job.locality} ${job.address} ${job.pincode}`.toLowerCase();
        if (!locHaystack.includes(cityNorm)) return false;
      }
      if (catNorm && catNorm !== 'all') {
        const catHaystack = `${job.category} ${job.title}`.toLowerCase();
        if (!catHaystack.includes(catNorm)) return false;
      }
      if (typeNorm && typeNorm !== 'all') {
        if (job.jobType.toLowerCase() !== typeNorm) return false;
      }
      if (qNorm) {
        const tokens = qNorm.split(/\s+/).filter(Boolean);
        const haystack = [
          job.title,
          job.companyName,
          job.category,
          job.city,
          job.state,
          job.locality,
          job.address,
          job.pincode,
          job.workMode,
          job.experience,
          ...(job.requiredLanguages ?? []),
          ...(job.benefits ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }
      if (
        typeof params.maxDistanceKm === 'number' &&
        params.maxDistanceKm > 0 &&
        typeof job.distanceKm === 'number'
      ) {
        if (job.distanceKm > params.maxDistanceKm) return false;
      }
      return true;
    });

  if (typeof params.lat === 'number' && typeof params.lng === 'number') {
    filtered.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  return filtered;
}

export function localSaveDiscoveredJobs(
  jobs: Array<{
    title: string;
    companyName: string;
    category: string;
    jobType: string;
    salaryMinInr: number;
    salaryMaxInr: number;
    salaryPeriod: string;
    incentives: string | null;
    positions: number;
    gender: string;
    education: string;
    experience: string;
    shiftTiming: string;
    workingDays: string;
    workMode: string;
    resumeRequired: boolean;
    requiredLanguages: string[];
    benefits: string[];
    address: string;
    locality: string;
    city: string;
    state: string;
    pincode: string;
    lat: number;
    lng: number;
    hrName: string;
    hrPhone: string;
  }>
) {
  if (jobs.length === 0) return [];
  const state = loadStore();
  const existingKeys = new Set(
    state.jobListings.map((e) => `${e.title.toLowerCase()}::${e.city.toLowerCase()}`)
  );
  const toInsert = jobs.filter(
    (j) => !existingKeys.has(`${j.title.toLowerCase()}::${j.city.toLowerCase()}`)
  );
  if (toInsert.length === 0) return [];

  const inserted = toInsert.map((j) => {
    const row: StoredJobListing = {
      id: nextId(state, 'jobListings'),
      ...j,
      employerUid: null,
      isBoosted: false,
      isVerified: true,
      viewsCount: 14,
      status: 'active',
      createdAt: nowIso(),
    };
    state.jobListings.push(row);
    return { ...row, createdAt: new Date(row.createdAt), applicantCount: 0 };
  });
  persistStore(state);
  return inserted;
}

export function localCreateJobListing(params: {
  employerUid: string;
  title: string;
  companyName: string;
  category: string;
  jobType: string;
  salaryMinInr: number;
  salaryMaxInr: number;
  salaryPeriod: string;
  incentives?: string | null;
  positions: number;
  gender?: string;
  education?: string;
  experience?: string;
  shiftTiming?: string;
  workingDays?: string;
  workMode?: string;
  resumeRequired?: boolean;
  requiredLanguages?: string[];
  benefits?: string[];
  address: string;
  locality: string;
  city: string;
  state: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  hrName?: string;
  hrPhone?: string;
  isBoosted?: boolean;
  openingLocations?: OpeningLocationItem[];
  advanceAvailable?: boolean;
  advanceMaxInr?: number;
}) {
  const state = loadStore();
  const matchedCity = INDIA_CITIES.find(
    (c) => c.city.toLowerCase() === params.city.trim().toLowerCase()
  );
  const lat =
    typeof params.lat === 'number' && !Number.isNaN(params.lat)
      ? params.lat
      : matchedCity?.lat ?? 19.076;
  const lng =
    typeof params.lng === 'number' && !Number.isNaN(params.lng)
      ? params.lng
      : matchedCity?.lng ?? 72.8777;

  const inserted: StoredJobListing = {
    id: nextId(state, 'jobListings'),
    employerUid: params.employerUid,
    title: params.title.trim(),
    companyName: params.companyName.trim(),
    category: params.category.trim(),
    jobType: params.jobType || 'full_time',
    salaryMinInr: params.salaryMinInr,
    salaryMaxInr: Math.max(params.salaryMinInr, params.salaryMaxInr),
    salaryPeriod: params.salaryPeriod || 'month',
    incentives: params.incentives?.trim() || null,
    positions: Math.max(1, params.positions),
    gender: params.gender?.trim() || 'Any',
    education: params.education?.trim() || 'Any',
    experience: params.experience?.trim() || 'Fresher welcome',
    shiftTiming: params.shiftTiming?.trim() || '9:00 AM - 6:00 PM',
    workingDays: params.workingDays?.trim() || 'Mon-Sat',
    workMode: params.workMode?.trim() || 'On-Site',
    resumeRequired: Boolean(params.resumeRequired),
    requiredLanguages: params.requiredLanguages?.length
      ? params.requiredLanguages
      : ['Hindi', 'English'],
    benefits: params.benefits?.length ? params.benefits : ['On-Time Salary'],
    address: params.address.trim(),
    locality: params.locality.trim() || params.city.trim(),
    city: params.city.trim(),
    state: params.state.trim() || matchedCity?.state || 'India',
    pincode: params.pincode?.trim() || '',
    lat,
    lng,
    hrName: params.hrName?.trim() || 'HR Desk',
    hrPhone: params.hrPhone?.trim() || '+91 98200 11223',
    isBoosted: Boolean(params.isBoosted),
    isVerified: true,
    viewsCount: 1,
    openingLocations: Array.isArray(params.openingLocations) ? params.openingLocations : [],
    advanceAvailable: params.advanceAvailable !== false,
    advanceMaxInr:
      typeof params.advanceMaxInr === 'number' && params.advanceMaxInr >= 0
        ? Math.round(params.advanceMaxInr)
        : 300,
    status: 'active',
    createdAt: nowIso(),
  };
  state.jobListings.push(inserted);

  const sub = state.employerSubscriptions.find((s) => s.employerUid === params.employerUid);
  if (sub) {
    sub.postsRemaining = Math.max(0, sub.postsRemaining - 1);
    sub.postsUsed += 1;
    sub.updatedAt = nowIso();
  }

  persistStore(state);
  return { ...inserted, applicantCount: 0 };
}

export function localUpdateJobListingStatus(
  jobId: number,
  employerUid: string,
  status: 'active' | 'paused' | 'closed'
) {
  const state = loadStore();
  const job = state.jobListings.find((j) => j.id === jobId && j.employerUid === employerUid);
  if (!job) return null;
  job.status = status;
  persistStore(state);
  return job;
}

export function localBoostJobListing(jobId: number, employerUid: string) {
  const state = loadStore();
  const job = state.jobListings.find((j) => j.id === jobId && j.employerUid === employerUid);
  if (!job) return null;
  job.isBoosted = true;
  const sub = state.employerSubscriptions.find((s) => s.employerUid === employerUid);
  if (sub && sub.creditsRemaining > 0) {
    sub.creditsRemaining = Math.max(0, sub.creditsRemaining - 5);
    sub.creditsUsed += 5;
    sub.updatedAt = nowIso();
  }
  persistStore(state);
  return job;
}

export function localApplyToJob(params: {
  jobId: number;
  applicantUid: string;
  applicantName: string;
  applicantPhone: string;
  applicantGender?: string;
  applicantAge?: number;
  preferredRole?: string;
  applicantLocation: string;
}) {
  const state = loadStore();
  const job = state.jobListings.find((j) => j.id === params.jobId);
  if (!job) return null;

  const existing = state.jobApplications.find(
    (a) =>
      a.jobId === params.jobId &&
      a.applicantUid === params.applicantUid &&
      a.applicantName === params.applicantName.trim()
  );
  if (existing) {
    return { application: { ...existing, job }, alreadyApplied: true };
  }

  const created: StoredJobApplication = {
    id: nextId(state, 'jobApplications'),
    jobId: params.jobId,
    applicantUid: params.applicantUid,
    applicantName: params.applicantName.trim(),
    applicantPhone: params.applicantPhone.trim(),
    applicantGender: params.applicantGender?.trim() || 'Any',
    applicantAge: Math.min(70, Math.max(18, Number(params.applicantAge) || 24)),
    preferredRole: params.preferredRole?.trim() || job.category,
    applicantLocation: params.applicantLocation.trim(),
    status: 'applied',
    hrNote: 'Application received — HR notified',
    appliedAt: nowIso(),
    updatedAt: nowIso(),
  };
  state.jobApplications.push(created);
  job.viewsCount += 1;
  persistStore(state);
  return { application: { ...created, job }, alreadyApplied: false };
}

export function localUpdateApplicationStatus(
  applicationId: number,
  employerUid: string,
  status: 'applied' | 'shortlisted' | 'interview' | 'hired' | 'rejected',
  hrNote?: string
) {
  const state = loadStore();
  const app = state.jobApplications.find((a) => a.id === applicationId);
  if (!app) return null;
  const job = state.jobListings.find(
    (j) => j.id === app.jobId && j.employerUid === employerUid
  );
  if (!job) return null;

  app.status = status;
  if (hrNote?.trim()) {
    app.hrNote = hrNote.trim();
  }
  app.updatedAt = nowIso();
  persistStore(state);
  return app;
}

export function localBookMicroSlot(slotId: number, userUid: string) {
  const state = loadStore();
  const slot = state.microSlots.find((s) => s.id === slotId);
  if (!slot) return null;
  if (slot.status !== 'open' && slot.bookedByUid !== userUid) {
    return { error: 'This slot is already booked.' as const };
  }
  slot.bookedByUid = userUid;
  slot.status = 'booked';
  persistStore(state);
  return { slot };
}

export function localCompleteMicroSlot(slotId: number, userUid: string) {
  const state = loadStore();
  const slot = state.microSlots.find((s) => s.id === slotId);
  if (!slot) return null;
  if (slot.status === 'completed') {
    return { slot, payoutInr: slot.payoutMaxInr, alreadyCompleted: true };
  }

  const payoutInr = Math.round((slot.payoutMinInr + slot.payoutMaxInr) / 2);
  slot.bookedByUid = userUid;
  slot.status = 'completed';

  const myWorker = state.workerProfiles.find((w) => w.userUid === userUid);
  if (myWorker) {
    myWorker.completedShifts += 1;
    myWorker.streakCount += 1;
    myWorker.totalEarningsInr += payoutInr;
  }

  persistStore(state);
  return { slot, payoutInr, alreadyCompleted: false };
}

export function localActivateEmployerPlan(
  employerUid: string,
  planKey: 'launch' | 'posting' | 'database' | 'bundle'
) {
  const planConfigs = {
    launch: { planName: 'Launch Offer (₹199)', addPosts: 3, addCredits: 25 },
    posting: { planName: 'Job Posting Plan (₹499)', addPosts: 10, addCredits: 40 },
    database: { planName: 'Database Unlock Plan (₹699)', addPosts: 5, addCredits: 120 },
    bundle: { planName: 'Pro Bundle Plan (₹999)', addPosts: 20, addCredits: 200 },
  } as const;

  const cfg = planConfigs[planKey];
  const state = loadStore();
  const existing = state.employerSubscriptions.find((s) => s.employerUid === employerUid);

  if (existing) {
    existing.planName = cfg.planName;
    existing.postsRemaining += cfg.addPosts;
    existing.creditsRemaining += cfg.addCredits;
    existing.validUntil = '2027-03-31';
    existing.updatedAt = nowIso();
    persistStore(state);
    return existing;
  }

  const inserted: StoredEmployerSubscription = {
    id: nextId(state, 'employerSubscriptions'),
    employerUid,
    planName: cfg.planName,
    postsRemaining: cfg.addPosts,
    postsUsed: 0,
    creditsRemaining: cfg.addCredits,
    creditsUsed: 0,
    validUntil: '2027-03-31',
    autoRenew: true,
    updatedAt: nowIso(),
  };
  state.employerSubscriptions.push(inserted);
  persistStore(state);
  return inserted;
}

export interface HireOnRoleWithPayInput {
  employerUid: string;
  jobId: number;
  payingAmountInr: number;
  payUnit: 'day' | 'shift' | 'slot' | 'month';
  paymentMode: 'escrow' | 'instant_upi';
  applicationId?: number | null;
  workerId?: number | null;
  candidateName?: string | null;
  candidatePhone?: string | null;
  candidateUpiId?: string | null;
  shiftDate?: string | null;
  shiftTime?: string | null;
  notes?: string | null;
}

export function localHireWorkerOnRoleWithPay(params: HireOnRoleWithPayInput) {
  const state = loadStore();
  const job = state.jobListings.find(
    (j) => j.id === params.jobId && j.employerUid === params.employerUid
  );
  if (!job) {
    throw new Error('Selected role was not found in your employer postings.');
  }

  let site = state.worksites.find((s) => s.ownerUid === params.employerUid);
  if (!site) {
    site = {
      id: nextId(state, 'worksites'),
      ownerUid: params.employerUid,
      businessName: job.companyName,
      gstNumber: '27AAACD1234F1Z5',
      siteManagerName: job.hrName || 'Site Manager',
      address: `${job.address}, ${job.city}`,
      lat: job.lat,
      lng: job.lng,
      geofenceRadiusMeters: 120,
      photoUrl: SITE_IMG_WAREHOUSE,
      createdAt: nowIso(),
    };
    state.worksites.push(site);
  }

  let matchedApp = params.applicationId
    ? state.jobApplications.find(
        (a) => a.id === params.applicationId && a.jobId === job.id
      ) ?? null
    : null;

  let worker = params.workerId
    ? state.workerProfiles.find((w) => w.id === params.workerId) ?? null
    : null;

  const resolvedName =
    worker?.fullName ||
    matchedApp?.applicantName ||
    params.candidateName?.trim() ||
    'Verified Local Worker';
  const resolvedPhone =
    worker?.phone ||
    matchedApp?.applicantPhone ||
    params.candidatePhone?.trim() ||
    '+91 98200 55441';
  const slug = resolvedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '') || 'worker';
  const resolvedUpi =
    params.candidateUpiId?.trim() || worker?.upiId || `${slug}@okaxis`;

  if (!worker) {
    worker = {
      id: nextId(state, 'workerProfiles'),
      userUid: matchedApp?.applicantUid ?? null,
      fullName: resolvedName,
      phone: resolvedPhone,
      kycStatus: 'verified',
      aadhaarLast4: String(1000 + (Math.floor(Math.random() * 8999))),
      selfieUrl: WORKER_IMG_ARJUN,
      skills: [job.category],
      baseLat: job.lat,
      baseLng: job.lng,
      baseArea: `${job.locality}, ${job.city}`,
      attendancePct: 98,
      onTimePct: 96,
      rating: 4.8,
      completedShifts: 12,
      streakCount: 3,
      isTopPro: false,
      upiId: resolvedUpi,
      totalEarningsInr: 0,
      createdAt: nowIso(),
    };
    state.workerProfiles.push(worker);
  } else if (params.candidateUpiId?.trim()) {
    worker.upiId = params.candidateUpiId.trim();
  }

  const isInstant = params.paymentMode === 'instant_upi';
  const platformFeeInr = Math.round(params.payingAmountInr * 0.1);
  const upiReference = isInstant
    ? `UPI-DJ-${Date.now().toString().slice(-6)}-${worker.id}`
    : null;
  const otpCode = generateFourDigitOtp();
  const unitLabel =
    params.payUnit === 'month'
      ? '/month'
      : params.payUnit === 'slot'
        ? '/slot'
        : params.payUnit === 'shift'
          ? '/shift'
          : '/day';
  const shiftTitle = `${job.title} — ${resolvedName} (₹${params.payingAmountInr.toLocaleString('en-IN')}${unitLabel})`;

  const newShift: StoredShift = {
    id: nextId(state, 'shifts'),
    worksiteId: site.id,
    employerUid: params.employerUid,
    title: shiftTitle,
    category: job.category,
    headcountRequired: 1,
    dailyWageInr: params.payingAmountInr,
    shiftDate: params.shiftDate?.trim() || new Date().toISOString().slice(0, 10),
    shiftTime: params.shiftTime?.trim() || job.shiftTiming || '09:00 AM',
    rawPrompt: params.notes?.trim() || `Direct role hire for ${job.title}`,
    radiusKm: 5,
    slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    status: isInstant ? 'completed' : 'active',
    createdAt: nowIso(),
  };
  state.shifts.push(newShift);

  const distKm = Number(
    Math.min(4.8, Math.max(0.4, haversineKm(site.lat, site.lng, worker.baseLat, worker.baseLng))).toFixed(2)
  );
  const newAssignment: StoredShiftAssignment = {
    id: nextId(state, 'shiftAssignments'),
    shiftId: newShift.id,
    workerId: worker.id,
    distanceKm: distKm,
    etaMins: estimateEtaMinutes(distKm),
    matchScore: 98,
    status: isInstant ? 'verified_completed' : 'arrived_geofence',
    otpCode,
    currentLat: site.lat,
    currentLng: site.lng,
    geofenceCheckedInAt: nowIso(),
    otpVerifiedAt: isInstant ? nowIso() : null,
    completedAt: isInstant ? nowIso() : null,
    createdAt: nowIso(),
  };
  state.shiftAssignments.push(newAssignment);

  const newEscrow: StoredEscrowEntry = {
    id: nextId(state, 'escrowLedger'),
    shiftId: newShift.id,
    assignmentId: newAssignment.id,
    employerUid: params.employerUid,
    workerId: worker.id,
    amountInr: params.payingAmountInr,
    platformFeeInr,
    status: isInstant ? 'released' : 'locked',
    upiReference,
    createdAt: nowIso(),
    releasedAt: isInstant ? nowIso() : null,
  };
  state.escrowLedger.push(newEscrow);

  if (isInstant) {
    worker.completedShifts += 1;
    worker.streakCount += 1;
    worker.totalEarningsInr += params.payingAmountInr;
  }

  const paySummaryNote = isInstant
    ? `Hired on ${job.title} · Paid ₹${params.payingAmountInr.toLocaleString('en-IN')}${unitLabel} via UPI (${upiReference})${params.notes?.trim() ? ` · ${params.notes.trim()}` : ''}`
    : `Hired on ${job.title} · ₹${params.payingAmountInr.toLocaleString('en-IN')}${unitLabel} Locked in Escrow (Check-in OTP: ${otpCode})${params.notes?.trim() ? ` · ${params.notes.trim()}` : ''}`;

  if (matchedApp) {
    matchedApp.status = 'hired';
    matchedApp.hrNote = paySummaryNote;
    matchedApp.updatedAt = nowIso();
  }

  persistStore(state);
  return {
    shift: newShift,
    assignment: newAssignment,
    escrow: newEscrow,
    application: matchedApp,
    workerName: resolvedName,
    workerUpiId: resolvedUpi,
    roleTitle: job.title,
    otpCode,
    upiReference,
    workerPayoutInr: params.payingAmountInr,
    platformFeeInr,
    totalEmployerCommitmentInr: params.payingAmountInr + platformFeeInr,
    paymentMode: params.paymentMode,
  };
}

export interface UpsertEkycInput {
  userUid: string;
  fullName: string;
  aadhaarMasked: string;
  aadhaarLast4: string;
  panMasked: string;
  panHolderName: string;
  faceConfidenceScore: number;
  faceSelfieDataUrl: string | null;
  bankAccountHolderName: string;
  bankAccountMasked: string;
  bankIfsc: string;
  bankName: string;
  bankAccountType: string;
  bankNameMatchScore: number;
  upiId: string;
  upiPspLabel: string;
  aadhaarBankLinked: boolean;
  consentAccepted: boolean;
}

export interface RecordActivityInput {
  category: string;
  eventType: string;
  actorUid?: string | null;
  actorEmail?: string | null;
  actorName: string;
  actorRole?: string;
  entityType: string;
  entityId?: string | number | null;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export function localRecordActivityLog(params: RecordActivityInput): StoredActivityLog {
  const state = loadStore();
  if (!Array.isArray(state.activityLogs)) {
    state.activityLogs = [];
  }
  const entry: StoredActivityLog = {
    id: nextId(state, 'activityLogs'),
    category: params.category,
    eventType: params.eventType,
    actorUid: params.actorUid ?? null,
    actorEmail: params.actorEmail ?? null,
    actorName: params.actorName,
    actorRole: params.actorRole ?? 'worker',
    entityType: params.entityType,
    entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
    summary: params.summary,
    metadata: params.metadata ?? {},
    createdAt: nowIso(),
  };
  state.activityLogs.unshift(entry);
  if (state.activityLogs.length > 500) {
    state.activityLogs = state.activityLogs.slice(0, 500);
  }
  persistStore(state);
  return entry;
}

export function localGetEkycVerification(userUid: string): StoredEkycVerification | null {
  const state = loadStore();
  return (state.ekycVerifications ?? []).find((k) => k.userUid === userUid) ?? null;
}

export function localUpsertEkycVerification(params: UpsertEkycInput): StoredEkycVerification {
  const state = loadStore();
  if (!Array.isArray(state.ekycVerifications)) {
    state.ekycVerifications = [];
  }
  const now = nowIso();
  const existing = state.ekycVerifications.find((k) => k.userUid === params.userUid);
  if (existing) {
    existing.fullName = params.fullName;
    existing.aadhaarMasked = params.aadhaarMasked;
    existing.aadhaarVerified = true;
    existing.aadhaarVerifiedAt = now;
    existing.panMasked = params.panMasked;
    existing.panHolderName = params.panHolderName;
    existing.panVerified = true;
    existing.panVerifiedAt = now;
    existing.faceVerified = true;
    existing.faceConfidenceScore = params.faceConfidenceScore;
    existing.faceSelfieDataUrl = params.faceSelfieDataUrl;
    existing.faceVerifiedAt = now;
    existing.bankAccountHolderName = params.bankAccountHolderName;
    existing.bankAccountMasked = params.bankAccountMasked;
    existing.bankIfsc = params.bankIfsc;
    existing.bankName = params.bankName;
    existing.bankAccountType = params.bankAccountType;
    existing.bankVerified = true;
    existing.bankNameMatchScore = params.bankNameMatchScore;
    existing.upiId = params.upiId;
    existing.upiPspLabel = params.upiPspLabel;
    existing.upiVerified = true;
    existing.aadhaarBankLinked = params.aadhaarBankLinked;
    existing.consentAccepted = params.consentAccepted;
    existing.overallStatus = 'verified';
    existing.verifiedAt = now;
    existing.updatedAt = now;
    const worker = state.workerProfiles.find((w) => w.userUid === params.userUid);
    if (worker) {
      worker.fullName = params.fullName;
      worker.aadhaarLast4 = params.aadhaarLast4;
      worker.upiId = params.upiId;
      worker.kycStatus = 'verified';
    }
    persistStore(state);
    return existing;
  }

  const created: StoredEkycVerification = {
    id: nextId(state, 'ekycVerifications'),
    userUid: params.userUid,
    fullName: params.fullName,
    aadhaarMasked: params.aadhaarMasked,
    aadhaarVerified: true,
    aadhaarVerifiedAt: now,
    panMasked: params.panMasked,
    panHolderName: params.panHolderName,
    panVerified: true,
    panVerifiedAt: now,
    faceVerified: true,
    faceConfidenceScore: params.faceConfidenceScore,
    faceSelfieDataUrl: params.faceSelfieDataUrl,
    faceVerifiedAt: now,
    bankAccountHolderName: params.bankAccountHolderName,
    bankAccountMasked: params.bankAccountMasked,
    bankIfsc: params.bankIfsc,
    bankName: params.bankName,
    bankAccountType: params.bankAccountType,
    bankVerified: true,
    bankNameMatchScore: params.bankNameMatchScore,
    upiId: params.upiId,
    upiPspLabel: params.upiPspLabel,
    upiVerified: true,
    aadhaarBankLinked: params.aadhaarBankLinked,
    consentAccepted: params.consentAccepted,
    overallStatus: 'verified',
    verifiedAt: now,
    updatedAt: now,
  };
  state.ekycVerifications.push(created);
  const worker = state.workerProfiles.find((w) => w.userUid === params.userUid);
  if (worker) {
    worker.fullName = params.fullName;
    worker.aadhaarLast4 = params.aadhaarLast4;
    worker.upiId = params.upiId;
    worker.kycStatus = 'verified';
  }
  persistStore(state);
  return created;
}

export function localGetAdminOverview() {
  const state = loadStore();
  const userByUid = new Map(state.users.map((u) => [u.uid, u]));
  const ekycByUid = new Map((state.ekycVerifications ?? []).map((k) => [k.userUid, k]));
  const shiftById = new Map(state.shifts.map((s) => [s.id, s]));
  const worksiteById = new Map(state.worksites.map((s) => [s.id, s]));
  const workerById = new Map(state.workerProfiles.map((w) => [w.id, w]));

  const appCountByJobId: Record<number, number> = {};
  const appCountByUid: Record<string, number> = {};
  for (const app of state.jobApplications) {
    appCountByJobId[app.jobId] = (appCountByJobId[app.jobId] ?? 0) + 1;
    appCountByUid[app.applicantUid] = (appCountByUid[app.applicantUid] ?? 0) + 1;
  }

  const jobsCountByUid: Record<string, number> = {};
  for (const job of state.jobListings) {
    if (job.employerUid) {
      jobsCountByUid[job.employerUid] = (jobsCountByUid[job.employerUid] ?? 0) + 1;
    }
  }

  const sitesCountByUid: Record<string, number> = {};
  for (const site of state.worksites) {
    sitesCountByUid[site.ownerUid] = (sitesCountByUid[site.ownerUid] ?? 0) + 1;
  }

  const jobs = [...state.jobListings]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((j) => ({ ...j, applicantCount: appCountByJobId[j.id] ?? 0 }));
  const jobById = new Map(jobs.map((j) => [j.id, j]));

  const categoryMap = new Map<string, { category: string; total: number; active: number; applications: number }>();
  for (const j of jobs) {
    const existing = categoryMap.get(j.category) ?? {
      category: j.category,
      total: 0,
      active: 0,
      applications: 0,
    };
    existing.total += 1;
    if (j.status === 'active') existing.active += 1;
    existing.applications += j.applicantCount ?? 0;
    categoryMap.set(j.category, existing);
  }
  const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => b.total - a.total);

  const usersSummary = [...state.users]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((u) => {
      const kyc = ekycByUid.get(u.uid);
      return {
        ...u,
        ekycStatus: kyc ? (kyc.overallStatus === 'verified' ? ('verified' as const) : ('pending' as const)) : ('unsubmitted' as const),
        jobsPostedCount: jobsCountByUid[u.uid] ?? 0,
        applicationsCount: appCountByUid[u.uid] ?? 0,
        worksitesCount: sitesCountByUid[u.uid] ?? 0,
      };
    });

  const ekycRecords = [...(state.ekycVerifications ?? [])]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((k) => ({
      ...k,
      userEmail: userByUid.get(k.userUid)?.email ?? k.userUid,
    }));

  const applications = [...state.jobApplications]
    .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt))
    .map((a) => ({
      ...a,
      job: jobById.get(a.jobId),
    }));

  const worksitesList = [...state.worksites]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => ({
      ...s,
      ownerEmail: userByUid.get(s.ownerUid)?.email ?? s.ownerUid,
      ownerName: userByUid.get(s.ownerUid)?.displayName ?? s.siteManagerName,
    }));

  const escrowEntries = [...state.escrowLedger]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((e) => ({
      ...e,
      shiftTitle: shiftById.get(e.shiftId)?.title ?? `Shift #${e.shiftId}`,
      workerName: e.workerId ? workerById.get(e.workerId)?.fullName ?? null : null,
      employerEmail: userByUid.get(e.employerUid)?.email ?? e.employerUid,
      employerName: userByUid.get(e.employerUid)?.displayName ?? 'Employer',
    }));

  const shiftsList = [...state.shifts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((sh) => ({
      id: sh.id,
      title: sh.title,
      category: sh.category,
      headcountRequired: sh.headcountRequired,
      dailyWageInr: sh.dailyWageInr,
      shiftDate: sh.shiftDate,
      shiftTime: sh.shiftTime,
      status: sh.status,
      employerName: userByUid.get(sh.employerUid)?.displayName ?? 'Employer',
      employerEmail: userByUid.get(sh.employerUid)?.email ?? sh.employerUid,
      worksiteName: worksiteById.get(sh.worksiteId)?.businessName ?? `Site #${sh.worksiteId}`,
      createdAt: sh.createdAt,
    }));

  const activityLogsList = [...(state.activityLogs ?? [])].slice(0, 150);

  let escrowLockedInr = 0;
  let escrowReleasedInr = 0;
  let escrowRefundedInr = 0;
  let platformRevenueInr = 0;
  for (const e of state.escrowLedger) {
    if (e.status === 'locked') escrowLockedInr += e.amountInr;
    else if (e.status === 'released') {
      escrowReleasedInr += e.amountInr;
      platformRevenueInr += e.platformFeeInr;
    } else if (e.status === 'refunded') escrowRefundedInr += e.amountInr;
  }

  const reviewsList = [...(state.workReviews ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const redemptionsList = [...(state.rewardRedemptions ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const trainingList = [...(state.workTrainingMaterials ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((m) => ({
      ...m,
      jobTitle: m.jobId ? jobById.get(m.jobId)?.title ?? null : null,
      companyName: m.jobId ? jobById.get(m.jobId)?.companyName ?? null : null,
      employerName: userByUid.get(m.employerUid)?.displayName ?? 'Employer',
    }));
  const avgPlatformRating =
    reviewsList.length > 0
      ? Number((reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length).toFixed(2))
      : 4.85;

  const advancesList = [...(state.advanceRequests ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const totalAdvancePaidInr = advancesList
    .filter((a) => a.status === 'approved_paid')
    .reduce((sum, a) => sum + a.amountInr, 0);

  return {
    metrics: {
      totalUsers: state.users.length,
      totalWorkers: state.workerProfiles.length,
      verifiedWorkers: state.workerProfiles.filter((w) => w.kycStatus === 'verified').length,
      totalEkycRecords: ekycRecords.length,
      verifiedEkycCount: ekycRecords.filter((k) => k.overallStatus === 'verified').length,
      pendingEkycCount: ekycRecords.filter((k) => k.overallStatus !== 'verified').length,
      totalJobs: jobs.length,
      activeJobs: jobs.filter((j) => j.status === 'active').length,
      pausedJobs: jobs.filter((j) => j.status === 'paused').length,
      closedJobs: jobs.filter((j) => j.status === 'closed').length,
      verifiedJobs: jobs.filter((j) => j.isVerified).length,
      boostedJobs: jobs.filter((j) => j.isBoosted).length,
      totalApplications: applications.length,
      hiredApplications: applications.filter((a) => a.status === 'hired').length,
      totalWorksites: worksitesList.length,
      totalShifts: shiftsList.length,
      totalMicroSlots: state.microSlots.length,
      bookedMicroSlots: state.microSlots.filter((s) => s.status !== 'open').length,
      totalActivityEvents: (state.activityLogs ?? []).length,
      totalReviews: reviewsList.length,
      avgPlatformRating,
      totalRewardRedemptions: redemptionsList.length,
      totalTrainingMaterials: trainingList.length,
      totalAdvancePaidInr,
      escrowLockedInr,
      escrowReleasedInr,
      escrowRefundedInr,
      platformRevenueInr,
    },
    categoryBreakdown,
    users: usersSummary,
    ekycRecords,
    jobs,
    applications,
    worksites: worksitesList,
    workers: [...state.workerProfiles].sort((a, b) => b.rating - a.rating),
    escrowEntries,
    microSlots: state.microSlots,
    shifts: shiftsList,
    activityLogs: activityLogsList,
    workReviews: reviewsList,
    rewardRedemptions: redemptionsList,
    trainingMaterials: trainingList,
    advanceRequests: advancesList,
  };
}

export function localAdminModerateJob(
  jobId: number,
  patch: {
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
  }
) {
  const state = loadStore();
  const job = state.jobListings.find((j) => j.id === jobId);
  if (!job) return null;
  if (patch.status) job.status = patch.status;
  if (typeof patch.isVerified === 'boolean') job.isVerified = patch.isVerified;
  if (typeof patch.isBoosted === 'boolean') job.isBoosted = patch.isBoosted;
  if (typeof patch.category === 'string' && patch.category.trim()) {
    job.category = patch.category.trim();
  }
  if (typeof patch.title === 'string' && patch.title.trim()) job.title = patch.title.trim();
  if (typeof patch.companyName === 'string' && patch.companyName.trim()) {
    job.companyName = patch.companyName.trim();
  }
  if (typeof patch.city === 'string' && patch.city.trim()) job.city = patch.city.trim();
  if (typeof patch.locality === 'string' && patch.locality.trim()) {
    job.locality = patch.locality.trim();
  }
  if (typeof patch.salaryMinInr === 'number' && Number.isFinite(patch.salaryMinInr)) {
    job.salaryMinInr = Math.max(100, Math.round(patch.salaryMinInr));
  }
  if (typeof patch.salaryMaxInr === 'number' && Number.isFinite(patch.salaryMaxInr)) {
    job.salaryMaxInr = Math.max(job.salaryMinInr, Math.round(patch.salaryMaxInr));
  }
  if (typeof patch.positions === 'number' && Number.isFinite(patch.positions)) {
    job.positions = Math.max(1, Math.round(patch.positions));
  }
  if (typeof patch.address === 'string' && patch.address.trim()) {
    job.address = patch.address.trim();
  }
  if (typeof patch.hrName === 'string' && patch.hrName.trim()) {
    job.hrName = patch.hrName.trim();
  }
  if (typeof patch.hrPhone === 'string' && patch.hrPhone.trim()) {
    job.hrPhone = patch.hrPhone.trim();
  }
  if (typeof patch.shiftTiming === 'string' && patch.shiftTiming.trim()) {
    job.shiftTiming = patch.shiftTiming.trim();
  }
  persistStore(state);
  return job;
}

export function localAdminDeleteJob(jobId: number) {
  const state = loadStore();
  const idx = state.jobListings.findIndex((j) => j.id === jobId);
  if (idx === -1) return false;
  state.jobListings.splice(idx, 1);
  state.jobApplications = state.jobApplications.filter((a) => a.jobId !== jobId);
  persistStore(state);
  return true;
}

export function localAdminSetEkycStatus(userUid: string, status: 'verified' | 'pending') {
  const state = loadStore();
  const record = (state.ekycVerifications ?? []).find((k) => k.userUid === userUid);
  if (!record) return null;
  const now = nowIso();
  const isVerified = status === 'verified';
  record.overallStatus = status;
  record.aadhaarVerified = isVerified;
  record.panVerified = isVerified;
  record.faceVerified = isVerified;
  record.bankVerified = isVerified && Boolean(record.bankIfsc);
  record.upiVerified = isVerified && Boolean(record.upiId);
  record.verifiedAt = isVerified ? now : null;
  record.updatedAt = now;
  const worker = state.workerProfiles.find((w) => w.userUid === userUid);
  if (worker) {
    worker.kycStatus = status;
  }
  persistStore(state);
  return record;
}

export function localAdminUpdateEkycDetails(
  userUid: string,
  patch: {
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
  }
) {
  const state = loadStore();
  const record = (state.ekycVerifications ?? []).find((k) => k.userUid === userUid);
  if (!record) return null;
  const now = nowIso();
  if (patch.fullName !== undefined && patch.fullName.trim()) record.fullName = patch.fullName.trim();
  if (patch.panHolderName !== undefined) record.panHolderName = patch.panHolderName.trim();
  if (patch.panMasked !== undefined) record.panMasked = patch.panMasked.trim().toUpperCase();
  if (patch.bankAccountHolderName !== undefined) {
    record.bankAccountHolderName = patch.bankAccountHolderName.trim();
  }
  if (patch.bankAccountMasked !== undefined) {
    record.bankAccountMasked = patch.bankAccountMasked.trim();
  }
  if (patch.bankIfsc !== undefined) {
    record.bankIfsc = patch.bankIfsc.trim().toUpperCase();
    record.bankVerified = Boolean(record.bankIfsc);
  }
  if (patch.bankName !== undefined) record.bankName = patch.bankName.trim();
  if (patch.bankAccountType !== undefined) record.bankAccountType = patch.bankAccountType.trim();
  if (patch.upiId !== undefined) {
    record.upiId = patch.upiId.trim().toLowerCase();
    record.upiVerified = Boolean(record.upiId);
  }
  if (typeof patch.aadhaarBankLinked === 'boolean') {
    record.aadhaarBankLinked = patch.aadhaarBankLinked;
  }
  if (patch.overallStatus) {
    record.overallStatus = patch.overallStatus;
    const isVerified = patch.overallStatus === 'verified';
    record.aadhaarVerified = isVerified;
    record.panVerified = isVerified;
    record.faceVerified = isVerified;
    record.verifiedAt = isVerified ? now : null;
  }
  record.updatedAt = now;
  const worker = state.workerProfiles.find((w) => w.userUid === userUid);
  if (worker) {
    if (patch.upiId !== undefined && patch.upiId.trim()) worker.upiId = patch.upiId.trim().toLowerCase();
    if (patch.overallStatus) worker.kycStatus = patch.overallStatus;
  }
  persistStore(state);
  return record;
}

export function localAdminUpdateWorkerVerification(
  workerId: number,
  patch: {
    kycStatus?: 'verified' | 'pending';
    isTopPro?: boolean;
    fullName?: string;
    phone?: string;
    upiId?: string;
    baseArea?: string;
    skills?: string[];
    aadhaarLast4?: string;
  }
) {
  const state = loadStore();
  const worker = state.workerProfiles.find((w) => w.id === workerId);
  if (!worker) return null;
  if (patch.kycStatus) worker.kycStatus = patch.kycStatus;
  if (typeof patch.isTopPro === 'boolean') worker.isTopPro = patch.isTopPro;
  if (typeof patch.fullName === 'string' && patch.fullName.trim()) {
    worker.fullName = patch.fullName.trim();
  }
  if (typeof patch.phone === 'string' && patch.phone.trim()) worker.phone = patch.phone.trim();
  if (typeof patch.upiId === 'string' && patch.upiId.trim()) {
    worker.upiId = patch.upiId.trim().toLowerCase();
  }
  if (typeof patch.baseArea === 'string' && patch.baseArea.trim()) {
    worker.baseArea = patch.baseArea.trim();
  }
  if (Array.isArray(patch.skills) && patch.skills.length > 0) {
    worker.skills = patch.skills.map((s) => s.trim()).filter(Boolean).slice(0, 12);
  }
  if (typeof patch.aadhaarLast4 === 'string' && /^[0-9]{4}$/.test(patch.aadhaarLast4.trim())) {
    worker.aadhaarLast4 = patch.aadhaarLast4.trim();
  }
  persistStore(state);
  return worker;
}

export function localAdminUpdateUserDetails(
  uid: string,
  patch: {
    displayName?: string;
    phone?: string | null;
    activeRole?: 'employer' | 'worker';
  }
) {
  const state = loadStore();
  const user = state.users.find((u) => u.uid === uid);
  if (!user) return null;
  if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
    user.displayName = patch.displayName.trim();
  }
  if (patch.phone !== undefined) {
    user.phone = patch.phone ? patch.phone.trim() : null;
  }
  if (patch.activeRole === 'employer' || patch.activeRole === 'worker') {
    user.activeRole = patch.activeRole;
  }
  persistStore(state);
  return user;
}

export function localAdminUpdateWorksiteDetails(
  worksiteId: number,
  patch: {
    businessName?: string;
    gstNumber?: string;
    siteManagerName?: string;
    address?: string;
    geofenceRadiusMeters?: number;
  }
) {
  const state = loadStore();
  const site = state.worksites.find((s) => s.id === worksiteId);
  if (!site) return null;
  if (typeof patch.businessName === 'string' && patch.businessName.trim()) {
    site.businessName = patch.businessName.trim();
  }
  if (typeof patch.gstNumber === 'string' && patch.gstNumber.trim()) {
    site.gstNumber = patch.gstNumber.trim().toUpperCase();
  }
  if (typeof patch.siteManagerName === 'string' && patch.siteManagerName.trim()) {
    site.siteManagerName = patch.siteManagerName.trim();
  }
  if (typeof patch.address === 'string' && patch.address.trim()) {
    site.address = patch.address.trim();
  }
  if (
    typeof patch.geofenceRadiusMeters === 'number' &&
    Number.isFinite(patch.geofenceRadiusMeters)
  ) {
    site.geofenceRadiusMeters = Math.max(25, Math.min(2000, Math.round(patch.geofenceRadiusMeters)));
  }
  persistStore(state);
  return site;
}

export function localAdminUpdateEscrowStatus(
  escrowId: number,
  status: 'locked' | 'released' | 'refunded'
) {
  const state = loadStore();
  const entry = state.escrowLedger.find((e) => e.id === escrowId);
  if (!entry) return null;
  entry.status = status;
  if (status === 'released') {
    entry.releasedAt = nowIso();
    if (!entry.upiReference) {
      entry.upiReference = `UPI-ADM-${Date.now().toString().slice(-6)}`;
    }
  } else if (status === 'refunded') {
    entry.releasedAt = nowIso();
    entry.upiReference = `RFND-${Date.now().toString().slice(-6)}`;
  } else {
    entry.releasedAt = null;
  }
  persistStore(state);
  return entry;
}

export function localAdminDeleteWorksite(worksiteId: number) {
  const state = loadStore();
  const idx = state.worksites.findIndex((s) => s.id === worksiteId);
  if (idx === -1) return false;
  state.worksites.splice(idx, 1);
  persistStore(state);
  return true;
}

export function buildLocalLeaderboard(
  workers: StoredWorkerProfile[],
  reviews: StoredWorkReview[]
) {
  const reviewCountByWorker = new Map<number, number>();
  for (const r of reviews) {
    if (r.targetType === 'worker' && r.targetWorkerId) {
      reviewCountByWorker.set(
        r.targetWorkerId,
        (reviewCountByWorker.get(r.targetWorkerId) ?? 0) + 1
      );
    }
  }
  return [...workers]
    .map((w) => {
      const rewardPoints =
        typeof w.rewardPoints === 'number'
          ? w.rewardPoints
          : Math.max(400, w.completedShifts * 90 + w.streakCount * 40);
      const lifetimePoints =
        typeof w.lifetimePoints === 'number'
          ? w.lifetimePoints
          : Math.max(rewardPoints, w.completedShifts * 120 + w.streakCount * 55);
      const tierInfo = getRewardTier(lifetimePoints);
      const leaderboardScore = computeLeaderboardScore({
        rating: w.rating,
        completedShifts: w.completedShifts,
        streakCount: w.streakCount,
        attendancePct: w.attendancePct,
        lifetimePoints,
      });
      return {
        workerId: w.id,
        userUid: w.userUid,
        fullName: w.fullName,
        baseArea: w.baseArea,
        selfieUrl: w.selfieUrl,
        skills: w.skills,
        rating: Number(w.rating.toFixed(2)),
        reviewCount: reviewCountByWorker.get(w.id) ?? Math.max(3, Math.floor(w.completedShifts / 3)),
        completedShifts: w.completedShifts,
        streakCount: w.streakCount,
        attendancePct: w.attendancePct,
        totalEarningsInr: w.totalEarningsInr,
        rewardPoints,
        lifetimePoints,
        tier: tierInfo.tier,
        leaderboardScore,
        isTopPro: w.isTopPro,
      };
    })
    .sort((a, b) => b.leaderboardScore - a.leaderboardScore)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export interface SubmitWorkReviewInput {
  workType:
    | 'shift_assignment'
    | 'micro_slot'
    | 'job_application'
    | 'daily_payslip'
    | 'leaderboard_endorsement';
  workRefId: number;
  workTitle: string;
  reviewerUid: string;
  reviewerName: string;
  reviewerRole: 'employer' | 'worker';
  targetType: 'worker' | 'employer';
  targetWorkerId?: number | null;
  targetUid?: string | null;
  targetName: string;
  rating: number;
  tags: string[];
  comment: string;
}

export function localSubmitWorkReview(params: SubmitWorkReviewInput) {
  const state = loadStore();
  if (!Array.isArray(state.workReviews)) state.workReviews = [];
  const dup = state.workReviews.find(
    (r) =>
      r.workType === params.workType &&
      r.workRefId === params.workRefId &&
      r.reviewerRole === params.reviewerRole &&
      r.reviewerUid === params.reviewerUid
  );
  if (dup) {
    return { error: 'You have already submitted feedback for this work item.' as const };
  }

  const pointsAwarded = calculateReviewPoints(params.reviewerRole, params.rating);
  const review: StoredWorkReview = {
    id: nextId(state, 'workReviews'),
    workType: params.workType,
    workRefId: params.workRefId,
    workTitle: params.workTitle.trim().slice(0, 140),
    reviewerUid: params.reviewerUid,
    reviewerName: params.reviewerName.trim().slice(0, 100),
    reviewerRole: params.reviewerRole,
    targetType: params.targetType,
    targetWorkerId: params.targetWorkerId ?? null,
    targetUid: params.targetUid ?? null,
    targetName: params.targetName.trim().slice(0, 120),
    rating: Math.max(1, Math.min(5, Math.round(params.rating))),
    tags: params.tags.slice(0, 6),
    comment: params.comment.trim().slice(0, 500),
    pointsAwarded,
    createdAt: nowIso(),
  };
  state.workReviews.unshift(review);

  // Update worker rating & reward points
  if (params.targetType === 'worker') {
    const worker =
      (params.targetWorkerId
        ? state.workerProfiles.find((w) => w.id === params.targetWorkerId)
        : null) ??
      (params.targetUid ? state.workerProfiles.find((w) => w.userUid === params.targetUid) : null);
    if (worker) {
      const workerReviews = state.workReviews.filter(
        (r) => r.targetType === 'worker' && r.targetWorkerId === worker.id
      );
      const weightedAvg =
        (worker.rating * Math.max(4, worker.completedShifts) +
          workerReviews.reduce((s, r) => s + r.rating, 0)) /
        (Math.max(4, worker.completedShifts) + workerReviews.length);
      worker.rating = Number(Math.min(5, Math.max(1, weightedAvg)).toFixed(2));
      worker.rewardPoints = (worker.rewardPoints ?? 1250) + pointsAwarded;
      worker.lifetimePoints = (worker.lifetimePoints ?? 1850) + pointsAwarded;
      worker.isTopPro = worker.rating >= 4.6 && worker.attendancePct >= 95;
    }
  } else if (params.reviewerRole === 'worker') {
    const myWorker = state.workerProfiles.find((w) => w.userUid === params.reviewerUid);
    if (myWorker) {
      myWorker.rewardPoints = (myWorker.rewardPoints ?? 1250) + pointsAwarded;
      myWorker.lifetimePoints = (myWorker.lifetimePoints ?? 1850) + pointsAwarded;
    }
  }

  persistStore(state);
  return { review };
}

export function localRedeemEmployeeReward(params: {
  userUid: string;
  rewardKey: string;
  upiId?: string;
}) {
  const state = loadStore();
  if (!Array.isArray(state.rewardRedemptions)) state.rewardRedemptions = [];
  const item = REWARD_PROGRAM_CATALOG.find((r) => r.key === params.rewardKey);
  if (!item) {
    return { error: 'Selected reward item is not valid.' as const };
  }
  const worker = state.workerProfiles.find((w) => w.userUid === params.userUid);
  if (!worker) {
    return { error: 'Complete your worker profile first to redeem rewards.' as const };
  }
  const currentPts = worker.rewardPoints ?? 1250;
  if (currentPts < item.pointsCost) {
    return {
      error: `You need ${item.pointsCost - currentPts} more reward points to claim ${item.title}.` as const,
    };
  }
  worker.rewardPoints = currentPts - item.pointsCost;
  if (item.cashValueInr > 0) {
    worker.totalEarningsInr += item.cashValueInr;
  }
  if (item.key === 'priority_shift_pass') {
    worker.isTopPro = true;
  }
  const voucherCode = `DJR-${item.key.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const redemption: StoredRewardRedemption = {
    id: nextId(state, 'rewardRedemptions'),
    userUid: params.userUid,
    workerId: worker.id,
    workerName: worker.fullName,
    rewardKey: item.key,
    rewardTitle: item.title,
    pointsCost: item.pointsCost,
    cashValueInr: item.cashValueInr,
    upiId: params.upiId?.trim() || worker.upiId,
    voucherCode,
    status: 'fulfilled',
    createdAt: nowIso(),
  };
  state.rewardRedemptions.unshift(redemption);
  persistStore(state);
  return { redemption, remainingPoints: worker.rewardPoints };
}

export interface CreateTrainingMaterialInput {
  employerUid: string;
  jobId?: number | null;
  applicationId?: number | null;
  shiftId?: number | null;
  title: string;
  description: string;
  mediaType: 'video' | 'pdf' | 'audio';
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
  dataUrl: string;
  languageCode?: string;
  isRequiredBeforeStart?: boolean;
}

export function localCreateTrainingMaterial(params: CreateTrainingMaterialInput) {
  const state = loadStore();
  if (!Array.isArray(state.workTrainingMaterials)) state.workTrainingMaterials = [];
  const created: StoredWorkTrainingMaterial = {
    id: nextId(state, 'workTrainingMaterials'),
    employerUid: params.employerUid,
    jobId: params.jobId ?? null,
    applicationId: params.applicationId ?? null,
    shiftId: params.shiftId ?? null,
    title: params.title.trim().slice(0, 140),
    description: params.description.trim().slice(0, 500),
    mediaType: params.mediaType,
    mimeType: params.mimeType,
    fileName: params.fileName.trim().slice(0, 180),
    fileSizeBytes: Math.max(0, Math.round(params.fileSizeBytes)),
    dataUrl: params.dataUrl,
    languageCode: params.languageCode || 'en',
    isRequiredBeforeStart: params.isRequiredBeforeStart !== false,
    acknowledgedByUids: [],
    createdAt: nowIso(),
  };
  state.workTrainingMaterials.unshift(created);
  persistStore(state);
  return created;
}

export function localDeleteTrainingMaterial(id: number, employerUid: string) {
  const state = loadStore();
  if (!Array.isArray(state.workTrainingMaterials)) return false;
  const idx = state.workTrainingMaterials.findIndex(
    (m) => m.id === id && m.employerUid === employerUid
  );
  if (idx === -1) return false;
  state.workTrainingMaterials.splice(idx, 1);
  persistStore(state);
  return true;
}

export function localAcknowledgeTrainingMaterial(id: number, userUid: string) {
  const state = loadStore();
  const material = (state.workTrainingMaterials ?? []).find((m) => m.id === id);
  if (!material) return null;
  const already = material.acknowledgedByUids.includes(userUid);
  let pointsAwarded = 0;
  if (!already) {
    material.acknowledgedByUids.push(userUid);
    const worker = state.workerProfiles.find((w) => w.userUid === userUid);
    if (worker) {
      worker.rewardPoints = (worker.rewardPoints ?? 1250) + 30;
      worker.lifetimePoints = (worker.lifetimePoints ?? 1850) + 30;
      pointsAwarded = 30;
    }
    persistStore(state);
  }
  return { material, alreadyAcknowledged: already, pointsAwarded };
}

export interface CreateAdvanceRequestInput {
  workerUid: string;
  workerName: string;
  workerUpiId: string;
  employerUid?: string | null;
  jobId?: number | null;
  shiftId?: number | null;
  workTitle: string;
  purpose: string;
  amountInr: number;
  note?: string;
  autoApprove?: boolean;
}

export function localCreateAdvanceRequest(params: CreateAdvanceRequestInput) {
  const state = loadStore();
  if (!Array.isArray(state.advanceRequests)) state.advanceRequests = [];
  const now = nowIso();
  const autoPaid = Boolean(params.autoApprove);
  const upiReference = autoPaid ? `UPI-ADV-${Date.now().toString().slice(-6)}` : null;
  const created: StoredAdvanceRequest = {
    id: nextId(state, 'advanceRequests'),
    workerUid: params.workerUid,
    workerName: params.workerName.trim().slice(0, 120),
    workerUpiId: params.workerUpiId.trim().slice(0, 120),
    employerUid: params.employerUid ?? null,
    jobId: params.jobId ?? null,
    shiftId: params.shiftId ?? null,
    workTitle: params.workTitle.trim().slice(0, 160),
    purpose: params.purpose,
    amountInr: Math.max(50, Math.min(5000, Math.round(params.amountInr))),
    note: (params.note ?? '').trim().slice(0, 300),
    status: autoPaid ? 'approved_paid' : 'pending',
    upiReference,
    approvedAt: autoPaid ? now : null,
    createdAt: now,
  };
  state.advanceRequests.unshift(created);
  persistStore(state);
  return created;
}

export function localUpdateAdvanceRequestStatus(
  id: number,
  employerUid: string,
  status: 'approved_paid' | 'rejected'
) {
  const state = loadStore();
  const req = (state.advanceRequests ?? []).find((a) => a.id === id);
  if (!req) return null;
  req.status = status;
  if (!req.employerUid) req.employerUid = employerUid;
  if (status === 'approved_paid') {
    req.upiReference = `UPI-ADV-${Date.now().toString().slice(-6)}`;
    req.approvedAt = nowIso();
    const worker = state.workerProfiles.find((w) => w.userUid === req.workerUid);
    if (worker) {
      worker.totalEarningsInr += req.amountInr;
    }
  }
  persistStore(state);
  return req;
}


