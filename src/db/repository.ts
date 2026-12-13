import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from './index.ts';
import {
  localAcceptShiftAssignment,
  localActivateEmployerPlan,
  localAdminDeleteJob,
  localAdminDeleteWorksite,
  localAdminModerateJob,
  localAdminSetEkycStatus,
  localAdminUpdateEkycDetails,
  localAdminUpdateEscrowStatus,
  localAdminUpdateUserDetails,
  localAdminUpdateWorkerVerification,
  localAdminUpdateWorksiteDetails,
  localApplyToJob,
  localBookMicroSlot,
  localBoostJobListing,
  localClearChatHistory,
  localCompleteMicroSlot,
  localCompleteShiftAndReleaseUpi,
  localCreateJobListing,
  localCreateShiftWithEscrowAndBroadcast,
  localCreateWorksite,
  localDeleteUserAccountData,
  localEnsureWorkspaceSeeded,
  localGetAdminOverview,
  localGetEkycVerification,
  localGetOrCreateUser,
  localGetWorkspaceBootstrap,
  localHireWorkerOnRoleWithPay,
  localMoveWorkerTowardGeofence,
  localRecordActivityLog,
  localSaveBriefingVideo,
  localSaveChatMessage,
  localSaveDiscoveredJobs,
  localSearchPanIndiaJobs,
  localUpdateApplicationStatus,
  localUpdateJobListingStatus,
  localUpdateUserRole,
  localUpsertEkycVerification,
  localUpsertMyWorkerProfile,
  localAcknowledgeTrainingMaterial,
  localCreateAdvanceRequest,
  localCreateTrainingMaterial,
  localDeleteTrainingMaterial,
  localRedeemEmployeeReward,
  localSubmitWorkReview,
  localUpdateAdvanceRequestStatus,
  localVerifyAssignmentOtp,
  type CreateAdvanceRequestInput,
  type CreateTrainingMaterialInput,
  type HireOnRoleWithPayInput,
  type RecordActivityInput,
  type SubmitWorkReviewInput,
  type UpsertEkycInput,
} from './localStore.ts';
import {
  activityLogs,
  advanceRequests,
  briefingVideos,
  chatMessages,
  ekycVerifications,
  employerSubscriptions,
  escrowLedger,
  type GroundingCitation,
  jobApplications,
  jobListings,
  microSlots,
  type OpeningLocationItem,
  rewardRedemptions,
  shiftAssignments,
  shifts,
  users,
  workerProfiles,
  workReviews,
  worksites,
  workTrainingMaterials,
} from './schema.ts';
import { broadcastAdminActivity } from '../lib/adminEventBus.ts';
import {
  calculateReviewPoints,
  computeLeaderboardScore,
  getRewardTier,
  REWARD_PROGRAM_CATALOG,
} from '../lib/rewardsCatalog.ts';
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

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database operation failed (${context}):`, error);
  throw new Error(`Unable to complete ${context}. Please try again.`, {
    cause: error,
  });
}

export async function deleteUserAccountData(uid: string): Promise<{ deleted: boolean }> {
  if (!isPostgresConfigured()) {
    return localDeleteUserAccountData(uid);
  }
  try {
    await db.delete(ekycVerifications).where(eq(ekycVerifications.userUid, uid));
    await db.delete(chatMessages).where(eq(chatMessages.userUid, uid));
    await db.delete(briefingVideos).where(eq(briefingVideos.userUid, uid));
    await db.delete(jobApplications).where(eq(jobApplications.applicantUid, uid));
    await db.delete(rewardRedemptions).where(eq(rewardRedemptions.userUid, uid));
    await db.delete(employerSubscriptions).where(eq(employerSubscriptions.employerUid, uid));
    await db.delete(workerProfiles).where(eq(workerProfiles.userUid, uid));
    await db.delete(users).where(eq(users.uid, uid));
    return { deleted: true };
  } catch (error) {
    wrapDbError('delete user account data', error);
  }
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
}) {
  if (!isPostgresConfigured()) {
    return localGetOrCreateUser(params);
  }
  try {
    const safeEmail = params.email?.trim() || `${params.uid}@dailyjobs.local`;
    const safeDisplayName =
      params.displayName?.trim() || safeEmail.split('@')[0] || 'Daily Jobs Member';
    const result = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        avatarUrl: params.avatarUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          displayName: safeDisplayName,
          ...(params.avatarUrl ? { avatarUrl: params.avatarUrl } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    wrapDbError('user profile sync', error);
  }
}

export async function updateUserRole(uid: string, activeRole: 'employer' | 'worker') {
  if (!isPostgresConfigured()) {
    return localUpdateUserRole(uid, activeRole);
  }
  try {
    const result = await db
      .update(users)
      .set({ activeRole })
      .where(eq(users.uid, uid))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    wrapDbError('role switch', error);
  }
}

export async function ensureWorkspaceSeeded(userUid: string, displayName: string) {
  if (!isPostgresConfigured()) {
    localEnsureWorkspaceSeeded(userUid, displayName);
    return;
  }
  try {
    // 1. Ensure shared local hyperlocal worker pool exists (Mumbai BKC / Andheri 5km radius)
    const existingWorkers = await db.select().from(workerProfiles);
    let poolWorkers = existingWorkers;

    if (existingWorkers.length === 0) {
      poolWorkers = await db
        .insert(workerProfiles)
        .values([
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
        ])
        .returning();
    }

    // 2. Ensure this user has their own linked worker profile for seamless Worker Mode switching
    const existingMyWorker = await db
      .select()
      .from(workerProfiles)
      .where(eq(workerProfiles.userUid, userUid));

    if (existingMyWorker.length === 0) {
      const safeHandle = displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'worker';
      await db.insert(workerProfiles).values({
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
      });
    }

    // 3. Ensure this employer has initial worksites, shifts, escrow locks, and live assignments
    const existingSites = await db
      .select()
      .from(worksites)
      .where(eq(worksites.ownerUid, userUid));

    if (existingSites.length === 0) {
      const insertedSites = await db
        .insert(worksites)
        .values([
          {
            ownerUid: userUid,
            businessName: 'Bharat Infraworks — BKC Tower C',
            gstNumber: '27AABCB4819K1Z5',
            siteManagerName: displayName || 'Vikram Kulkarni',
            address: 'Plot G-42, Bandra Kurla Complex, Mumbai 400051',
            lat: 19.0653,
            lng: 72.8681,
            geofenceRadiusMeters: 120,
            photoUrl: SITE_IMG_CONSTRUCTION,
          },
          {
            ownerUid: userUid,
            businessName: 'Logistix India — Andheri East Fulfillment Bay',
            gstNumber: '27AADCL9021M1Z2',
            siteManagerName: 'Meera Nair',
            address: 'SEEPZ Central Road, MIDC Andheri East, Mumbai 400093',
            lat: 19.1155,
            lng: 72.8697,
            geofenceRadiusMeters: 130,
            photoUrl: SITE_IMG_WAREHOUSE,
          },
        ])
        .returning();

      const bkcSite = insertedSites[0];
      const andheriSite = insertedSites[1];
      const todayStr = new Date().toISOString().slice(0, 10);
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

      const insertedShifts = await db
        .insert(shifts)
        .values([
          {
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
            slaDeadlineAt: new Date(Date.now() + 14 * 60 * 1000),
            status: 'active',
          },
          {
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
            slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000),
            status: 'broadcasting',
          },
        ])
        .returning();

      const shift1 = insertedShifts[0];
      const shift2 = insertedShifts[1];
      const allWorkers = await db.select().from(workerProfiles);
      const myWorker = allWorkers.find((w) => w.userUid === userUid) ?? allWorkers[0];
      const ramesh = allWorkers.find((w) => w.fullName.includes('Ramesh')) ?? allWorkers[0];
      const arjun = allWorkers.find((w) => w.fullName.includes('Arjun')) ?? allWorkers[1] ?? allWorkers[0];
      const priya = allWorkers.find((w) => w.fullName.includes('Priya')) ?? allWorkers[1] ?? allWorkers[0];

      // Shift 1 assignments: Ramesh inside 100m geofence (OTP ready), Arjun en route, user's own worker profile invited
      const rameshDist = haversineKm(bkcSite.lat, bkcSite.lng, ramesh.baseLat, ramesh.baseLng);
      const arjunDist = haversineKm(bkcSite.lat, bkcSite.lng, arjun.baseLat, arjun.baseLng);
      const myDist = haversineKm(bkcSite.lat, bkcSite.lng, myWorker.baseLat, myWorker.baseLng);

      const createdAssignments = await db
        .insert(shiftAssignments)
        .values([
          {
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
            // Inside 120m geofence of BKC site
            currentLat: Number((bkcSite.lat + 0.0004).toFixed(6)),
            currentLng: Number((bkcSite.lng + 0.0003).toFixed(6)),
            geofenceCheckedInAt: new Date(),
          },
          {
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
            currentLat: interpolateCoordinates(arjun.baseLat, arjun.baseLng, bkcSite.lat, bkcSite.lng, 0.45).lat,
            currentLng: interpolateCoordinates(arjun.baseLat, arjun.baseLng, bkcSite.lat, bkcSite.lng, 0.45).lng,
          },
          {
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
          },
          {
            shiftId: shift2.id,
            workerId: priya.id,
            distanceKm: haversineKm(andheriSite.lat, andheriSite.lng, priya.baseLat, priya.baseLng),
            etaMins: estimateEtaMinutes(
              haversineKm(andheriSite.lat, andheriSite.lng, priya.baseLat, priya.baseLng)
            ),
            matchScore: 96,
            status: 'accepted',
            otpCode: '2940',
            currentLat: priya.baseLat,
            currentLng: priya.baseLng,
          },
          {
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
          },
        ])
        .returning();

      // Escrow locks for both shifts + one settled UPI payout example
      await db.insert(escrowLedger).values([
        {
          shiftId: shift1.id,
          assignmentId: createdAssignments[0].id,
          employerUid: userUid,
          workerId: ramesh.id,
          amountInr: 650,
          platformFeeInr: 65,
          status: 'locked',
        },
        {
          shiftId: shift1.id,
          assignmentId: createdAssignments[1].id,
          employerUid: userUid,
          workerId: arjun.id,
          amountInr: 650,
          platformFeeInr: 65,
          status: 'locked',
        },
        {
          shiftId: shift1.id,
          assignmentId: createdAssignments[2].id,
          employerUid: userUid,
          workerId: myWorker.id,
          amountInr: 650,
          platformFeeInr: 65,
          status: 'locked',
        },
        {
          shiftId: shift2.id,
          assignmentId: createdAssignments[3].id,
          employerUid: userUid,
          workerId: priya.id,
          amountInr: 700,
          platformFeeInr: 70,
          status: 'locked',
        },
      ]);
    }

    // 4. Seed global Pan-India jobs catalog once
    const existingJobsCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobListings);

    if ((existingJobsCount[0]?.count ?? 0) === 0) {
      await db.insert(jobListings).values(
        PAN_INDIA_SEED_JOBS.map((job) => ({
          ...job,
          employerUid: null,
        }))
      );
    } else {
      // Idempotently backfill newly added Beautician, Spa, Spy, Kirana, WFH, Night Shift, Nurse & Cook jobs
      const existingTitlesRows = await db
        .select({ title: jobListings.title })
        .from(jobListings)
        .where(
          inArray(
            jobListings.title,
            BEAUTICIAN_SPA_SPY_SEED_JOBS.map((j) => j.title)
          )
        );
      const existingTitles = new Set(existingTitlesRows.map((r) => r.title));
      const missingJobs = BEAUTICIAN_SPA_SPY_SEED_JOBS.filter(
        (job) => !existingTitles.has(job.title)
      );
      if (missingJobs.length > 0) {
        await db.insert(jobListings).values(
          missingJobs.map((job) => ({
            ...job,
            employerUid: null,
          }))
        );
      }
    }

    // 5. Ensure this employer owns 2 active jobs so Employer Dashboard is immediately populated
    const existingEmployerJobs = await db
      .select()
      .from(jobListings)
      .where(eq(jobListings.employerUid, userUid));

    if (existingEmployerJobs.length === 0) {
      const createdMyJobs = await db
        .insert(jobListings)
        .values([
          {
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
          },
          {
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
          },
        ])
        .returning();

      // Seed 2 realistic sample applicants for the employer's first job so Applicants tab works out of the box
      if (createdMyJobs[0]) {
        await db.insert(jobApplications).values([
          {
            jobId: createdMyJobs[0].id,
            applicantUid: userUid,
            applicantName: 'Ramesh Patil',
            applicantPhone: '+91 98201 44120',
            applicantGender: 'Male',
            applicantAge: 26,
            preferredRole: 'Delivery Boy',
            applicantLocation: 'Kurla West, Mumbai',
            status: 'shortlisted',
            hrNote: 'Verified Aadhaar KYC · 98% attendance score',
          },
          {
            jobId: createdMyJobs[0].id,
            applicantUid: userUid,
            applicantName: 'Priya Deshmukh',
            applicantPhone: '+91 98204 77319',
            applicantGender: 'Female',
            applicantAge: 24,
            preferredRole: 'Warehouse',
            applicantLocation: 'Andheri East, Mumbai',
            status: 'applied',
            hrNote: 'Available for immediate start',
          },
        ]);
      }
    }

    // 6. Seed 2-hour micro-slots & OT once globally
    const existingSlotsCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(microSlots);

    if ((existingSlotsCount[0]?.count ?? 0) === 0) {
      const todayDate = new Date().toISOString().slice(0, 10);
      const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      await db.insert(microSlots).values(buildSeedMicroSlots(todayDate, tomorrowDate));
    }

    // 7. Ensure employer subscription record exists
    await db
      .insert(employerSubscriptions)
      .values({
        employerUid: userUid,
        planName: 'Launch Offer',
        postsRemaining: 5,
        postsUsed: 2,
        creditsRemaining: 49,
        creditsUsed: 1,
        validUntil: '2026-12-31',
        autoRenew: true,
      })
      .onConflictDoNothing();
  } catch (error) {
    wrapDbError('workspace initialization', error);
  }
}

export async function getWorkspaceBootstrap(userUid: string) {
  if (!isPostgresConfigured()) {
    return localGetWorkspaceBootstrap(userUid);
  }
  try {
    const [userRow] = await db.select().from(users).where(eq(users.uid, userUid));
    if (!userRow) return null;

    const userWorksites = await db
      .select()
      .from(worksites)
      .where(eq(worksites.ownerUid, userUid))
      .orderBy(desc(worksites.createdAt));

    const allWorkers = await db
      .select()
      .from(workerProfiles)
      .orderBy(desc(workerProfiles.isTopPro), desc(workerProfiles.rating));

    const myWorkerProfile =
      allWorkers.find((w) => w.userUid === userUid) ?? null;

    const userShifts = await db
      .select()
      .from(shifts)
      .where(eq(shifts.employerUid, userUid))
      .orderBy(desc(shifts.createdAt));

    const shiftIds = userShifts.map((s) => s.id);
    const assignmentsRows =
      shiftIds.length > 0
        ? await db
            .select()
            .from(shiftAssignments)
            .where(inArray(shiftAssignments.shiftId, shiftIds))
            .orderBy(desc(shiftAssignments.matchScore))
        : [];

    const workerById: Record<number, (typeof allWorkers)[number]> = {};
    for (const w of allWorkers) workerById[w.id] = w;

    const worksiteById: Record<number, (typeof userWorksites)[number]> = {};
    for (const s of userWorksites) worksiteById[s.id] = s;

    const shiftById: Record<number, (typeof userShifts)[number]> = {};
    for (const s of userShifts) shiftById[s.id] = s;

    const hydratedShifts = userShifts
      .map((shift) => {
        const site = worksiteById[shift.worksiteId];
        if (!site) return null;
        const shiftAssigns = assignmentsRows
          .filter((a) => a.shiftId === shift.id && workerById[a.workerId])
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

    const escrowRows = await db
      .select()
      .from(escrowLedger)
      .where(eq(escrowLedger.employerUid, userUid))
      .orderBy(desc(escrowLedger.createdAt));

    const hydratedEscrow = escrowRows.map((entry) => ({
      ...entry,
      shiftTitle: shiftById[entry.shiftId]?.title ?? `Shift #${entry.shiftId}`,
      workerName: entry.workerId ? workerById[entry.workerId]?.fullName ?? null : null,
    }));

    const messages = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.userUid, userUid))
      .orderBy(chatMessages.createdAt);

    const videos = await db
      .select()
      .from(briefingVideos)
      .where(eq(briefingVideos.userUid, userUid))
      .orderBy(desc(briefingVideos.createdAt));

    const allJobs = await db
      .select()
      .from(jobListings)
      .orderBy(desc(jobListings.isBoosted), desc(jobListings.createdAt));

    const allApps = await db
      .select()
      .from(jobApplications)
      .orderBy(desc(jobApplications.appliedAt));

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

    const slotsRows = await db
      .select()
      .from(microSlots)
      .orderBy(microSlots.slotDate, microSlots.id);

    const [subRow] = await db
      .select()
      .from(employerSubscriptions)
      .where(eq(employerSubscriptions.employerUid, userUid));

    const [ekycRow] = await db
      .select()
      .from(ekycVerifications)
      .where(eq(ekycVerifications.userUid, userUid));

    const [allReviews, myRedemptionsRows, allTrainingRows, allUsersBasic, allAdvanceRows] =
      await Promise.all([
        db.select().from(workReviews).orderBy(desc(workReviews.createdAt)).limit(150),
        db
          .select()
          .from(rewardRedemptions)
          .where(eq(rewardRedemptions.userUid, userUid))
          .orderBy(desc(rewardRedemptions.createdAt)),
        db
          .select()
          .from(workTrainingMaterials)
          .orderBy(desc(workTrainingMaterials.createdAt))
          .limit(120),
        db.select({ uid: users.uid, displayName: users.displayName }).from(users),
        db.select().from(advanceRequests).orderBy(desc(advanceRequests.createdAt)).limit(100),
      ]);

    const visibleAdvances = allAdvanceRows.filter(
      (a) => a.workerUid === userUid || a.employerUid === userUid || !a.employerUid
    );

    const userNameByUid = new Map(allUsersBasic.map((u) => [u.uid, u.displayName]));
    const reviewCountByWorker = new Map<number, number>();
    for (const r of allReviews) {
      if (r.targetType === 'worker' && r.targetWorkerId) {
        reviewCountByWorker.set(
          r.targetWorkerId,
          (reviewCountByWorker.get(r.targetWorkerId) ?? 0) + 1
        );
      }
    }

    const leaderboard = [...allWorkers]
      .map((w) => {
        const rPts = typeof w.rewardPoints === 'number' ? w.rewardPoints : 1250;
        const lPts =
          typeof w.lifetimePoints === 'number'
            ? w.lifetimePoints
            : Math.max(rPts, w.completedShifts * 120 + w.streakCount * 55);
        const tierInfo = getRewardTier(lPts);
        const leaderboardScore = computeLeaderboardScore({
          rating: w.rating,
          completedShifts: w.completedShifts,
          streakCount: w.streakCount,
          attendancePct: w.attendancePct,
          lifetimePoints: lPts,
        });
        return {
          workerId: w.id,
          userUid: w.userUid,
          fullName: w.fullName,
          baseArea: w.baseArea,
          selfieUrl: w.selfieUrl,
          skills: w.skills,
          rating: Number(w.rating.toFixed(2)),
          reviewCount:
            reviewCountByWorker.get(w.id) ?? Math.max(3, Math.floor(w.completedShifts / 3)),
          completedShifts: w.completedShifts,
          streakCount: w.streakCount,
          attendancePct: w.attendancePct,
          totalEarningsInr: w.totalEarningsInr,
          rewardPoints: rPts,
          lifetimePoints: lPts,
          tier: tierInfo.tier,
          leaderboardScore,
          isTopPro: w.isTopPro,
        };
      })
      .sort((a, b) => b.leaderboardScore - a.leaderboardScore)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    const trainingMaterials = allTrainingRows.map((m) => ({
      ...m,
      jobTitle: m.jobId ? jobById[m.jobId]?.title ?? null : null,
      companyName: m.jobId ? jobById[m.jobId]?.companyName ?? null : null,
      employerName: userNameByUid.get(m.employerUid) ?? 'Employer',
    }));

    return {
      user: userRow,
      ekyc: ekycRow ?? null,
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
      employerSubscription: subRow ?? null,
      workReviews: allReviews,
      leaderboard,
      myRewardRedemptions: myRedemptionsRows,
      trainingMaterials,
      advanceRequests: visibleAdvances,
    };
  } catch (error) {
    wrapDbError('workspace bootstrap', error);
  }
}

