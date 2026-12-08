import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface GroundingCitation {
  title: string;
  uri: string;
  source: 'web' | 'maps';
}

export interface OpeningLocationItem {
  openingNo: number;
  label: string;
  locality: string;
  city: string;
  address: string;
  pincode?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  activeRole: text('active_role').notNull().default('employer'),
  phone: text('phone'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const worksites = pgTable('worksites', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  businessName: text('business_name').notNull(),
  gstNumber: text('gst_number').notNull(),
  siteManagerName: text('site_manager_name').notNull(),
  address: text('address').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  geofenceRadiusMeters: integer('geofence_radius_meters').notNull().default(120),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workerProfiles = pgTable('worker_profiles', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  kycStatus: text('kyc_status').notNull().default('verified'),
  aadhaarLast4: text('aadhaar_last4').notNull(),
  selfieUrl: text('selfie_url').notNull(),
  skills: jsonb('skills').$type<string[]>().notNull(),
  baseLat: doublePrecision('base_lat').notNull(),
  baseLng: doublePrecision('base_lng').notNull(),
  baseArea: text('base_area').notNull(),
  attendancePct: integer('attendance_pct').notNull().default(98),
  onTimePct: integer('on_time_pct').notNull().default(95),
  rating: doublePrecision('rating').notNull().default(4.8),
  completedShifts: integer('completed_shifts').notNull().default(24),
  streakCount: integer('streak_count').notNull().default(5),
  isTopPro: boolean('is_top_pro').notNull().default(true),
  upiId: text('upi_id').notNull(),
  totalEarningsInr: integer('total_earnings_inr').notNull().default(12500),
  rewardPoints: integer('reward_points').notNull().default(1250),
  lifetimePoints: integer('lifetime_points').notNull().default(1850),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const shifts = pgTable('shifts', {
  id: serial('id').primaryKey(),
  worksiteId: integer('worksite_id')
    .notNull()
    .references(() => worksites.id, { onDelete: 'cascade' }),
  employerUid: text('employer_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  category: text('category').notNull(),
  headcountRequired: integer('headcount_required').notNull(),
  dailyWageInr: integer('daily_wage_inr').notNull(),
  shiftDate: text('shift_date').notNull(),
  shiftTime: text('shift_time').notNull(),
  rawPrompt: text('raw_prompt'),
  radiusKm: doublePrecision('radius_km').notNull().default(5),
  slaDeadlineAt: timestamp('sla_deadline_at').notNull(),
  status: text('status').notNull().default('broadcasting'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const shiftAssignments = pgTable('shift_assignments', {
  id: serial('id').primaryKey(),
  shiftId: integer('shift_id')
    .notNull()
    .references(() => shifts.id, { onDelete: 'cascade' }),
  workerId: integer('worker_id')
    .notNull()
    .references(() => workerProfiles.id, { onDelete: 'cascade' }),
  distanceKm: doublePrecision('distance_km').notNull(),
  etaMins: integer('eta_mins').notNull(),
  matchScore: integer('match_score').notNull(),
  status: text('status').notNull().default('sent'),
  otpCode: text('otp_code').notNull(),
  currentLat: doublePrecision('current_lat').notNull(),
  currentLng: doublePrecision('current_lng').notNull(),
  geofenceCheckedInAt: timestamp('geofence_checked_in_at'),
  otpVerifiedAt: timestamp('otp_verified_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const escrowLedger = pgTable('escrow_ledger', {
  id: serial('id').primaryKey(),
  shiftId: integer('shift_id')
    .notNull()
    .references(() => shifts.id, { onDelete: 'cascade' }),
  assignmentId: integer('assignment_id').references(() => shiftAssignments.id, {
    onDelete: 'set null',
  }),
  employerUid: text('employer_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  workerId: integer('worker_id').references(() => workerProfiles.id, {
    onDelete: 'set null',
  }),
  amountInr: integer('amount_inr').notNull(),
  platformFeeInr: integer('platform_fee_inr').notNull().default(0),
  status: text('status').notNull().default('locked'),
  upiReference: text('upi_reference'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  releasedAt: timestamp('released_at'),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  modelName: text('model_name').notNull(),
  content: text('content').notNull(),
  groundingMode: text('grounding_mode').notNull().default('none'),
  citations: jsonb('citations').$type<GroundingCitation[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const briefingVideos = pgTable('briefing_videos', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  aspectRatio: text('aspect_ratio').notNull().default('16:9'),
  status: text('status').notNull().default('completed'),
  mimeType: text('mime_type').notNull().default('video/mp4'),
  videoBase64: text('video_base64'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const jobListings = pgTable('job_listings', {
  id: serial('id').primaryKey(),
  employerUid: text('employer_uid').references(() => users.uid, { onDelete: 'set null' }),
  title: text('title').notNull(),
  companyName: text('company_name').notNull(),
  category: text('category').notNull(),
  jobType: text('job_type').notNull().default('full_time'),
  salaryMinInr: integer('salary_min_inr').notNull(),
  salaryMaxInr: integer('salary_max_inr').notNull(),
  salaryPeriod: text('salary_period').notNull().default('month'),
  incentives: text('incentives'),
  positions: integer('positions').notNull().default(5),
  gender: text('gender').notNull().default('Any'),
  education: text('education').notNull().default('Any'),
  experience: text('experience').notNull().default('Fresher / Any'),
  shiftTiming: text('shift_timing').notNull().default('9:00 AM - 6:00 PM'),
  workingDays: text('working_days').notNull().default('Mon-Sat'),
  workMode: text('work_mode').notNull().default('On-Site'),
  resumeRequired: boolean('resume_required').notNull().default(false),
  requiredLanguages: jsonb('required_languages').$type<string[]>().notNull().default([]),
  benefits: jsonb('benefits').$type<string[]>().notNull().default([]),
  address: text('address').notNull(),
  locality: text('locality').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull().default(''),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  hrName: text('hr_name').notNull().default('HR Desk'),
  hrPhone: text('hr_phone').notNull().default('+91 98200 11223'),
  isBoosted: boolean('is_boosted').notNull().default(false),
  isVerified: boolean('is_verified').notNull().default(true),
  viewsCount: integer('views_count').notNull().default(18),
  openingLocations: jsonb('opening_locations').$type<OpeningLocationItem[]>().notNull().default([]),
  advanceAvailable: boolean('advance_available').notNull().default(true),
  advanceMaxInr: integer('advance_max_inr').notNull().default(300),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const jobApplications = pgTable('job_applications', {
  id: serial('id').primaryKey(),
  jobId: integer('job_id')
    .notNull()
    .references(() => jobListings.id, { onDelete: 'cascade' }),
  applicantUid: text('applicant_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  applicantName: text('applicant_name').notNull(),
  applicantPhone: text('applicant_phone').notNull(),
  applicantGender: text('applicant_gender').notNull().default('Any'),
  applicantAge: integer('applicant_age').notNull().default(24),
  preferredRole: text('preferred_role').notNull().default('Any job'),
  applicantLocation: text('applicant_location').notNull(),
  status: text('status').notNull().default('applied'),
  hrNote: text('hr_note'),
  appliedAt: timestamp('applied_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const microSlots = pgTable('micro_slots', {
  id: serial('id').primaryKey(),
  storeName: text('store_name').notNull(),
  area: text('area').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  slotDate: text('slot_date').notNull(),
  timeWindow: text('time_window').notNull(),
  payoutMinInr: integer('payout_min_inr').notNull(),
  payoutMaxInr: integer('payout_max_inr').notNull(),
  isOvertime: boolean('is_overtime').notNull().default(false),
  roleCategory: text('role_category').notNull().default('Delivery Partner'),
  bookedByUid: text('booked_by_uid').references(() => users.uid, { onDelete: 'set null' }),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employerSubscriptions = pgTable('employer_subscriptions', {
  id: serial('id').primaryKey(),
  employerUid: text('employer_uid')
    .notNull()
    .unique()
    .references(() => users.uid, { onDelete: 'cascade' }),
  planName: text('plan_name').notNull().default('Launch Offer'),
  postsRemaining: integer('posts_remaining').notNull().default(5),
  postsUsed: integer('posts_used').notNull().default(1),
  creditsRemaining: integer('credits_remaining').notNull().default(49),
  creditsUsed: integer('credits_used').notNull().default(1),
  validUntil: text('valid_until').notNull().default('2026-12-31'),
  autoRenew: boolean('auto_renew').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ekycVerifications = pgTable('ekyc_verifications', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .unique()
    .references(() => users.uid, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull(),
  aadhaarMasked: text('aadhaar_masked').notNull(),
  aadhaarVerified: boolean('aadhaar_verified').notNull().default(false),
  aadhaarVerifiedAt: timestamp('aadhaar_verified_at'),
  panMasked: text('pan_masked').notNull(),
  panHolderName: text('pan_holder_name').notNull(),
  panVerified: boolean('pan_verified').notNull().default(false),
  panVerifiedAt: timestamp('pan_verified_at'),
  faceVerified: boolean('face_verified').notNull().default(false),
  faceConfidenceScore: integer('face_confidence_score').notNull().default(0),
  faceSelfieDataUrl: text('face_selfie_data_url'),
  faceVerifiedAt: timestamp('face_verified_at'),
  bankAccountHolderName: text('bank_account_holder_name').notNull().default(''),
  bankAccountMasked: text('bank_account_masked').notNull().default(''),
  bankIfsc: text('bank_ifsc').notNull().default(''),
  bankName: text('bank_name').notNull().default(''),
  bankAccountType: text('bank_account_type').notNull().default('savings'),
  bankVerified: boolean('bank_verified').notNull().default(false),
  bankNameMatchScore: integer('bank_name_match_score').notNull().default(0),
  upiId: text('upi_id').notNull().default(''),
  upiPspLabel: text('upi_psp_label').notNull().default(''),
  upiVerified: boolean('upi_verified').notNull().default(false),
  aadhaarBankLinked: boolean('aadhaar_bank_linked').notNull().default(false),
  consentAccepted: boolean('consent_accepted').notNull().default(false),
  overallStatus: text('overall_status').notNull().default('pending'),
  verifiedAt: timestamp('verified_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),
  eventType: text('event_type').notNull(),
  actorUid: text('actor_uid'),
  actorEmail: text('actor_email'),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull().default('worker'),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  summary: text('summary').notNull(),
  metadata: jsonb('metadata').$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workReviews = pgTable('work_reviews', {
  id: serial('id').primaryKey(),
  workType: text('work_type').notNull(),
  workRefId: integer('work_ref_id').notNull(),
  workTitle: text('work_title').notNull(),
  reviewerUid: text('reviewer_uid').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  targetType: text('target_type').notNull(),
  targetWorkerId: integer('target_worker_id').references(() => workerProfiles.id, {
    onDelete: 'set null',
  }),
  targetUid: text('target_uid'),
  targetName: text('target_name').notNull(),
  rating: integer('rating').notNull(),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  comment: text('comment').notNull().default(''),
  pointsAwarded: integer('points_awarded').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rewardRedemptions = pgTable('reward_redemptions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  workerId: integer('worker_id').references(() => workerProfiles.id, {
    onDelete: 'set null',
  }),
  workerName: text('worker_name').notNull(),
  rewardKey: text('reward_key').notNull(),
  rewardTitle: text('reward_title').notNull(),
  pointsCost: integer('points_cost').notNull(),
  cashValueInr: integer('cash_value_inr').notNull().default(0),
  upiId: text('upi_id').notNull().default(''),
  voucherCode: text('voucher_code').notNull(),
  status: text('status').notNull().default('fulfilled'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workTrainingMaterials = pgTable('work_training_materials', {
  id: serial('id').primaryKey(),
  employerUid: text('employer_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  jobId: integer('job_id').references(() => jobListings.id, { onDelete: 'cascade' }),
  applicationId: integer('application_id').references(() => jobApplications.id, {
    onDelete: 'set null',
  }),
  shiftId: integer('shift_id').references(() => shifts.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  mediaType: text('media_type').notNull(),
  mimeType: text('mime_type').notNull(),
  fileName: text('file_name').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  dataUrl: text('data_url').notNull(),
  languageCode: text('language_code').notNull().default('en'),
  isRequiredBeforeStart: boolean('is_required_before_start').notNull().default(true),
  acknowledgedByUids: jsonb('acknowledged_by_uids').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const advanceRequests = pgTable('advance_requests', {
  id: serial('id').primaryKey(),
  workerUid: text('worker_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  workerName: text('worker_name').notNull(),
  workerUpiId: text('worker_upi_id').notNull(),
  employerUid: text('employer_uid'),
  jobId: integer('job_id').references(() => jobListings.id, { onDelete: 'set null' }),
  shiftId: integer('shift_id').references(() => shifts.id, { onDelete: 'set null' }),
  workTitle: text('work_title').notNull(),
  purpose: text('purpose').notNull(),
  amountInr: integer('amount_inr').notNull(),
  note: text('note').notNull().default(''),
  status: text('status').notNull().default('pending'),
  upiReference: text('upi_reference'),
  approvedAt: timestamp('approved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  worksites: many(worksites),
  shifts: many(shifts),
  workerProfiles: many(workerProfiles),
  chatMessages: many(chatMessages),
  briefingVideos: many(briefingVideos),
  jobListings: many(jobListings),
  jobApplications: many(jobApplications),
}));

export const worksitesRelations = relations(worksites, ({ one, many }) => ({
  owner: one(users, {
    fields: [worksites.ownerUid],
    references: [users.uid],
  }),
  shifts: many(shifts),
}));

export const shiftsRelations = relations(shifts, ({ one, many }) => ({
  worksite: one(worksites, {
    fields: [shifts.worksiteId],
    references: [worksites.id],
  }),
  employer: one(users, {
    fields: [shifts.employerUid],
    references: [users.uid],
  }),
  assignments: many(shiftAssignments),
  escrowEntries: many(escrowLedger),
}));

export const shiftAssignmentsRelations = relations(shiftAssignments, ({ one }) => ({
  shift: one(shifts, {
    fields: [shiftAssignments.shiftId],
    references: [shifts.id],
  }),
  worker: one(workerProfiles, {
    fields: [shiftAssignments.workerId],
    references: [workerProfiles.id],
  }),
}));

export const escrowLedgerRelations = relations(escrowLedger, ({ one }) => ({
  shift: one(shifts, {
    fields: [escrowLedger.shiftId],
    references: [shifts.id],
  }),
  worker: one(workerProfiles, {
    fields: [escrowLedger.workerId],
    references: [workerProfiles.id],
  }),
}));

export const jobListingsRelations = relations(jobListings, ({ one, many }) => ({
  employer: one(users, {
    fields: [jobListings.employerUid],
    references: [users.uid],
  }),
  applications: many(jobApplications),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  job: one(jobListings, {
    fields: [jobApplications.jobId],
    references: [jobListings.id],
  }),
  applicant: one(users, {
    fields: [jobApplications.applicantUid],
    references: [users.uid],
  }),
}));
