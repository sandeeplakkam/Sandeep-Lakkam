export type UserRole = 'employer' | 'worker';

export type ShiftCategory =
  | 'Construction'
  | 'Warehouse'
  | 'Catering'
  | 'Carpentry'
  | 'Electrical'
  | 'Painting';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  activeRole: UserRole;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Worksite {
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

export interface WorkerProfile {
  id: number;
  userUid: string | null;
  fullName: string;
  phone: string;
  kycStatus: 'pending' | 'verified';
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

export type AssignmentStatus =
  | 'sent'
  | 'accepted'
  | 'en_route'
  | 'arrived_geofence'
  | 'checked_in'
  | 'verified_completed';

export interface ShiftAssignmentWithWorker {
  id: number;
  shiftId: number;
  workerId: number;
  distanceKm: number;
  etaMins: number;
  matchScore: number;
  status: AssignmentStatus;
  otpCode: string;
  currentLat: number;
  currentLng: number;
  geofenceCheckedInAt: string | null;
  otpVerifiedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  worker: WorkerProfile;
}

export interface ShiftWithDetails {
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
  worksite: Worksite;
  assignments: ShiftAssignmentWithWorker[];
}

export interface EscrowLedgerEntry {
  id: number;
  shiftId: number;
  assignmentId: number | null;
  employerUid: string;
  workerId: number | null;
  amountInr: number;
  platformFeeInr: number;
  status: 'locked' | 'released' | 'refunded';
  upiReference: string | null;
  createdAt: string;
  releasedAt: string | null;
  shiftTitle?: string;
  workerName?: string | null;
}

export interface GroundingCitation {
  title: string;
  uri: string;
  source: 'web' | 'maps';
}

export interface ChatMessageRecord {
  id: number;
  userUid: string;
  role: 'user' | 'model';
  modelName: string;
  content: string;
  groundingMode: 'none' | 'search' | 'maps';
  citations: GroundingCitation[];
  createdAt: string;
}

export interface BriefingVideoRecord {
  id: number;
  userUid: string;
  title: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  status: string;
  mimeType: string;
  videoBase64: string | null;
  createdAt: string;
}

export interface ImageValidationResult {
  url: string;
  reachable: boolean;
  statusCode?: number;
  contentType?: string;
  contentLength?: number;
  latencyMs?: number;
  dimensions?: { width: number; height: number };
  reason?: string;
  checkedAt: string;
}

export interface ParsedShiftDraft {
  title: string;
  category: ShiftCategory;
  headcountRequired: number;
  dailyWageInr: number;
  shiftDate: string;
  shiftTime: string;
  notes: string;
}

export type JobType = 'full_time' | 'part_time' | 'daily_wage' | 'micro_slot' | 'overtime';

export type JobSalaryPeriod = 'month' | 'day' | 'slot' | 'hour';

export type ApplicationStatus = 'applied' | 'shortlisted' | 'interview' | 'hired' | 'rejected';

export interface OpeningLocationItem {
  openingNo: number;
  label: string;
  locality: string;
  city: string;
  address: string;
  pincode?: string;
  lat?: number;
  lng?: number;
}

export interface JobListingRecord {
  id: number;
  employerUid: string | null;
  title: string;
  companyName: string;
  category: string;
  jobType: JobType;
  salaryMinInr: number;
  salaryMaxInr: number;
  salaryPeriod: JobSalaryPeriod;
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
  status: 'active' | 'paused' | 'closed';
  createdAt: string;
  applicantCount?: number;
  distanceKm?: number;
}

export interface JobApplicationWithJob {
  id: number;
  jobId: number;
  applicantUid: string;
  applicantName: string;
  applicantPhone: string;
  applicantGender: string;
  applicantAge: number;
  preferredRole: string;
  applicantLocation: string;
  status: ApplicationStatus;
  hrNote: string | null;
  appliedAt: string;
  updatedAt: string;
  job?: JobListingRecord;
}

export interface MicroSlotRecord {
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
  status: 'open' | 'booked' | 'checked_in' | 'completed';
  createdAt: string;
}

export interface EmployerSubscriptionRecord {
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

export interface EkycVerificationRecord {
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
  bankAccountType: 'savings' | 'current' | string;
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

export type WorkReviewType =
  | 'shift_assignment'
  | 'micro_slot'
  | 'job_application'
  | 'daily_payslip'
  | 'leaderboard_endorsement';

export interface WorkReviewRecord {
  id: number;
  workType: WorkReviewType;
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

export interface RewardRedemptionRecord {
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
  status: 'fulfilled' | 'processing' | string;
  createdAt: string;
}

export interface EmployeeLeaderboardEntry {
  rank: number;
  workerId: number;
  userUid: string | null;
  fullName: string;
  baseArea: string;
  selfieUrl: string;
  skills: string[];
  rating: number;
  reviewCount: number;
  completedShifts: number;
  streakCount: number;
  attendancePct: number;
  totalEarningsInr: number;
  rewardPoints: number;
  lifetimePoints: number;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  leaderboardScore: number;
  isTopPro: boolean;
}

export type TrainingMediaType = 'video' | 'pdf' | 'audio';

export interface WorkTrainingMaterialRecord {
  id: number;
  employerUid: string;
  jobId: number | null;
  applicationId: number | null;
  shiftId: number | null;
  title: string;
  description: string;
  mediaType: TrainingMediaType;
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
  dataUrl: string;
  languageCode: string;
  isRequiredBeforeStart: boolean;
  acknowledgedByUids: string[];
  createdAt: string;
  jobTitle?: string | null;
  companyName?: string | null;
  employerName?: string | null;
}

export type AdvancePurpose = 'petrol' | 'travel' | 'meals' | 'tools' | 'emergency';

export interface AdvanceRequestRecord {
  id: number;
  workerUid: string;
  workerName: string;
  workerUpiId: string;
  employerUid: string | null;
  jobId: number | null;
  shiftId: number | null;
  workTitle: string;
  purpose: AdvancePurpose | string;
  amountInr: number;
  note: string;
  status: 'pending' | 'approved_paid' | 'rejected' | string;
  upiReference: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export type DeliveryDocumentType = 'transit_dc' | 'received_copy' | 'weighment_slip';

export type DeliveryDocumentStatus = 'uploaded' | 'verified' | 'flagged';

export interface DeliveryDocumentRecord {
  id: number;
  shiftId: number | null;
  assignmentId: number | null;
  microSlotId: number | null;
  uploadedByUid: string;
  uploadedByName: string;
  uploadedByRole: 'worker' | 'employer';
  employerUid: string | null;
  docType: DeliveryDocumentType;
  docNumber: string;
  partyName: string;
  vehicleNumber: string;
  lrNumber: string;
  productDescription: string;
  godownName: string;
  billingRef: string;
  deliveryLocation: string;
  deliveryDate: string;
  grossWeightKg: number | null;
  tareWeightKg: number | null;
  netWeightKg: number | null;
  weighbridgeName: string;
  receiverName: string;
  receiverPhone: string;
  remarks: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  dataUrl: string;
  status: DeliveryDocumentStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface TallyBridgeConfig {
  serverUrl: string;
  companyName: string;
  wagesLedgerName: string;
  escrowLedgerName: string;
  petrolAdvanceLedgerName: string;
  platformFeeLedgerName: string;
  cgstLedgerName: string;
  sgstLedgerName: string;
  bankLedgerName: string;
  deliveryPartyLedgerName: string;
  defaultGodown: string;
  defaultVoucherSeries: string;
  autoIncludeDeliveryNotes: boolean;
  lastSyncedAt: string | null;
  lastSyncSummary: string | null;
}

export type AdminAccessRole = 'primary_admin' | 'co_admin' | 'viewer';

export interface ViewerEntry {
  phone: string;
  name: string;
  email?: string;
}

export interface AdminAccessConfig {
  primaryAdminEmail: string;
  coAdminEmails: string[];
  viewerEntries: ViewerEntry[];
  viewerEmails: string[];
  maxViewers: 3 | 4;
  allowAnyUserAsViewer: boolean;
  coAdminCanEditBills: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface WorkspaceBootstrap {
  user: UserProfile;
  isAdmin?: boolean;
  accessRole?: AdminAccessRole | null;
  canEditBills?: boolean;
  accessConfig?: AdminAccessConfig;
  ekyc: EkycVerificationRecord | null;
  worksites: Worksite[];
  workers: WorkerProfile[];
  myWorkerProfile: WorkerProfile | null;
  shifts: ShiftWithDetails[];
  escrowEntries: EscrowLedgerEntry[];
  chatMessages: ChatMessageRecord[];
  briefingVideos: BriefingVideoRecord[];
  jobListings: JobListingRecord[];
  myEmployerJobs: JobListingRecord[];
  myApplications: JobApplicationWithJob[];
  employerApplications: JobApplicationWithJob[];
  microSlots: MicroSlotRecord[];
  employerSubscription: EmployerSubscriptionRecord | null;
  workReviews?: WorkReviewRecord[];
  leaderboard?: EmployeeLeaderboardEntry[];
  myRewardRedemptions?: RewardRedemptionRecord[];
  trainingMaterials?: WorkTrainingMaterialRecord[];
  advanceRequests?: AdvanceRequestRecord[];
  deliveryDocuments?: DeliveryDocumentRecord[];
  platformSettings?: PlatformBankGstConfig;
}

export interface AdminUserSummary extends UserProfile {
  ekycStatus: 'verified' | 'pending' | 'unsubmitted';
  jobsPostedCount: number;
  applicationsCount: number;
  worksitesCount: number;
}

export type ActivityLogCategory =
  | 'auth'
  | 'ekyc'
  | 'jobs'
  | 'applications'
  | 'shops'
  | 'escrow'
  | 'shifts'
  | 'reviews'
  | 'rewards'
  | 'training'
  | 'advances'
  | 'admin';

export interface ActivityLogRecord {
  id: number;
  category: ActivityLogCategory;
  eventType: string;
  actorUid: string | null;
  actorEmail: string | null;
  actorName: string;
  actorRole: 'worker' | 'employer' | 'admin' | 'system';
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface AdminShiftSummary {
  id: number;
  title: string;
  category: string;
  headcountRequired: number;
  dailyWageInr: number;
  shiftDate: string;
  shiftTime: string;
  status: string;
  employerName: string;
  employerEmail: string;
  worksiteName: string;
  createdAt: string;
}

export interface PlatformBankGstConfig {
  companyLegalName: string;
  tradeName: string;
  gstin: string;
  panNumber: string;
  tanNumber: string;
  cinOrUdyam: string;
  registeredAddress: string;
  stateName: string;
  stateCode: string;
  gstRatePct: number;
  platformCommissionPct: number;
  bankAccountHolderName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankName: string;
  bankBranch: string;
  bankAccountType: 'Current' | 'Escrow Nodal' | 'Savings';
  platformUpiId: string;
  escrowPartnerName: string;
  invoicePrefix: string;
  supportEmail: string;
  supportPhone: string;
  emergencyHelpline: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AdminOverviewData {
  metrics: {
    totalUsers: number;
    totalWorkers: number;
    verifiedWorkers: number;
    totalEkycRecords: number;
    verifiedEkycCount: number;
    pendingEkycCount: number;
    totalJobs: number;
    activeJobs: number;
    pausedJobs: number;
    closedJobs: number;
    verifiedJobs: number;
    boostedJobs: number;
    totalApplications: number;
    hiredApplications: number;
    totalWorksites: number;
    totalShifts: number;
    totalMicroSlots: number;
    bookedMicroSlots: number;
    totalActivityEvents: number;
    totalReviews?: number;
    avgPlatformRating?: number;
    totalRewardRedemptions?: number;
    totalTrainingMaterials?: number;
    totalAdvancePaidInr?: number;
    escrowLockedInr: number;
    escrowReleasedInr: number;
    escrowRefundedInr: number;
    platformRevenueInr: number;
  };
  categoryBreakdown: {
    category: string;
    total: number;
    active: number;
    applications: number;
  }[];
  users: AdminUserSummary[];
  ekycRecords: (EkycVerificationRecord & { userEmail: string })[];
  jobs: JobListingRecord[];
  applications: JobApplicationWithJob[];
  worksites: (Worksite & { ownerEmail: string; ownerName: string })[];
  workers: WorkerProfile[];
  escrowEntries: (EscrowLedgerEntry & { employerEmail: string; employerName: string })[];
  microSlots: MicroSlotRecord[];
  shifts: AdminShiftSummary[];
  activityLogs: ActivityLogRecord[];
  workReviews?: WorkReviewRecord[];
  rewardRedemptions?: RewardRedemptionRecord[];
  trainingMaterials?: WorkTrainingMaterialRecord[];
  advanceRequests?: AdvanceRequestRecord[];
  platformSettings?: PlatformBankGstConfig;
  accessConfig?: AdminAccessConfig;
  viewerAccessRole?: AdminAccessRole | null;
  viewerCanEditBills?: boolean;
}