export async function createWorksite(params: {
  ownerUid: string;
  businessName: string;
  gstNumber: string;
  siteManagerName: string;
  address: string;
  lat: number;
  lng: number;
  geofenceRadiusMeters?: number;
  photoUrl?: string | null;
}) {
  if (!isPostgresConfigured()) {
    return localCreateWorksite(params);
  }
  try {
    const result = await db
      .insert(worksites)
      .values({
        ownerUid: params.ownerUid,
        businessName: params.businessName.trim(),
        gstNumber: params.gstNumber.trim().toUpperCase(),
        siteManagerName: params.siteManagerName.trim(),
        address: params.address.trim(),
        lat: params.lat,
        lng: params.lng,
        geofenceRadiusMeters: params.geofenceRadiusMeters ?? 120,
        photoUrl: params.photoUrl?.trim() || SITE_IMG_CONSTRUCTION,
      })
      .returning();
    return result[0];
  } catch (error) {
    wrapDbError('worksite creation', error);
  }
}

export async function upsertMyWorkerProfile(params: {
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
}) {
  if (!isPostgresConfigured()) {
    return localUpsertMyWorkerProfile(params);
  }
  try {
    const existing = await db
      .select()
      .from(workerProfiles)
      .where(eq(workerProfiles.userUid, params.userUid));

    if (existing.length > 0) {
      const updated = await db
        .update(workerProfiles)
        .set({
          fullName: params.fullName.trim(),
          phone: params.phone.trim(),
          aadhaarLast4: params.aadhaarLast4.slice(-4),
          kycStatus: 'verified',
          selfieUrl: params.selfieUrl.trim(),
          skills: params.skills,
          baseArea: params.baseArea.trim(),
          baseLat: params.baseLat,
          baseLng: params.baseLng,
          upiId: params.upiId.trim(),
        })
        .where(eq(workerProfiles.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(workerProfiles)
      .values({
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
        upiId: params.upiId.trim(),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('worker profile update', error);
  }
}

export async function createShiftWithEscrowAndBroadcast(params: {
  employerUid: string;
  worksiteId: number;
  title: string;
  category: string;
  headcountRequired: number;
  dailyWageInr: number;
  shiftDate: string;
  shiftTime: string;
  rawPrompt?: string | null;
  priorityBroadcastFeeInr?: number;
}) {
  if (!isPostgresConfigured()) {
    return localCreateShiftWithEscrowAndBroadcast(params);
  }
  try {
    const [site] = await db
      .select()
      .from(worksites)
      .where(
        and(eq(worksites.id, params.worksiteId), eq(worksites.ownerUid, params.employerUid))
      );

    if (!site) {
      throw new Error('Selected worksite was not found.');
    }

    const [newShift] = await db
      .insert(shifts)
      .values({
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
        slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000),
        status: 'broadcasting',
      })
      .returning();

    // Find workers strictly within 5km radius (fallback to closest 3 if user pinned a distant city)
    const allWorkers = await db.select().from(workerProfiles);
    const ranked = allWorkers
      .map((worker) => {
        const rawDist = haversineKm(site.lat, site.lng, worker.baseLat, worker.baseLng);
        // If user pinned a worksite in a completely different city, position hyperlocal pool around that site
        const effectiveDist = rawDist <= 5 ? rawDist : Number((0.6 + (worker.id % 4) * 0.9).toFixed(2));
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
        // Calculate starting coordinates within 5km if site is outside Mumbai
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

    // Always include the user's own worker profile so they can accept it in Worker Mode
    const targetCount = Math.min(allWorkers.length, Math.max(params.headcountRequired + 1, 3));
    const selected = ranked.slice(0, targetCount);
    const myWorkerEntry = ranked.find((r) => r.worker.userUid === params.employerUid);
    if (myWorkerEntry && !selected.some((s) => s.worker.id === myWorkerEntry.worker.id)) {
      selected[selected.length - 1] = myWorkerEntry;
    }

    const createdAssignments = await db
      .insert(shiftAssignments)
      .values(
        selected.map((item) => ({
          shiftId: newShift.id,
          workerId: item.worker.id,
          distanceKm: item.distanceKm,
          etaMins: item.etaMins,
          matchScore: item.matchScore,
          status: 'sent',
          otpCode: generateFourDigitOtp(),
          currentLat: item.startLat,
          currentLng: item.startLng,
        }))
      )
      .returning();

    // Lock full pre-authorized UPI escrow for required headcount (12% take-rate + optional priority broadcast)
    const totalWageCommitment = params.headcountRequired * params.dailyWageInr;
    const priorityFee =
      params.priorityBroadcastFeeInr === 50 || params.priorityBroadcastFeeInr === 75
        ? params.priorityBroadcastFeeInr
        : 0;
    const platformFee = Math.round(totalWageCommitment * 0.12) + priorityFee;

    await db.insert(escrowLedger).values({
      shiftId: newShift.id,
      assignmentId: createdAssignments[0]?.id ?? null,
      employerUid: params.employerUid,
      workerId: null,
      amountInr: totalWageCommitment,
      platformFeeInr: platformFee,
      status: 'locked',
    });

    return {
      shift: newShift,
      assignmentsCount: createdAssignments.length,
      escrowLockedInr: totalWageCommitment,
      platformFeeInr: platformFee,
      priorityBroadcastFeeInr: priorityFee,
    };
  } catch (error) {
    wrapDbError('shift creation and escrow lock', error);
  }
}

async function getOwnedAssignmentContext(assignmentId: number, userUid: string) {
  const [assignment] = await db
    .select()
    .from(shiftAssignments)
    .where(eq(shiftAssignments.id, assignmentId));
  if (!assignment) return null;

  const [shift] = await db
    .select()
    .from(shifts)
    .where(eq(shifts.id, assignment.shiftId));
  if (!shift) return null;

  const [worker] = await db
    .select()
    .from(workerProfiles)
    .where(eq(workerProfiles.id, assignment.workerId));

  // Authorize shift employer OR the assigned worker
  if (shift.employerUid !== userUid && worker?.userUid !== userUid) {
    return null;
  }

  const [site] = await db
    .select()
    .from(worksites)
    .where(eq(worksites.id, shift.worksiteId));

  return { assignment, shift, site, worker };
}

export async function acceptShiftAssignment(assignmentId: number, userUid: string) {
  if (!isPostgresConfigured()) {
    return localAcceptShiftAssignment(assignmentId, userUid);
  }
  try {
    const ctx = await getOwnedAssignmentContext(assignmentId, userUid);
    if (!ctx) return null;

    const [updated] = await db
      .update(shiftAssignments)
      .set({ status: 'en_route' })
      .where(eq(shiftAssignments.id, assignmentId))
      .returning();

    await db
      .update(shifts)
      .set({ status: 'active' })
      .where(eq(shifts.id, ctx.shift.id));

    return updated;
  } catch (error) {
    wrapDbError('shift acceptance', error);
  }
}

export async function moveWorkerTowardGeofence(
  assignmentId: number,
  userUid: string,
  arriveNow = true,
  deviceCoords?: { lat: number; lng: number } | null
) {
  if (!isPostgresConfigured()) {
    return localMoveWorkerTowardGeofence(assignmentId, userUid, arriveNow);
  }
  try {
    const ctx = await getOwnedAssignmentContext(assignmentId, userUid);
    if (!ctx || !ctx.site) return null;

    const nextCoord = deviceCoords
      ? {
          lat: Number(deviceCoords.lat.toFixed(6)),
          lng: Number(deviceCoords.lng.toFixed(6)),
        }
      : arriveNow
        ? {
            lat: Number((ctx.site.lat + 0.00025).toFixed(6)),
            lng: Number((ctx.site.lng - 0.0002).toFixed(6)),
          }
        : interpolateCoordinates(
            ctx.assignment.currentLat,
            ctx.assignment.currentLng,
            ctx.site.lat,
            ctx.site.lng,
            0.6
          );

    const meters = haversineMeters(
      ctx.site.lat,
      ctx.site.lng,
      nextCoord.lat,
      nextCoord.lng
    );
    const radiusMeters = Math.max(50, Math.min(150, ctx.site.geofenceRadiusMeters || 100));
    const insideGeofence = meters <= radiusMeters;

    const [updated] = await db
      .update(shiftAssignments)
      .set({
        currentLat: nextCoord.lat,
        currentLng: nextCoord.lng,
        distanceKm: Number((meters / 1000).toFixed(2)),
        etaMins: insideGeofence ? 0 : estimateEtaMinutes(meters / 1000),
        status: insideGeofence ? 'arrived_geofence' : 'en_route',
        geofenceCheckedInAt: insideGeofence ? new Date() : ctx.assignment.geofenceCheckedInAt,
      })
      .where(eq(shiftAssignments.id, assignmentId))
      .returning();

    return {
      assignment: updated,
      distanceMeters: meters,
      geofenceRadiusMeters: radiusMeters,
      insideGeofence,
    };
  } catch (error) {
    wrapDbError('geofence update', error);
  }
}

export async function instantLockJobAsShift(params: {
  jobId: number;
  userUid: string;
  slotDurationHours: 2 | 4 | 8;
  workerLat?: number;
  workerLng?: number;
}) {
  if (!isPostgresConfigured()) {
    throw new Error('Instant shift lock requires the connected PostgreSQL database.');
  }
  try {
    const [job] = await db
      .select()
      .from(jobListings)
      .where(eq(jobListings.id, params.jobId));
    if (!job) return null;

    const [userRow] = await db.select().from(users).where(eq(users.uid, params.userUid));
    let [worker] = await db
      .select()
      .from(workerProfiles)
      .where(eq(workerProfiles.userUid, params.userUid));

    if (!worker) {
      const [ekycRow] = await db
        .select()
        .from(ekycVerifications)
        .where(eq(ekycVerifications.userUid, params.userUid));
      const [createdWorker] = await db
        .insert(workerProfiles)
        .values({
          userUid: params.userUid,
          fullName: ekycRow?.fullName || userRow?.displayName || 'Daily Worker',
          phone: userRow?.phone || '+91 98200 61500',
          kycStatus: ekycRow?.overallStatus === 'verified' ? 'verified' : 'pending',
          aadhaarLast4: ekycRow?.aadhaarMasked?.slice(-4) || '5492',
          selfieUrl: '/src/assets/images/worker_selfie_arjun_1795499787185.jpg',
          skills: [job.category],
          baseLat: params.workerLat ?? job.lat,
          baseLng: params.workerLng ?? job.lng,
          baseArea: `${job.locality}, ${job.city}`,
          upiId: ekycRow?.upiId || 'worker@upi',
        })
        .returning();
      worker = createdWorker;
    }

    // Derive guaranteed today's shift payout (daily gig or 2-hr / 4-hr micro-slot)
    const baseDaily =
      job.salaryPeriod === 'month'
        ? Math.max(450, Math.min(1200, Math.round(job.salaryMinInr / 24)))
        : job.salaryPeriod === 'slot'
          ? Math.max(200, job.salaryMinInr)
          : job.salaryPeriod === 'hour'
            ? Math.max(120, job.salaryMinInr) * 8
            : Math.max(350, job.salaryMinInr);

    const guaranteedPayoutInr =
      params.slotDurationHours === 2
        ? Math.max(180, Math.min(400, Math.round(baseDaily * 0.38)))
        : params.slotDurationHours === 4
          ? Math.max(300, Math.min(600, Math.round(baseDaily * 0.62)))
          : baseDaily;

    const slotLabel =
      params.slotDurationHours === 2
        ? '2-Hr Micro-Slot (Today)'
        : params.slotDurationHours === 4
          ? '4-Hr Half-Day Shift (Today)'
          : 'Full-Day Shift (Today)';

    const ownerUid = job.employerUid || params.userUid;
    const [existingSite] = await db
      .select()
      .from(worksites)
      .where(
        and(eq(worksites.ownerUid, ownerUid), eq(worksites.businessName, job.companyName))
      );

    let site = existingSite;
    if (!site) {
      const [createdSite] = await db
        .insert(worksites)
        .values({
          ownerUid,
          businessName: job.companyName,
          gstNumber: 'VERIFIED-ESCROW-SITE',
          siteManagerName: job.hrName || 'Site Supervisor',
          address: `${job.address}, ${job.locality}, ${job.city}`,
          lat: job.lat,
          lng: job.lng,
          geofenceRadiusMeters: 100,
        })
        .returning();
      site = createdSite;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const [newShift] = await db
      .insert(shifts)
      .values({
        worksiteId: site.id,
        employerUid: ownerUid,
        title: `${job.title} · ${slotLabel}`,
        category: job.category,
        headcountRequired: 1,
        dailyWageInr: guaranteedPayoutInr,
        shiftDate: todayStr,
        shiftTime: job.shiftTiming || 'Immediate Start (15 min SLA)',
        rawPrompt: `Instant 1-Tap Shift Lock for ${job.companyName}`,
        radiusKm: 5,
        slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000),
        status: 'active',
      })
      .returning();

    const rawDistKm =
      typeof params.workerLat === 'number' && typeof params.workerLng === 'number'
        ? haversineKm(site.lat, site.lng, params.workerLat, params.workerLng)
        : 1.8;
    const effectiveDistKm = Number(Math.min(4.9, Math.max(0.3, rawDistKm)).toFixed(2));
    const otpCode = generateFourDigitOtp();

    const [assignment] = await db
      .insert(shiftAssignments)
      .values({
        shiftId: newShift.id,
        workerId: worker.id,
        distanceKm: effectiveDistKm,
        etaMins: Math.min(15, estimateEtaMinutes(effectiveDistKm)),
        matchScore: 96,
        status: 'en_route',
        otpCode,
        currentLat: params.workerLat ?? Number((site.lat + 0.008).toFixed(6)),
        currentLng: params.workerLng ?? Number((site.lng - 0.006).toFixed(6)),
      })
      .returning();

    const platformFeeInr = Math.round(guaranteedPayoutInr * 0.12);
    const [escrow] = await db
      .insert(escrowLedger)
      .values({
        shiftId: newShift.id,
        assignmentId: assignment.id,
        employerUid: ownerUid,
        workerId: worker.id,
        amountInr: guaranteedPayoutInr,
        platformFeeInr,
        status: 'locked',
        upiReference: `ESCROW-LOCK-${newShift.id}`,
      })
      .returning();

    return {
      shift: newShift,
      assignment,
      worksite: site,
      escrow,
      otpCode,
      guaranteedPayoutInr,
      platformFeeInr,
      geofenceRadiusMeters: site.geofenceRadiusMeters,
      slotLabel,
    };
  } catch (error) {
    wrapDbError('instant shift lock-in', error);
  }
}

export async function verifyAssignmentOtp(
  assignmentId: number,
  userUid: string,
  otpInput: string
) {
  if (!isPostgresConfigured()) {
    return localVerifyAssignmentOtp(assignmentId, userUid, otpInput);
  }
  try {
    const ctx = await getOwnedAssignmentContext(assignmentId, userUid);
    if (!ctx) return { ok: false as const, error: 'Assignment not found.' };

    if (ctx.assignment.otpCode !== otpInput.trim()) {
      return { ok: false as const, error: 'Incorrect 4-digit OTP. Confirm code verbally with the worker.' };
    }

    const [updated] = await db
      .update(shiftAssignments)
      .set({
        status: 'checked_in',
        otpVerifiedAt: new Date(),
        geofenceCheckedInAt: ctx.assignment.geofenceCheckedInAt ?? new Date(),
      })
      .where(eq(shiftAssignments.id, assignmentId))
      .returning();

    return { ok: true as const, assignment: updated };
  } catch (error) {
    wrapDbError('OTP verification', error);
  }
}

export async function completeShiftAndReleaseUpi(assignmentId: number, userUid: string) {
  if (!isPostgresConfigured()) {
    return localCompleteShiftAndReleaseUpi(assignmentId, userUid);
  }
  try {
    const ctx = await getOwnedAssignmentContext(assignmentId, userUid);
    if (!ctx || !ctx.worker) return null;

    if (ctx.assignment.status === 'verified_completed') {
      return { alreadyCompleted: true, assignment: ctx.assignment };
    }

    const upiRef = `UPI${Date.now().toString().slice(-8)}${assignmentId}`;
    const now = new Date();

    const [updatedAssignment] = await db
      .update(shiftAssignments)
      .set({
        status: 'verified_completed',
        completedAt: now,
      })
      .where(eq(shiftAssignments.id, assignmentId))
      .returning();

    // Update existing locked escrow entry for this assignment OR record dedicated UPI payout release
    const existingEntry = await db
      .select()
      .from(escrowLedger)
      .where(
        and(
          eq(escrowLedger.shiftId, ctx.shift.id),
          eq(escrowLedger.assignmentId, assignmentId)
        )
      );

    if (existingEntry.length > 0) {
      await db
        .update(escrowLedger)
        .set({
          workerId: ctx.worker.id,
          amountInr: ctx.shift.dailyWageInr,
          status: 'released',
          upiReference: upiRef,
          releasedAt: now,
        })
        .where(eq(escrowLedger.id, existingEntry[0].id));
    } else {
      await db.insert(escrowLedger).values({
        shiftId: ctx.shift.id,
        assignmentId,
        employerUid: userUid,
        workerId: ctx.worker.id,
        amountInr: ctx.shift.dailyWageInr,
        platformFeeInr: Math.round(ctx.shift.dailyWageInr * 0.1),
        status: 'released',
        upiReference: upiRef,
        releasedAt: now,
      });
    }

    // Credit worker earnings, reward points & Top Pro reliability flywheel
    await db
      .update(workerProfiles)
      .set({
        completedShifts: ctx.worker.completedShifts + 1,
        streakCount: ctx.worker.streakCount + 1,
        totalEarningsInr: ctx.worker.totalEarningsInr + ctx.shift.dailyWageInr,
        rewardPoints: (ctx.worker.rewardPoints ?? 1250) + 120,
        lifetimePoints: (ctx.worker.lifetimePoints ?? 1850) + 120,
        isTopPro: ctx.worker.attendancePct >= 95 && ctx.worker.completedShifts + 1 >= 20,
      })
      .where(eq(workerProfiles.id, ctx.worker.id));

    return {
      alreadyCompleted: false,
      assignment: updatedAssignment,
      upiReference: upiRef,
      amountInr: ctx.shift.dailyWageInr,
      workerUpiId: ctx.worker.upiId,
    };
  } catch (error) {
    wrapDbError('UPI escrow settlement', error);
  }
}

export async function saveChatMessage(params: {
  userUid: string;
  role: 'user' | 'model';
  modelName: string;
  content: string;
  groundingMode: 'none' | 'search' | 'maps';
  citations?: GroundingCitation[];
}) {
  if (!isPostgresConfigured()) {
    return localSaveChatMessage(params);
  }
  try {
    const [inserted] = await db
      .insert(chatMessages)
      .values({
        userUid: params.userUid,
        role: params.role,
        modelName: params.modelName,
        content: params.content,
        groundingMode: params.groundingMode,
        citations: params.citations ?? [],
      })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('chat message persistence', error);
  }
}

export async function clearChatHistory(userUid: string) {
  if (!isPostgresConfigured()) {
    localClearChatHistory(userUid);
    return;
  }
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userUid, userUid));
  } catch (error) {
    wrapDbError('chat history clear', error);
  }
}

export async function saveBriefingVideo(params: {
  userUid: string;
  title: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  mimeType: string;
  videoBase64: string;
}) {
  if (!isPostgresConfigured()) {
    return localSaveBriefingVideo(params);
  }
  try {
    const [inserted] = await db
      .insert(briefingVideos)
      .values({
        userUid: params.userUid,
        title: params.title,
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        status: 'completed',
        mimeType: params.mimeType,
        videoBase64: params.videoBase64,
      })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('briefing video persistence', error);
  }
}

// ---------------------------------------------------------------------------
// Pan-India Jobs, Applications, Micro-Slots & Employer Plans
// ---------------------------------------------------------------------------

export async function searchPanIndiaJobs(params: {
  q?: string;
  city?: string;
  category?: string;
  jobType?: string;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
}) {
  if (!isPostgresConfigured()) {
    return localSearchPanIndiaJobs(params);
  }
  try {
    const rows = await db
      .select()
      .from(jobListings)
      .where(eq(jobListings.status, 'active'))
      .orderBy(desc(jobListings.isBoosted), desc(jobListings.createdAt));

    const allApps = await db.select({ jobId: jobApplications.jobId }).from(jobApplications);
    const appCount: Record<number, number> = {};
    for (const a of allApps) appCount[a.jobId] = (appCount[a.jobId] ?? 0) + 1;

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
          applicantCount: appCount[job.id] ?? 0,
          distanceKm,
        };
      })
      .filter((job) => {
        if (cityNorm && cityNorm !== 'all' && cityNorm !== 'all india') {
          const locHaystack = `${job.city} ${job.state} ${job.locality} ${job.address} ${job.pincode}`.toLowerCase();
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
  } catch (error) {
    wrapDbError('Pan-India job search', error);
  }
}

export async function saveDiscoveredJobs(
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
  if (!isPostgresConfigured()) {
    return localSaveDiscoveredJobs(jobs);
  }
  try {
    if (jobs.length === 0) return [];
    const existing = await db
      .select({ title: jobListings.title, city: jobListings.city })
      .from(jobListings);
    const existingKeys = new Set(
      existing.map((e) => `${e.title.toLowerCase()}::${e.city.toLowerCase()}`)
    );

    const toInsert = jobs.filter(
      (j) => !existingKeys.has(`${j.title.toLowerCase()}::${j.city.toLowerCase()}`)
    );
    if (toInsert.length === 0) return [];

    const inserted = await db
      .insert(jobListings)
      .values(
        toInsert.map((j) => ({
          ...j,
          employerUid: null,
          isBoosted: false,
          isVerified: true,
          viewsCount: 14,
          status: 'active',
        }))
      )
      .returning();

    return inserted.map((row) => ({ ...row, applicantCount: 0 }));
  } catch (error) {
    wrapDbError('saving Pan-India search jobs', error);
  }
}

export async function createJobListing(params: {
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
  if (!isPostgresConfigured()) {
    return localCreateJobListing(params);
  }
  try {
    const matchedCity = INDIA_CITIES.find(
      (c) => c.city.toLowerCase() === params.city.trim().toLowerCase()
    );
    const lat = typeof params.lat === 'number' && !Number.isNaN(params.lat) ? params.lat : matchedCity?.lat ?? 19.076;
    const lng = typeof params.lng === 'number' && !Number.isNaN(params.lng) ? params.lng : matchedCity?.lng ?? 72.8777;

    const [inserted] = await db
      .insert(jobListings)
      .values({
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
        requiredLanguages: params.requiredLanguages?.length ? params.requiredLanguages : ['Hindi', 'English'],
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
      })
      .returning();

    // Update employer subscription usage counters
    const [sub] = await db
      .select()
      .from(employerSubscriptions)
      .where(eq(employerSubscriptions.employerUid, params.employerUid));
    if (sub) {
      await db
        .update(employerSubscriptions)
        .set({
          postsRemaining: Math.max(0, sub.postsRemaining - 1),
          postsUsed: sub.postsUsed + 1,
          updatedAt: new Date(),
        })
        .where(eq(employerSubscriptions.id, sub.id));
    }

    return { ...inserted, applicantCount: 0 };
  } catch (error) {
    wrapDbError('job listing creation', error);
  }
}

export async function updateJobListingStatus(
  jobId: number,
  employerUid: string,
  status: 'active' | 'paused' | 'closed'
) {
  if (!isPostgresConfigured()) {
    return localUpdateJobListingStatus(jobId, employerUid, status);
  }
  try {
    const [updated] = await db
      .update(jobListings)
      .set({ status })
      .where(and(eq(jobListings.id, jobId), eq(jobListings.employerUid, employerUid)))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('job status update', error);
  }
}

export async function boostJobListing(jobId: number, employerUid: string) {
  if (!isPostgresConfigured()) {
    return localBoostJobListing(jobId, employerUid);
  }
  try {
    const [updated] = await db
      .update(jobListings)
      .set({ isBoosted: true })
      .where(and(eq(jobListings.id, jobId), eq(jobListings.employerUid, employerUid)))
      .returning();

    if (!updated) return null;

    const [sub] = await db
      .select()
      .from(employerSubscriptions)
      .where(eq(employerSubscriptions.employerUid, employerUid));
    if (sub && sub.creditsRemaining > 0) {
      await db
        .update(employerSubscriptions)
        .set({
          creditsRemaining: Math.max(0, sub.creditsRemaining - 5),
          creditsUsed: sub.creditsUsed + 5,
          updatedAt: new Date(),
        })
        .where(eq(employerSubscriptions.id, sub.id));
    }

    return updated;
  } catch (error) {
    wrapDbError('job boost', error);
  }
}

export async function applyToJob(params: {
  jobId: number;
  applicantUid: string;
  applicantName: string;
  applicantPhone: string;
  applicantGender?: string;
  applicantAge?: number;
  preferredRole?: string;
  applicantLocation: string;
}) {
  if (!isPostgresConfigured()) {
    return localApplyToJob(params);
  }
  try {
    const [job] = await db
      .select()
      .from(jobListings)
      .where(eq(jobListings.id, params.jobId));
    if (!job) return null;

    const existing = await db
      .select()
      .from(jobApplications)
      .where(
        and(
          eq(jobApplications.jobId, params.jobId),
          eq(jobApplications.applicantUid, params.applicantUid),
          eq(jobApplications.applicantName, params.applicantName.trim())
        )
      );

    if (existing.length > 0) {
      return { application: { ...existing[0], job }, alreadyApplied: true };
    }

    const [created] = await db
      .insert(jobApplications)
      .values({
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
      })
      .returning();

    await db
      .update(jobListings)
      .set({ viewsCount: job.viewsCount + 1 })
      .where(eq(jobListings.id, job.id));

    return { application: { ...created, job }, alreadyApplied: false };
  } catch (error) {
    wrapDbError('job application', error);
  }
}

export async function updateApplicationStatus(
  applicationId: number,
  employerUid: string,
  status: 'applied' | 'shortlisted' | 'interview' | 'hired' | 'rejected',
  hrNote?: string
) {
  if (!isPostgresConfigured()) {
    return localUpdateApplicationStatus(applicationId, employerUid, status, hrNote);
  }
  try {
    const [app] = await db
      .select()
      .from(jobApplications)
      .where(eq(jobApplications.id, applicationId));
    if (!app) return null;

    const [job] = await db
      .select()
      .from(jobListings)
      .where(and(eq(jobListings.id, app.jobId), eq(jobListings.employerUid, employerUid)));
    if (!job) return null;

    const [updated] = await db
      .update(jobApplications)
      .set({
        status,
        hrNote: hrNote?.trim() || app.hrNote,
        updatedAt: new Date(),
      })
      .where(eq(jobApplications.id, applicationId))
      .returning();

    return updated ?? null;
  } catch (error) {
    wrapDbError('application status update', error);
  }
}

export async function bookMicroSlot(slotId: number, userUid: string) {
  if (!isPostgresConfigured()) {
    return localBookMicroSlot(slotId, userUid);
  }
  try {
    const [slot] = await db.select().from(microSlots).where(eq(microSlots.id, slotId));
    if (!slot) return null;
    if (slot.status !== 'open' && slot.bookedByUid !== userUid) {
      return { error: 'This slot is already booked.' as const };
    }
    const [updated] = await db
      .update(microSlots)
      .set({
        bookedByUid: userUid,
        status: 'booked',
      })
      .where(eq(microSlots.id, slotId))
      .returning();
    return { slot: updated };
  } catch (error) {
    wrapDbError('micro-slot booking', error);
  }
}

export async function completeMicroSlot(slotId: number, userUid: string) {
  if (!isPostgresConfigured()) {
    return localCompleteMicroSlot(slotId, userUid);
  }
  try {
    const [slot] = await db.select().from(microSlots).where(eq(microSlots.id, slotId));
    if (!slot) return null;
    if (slot.status === 'completed') {
      return { slot, payoutInr: slot.payoutMaxInr, alreadyCompleted: true };
    }

    const payoutInr = Math.round((slot.payoutMinInr + slot.payoutMaxInr) / 2);

    const [updated] = await db
      .update(microSlots)
      .set({
        bookedByUid: userUid,
        status: 'completed',
      })
      .where(eq(microSlots.id, slotId))
      .returning();

    const [myWorker] = await db
      .select()
      .from(workerProfiles)
      .where(eq(workerProfiles.userUid, userUid));

    if (myWorker) {
      await db
        .update(workerProfiles)
        .set({
          completedShifts: myWorker.completedShifts + 1,
          streakCount: myWorker.streakCount + 1,
          totalEarningsInr: myWorker.totalEarningsInr + payoutInr,
        })
        .where(eq(workerProfiles.id, myWorker.id));
    }

    return { slot: updated, payoutInr, alreadyCompleted: false };
  } catch (error) {
    wrapDbError('micro-slot completion', error);
  }
}

export async function activateEmployerPlan(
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

  if (!isPostgresConfigured()) {
    return localActivateEmployerPlan(employerUid, planKey);
  }

  try {
    const [existing] = await db
      .select()
      .from(employerSubscriptions)
      .where(eq(employerSubscriptions.employerUid, employerUid));

    if (existing) {
      const [updated] = await db
        .update(employerSubscriptions)
        .set({
          planName: cfg.planName,
          postsRemaining: existing.postsRemaining + cfg.addPosts,
          creditsRemaining: existing.creditsRemaining + cfg.addCredits,
          validUntil: '2027-03-31',
          updatedAt: new Date(),
        })
        .where(eq(employerSubscriptions.id, existing.id))
        .returning();
      return updated;
    }

    const [inserted] = await db
      .insert(employerSubscriptions)
      .values({
        employerUid,
        planName: cfg.planName,
        postsRemaining: cfg.addPosts,
        postsUsed: 0,
        creditsRemaining: cfg.addCredits,
        creditsUsed: 0,
        validUntil: '2027-03-31',
        autoRenew: true,
      })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('employer plan activation', error);
  }
}

export async function hireWorkerOnRoleWithPay(params: HireOnRoleWithPayInput) {
  if (!isPostgresConfigured()) {
    return localHireWorkerOnRoleWithPay(params);
  }

  try {
    const [job] = await db
      .select()
      .from(jobListings)
      .where(
        and(eq(jobListings.id, params.jobId), eq(jobListings.employerUid, params.employerUid))
      );

    if (!job) {
      throw new Error('Selected role was not found in your employer postings.');
    }

    const existingSites = await db
      .select()
      .from(worksites)
      .where(eq(worksites.ownerUid, params.employerUid));
    let site = existingSites[0];

    if (!site) {
      const [createdSite] = await db
        .insert(worksites)
        .values({
          ownerUid: params.employerUid,
          businessName: job.companyName,
          gstNumber: '27AAACD1234F1Z5',
          siteManagerName: job.hrName || 'Site Manager',
          address: `${job.address}, ${job.city}`,
          lat: job.lat,
          lng: job.lng,
          geofenceRadiusMeters: 120,
          photoUrl: SITE_IMG_WAREHOUSE,
        })
        .returning();
      site = createdSite;
    }

    let matchedApp = null;
    if (params.applicationId) {
      const [foundApp] = await db
        .select()
        .from(jobApplications)
        .where(
          and(eq(jobApplications.id, params.applicationId), eq(jobApplications.jobId, job.id))
        );
      matchedApp = foundApp ?? null;
    }

    let worker = null;
    if (params.workerId) {
      const [foundWorker] = await db
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.id, params.workerId));
      worker = foundWorker ?? null;
    }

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
    const slug =
      resolvedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') || 'worker';
    const resolvedUpi =
      params.candidateUpiId?.trim() || worker?.upiId || `${slug}@okaxis`;

    if (!worker) {
      const [createdWorker] = await db
        .insert(workerProfiles)
        .values({
          userUid: matchedApp?.applicantUid ?? null,
          fullName: resolvedName,
          phone: resolvedPhone,
          kycStatus: 'verified',
          aadhaarLast4: String(1000 + Math.floor(Math.random() * 8999)),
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
        })
        .returning();
      worker = createdWorker;
    } else if (params.candidateUpiId?.trim() && params.candidateUpiId.trim() !== worker.upiId) {
      const [updatedWorker] = await db
        .update(workerProfiles)
        .set({ upiId: params.candidateUpiId.trim() })
        .where(eq(workerProfiles.id, worker.id))
        .returning();
      worker = updatedWorker ?? worker;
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

    const [newShift] = await db
      .insert(shifts)
      .values({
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
        slaDeadlineAt: new Date(Date.now() + 15 * 60 * 1000),
        status: isInstant ? 'completed' : 'active',
      })
      .returning();

    const rawDist = haversineKm(site.lat, site.lng, worker.baseLat, worker.baseLng);
    const distKm = Number(Math.min(4.8, Math.max(0.4, rawDist)).toFixed(2));
    const now = new Date();

    const [newAssignment] = await db
      .insert(shiftAssignments)
      .values({
        shiftId: newShift.id,
        workerId: worker.id,
        distanceKm: distKm,
        etaMins: estimateEtaMinutes(distKm),
        matchScore: 98,
        status: isInstant ? 'verified_completed' : 'arrived_geofence',
        otpCode,
        currentLat: site.lat,
        currentLng: site.lng,
        geofenceCheckedInAt: now,
        otpVerifiedAt: isInstant ? now : null,
        completedAt: isInstant ? now : null,
      })
      .returning();

    const [newEscrow] = await db
      .insert(escrowLedger)
      .values({
        shiftId: newShift.id,
        assignmentId: newAssignment.id,
        employerUid: params.employerUid,
        workerId: worker.id,
        amountInr: params.payingAmountInr,
        platformFeeInr,
        status: isInstant ? 'released' : 'locked',
        upiReference,
        releasedAt: isInstant ? now : null,
      })
      .returning();

    if (isInstant) {
      await db
        .update(workerProfiles)
        .set({
          completedShifts: worker.completedShifts + 1,
          streakCount: worker.streakCount + 1,
          totalEarningsInr: worker.totalEarningsInr + params.payingAmountInr,
        })
        .where(eq(workerProfiles.id, worker.id));
    }

    const paySummaryNote = isInstant
      ? `Hired on ${job.title} · Paid ₹${params.payingAmountInr.toLocaleString('en-IN')}${unitLabel} via UPI (${upiReference})${params.notes?.trim() ? ` · ${params.notes.trim()}` : ''}`
      : `Hired on ${job.title} · ₹${params.payingAmountInr.toLocaleString('en-IN')}${unitLabel} Locked in Escrow (Check-in OTP: ${otpCode})${params.notes?.trim() ? ` · ${params.notes.trim()}` : ''}`;

    let updatedApp = matchedApp;
    if (matchedApp) {
      const [savedApp] = await db
        .update(jobApplications)
        .set({
          status: 'hired',
          hrNote: paySummaryNote,
          updatedAt: now,
        })
        .where(eq(jobApplications.id, matchedApp.id))
        .returning();
      updatedApp = savedApp ?? matchedApp;
    }

    return {
      shift: newShift,
      assignment: newAssignment,
      escrow: newEscrow,
      application: updatedApp,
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
  } catch (error) {
    wrapDbError('direct role hire with payment', error);
  }
}

export async function getEkycVerification(userUid: string) {
  if (!isPostgresConfigured()) {
    return localGetEkycVerification(userUid);
  }
  try {
    const [row] = await db
      .select()
      .from(ekycVerifications)
      .where(eq(ekycVerifications.userUid, userUid));
    return row ?? null;
  } catch (error) {
    wrapDbError('eKYC status lookup', error);
  }
}

export async function recordActivityLog(params: RecordActivityInput) {
  try {
    if (!isPostgresConfigured()) {
      const saved = localRecordActivityLog(params);
      broadcastAdminActivity(saved);
      return saved;
    }

    const [inserted] = await db
      .insert(activityLogs)
      .values({
        category: params.category,
        eventType: params.eventType,
        actorUid: params.actorUid ?? null,
        actorEmail: params.actorEmail ?? null,
        actorName: params.actorName.slice(0, 140),
        actorRole: params.actorRole ?? 'worker',
        entityType: params.entityType,
        entityId:
          params.entityId !== undefined && params.entityId !== null
            ? String(params.entityId).slice(0, 128)
            : null,
        summary: params.summary.slice(0, 320),
        metadata: params.metadata ?? {},
      })
      .returning();

    if (inserted) {
      broadcastAdminActivity({
        ...inserted,
        createdAt:
          inserted.createdAt instanceof Date
            ? inserted.createdAt.toISOString()
            : String(inserted.createdAt),
      });
    }
    return inserted;
  } catch (error) {
    console.warn('Non-blocking activity capture warning:', error);
    return null;
  }
}

export async function isUserEkycVerified(userUid: string): Promise<boolean> {
  const record = await getEkycVerification(userUid);
  return Boolean(
    record &&
      record.overallStatus === 'verified' &&
      record.aadhaarVerified &&
      record.panVerified &&
      record.faceVerified &&
      record.bankVerified &&
      record.upiVerified &&
      record.aadhaarBankLinked
  );
}

export async function upsertEkycVerification(params: UpsertEkycInput) {
  if (!isPostgresConfigured()) {
    return localUpsertEkycVerification(params);
  }
  try {
    const now = new Date();
    const [saved] = await db
      .insert(ekycVerifications)
      .values({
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
      })
      .onConflictDoUpdate({
        target: ekycVerifications.userUid,
        set: {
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
        },
      })
      .returning();

    await db
      .update(workerProfiles)
      .set({
        fullName: params.fullName,
        aadhaarLast4: params.aadhaarLast4,
        upiId: params.upiId,
        kycStatus: 'verified',
      })
      .where(eq(workerProfiles.userUid, params.userUid));

    return saved;
  } catch (error) {
    wrapDbError('eKYC verification save', error);
  }
}

export async function getAdminOverview() {
  if (!isPostgresConfigured()) {
    return localGetAdminOverview();
  }
  try {
    const [
      allUsers,
      allEkyc,
      allJobs,
      allApps,
      allWorksites,
      allWorkers,
      allEscrow,
      allShifts,
      allSlots,
      recentLogs,
      logCountRows,
      allReviews,
      allRedemptions,
      allTraining,
      allAdvances,
    ] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(ekycVerifications).orderBy(desc(ekycVerifications.updatedAt)),
      db.select().from(jobListings).orderBy(desc(jobListings.createdAt)),
      db.select().from(jobApplications).orderBy(desc(jobApplications.appliedAt)),
      db.select().from(worksites).orderBy(desc(worksites.createdAt)),
      db.select().from(workerProfiles).orderBy(desc(workerProfiles.rating)),
      db.select().from(escrowLedger).orderBy(desc(escrowLedger.createdAt)),
      db.select().from(shifts).orderBy(desc(shifts.createdAt)),
      db.select().from(microSlots).orderBy(desc(microSlots.createdAt)),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(150),
      db.select({ count: sql<number>`count(*)::int` }).from(activityLogs),
      db.select().from(workReviews).orderBy(desc(workReviews.createdAt)).limit(150),
      db.select().from(rewardRedemptions).orderBy(desc(rewardRedemptions.createdAt)).limit(150),
      db.select().from(workTrainingMaterials).orderBy(desc(workTrainingMaterials.createdAt)).limit(100),
      db.select().from(advanceRequests).orderBy(desc(advanceRequests.createdAt)).limit(150),
    ]);

    const userByUid = new Map(allUsers.map((u) => [u.uid, u]));
    const ekycByUid = new Map(allEkyc.map((k) => [k.userUid, k]));
    const shiftById = new Map(allShifts.map((s) => [s.id, s]));
    const worksiteById = new Map(allWorksites.map((s) => [s.id, s]));
    const workerById = new Map(allWorkers.map((w) => [w.id, w]));

    const appCountByJobId: Record<number, number> = {};
    const appCountByUid: Record<string, number> = {};
    for (const app of allApps) {
      appCountByJobId[app.jobId] = (appCountByJobId[app.jobId] ?? 0) + 1;
      appCountByUid[app.applicantUid] = (appCountByUid[app.applicantUid] ?? 0) + 1;
    }

    const jobsCountByUid: Record<string, number> = {};
    for (const job of allJobs) {
      if (job.employerUid) {
        jobsCountByUid[job.employerUid] = (jobsCountByUid[job.employerUid] ?? 0) + 1;
      }
    }

    const sitesCountByUid: Record<string, number> = {};
    for (const site of allWorksites) {
      sitesCountByUid[site.ownerUid] = (sitesCountByUid[site.ownerUid] ?? 0) + 1;
    }

    const hydratedJobs = allJobs.map((j) => ({
      ...j,
      applicantCount: appCountByJobId[j.id] ?? 0,
    }));
    const jobById = new Map(hydratedJobs.map((j) => [j.id, j]));

    const categoryMap = new Map<
      string,
      { category: string; total: number; active: number; applications: number }
    >();
    for (const j of hydratedJobs) {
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

    const usersSummary = allUsers.map((u) => {
      const kyc = ekycByUid.get(u.uid);
      return {
        ...u,
        ekycStatus: kyc
          ? kyc.overallStatus === 'verified'
            ? ('verified' as const)
            : ('pending' as const)
          : ('unsubmitted' as const),
        jobsPostedCount: jobsCountByUid[u.uid] ?? 0,
        applicationsCount: appCountByUid[u.uid] ?? 0,
        worksitesCount: sitesCountByUid[u.uid] ?? 0,
      };
    });

    const hydratedEkyc = allEkyc.map((k) => ({
      ...k,
      userEmail: userByUid.get(k.userUid)?.email ?? k.userUid,
    }));

    const hydratedApps = allApps.map((a) => ({
      ...a,
      job: jobById.get(a.jobId),
    }));

    const hydratedWorksites = allWorksites.map((s) => ({
      ...s,
      ownerEmail: userByUid.get(s.ownerUid)?.email ?? s.ownerUid,
      ownerName: userByUid.get(s.ownerUid)?.displayName ?? s.siteManagerName,
    }));

    const hydratedEscrow = allEscrow.map((e) => ({
      ...e,
      shiftTitle: shiftById.get(e.shiftId)?.title ?? `Shift #${e.shiftId}`,
      workerName: e.workerId ? workerById.get(e.workerId)?.fullName ?? null : null,
      employerEmail: userByUid.get(e.employerUid)?.email ?? e.employerUid,
      employerName: userByUid.get(e.employerUid)?.displayName ?? 'Employer',
    }));

    const hydratedShifts = allShifts.map((sh) => ({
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
      createdAt:
        sh.createdAt instanceof Date ? sh.createdAt.toISOString() : String(sh.createdAt),
    }));

    let escrowLockedInr = 0;
    let escrowReleasedInr = 0;
    let escrowRefundedInr = 0;
    let platformRevenueInr = 0;
    for (const e of allEscrow) {
      if (e.status === 'locked') escrowLockedInr += e.amountInr;
      else if (e.status === 'released') {
        escrowReleasedInr += e.amountInr;
        platformRevenueInr += e.platformFeeInr;
      } else if (e.status === 'refunded') escrowRefundedInr += e.amountInr;
    }

    const hydratedTraining = allTraining.map((m) => ({
      ...m,
      jobTitle: m.jobId ? jobById.get(m.jobId)?.title ?? null : null,
      companyName: m.jobId ? jobById.get(m.jobId)?.companyName ?? null : null,
      employerName: userByUid.get(m.employerUid)?.displayName ?? 'Employer',
    }));
    const avgPlatformRating =
      allReviews.length > 0
        ? Number((allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length).toFixed(2))
        : 4.85;

    const totalAdvancePaidInr = allAdvances
      .filter((a) => a.status === 'approved_paid')
      .reduce((sum, a) => sum + a.amountInr, 0);

    return {
      metrics: {
        totalUsers: allUsers.length,
        totalWorkers: allWorkers.length,
        verifiedWorkers: allWorkers.filter((w) => w.kycStatus === 'verified').length,
        totalEkycRecords: hydratedEkyc.length,
        verifiedEkycCount: hydratedEkyc.filter((k) => k.overallStatus === 'verified').length,
        pendingEkycCount: hydratedEkyc.filter((k) => k.overallStatus !== 'verified').length,
        totalJobs: hydratedJobs.length,
        activeJobs: hydratedJobs.filter((j) => j.status === 'active').length,
        pausedJobs: hydratedJobs.filter((j) => j.status === 'paused').length,
        closedJobs: hydratedJobs.filter((j) => j.status === 'closed').length,
        verifiedJobs: hydratedJobs.filter((j) => j.isVerified).length,
        boostedJobs: hydratedJobs.filter((j) => j.isBoosted).length,
        totalApplications: hydratedApps.length,
        hiredApplications: hydratedApps.filter((a) => a.status === 'hired').length,
        totalWorksites: hydratedWorksites.length,
        totalShifts: hydratedShifts.length,
        totalMicroSlots: allSlots.length,
        bookedMicroSlots: allSlots.filter((s) => s.status !== 'open').length,
        totalActivityEvents: logCountRows[0]?.count ?? recentLogs.length,
        totalReviews: allReviews.length,
        avgPlatformRating,
        totalRewardRedemptions: allRedemptions.length,
        totalTrainingMaterials: hydratedTraining.length,
        totalAdvancePaidInr,
        escrowLockedInr,
        escrowReleasedInr,
        escrowRefundedInr,
        platformRevenueInr,
      },
      categoryBreakdown,
      users: usersSummary,
      ekycRecords: hydratedEkyc,
      jobs: hydratedJobs,
      applications: hydratedApps,
      worksites: hydratedWorksites,
      workers: allWorkers,
      escrowEntries: hydratedEscrow,
      microSlots: allSlots,
      shifts: hydratedShifts,
      activityLogs: recentLogs,
      workReviews: allReviews,
      rewardRedemptions: allRedemptions,
      trainingMaterials: hydratedTraining,
      advanceRequests: allAdvances,
    };
  } catch (error) {
    wrapDbError('admin overview load', error);
  }
}

export async function adminModerateJob(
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
  if (!isPostgresConfigured()) {
    return localAdminModerateJob(jobId, patch);
  }
  try {
    const updatePayload: Partial<typeof jobListings.$inferInsert> = {};
    if (patch.status) updatePayload.status = patch.status;
    if (typeof patch.isVerified === 'boolean') updatePayload.isVerified = patch.isVerified;
    if (typeof patch.isBoosted === 'boolean') updatePayload.isBoosted = patch.isBoosted;
    if (typeof patch.category === 'string' && patch.category.trim()) {
      updatePayload.category = patch.category.trim();
    }
    if (typeof patch.title === 'string' && patch.title.trim()) {
      updatePayload.title = patch.title.trim();
    }
    if (typeof patch.companyName === 'string' && patch.companyName.trim()) {
      updatePayload.companyName = patch.companyName.trim();
    }
    if (typeof patch.city === 'string' && patch.city.trim()) {
      updatePayload.city = patch.city.trim();
    }
    if (typeof patch.locality === 'string' && patch.locality.trim()) {
      updatePayload.locality = patch.locality.trim();
    }
    if (typeof patch.salaryMinInr === 'number' && Number.isFinite(patch.salaryMinInr)) {
      updatePayload.salaryMinInr = Math.max(100, Math.round(patch.salaryMinInr));
    }
    if (typeof patch.salaryMaxInr === 'number' && Number.isFinite(patch.salaryMaxInr)) {
      updatePayload.salaryMaxInr = Math.max(100, Math.round(patch.salaryMaxInr));
    }
    if (typeof patch.positions === 'number' && Number.isFinite(patch.positions)) {
      updatePayload.positions = Math.max(1, Math.round(patch.positions));
    }
    if (typeof patch.address === 'string' && patch.address.trim()) {
      updatePayload.address = patch.address.trim();
    }
    if (typeof patch.hrName === 'string' && patch.hrName.trim()) {
      updatePayload.hrName = patch.hrName.trim();
    }
    if (typeof patch.hrPhone === 'string' && patch.hrPhone.trim()) {
      updatePayload.hrPhone = patch.hrPhone.trim();
    }
    if (typeof patch.shiftTiming === 'string' && patch.shiftTiming.trim()) {
      updatePayload.shiftTiming = patch.shiftTiming.trim();
    }
    if (Object.keys(updatePayload).length === 0) return null;
    const [updated] = await db
      .update(jobListings)
      .set(updatePayload)
      .where(eq(jobListings.id, jobId))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('admin job moderation', error);
  }
}

export async function adminDeleteJob(jobId: number) {
  if (!isPostgresConfigured()) {
    return localAdminDeleteJob(jobId);
  }
  try {
    const deleted = await db
      .delete(jobListings)
      .where(eq(jobListings.id, jobId))
      .returning({ id: jobListings.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('admin job delete', error);
  }
}

export async function adminSetEkycStatus(userUid: string, status: 'verified' | 'pending') {
  if (!isPostgresConfigured()) {
    return localAdminSetEkycStatus(userUid, status);
  }
  try {
    const now = new Date();
    const isVerified = status === 'verified';
    const [existing] = await db
      .select()
      .from(ekycVerifications)
      .where(eq(ekycVerifications.userUid, userUid));
    if (!existing) return null;

    const [updated] = await db
      .update(ekycVerifications)
      .set({
        overallStatus: status,
        aadhaarVerified: isVerified,
        panVerified: isVerified,
        faceVerified: isVerified,
        bankVerified: isVerified && Boolean(existing.bankIfsc),
        upiVerified: isVerified && Boolean(existing.upiId),
        verifiedAt: isVerified ? now : null,
        updatedAt: now,
      })
      .where(eq(ekycVerifications.userUid, userUid))
      .returning();
    if (!updated) return null;

    await db
      .update(workerProfiles)
      .set({ kycStatus: status })
      .where(eq(workerProfiles.userUid, userUid));

    return updated;
  } catch (error) {
    wrapDbError('admin eKYC status update', error);
  }
}

export async function adminUpdateEkycDetails(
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
  if (!isPostgresConfigured()) {
    return localAdminUpdateEkycDetails(userUid, patch);
  }
  try {
    const now = new Date();
    const updatePayload: Partial<typeof ekycVerifications.$inferInsert> = {
      updatedAt: now,
    };
    if (patch.fullName !== undefined && patch.fullName.trim()) {
      updatePayload.fullName = patch.fullName.trim();
    }
    if (patch.panHolderName !== undefined) {
      updatePayload.panHolderName = patch.panHolderName.trim();
    }
    if (patch.panMasked !== undefined) {
      updatePayload.panMasked = patch.panMasked.trim().toUpperCase();
    }
    if (patch.bankAccountHolderName !== undefined) {
      updatePayload.bankAccountHolderName = patch.bankAccountHolderName.trim();
    }
    if (patch.bankAccountMasked !== undefined) {
      updatePayload.bankAccountMasked = patch.bankAccountMasked.trim();
    }
    if (patch.bankIfsc !== undefined) {
      const cleanIfsc = patch.bankIfsc.trim().toUpperCase();
      updatePayload.bankIfsc = cleanIfsc;
      updatePayload.bankVerified = Boolean(cleanIfsc);
    }
    if (patch.bankName !== undefined) updatePayload.bankName = patch.bankName.trim();
    if (patch.bankAccountType !== undefined) {
      updatePayload.bankAccountType = patch.bankAccountType.trim();
    }
    if (patch.upiId !== undefined) {
      const cleanUpi = patch.upiId.trim().toLowerCase();
      updatePayload.upiId = cleanUpi;
      updatePayload.upiVerified = Boolean(cleanUpi);
    }
    if (typeof patch.aadhaarBankLinked === 'boolean') {
      updatePayload.aadhaarBankLinked = patch.aadhaarBankLinked;
    }
    if (patch.overallStatus) {
      const isVerified = patch.overallStatus === 'verified';
      updatePayload.overallStatus = patch.overallStatus;
      updatePayload.aadhaarVerified = isVerified;
      updatePayload.panVerified = isVerified;
      updatePayload.faceVerified = isVerified;
      updatePayload.verifiedAt = isVerified ? now : null;
    }

    const [updated] = await db
      .update(ekycVerifications)
      .set(updatePayload)
      .where(eq(ekycVerifications.userUid, userUid))
      .returning();
    if (!updated) return null;

    if (patch.upiId !== undefined || patch.overallStatus) {
      const workerPatch: Partial<typeof workerProfiles.$inferInsert> = {};
      if (patch.upiId !== undefined && patch.upiId.trim()) {
        workerPatch.upiId = patch.upiId.trim().toLowerCase();
      }
      if (patch.overallStatus) workerPatch.kycStatus = patch.overallStatus;
      if (Object.keys(workerPatch).length > 0) {
        await db
          .update(workerProfiles)
          .set(workerPatch)
          .where(eq(workerProfiles.userUid, userUid));
      }
    }
    return updated;
  } catch (error) {
    wrapDbError('admin eKYC details update', error);
  }
}

export async function adminUpdateWorkerVerification(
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
  if (!isPostgresConfigured()) {
    return localAdminUpdateWorkerVerification(workerId, patch);
  }
  try {
    const updatePayload: Partial<typeof workerProfiles.$inferInsert> = {};
    if (patch.kycStatus) updatePayload.kycStatus = patch.kycStatus;
    if (typeof patch.isTopPro === 'boolean') updatePayload.isTopPro = patch.isTopPro;
    if (typeof patch.fullName === 'string' && patch.fullName.trim()) {
      updatePayload.fullName = patch.fullName.trim();
    }
    if (typeof patch.phone === 'string' && patch.phone.trim()) {
      updatePayload.phone = patch.phone.trim();
    }
    if (typeof patch.upiId === 'string' && patch.upiId.trim()) {
      updatePayload.upiId = patch.upiId.trim().toLowerCase();
    }
    if (typeof patch.baseArea === 'string' && patch.baseArea.trim()) {
      updatePayload.baseArea = patch.baseArea.trim();
    }
    if (Array.isArray(patch.skills) && patch.skills.length > 0) {
      updatePayload.skills = patch.skills.map((s) => s.trim()).filter(Boolean).slice(0, 12);
    }
    if (typeof patch.aadhaarLast4 === 'string' && /^[0-9]{4}$/.test(patch.aadhaarLast4.trim())) {
      updatePayload.aadhaarLast4 = patch.aadhaarLast4.trim();
    }
    if (Object.keys(updatePayload).length === 0) return null;
    const [updated] = await db
      .update(workerProfiles)
      .set(updatePayload)
      .where(eq(workerProfiles.id, workerId))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('admin worker verification update', error);
  }
}

export async function adminUpdateUserDetails(
  uid: string,
  patch: {
    displayName?: string;
    phone?: string | null;
    activeRole?: 'employer' | 'worker';
  }
) {
  if (!isPostgresConfigured()) {
    return localAdminUpdateUserDetails(uid, patch);
  }
  try {
    const updatePayload: Partial<typeof users.$inferInsert> = {};
    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      updatePayload.displayName = patch.displayName.trim();
    }
    if (patch.phone !== undefined) {
      updatePayload.phone = patch.phone ? patch.phone.trim() : null;
    }
    if (patch.activeRole === 'employer' || patch.activeRole === 'worker') {
      updatePayload.activeRole = patch.activeRole;
    }
    if (Object.keys(updatePayload).length === 0) return null;
    const [updated] = await db
      .update(users)
      .set(updatePayload)
      .where(eq(users.uid, uid))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('admin user details update', error);
  }
}

export async function adminUpdateWorksiteDetails(
  worksiteId: number,
  patch: {
    businessName?: string;
    gstNumber?: string;
    siteManagerName?: string;
    address?: string;
    geofenceRadiusMeters?: number;
  }
) {
  if (!isPostgresConfigured()) {
    return localAdminUpdateWorksiteDetails(worksiteId, patch);
  }
  try {
    const updatePayload: Partial<typeof worksites.$inferInsert> = {};
    if (typeof patch.businessName === 'string' && patch.businessName.trim()) {
      updatePayload.businessName = patch.businessName.trim();
    }
    if (typeof patch.gstNumber === 'string' && patch.gstNumber.trim()) {
      updatePayload.gstNumber = patch.gstNumber.trim().toUpperCase();
    }
    if (typeof patch.siteManagerName === 'string' && patch.siteManagerName.trim()) {
      updatePayload.siteManagerName = patch.siteManagerName.trim();
    }
    if (typeof patch.address === 'string' && patch.address.trim()) {
      updatePayload.address = patch.address.trim();
    }
    if (
      typeof patch.geofenceRadiusMeters === 'number' &&
      Number.isFinite(patch.geofenceRadiusMeters)
    ) {
      updatePayload.geofenceRadiusMeters = Math.max(
        25,
        Math.min(2000, Math.round(patch.geofenceRadiusMeters))
      );
    }
    if (Object.keys(updatePayload).length === 0) return null;
    const [updated] = await db
      .update(worksites)
      .set(updatePayload)
      .where(eq(worksites.id, worksiteId))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('admin worksite details update', error);
  }
}

export async function adminUpdateEscrowStatus(
  escrowId: number,
  status: 'locked' | 'released' | 'refunded'
) {
  if (!isPostgresConfigured()) {
    return localAdminUpdateEscrowStatus(escrowId, status);
  }
  try {
    const now = new Date();
    const updatePayload: Partial<typeof escrowLedger.$inferInsert> = {
      status,
      releasedAt: status === 'locked' ? null : now,
    };
    if (status === 'released') {
      updatePayload.upiReference = `UPI-ADM-${Date.now().toString().slice(-6)}`;
    } else if (status === 'refunded') {
      updatePayload.upiReference = `RFND-${Date.now().toString().slice(-6)}`;
    }
    const [updated] = await db
      .update(escrowLedger)
      .set(updatePayload)
      .where(eq(escrowLedger.id, escrowId))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('admin escrow status update', error);
  }
}

export async function adminDeleteWorksite(worksiteId: number) {
  if (!isPostgresConfigured()) {
    return localAdminDeleteWorksite(worksiteId);
  }
  try {
    const deleted = await db
      .delete(worksites)
      .where(eq(worksites.id, worksiteId))
      .returning({ id: worksites.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('admin worksite delete', error);
  }
}

export async function submitWorkReview(params: SubmitWorkReviewInput) {
  if (!isPostgresConfigured()) {
    return localSubmitWorkReview(params);
  }
  try {
    const existing = await db
      .select()
      .from(workReviews)
      .where(
        and(
          eq(workReviews.workType, params.workType),
          eq(workReviews.workRefId, params.workRefId),
          eq(workReviews.reviewerRole, params.reviewerRole),
          eq(workReviews.reviewerUid, params.reviewerUid)
        )
      );
    if (existing.length > 0) {
      return { error: 'You have already submitted feedback for this work item.' as const };
    }

    const cleanRating = Math.max(1, Math.min(5, Math.round(params.rating)));
    const pointsAwarded = calculateReviewPoints(params.reviewerRole, cleanRating);

    const [review] = await db
      .insert(workReviews)
      .values({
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
        rating: cleanRating,
        tags: params.tags.slice(0, 6),
        comment: params.comment.trim().slice(0, 500),
        pointsAwarded,
      })
      .returning();

    if (params.targetType === 'worker') {
      const targetWorkers = params.targetWorkerId
        ? await db.select().from(workerProfiles).where(eq(workerProfiles.id, params.targetWorkerId))
        : params.targetUid
          ? await db.select().from(workerProfiles).where(eq(workerProfiles.userUid, params.targetUid))
          : [];
      const worker = targetWorkers[0];
      if (worker) {
        const wReviews = await db
          .select({ rating: workReviews.rating })
          .from(workReviews)
          .where(
            and(
              eq(workReviews.targetType, 'worker'),
              eq(workReviews.targetWorkerId, worker.id)
            )
          );
        const baseWeight = Math.max(4, worker.completedShifts);
        const weightedAvg =
          (worker.rating * baseWeight + wReviews.reduce((s, r) => s + r.rating, 0)) /
          (baseWeight + wReviews.length);
        const nextRating = Number(Math.min(5, Math.max(1, weightedAvg)).toFixed(2));
        await db
          .update(workerProfiles)
          .set({
            rating: nextRating,
            rewardPoints: (worker.rewardPoints ?? 1250) + pointsAwarded,
            lifetimePoints: (worker.lifetimePoints ?? 1850) + pointsAwarded,
            isTopPro: nextRating >= 4.6 && worker.attendancePct >= 95,
          })
          .where(eq(workerProfiles.id, worker.id));
      }
    } else if (params.reviewerRole === 'worker') {
      const [myWorker] = await db
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userUid, params.reviewerUid));
      if (myWorker) {
        await db
          .update(workerProfiles)
          .set({
            rewardPoints: (myWorker.rewardPoints ?? 1250) + pointsAwarded,
            lifetimePoints: (myWorker.lifetimePoints ?? 1850) + pointsAwarded,
          })
          .where(eq(workerProfiles.id, myWorker.id));
      }
    }

    return { review };
  } catch (error) {
    wrapDbError('work review submission', error);
  }
}

export async function redeemEmployeeReward(params: {
  userUid: string;
  rewardKey: string;
  upiId?: string;
}) {
  if (!isPostgresConfigured()) {
    return localRedeemEmployeeReward(params);
  }
  try {
    const item = REWARD_PROGRAM_CATALOG.find((r) => r.key === params.rewardKey);
    if (!item) {
      return { error: 'Selected reward item is not valid.' as const };
    }
    const [worker] = await db
      .select()
      .from(workerProfiles)
      .where(eq(workerProfiles.userUid, params.userUid));
    if (!worker) {
      return { error: 'Complete your worker profile first to redeem rewards.' as const };
    }
    const currentPts = worker.rewardPoints ?? 1250;
    if (currentPts < item.pointsCost) {
      return {
        error: `You need ${item.pointsCost - currentPts} more reward points to claim ${item.title}.` as const,
      };
    }

    const nextPoints = currentPts - item.pointsCost;
    await db
      .update(workerProfiles)
      .set({
        rewardPoints: nextPoints,
        totalEarningsInr: worker.totalEarningsInr + item.cashValueInr,
        ...(item.key === 'priority_shift_pass' ? { isTopPro: true } : {}),
      })
      .where(eq(workerProfiles.id, worker.id));

    const voucherCode = `DJR-${item.key.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const [redemption] = await db
      .insert(rewardRedemptions)
      .values({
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
      })
      .returning();

    return { redemption, remainingPoints: nextPoints };
  } catch (error) {
    wrapDbError('reward redemption', error);
  }
}

export async function createTrainingMaterial(params: CreateTrainingMaterialInput) {
  if (!isPostgresConfigured()) {
    return localCreateTrainingMaterial(params);
  }
  try {
    const [created] = await db
      .insert(workTrainingMaterials)
      .values({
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
      })
      .returning();
    return created;
  } catch (error) {
    wrapDbError('training material upload', error);
  }
}

export async function deleteTrainingMaterial(id: number, employerUid: string) {
  if (!isPostgresConfigured()) {
    return localDeleteTrainingMaterial(id, employerUid);
  }
  try {
    const deleted = await db
      .delete(workTrainingMaterials)
      .where(
        and(
          eq(workTrainingMaterials.id, id),
          eq(workTrainingMaterials.employerUid, employerUid)
        )
      )
      .returning({ id: workTrainingMaterials.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('training material deletion', error);
  }
}

export async function acknowledgeTrainingMaterial(id: number, userUid: string) {
  if (!isPostgresConfigured()) {
    return localAcknowledgeTrainingMaterial(id, userUid);
  }
  try {
    const [material] = await db
      .select()
      .from(workTrainingMaterials)
      .where(eq(workTrainingMaterials.id, id));
    if (!material) return null;

    const currentList = Array.isArray(material.acknowledgedByUids)
      ? material.acknowledgedByUids
      : [];
    if (currentList.includes(userUid)) {
      return { material, alreadyAcknowledged: true, pointsAwarded: 0 };
    }

    const updatedList = [...currentList, userUid];
    const [updated] = await db
      .update(workTrainingMaterials)
      .set({ acknowledgedByUids: updatedList })
      .where(eq(workTrainingMaterials.id, id))
      .returning();

    let pointsAwarded = 0;
    const [worker] = await db
      .select()
      .from(workerProfiles)
      .where(eq(workerProfiles.userUid, userUid));
    if (worker) {
      await db
        .update(workerProfiles)
        .set({
          rewardPoints: (worker.rewardPoints ?? 1250) + 30,
          lifetimePoints: (worker.lifetimePoints ?? 1850) + 30,
        })
        .where(eq(workerProfiles.id, worker.id));
      pointsAwarded = 30;
    }

    return { material: updated, alreadyAcknowledged: false, pointsAwarded };
  } catch (error) {
    wrapDbError('training material acknowledgment', error);
  }
}

export async function createAdvanceRequest(params: CreateAdvanceRequestInput) {
  if (!isPostgresConfigured()) {
    return localCreateAdvanceRequest(params);
  }
  try {
    const autoPaid = Boolean(params.autoApprove);
    const now = new Date();
    const [created] = await db
      .insert(advanceRequests)
      .values({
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
        upiReference: autoPaid ? `UPI-ADV-${Date.now().toString().slice(-6)}` : null,
        approvedAt: autoPaid ? now : null,
      })
      .returning();
    return created;
  } catch (error) {
    wrapDbError('advance request creation', error);
  }
}

export async function updateAdvanceRequestStatus(
  id: number,
  employerUid: string,
  status: 'approved_paid' | 'rejected'
) {
  if (!isPostgresConfigured()) {
    return localUpdateAdvanceRequestStatus(id, employerUid, status);
  }
  try {
    const [existing] = await db
      .select()
      .from(advanceRequests)
      .where(eq(advanceRequests.id, id));
    if (!existing) return null;

    const now = new Date();
    const upiRef = status === 'approved_paid' ? `UPI-ADV-${Date.now().toString().slice(-6)}` : null;

    const [updated] = await db
      .update(advanceRequests)
      .set({
        status,
        employerUid: existing.employerUid ?? employerUid,
        upiReference: upiRef,
        approvedAt: status === 'approved_paid' ? now : null,
      })
      .where(eq(advanceRequests.id, id))
      .returning();

    if (status === 'approved_paid') {
      const [worker] = await db
        .select()
        .from(workerProfiles)
        .where(eq(workerProfiles.userUid, existing.workerUid));
      if (worker) {
        await db
          .update(workerProfiles)
          .set({ totalEarningsInr: worker.totalEarningsInr + existing.amountInr })
          .where(eq(workerProfiles.id, worker.id));
      }
    }
    return updated;
  } catch (error) {
    wrapDbError('advance request status update', error);
  }
}


