export type EmployeeRewardTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface RewardProgramItem {
  key: string;
  title: string;
  subtitle: string;
  pointsCost: number;
  cashValueInr: number;
  category: 'upi_cash' | 'fuel' | 'priority' | 'protection';
  badgeText: string;
}

export const REWARD_PROGRAM_CATALOG: RewardProgramItem[] = [
  {
    key: 'upi_bonus_100',
    title: '₹100 Instant UPI Cash Bonus',
    subtitle: 'Credited directly to your Aadhaar-verified UPI ID within 60 seconds.',
    pointsCost: 500,
    cashValueInr: 100,
    category: 'upi_cash',
    badgeText: 'Instant UPI',
  },
  {
    key: 'priority_shift_pass',
    title: '7-Day Top-Pro Priority Shift Pass',
    subtitle: 'Get first alerts for high-paying daily shifts & 2-hr overtime slots.',
    pointsCost: 600,
    cashValueInr: 0,
    category: 'priority',
    badgeText: 'Priority Boost',
  },
  {
    key: 'fuel_voucher_200',
    title: '₹200 Petrol / EV Recharge Voucher',
    subtitle: 'Redeemable at IndianOil, HPCL, BPCL & EV swap hubs nationwide.',
    pointsCost: 900,
    cashValueInr: 200,
    category: 'fuel',
    badgeText: 'Fuel Perk',
  },
  {
    key: 'upi_bonus_250',
    title: '₹250 Instant UPI Cash Bonus',
    subtitle: 'Direct bank transfer to your eKYC-linked UPI handle with zero fee.',
    pointsCost: 1200,
    cashValueInr: 250,
    category: 'upi_cash',
    badgeText: 'Popular',
  },
  {
    key: 'safety_health_kit',
    title: '₹500 Family Health & Accident Shield',
    subtitle: '30-day work-shift health, OPD & accident protection cover.',
    pointsCost: 1800,
    cashValueInr: 500,
    category: 'protection',
    badgeText: 'Family Care',
  },
  {
    key: 'festival_super_bonus',
    title: '₹500 Super-Star Milestone UPI Bonus',
    subtitle: 'Exclusive payout bonus for top-ranked employees on the leaderboard.',
    pointsCost: 2200,
    cashValueInr: 500,
    category: 'upi_cash',
    badgeText: 'Top Earner',
  },
];

export const WORKER_FEEDBACK_TAGS = [
  'Punctual & On-Time',
  'High Work Quality',
  'Polite & Trustworthy',
  'Followed Safety Rules',
  'Fast Learner',
  'Would Hire Again',
] as const;

export const EMPLOYER_FEEDBACK_TAGS = [
  'Instant UPI Payment',
  'Safe & Respectful Site',
  'Clear Work Instructions',
  'Fair Daily Wage',
  'Friendly Shop / Manager',
  'Would Work Again',
] as const;

export function getRewardTier(lifetimePoints: number): {
  tier: EmployeeRewardTier;
  nextTier: EmployeeRewardTier | null;
  nextThreshold: number | null;
  progressPct: number;
  multiplierLabel: string;
} {
  if (lifetimePoints >= 6000) {
    return {
      tier: 'Platinum',
      nextTier: null,
      nextThreshold: null,
      progressPct: 100,
      multiplierLabel: '2.0x Bonus Points',
    };
  }
  if (lifetimePoints >= 3500) {
    return {
      tier: 'Gold',
      nextTier: 'Platinum',
      nextThreshold: 6000,
      progressPct: Math.min(100, Math.round(((lifetimePoints - 3500) / 2500) * 100)),
      multiplierLabel: '1.5x Bonus Points',
    };
  }
  if (lifetimePoints >= 1500) {
    return {
      tier: 'Silver',
      nextTier: 'Gold',
      nextThreshold: 3500,
      progressPct: Math.min(100, Math.round(((lifetimePoints - 1500) / 2000) * 100)),
      multiplierLabel: '1.25x Bonus Points',
    };
  }
  return {
    tier: 'Bronze',
    nextTier: 'Silver',
    nextThreshold: 1500,
    progressPct: Math.min(100, Math.round((lifetimePoints / 1500) * 100)),
    multiplierLabel: '1.0x Base Points',
  };
}

export function computeLeaderboardScore(worker: {
  rating: number;
  completedShifts: number;
  streakCount: number;
  attendancePct: number;
  lifetimePoints?: number;
}): number {
  const pts = worker.lifetimePoints ?? worker.completedShifts * 120 + worker.streakCount * 50;
  return Math.round(
    worker.rating * 350 +
      worker.completedShifts * 45 +
      worker.streakCount * 35 +
      worker.attendancePct * 5 +
      pts * 0.25
  );
}

export function calculateReviewPoints(reviewerRole: 'employer' | 'worker', rating: number): number {
  if (reviewerRole === 'employer') {
    if (rating >= 5) return 150;
    if (rating === 4) return 80;
    if (rating === 3) return 30;
    return 10;
  }
  // Employee leaving honest review for employer earns feedback reward points
  return 25;
}
