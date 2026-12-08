export interface CategoryVisualTheme {
  imageUrl: string;
  alt: string;
  badgeText: string;
  accentText: string;
  softSurface: string;
  softBorder: string;
  ctaBg: string;
  gradientBar: string;
}

export const HERO_IMAGES = {
  panIndiaWorkforce: '/src/assets/images/india_workforce_hero_1796353490904.jpg',
  delivery: '/src/assets/images/job_delivery_rider_1796353503026.jpg',
  warehouse: '/src/assets/images/site_warehouse_andheri_1795499788381.jpg',
  electrician: '/src/assets/images/job_electrician_tech_1796353503766.jpg',
  driver: '/src/assets/images/job_driver_india_1796353503949.jpg',
  retail: '/src/assets/images/job_retail_hospitality_1796353505110.jpg',
  office: '/src/assets/images/job_office_admin_1796353504805.jpg',
  construction: '/src/assets/images/site_construction_bhiwandi_1795499799531.jpg',
  chef: '/src/assets/images/job_chef_hospitality_1796559114047.jpg',
  healthcare: '/src/assets/images/job_healthcare_nurse_1796559116637.jpg',
  carpenter: '/src/assets/images/job_carpenter_craft_1796559115960.jpg',
  security: '/src/assets/images/job_security_facility_1796559115718.jpg',
  solar: '/src/assets/images/job_solar_technician_1796559116457.jpg',
  painter: '/src/assets/images/job_painter_artisan_1796559117294.jpg',
  beautician: '/src/assets/images/job_beautician_salon_1796577704421.jpg',
  spa: '/src/assets/images/job_spa_wellness_1796577703147.jpg',
  spy: '/src/assets/images/job_investigator_spy_1796577703212.jpg',
  kirana: '/src/assets/images/job_kirana_small_shop_1796579092182.jpg',
  wfh: '/src/assets/images/job_wfh_remote_desk_1796579091306.jpg',
  plumberAc: '/src/assets/images/job_plumber_ac_tech_1796579091435.jpg',
  housekeeping: '/src/assets/images/job_housekeeping_clean_1796579092970.jpg',
  tailor: '/src/assets/images/job_tailor_garment_1796579091969.jpg',
  petCare: '/src/assets/images/job_pet_groomer_trainer_1796580857664.jpg',
  salonBarber: '/src/assets/images/job_salon_barber_stylist_1796580858466.jpg',
  workerArjun: '/src/assets/images/worker_selfie_arjun_1795499787185.jpg',
  workerPriya: '/src/assets/images/worker_selfie_priya_1795499776965.jpg',
  workerRamesh: '/src/assets/images/worker_selfie_ramesh_1795499821700.jpg',
} as const;

export const GUIDE_IMAGES = {
  upiInstantPay: '/src/assets/images/guide_upi_instant_pay_1796684048430.jpg',
  gpsSelfieOtp: '/src/assets/images/guide_gps_selfie_otp_1796684050619.jpg',
  aadhaarKycBank: '/src/assets/images/guide_aadhaar_kyc_bank_1796684050955.jpg',
  petrolTravelAdvance: '/src/assets/images/guide_petrol_travel_advance_1796684052401.jpg',
  zeroFeeSafety: '/src/assets/images/guide_zero_fee_safety_1796684053384.jpg',
  voiceSearchWork: '/src/assets/images/guide_voice_search_work_1796684054380.jpg',
} as const;

export const WORKFORCE_GALLERY_URLS: string[] = [
  HERO_IMAGES.panIndiaWorkforce,
  HERO_IMAGES.petCare,
  HERO_IMAGES.salonBarber,
  HERO_IMAGES.housekeeping,
  HERO_IMAGES.beautician,
  HERO_IMAGES.spa,
  HERO_IMAGES.kirana,
  HERO_IMAGES.wfh,
  HERO_IMAGES.spy,
  HERO_IMAGES.plumberAc,
  HERO_IMAGES.tailor,
  HERO_IMAGES.chef,
  HERO_IMAGES.solar,
  HERO_IMAGES.healthcare,
  HERO_IMAGES.painter,
  HERO_IMAGES.carpenter,
  HERO_IMAGES.security,
  HERO_IMAGES.delivery,
  HERO_IMAGES.warehouse,
  HERO_IMAGES.electrician,
  HERO_IMAGES.driver,
  HERO_IMAGES.retail,
  HERO_IMAGES.office,
  HERO_IMAGES.construction,
  HERO_IMAGES.workerArjun,
  HERO_IMAGES.workerPriya,
  HERO_IMAGES.workerRamesh,
];

export const WORKFORCE_GALLERY_CAPTIONS: Record<
  string,
  { title: string; subtitle: string; category: string }
> = {
  [HERO_IMAGES.panIndiaWorkforce]: {
    title: 'Pan-India Daily & Full-Time Workforce',
    subtitle: '28+ States · Verified Local Employers',
    category: 'Workforce',
  },
  [HERO_IMAGES.beautician]: {
    title: 'Beauticians, Bridal Makeup & Salon Stylists',
    subtitle: 'Salons & At-Home Services · Tips + Daily UPI',
    category: 'Beautician',
  },
  [HERO_IMAGES.spa]: {
    title: 'Certified Ayurvedic Spa & Wellness Therapists',
    subtitle: 'Hotels & Wellness Studios · ₹18k–₹30k/mo',
    category: 'Spa & Wellness',
  },
  [HERO_IMAGES.spy]: {
    title: 'Private Investigators, Spy Audits & Mystery Shoppers',
    subtitle: 'PSARA Agencies & Retail Audits · ₹20k–₹35k/mo',
    category: 'Private Investigator / Spy',
  },
  [HERO_IMAGES.kirana]: {
    title: 'Kirana Stores, Paan Shops & Local Shop Helpers',
    subtitle: 'Zero-GST Local Shops · Daily & Monthly Pay',
    category: 'Small Shop / Kirana Helper',
  },
  [HERO_IMAGES.wfh]: {
    title: 'Work From Home, Telecaller & Remote Support',
    subtitle: 'Training Videos Included · Flexible Timings',
    category: 'Work From Home',
  },
  [HERO_IMAGES.plumberAc]: {
    title: 'Certified Plumbers, AC & Appliance Technicians',
    subtitle: '₹800–₹1,500/day · Petrol Advance Available',
    category: 'AC / Appliance Technician',
  },
  [HERO_IMAGES.housekeeping]: {
    title: 'House Maids, Domestic Help & Facility Care Teams',
    subtitle: 'Verified Residences & Societies · Safe Shifts',
    category: 'Maid & Home Help',
  },
  [HERO_IMAGES.petCare]: {
    title: 'Pet Trainers, Dog Groomers & Pet Care Specialists',
    subtitle: 'Pet Salons, Clinics & Home Grooming · Daily UPI',
    category: 'Pet Trainer & Groomer',
  },
  [HERO_IMAGES.salonBarber]: {
    title: 'Unisex Salon Hair Stylists & Grooming Barbers',
    subtitle: 'Salons & Grooming Lounges · Salary + Tips',
    category: 'Salon & Barber',
  },
  [HERO_IMAGES.tailor]: {
    title: 'Boutique Tailors & Garment Craft Artisans',
    subtitle: 'Piece-Rate & Monthly Pay · Local Studios',
    category: 'Tailor & Boutique',
  },
  [HERO_IMAGES.chef]: {
    title: 'Chefs, Catering & Commercial Kitchen Teams',
    subtitle: 'Hotels · Cloud Kitchens · Event Shifts',
    category: 'Retail & Sales',
  },
  [HERO_IMAGES.solar]: {
    title: 'Solar Rooftop & Green-Energy Technicians',
    subtitle: '₹1,000–₹1,600/day · Certified Safety',
    category: 'Electrician',
  },
  [HERO_IMAGES.healthcare]: {
    title: 'Clinic Nurses, Lab & Pharmacy Assistants',
    subtitle: 'Day & Shift Care · Verified Hospitals',
    category: 'Back Office',
  },
  [HERO_IMAGES.painter]: {
    title: 'Interior Painters & Home Decor Specialists',
    subtitle: 'Residential & Office Projects · Daily UPI',
    category: 'Helper',
  },
  [HERO_IMAGES.carpenter]: {
    title: 'Master Carpenters & Modular Woodworkers',
    subtitle: 'Custom Interiors · Same-Day Settlement',
    category: 'Helper',
  },
  [HERO_IMAGES.security]: {
    title: 'Corporate Security & Facility Supervisors',
    subtitle: 'Tech Parks · Gated Communities · 8-Hr Shifts',
    category: 'Security',
  },
  [HERO_IMAGES.delivery]: {
    title: 'Express Delivery & Two-Wheeler Riders',
    subtitle: 'Mumbai · Bengaluru · Hyderabad',
    category: 'Delivery',
  },
  [HERO_IMAGES.warehouse]: {
    title: 'Fulfillment & Warehouse Shift Operations',
    subtitle: 'Andheri East · Bhiwandi Hubs',
    category: 'Warehouse',
  },
  [HERO_IMAGES.electrician]: {
    title: 'Certified Electricians & AC Technicians',
    subtitle: '₹900–₹1,400/day · Instant Dispatch',
    category: 'Electrician',
  },
  [HERO_IMAGES.driver]: {
    title: 'Commercial Cab, Fleet & Tempo Drivers',
    subtitle: 'Verified DL · Direct Employer Calls',
    category: 'Driver',
  },
  [HERO_IMAGES.retail]: {
    title: 'Retail Store, Cafe & Hospitality Crews',
    subtitle: 'Immediate Joining · Flexible Shifts',
    category: 'Retail & Sales',
  },
  [HERO_IMAGES.office]: {
    title: 'Front Desk, Admin & Support Coordinators',
    subtitle: 'Pune · Chennai · Delhi NCR',
    category: 'Back Office',
  },
  [HERO_IMAGES.construction]: {
    title: 'Verified Site Helpers & Construction Teams',
    subtitle: 'Geofenced OTP Check-In · Same-Day UPI',
    category: 'Helper',
  },
  [HERO_IMAGES.workerArjun]: {
    title: 'Arjun — Verified Site Attendance Check-In',
    subtitle: '4.9★ Rating · 98% On-Time Record',
    category: 'Workforce',
  },
  [HERO_IMAGES.workerPriya]: {
    title: 'Priya — Warehouse & Inventory Specialist',
    subtitle: 'Verified KYC · Same-Day UPI Payouts',
    category: 'Warehouse',
  },
  [HERO_IMAGES.workerRamesh]: {
    title: 'Ramesh — Certified Electrical Technician',
    subtitle: '120+ Completed Shifts · Zero-Fee Platform',
    category: 'Electrician',
  },
};

export const VISUAL_CATEGORY_CARDS = [
  {
    category: 'Maid & Home Help',
    label: 'Maid & Home Help',
    subtitle: 'Full-Time, Part-Time & Nanny',
    imageUrl: HERO_IMAGES.housekeeping,
    tintClass: 'from-emerald-950/90 via-teal-800/35 to-transparent',
    ringColor: 'ring-emerald-500',
    accentDot: 'bg-emerald-600',
  },
  {
    category: 'Salon & Barber',
    label: 'Salon & Barber',
    subtitle: 'Hair Stylist, Beard & Grooming',
    imageUrl: HERO_IMAGES.salonBarber,
    tintClass: 'from-amber-950/90 via-orange-800/35 to-transparent',
    ringColor: 'ring-amber-500',
    accentDot: 'bg-amber-600',
  },
  {
    category: 'Pet Trainer & Groomer',
    label: 'Pet Trainer & Groomer',
    subtitle: 'Dog Grooming, Walking & Training',
    imageUrl: HERO_IMAGES.petCare,
    tintClass: 'from-lime-950/90 via-emerald-800/35 to-transparent',
    ringColor: 'ring-lime-500',
    accentDot: 'bg-lime-600',
  },
  {
    category: 'Beautician',
    label: 'Beautician & Makeup',
    subtitle: 'Bridal, Facial & Home Beauty',
    imageUrl: HERO_IMAGES.beautician,
    tintClass: 'from-pink-950/90 via-rose-800/35 to-transparent',
    ringColor: 'ring-pink-500',
    accentDot: 'bg-pink-500',
  },
  {
    category: 'Spa & Wellness',
    label: 'Spa & Wellness',
    subtitle: 'Ayurveda & Hotel Spa Roles',
    imageUrl: HERO_IMAGES.spa,
    tintClass: 'from-teal-950/90 via-emerald-800/35 to-transparent',
    ringColor: 'ring-teal-500',
    accentDot: 'bg-teal-500',
  },
  {
    category: 'Private Investigator / Spy',
    label: 'Spy & Investigator',
    subtitle: 'Detective, Mystery Audit & BGV',
    imageUrl: HERO_IMAGES.spy,
    tintClass: 'from-slate-950/90 via-indigo-900/40 to-transparent',
    ringColor: 'ring-indigo-500',
    accentDot: 'bg-indigo-600',
  },
  {
    category: 'Small Shop / Kirana Helper',
    label: 'Kirana & Small Shops',
    subtitle: 'Kirana, Paan & Local Counter',
    imageUrl: HERO_IMAGES.kirana,
    tintClass: 'from-orange-950/90 via-amber-800/35 to-transparent',
    ringColor: 'ring-orange-500',
    accentDot: 'bg-orange-500',
  },
  {
    category: 'Work From Home',
    label: 'Work From Home',
    subtitle: 'Remote Desk, Calling & Data',
    imageUrl: HERO_IMAGES.wfh,
    tintClass: 'from-fuchsia-950/90 via-purple-800/35 to-transparent',
    ringColor: 'ring-fuchsia-500',
    accentDot: 'bg-fuchsia-500',
  },
  {
    category: 'Delivery Boy',
    label: 'Delivery & Riders',
    subtitle: '₹18k–₹32k/mo · Petrol Advance',
    imageUrl: HERO_IMAGES.delivery,
    tintClass: 'from-emerald-950/90 via-emerald-800/35 to-transparent',
    ringColor: 'ring-emerald-500',
    accentDot: 'bg-emerald-500',
  },
  {
    category: 'AC & Plumber Technician',
    label: 'Plumber & AC Tech',
    subtitle: 'Split AC, Piping & Repair',
    imageUrl: HERO_IMAGES.plumberAc,
    tintClass: 'from-cyan-950/90 via-sky-800/35 to-transparent',
    ringColor: 'ring-cyan-500',
    accentDot: 'bg-cyan-500',
  },
  {
    category: 'Tailor & Boutique',
    label: 'Tailor & Boutique',
    subtitle: 'Garment Stitching & Craft',
    imageUrl: HERO_IMAGES.tailor,
    tintClass: 'from-rose-950/90 via-pink-800/35 to-transparent',
    ringColor: 'ring-rose-500',
    accentDot: 'bg-rose-500',
  },
  {
    category: 'Warehouse',
    label: 'Warehouse & Night OT',
    subtitle: 'Day, Night & 2-Hr Slots',
    imageUrl: HERO_IMAGES.warehouse,
    tintClass: 'from-indigo-950/90 via-indigo-800/35 to-transparent',
    ringColor: 'ring-indigo-500',
    accentDot: 'bg-indigo-500',
  },
  {
    category: 'Driver',
    label: 'Drivers & Fleet',
    subtitle: 'Car, Tempo & Cab Roles',
    imageUrl: HERO_IMAGES.driver,
    tintClass: 'from-sky-950/90 via-sky-800/35 to-transparent',
    ringColor: 'ring-sky-500',
    accentDot: 'bg-sky-500',
  },
  {
    category: 'Healthcare & Nurse',
    label: 'Clinic & Pharmacy',
    subtitle: 'Nurses & Care Assistants',
    imageUrl: HERO_IMAGES.healthcare,
    tintClass: 'from-teal-950/90 via-teal-800/35 to-transparent',
    ringColor: 'ring-teal-500',
    accentDot: 'bg-teal-500',
  },
  {
    category: 'Home Injection & Nursing',
    label: 'Home Nurse & ICU',
    subtitle: '₹500–₹1,500/visit · INC + Rx',
    imageUrl: HERO_IMAGES.healthcare,
    tintClass: 'from-indigo-950/90 via-teal-800/40 to-transparent',
    ringColor: 'ring-indigo-500',
    accentDot: 'bg-indigo-600',
  },
  {
    category: 'GDA Attendant & Elder Care',
    label: 'GDA & Elder Care',
    subtitle: '₹12k–₹22k/mo · 12-Hr Shifts',
    imageUrl: HERO_IMAGES.housekeeping,
    tintClass: 'from-sky-950/90 via-sky-800/35 to-transparent',
    ringColor: 'ring-sky-500',
    accentDot: 'bg-sky-600',
  },
  {
    category: 'Silent Delivery (PwD)',
    label: 'Silent Station (PwD)',
    subtitle: 'Visual-Only · Zero Phone Calls',
    imageUrl: HERO_IMAGES.warehouse,
    tintClass: 'from-violet-950/90 via-indigo-800/40 to-transparent',
    ringColor: 'ring-violet-500',
    accentDot: 'bg-violet-600',
  },
  {
    category: 'Bike-Taxi & Mobility',
    label: 'Bike-Taxi & Auto',
    subtitle: '₹750–₹1,800/day · Daily UPI',
    imageUrl: HERO_IMAGES.delivery,
    tintClass: 'from-emerald-950/90 via-teal-800/35 to-transparent',
    ringColor: 'ring-emerald-500',
    accentDot: 'bg-emerald-600',
  },
  {
    category: 'Event Staff & Ushers',
    label: 'Events & Ushers',
    subtitle: '₹900–₹2,500/shift · BTL/Expo',
    imageUrl: HERO_IMAGES.retail,
    tintClass: 'from-rose-950/90 via-amber-800/35 to-transparent',
    ringColor: 'ring-rose-500',
    accentDot: 'bg-rose-600',
  },
  {
    category: 'Agriculture & Rural Crew',
    label: 'Agri & Paddy Crew',
    subtitle: 'Voice/SMS OTP · Migrant Teams',
    imageUrl: HERO_IMAGES.construction,
    tintClass: 'from-lime-950/90 via-emerald-900/40 to-transparent',
    ringColor: 'ring-lime-600',
    accentDot: 'bg-lime-600',
  },
  {
    category: 'Cook & Home Care',
    label: 'Cook, Chef & Care',
    subtitle: 'Home Kitchens & Catering',
    imageUrl: HERO_IMAGES.chef,
    tintClass: 'from-rose-950/90 via-rose-800/35 to-transparent',
    ringColor: 'ring-rose-500',
    accentDot: 'bg-rose-500',
  },
  {
    category: 'Electrician',
    label: 'Electrician & Solar',
    subtitle: '₹900–₹1,600/day · Skilled',
    imageUrl: HERO_IMAGES.solar,
    tintClass: 'from-amber-950/90 via-orange-700/35 to-transparent',
    ringColor: 'ring-amber-500',
    accentDot: 'bg-amber-500',
  },
  {
    category: 'Security Guard',
    label: 'Security & Facility',
    subtitle: '8-Hr Verified Park Shifts',
    imageUrl: HERO_IMAGES.security,
    tintClass: 'from-blue-950/90 via-blue-800/35 to-transparent',
    ringColor: 'ring-blue-500',
    accentDot: 'bg-blue-500',
  },
  {
    category: 'Retail & Sales',
    label: 'Retail & Cashier',
    subtitle: 'Showrooms, Malls & Billing',
    imageUrl: HERO_IMAGES.retail,
    tintClass: 'from-amber-950/90 via-rose-800/35 to-transparent',
    ringColor: 'ring-amber-500',
    accentDot: 'bg-amber-600',
  },
] as const;

export function getJobCategoryVisual(category: string, title = ''): CategoryVisualTheme {
  const text = `${category} ${title}`.toLowerCase();

  if (
    text.includes('pet') ||
    text.includes('groomer') ||
    text.includes('grommer') ||
    text.includes('dog ') ||
    text.includes('kennel') ||
    text.includes('vet ')
  ) {
    return {
      imageUrl: HERO_IMAGES.petCare,
      alt: 'Indian pet groomer and dog trainer caring for a golden retriever',
      badgeText: 'Pet Trainer & Groomer',
      accentText: 'text-emerald-800',
      softSurface: 'bg-emerald-50/75',
      softBorder: 'border-emerald-200',
      ctaBg: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700',
      gradientBar: 'from-emerald-500 via-lime-500 to-teal-400',
    };
  }

  if (
    text.includes('barber') ||
    text.includes('salon & barber') ||
    text.includes('hair stylist') ||
    text.includes('seloon') ||
    text.includes('saloon') ||
    text.includes('haircut')
  ) {
    return {
      imageUrl: HERO_IMAGES.salonBarber,
      alt: 'Indian unisex hair stylist and salon barber styling hair',
      badgeText: 'Salon & Barber',
      accentText: 'text-amber-800',
      softSurface: 'bg-amber-50/75',
      softBorder: 'border-amber-200',
      ctaBg: 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700',
      gradientBar: 'from-amber-500 via-orange-500 to-rose-400',
    };
  }

  if (
    text.includes('beautician') ||
    text.includes('salon') ||
    text.includes('makeup') ||
    text.includes('parlour') ||
    text.includes('parlor') ||
    text.includes('bridal') ||
    text.includes('stylist') ||
    text.includes('cosmetolog')
  ) {
    return {
      imageUrl: HERO_IMAGES.beautician,
      alt: 'Indian beautician and bridal makeup artist in modern salon',
      badgeText: 'Beautician & Salon',
      accentText: 'text-pink-700',
      softSurface: 'bg-pink-50/75',
      softBorder: 'border-pink-200',
      ctaBg: 'bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700',
      gradientBar: 'from-pink-500 via-rose-500 to-amber-400',
    };
  }

  if (
    text.includes('spa') ||
    text.includes('wellness') ||
    text.includes('ayurved') ||
    text.includes('therapist') ||
    text.includes('reflexolog')
  ) {
    return {
      imageUrl: HERO_IMAGES.spa,
      alt: 'Certified Indian Ayurvedic wellness spa therapist',
      badgeText: 'Spa & Wellness',
      accentText: 'text-teal-700',
      softSurface: 'bg-teal-50/75',
      softBorder: 'border-teal-200',
      ctaBg: 'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700',
      gradientBar: 'from-teal-500 via-emerald-400 to-amber-400',
    };
  }

  if (
    text.includes('spy') ||
    text.includes('investigat') ||
    text.includes('detective') ||
    text.includes('mystery') ||
    text.includes('surveillance') ||
    text.includes('undercover') ||
    text.includes('background verification')
  ) {
    return {
      imageUrl: HERO_IMAGES.spy,
      alt: 'Indian private investigator and mystery audit specialist',
      badgeText: 'Private Investigator / Spy',
      accentText: 'text-indigo-800',
      softSurface: 'bg-indigo-50/75',
      softBorder: 'border-indigo-200',
      ctaBg: 'bg-gradient-to-r from-slate-800 to-indigo-700 hover:from-slate-900 hover:to-indigo-800',
      gradientBar: 'from-slate-800 via-indigo-600 to-amber-500',
    };
  }

  if (
    text.includes('deliver') ||
    text.includes('rider') ||
    text.includes('blinkit') ||
    text.includes('zepto') ||
    text.includes('swiggy')
  ) {
    return {
      imageUrl: HERO_IMAGES.delivery,
      alt: 'Indian delivery partner with scooter',
      badgeText: 'Delivery & Logistics',
      accentText: 'text-emerald-700',
      softSurface: 'bg-emerald-50/70',
      softBorder: 'border-emerald-200',
      ctaBg: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700',
      gradientBar: 'from-emerald-500 via-teal-400 to-cyan-500',
    };
  }

  if (
    text.includes('warehous') ||
    text.includes('pack') ||
    text.includes('pick') ||
    text.includes('stock') ||
    text.includes('storekeeper')
  ) {
    return {
      imageUrl: HERO_IMAGES.warehouse,
      alt: 'Modern warehouse operations in India',
      badgeText: 'Warehouse & Fulfillment',
      accentText: 'text-indigo-700',
      softSurface: 'bg-indigo-50/70',
      softBorder: 'border-indigo-200',
      ctaBg: 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700',
      gradientBar: 'from-indigo-500 via-blue-500 to-sky-400',
    };
  }

  if (
    text.includes('driver') ||
    text.includes('cab') ||
    text.includes('chauffeur') ||
    text.includes('tempo') ||
    text.includes('auto')
  ) {
    return {
      imageUrl: HERO_IMAGES.driver,
      alt: 'Commercial driver in India',
      badgeText: 'Driving & Fleet',
      accentText: 'text-sky-700',
      softSurface: 'bg-sky-50/70',
      softBorder: 'border-sky-200',
      ctaBg: 'bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700',
      gradientBar: 'from-sky-500 via-cyan-400 to-blue-500',
    };
  }

  if (text.includes('solar') || text.includes('renewable') || text.includes('rooftop')) {
    return {
      imageUrl: HERO_IMAGES.solar,
      alt: 'Indian solar panel technician in safety gear',
      badgeText: 'Solar & Green Energy',
      accentText: 'text-orange-700',
      softSurface: 'bg-amber-50/75',
      softBorder: 'border-amber-200',
      ctaBg: 'bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700',
      gradientBar: 'from-amber-400 via-orange-500 to-rose-500',
    };
  }

  if (
    text.includes('plumb') ||
    text.includes('ac ') ||
    text.includes('ac/') ||
    text.includes('appliance') ||
    text.includes('fridge') ||
    text.includes('hvac')
  ) {
    return {
      imageUrl: HERO_IMAGES.plumberAc,
      alt: 'Certified Indian plumber and AC service technician',
      badgeText: 'Plumber & AC Technician',
      accentText: 'text-cyan-700',
      softSurface: 'bg-cyan-50/75',
      softBorder: 'border-cyan-200',
      ctaBg: 'bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-700 hover:to-sky-700',
      gradientBar: 'from-cyan-500 via-sky-500 to-blue-500',
    };
  }

  if (
    text.includes('electr') ||
    text.includes('tech') ||
    text.includes('mechanic') ||
    text.includes('repair')
  ) {
    return {
      imageUrl: HERO_IMAGES.electrician,
      alt: 'Indian electrician and technical specialist',
      badgeText: 'Skilled Technician',
      accentText: 'text-orange-700',
      softSurface: 'bg-orange-50/70',
      softBorder: 'border-orange-200',
      ctaBg: 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700',
      gradientBar: 'from-orange-500 via-amber-400 to-yellow-500',
    };
  }

  if (
    text.includes('housekeep') ||
    text.includes('clean') ||
    text.includes('maid') ||
    text.includes('nanny') ||
    text.includes('babysit') ||
    text.includes('domestic') ||
    text.includes('janitor') ||
    text.includes('sanit')
  ) {
    return {
      imageUrl: HERO_IMAGES.housekeeping,
      alt: 'Uniformed Indian house maid, domestic helper and facility care specialist',
      badgeText: 'Maid & Home Help',
      accentText: 'text-emerald-700',
      softSurface: 'bg-emerald-50/70',
      softBorder: 'border-emerald-200',
      ctaBg: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700',
      gradientBar: 'from-emerald-500 via-teal-400 to-cyan-400',
    };
  }

  if (
    text.includes('tailor') ||
    text.includes('garment') ||
    text.includes('stitch') ||
    text.includes('boutique') ||
    text.includes('sewing')
  ) {
    return {
      imageUrl: HERO_IMAGES.tailor,
      alt: 'Skilled Indian boutique tailor stitching ethnic garment',
      badgeText: 'Tailor & Boutique Craft',
      accentText: 'text-rose-700',
      softSurface: 'bg-rose-50/75',
      softBorder: 'border-rose-200',
      ctaBg: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700',
      gradientBar: 'from-rose-500 via-pink-500 to-amber-400',
    };
  }

  if (
    text.includes('cook') ||
    text.includes('chef') ||
    text.includes('cater') ||
    text.includes('kitchen') ||
    text.includes('bakery') ||
    text.includes('hotel')
  ) {
    return {
      imageUrl: HERO_IMAGES.chef,
      alt: 'Indian chef and catering kitchen crew',
      badgeText: 'Kitchen & Catering',
      accentText: 'text-rose-700',
      softSurface: 'bg-rose-50/70',
      softBorder: 'border-rose-200',
      ctaBg: 'bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600',
      gradientBar: 'from-rose-500 via-orange-400 to-amber-400',
    };
  }

  if (
    text.includes('paddy') ||
    text.includes('agri') ||
    text.includes('harvest') ||
    text.includes('rural') ||
    text.includes('farm')
  ) {
    return {
      imageUrl: HERO_IMAGES.construction,
      alt: 'Indian rural agricultural and migrant farm crew',
      badgeText: 'Rural & Agri Crew (Tier 1)',
      accentText: 'text-lime-800',
      softSurface: 'bg-lime-50/75',
      softBorder: 'border-lime-200',
      ctaBg: 'bg-gradient-to-r from-lime-700 to-emerald-700 hover:from-lime-800 hover:to-emerald-800',
      gradientBar: 'from-lime-600 via-emerald-500 to-amber-400',
    };
  }

  if (text.includes('silent') || text.includes('pwd')) {
    return {
      imageUrl: HERO_IMAGES.warehouse,
      alt: 'Inclusive Silent Delivery Station with visual scanner workflow for PwD workers',
      badgeText: 'Silent Station (PwD Accessible)',
      accentText: 'text-violet-800',
      softSurface: 'bg-violet-50/75',
      softBorder: 'border-violet-200',
      ctaBg: 'bg-gradient-to-r from-violet-700 to-indigo-700 hover:from-violet-800 hover:to-indigo-800',
      gradientBar: 'from-violet-500 via-indigo-500 to-emerald-400',
    };
  }

  if (text.includes('bike-taxi') || text.includes('mobility')) {
    return {
      imageUrl: HERO_IMAGES.delivery,
      alt: 'Indian two-wheeler bike-taxi and EV mobility partner',
      badgeText: 'Bike-Taxi & Mobility',
      accentText: 'text-emerald-700',
      softSurface: 'bg-emerald-50/70',
      softBorder: 'border-emerald-200',
      ctaBg: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700',
      gradientBar: 'from-emerald-500 via-teal-400 to-amber-400',
    };
  }

  if (
    text.includes('nurse') ||
    text.includes('injection') ||
    text.includes('gda') ||
    text.includes('physio') ||
    text.includes('icu') ||
    text.includes('bipap') ||
    text.includes('medical') ||
    text.includes('pharma') ||
    text.includes('clinic') ||
    text.includes('hospital') ||
    text.includes('health') ||
    text.includes('care')
  ) {
    return {
      imageUrl: HERO_IMAGES.healthcare,
      alt: 'Indian home nurse, GDA attendant and clinical care specialist',
      badgeText: 'Home Healthcare & Nursing',
      accentText: 'text-teal-700',
      softSurface: 'bg-teal-50/70',
      softBorder: 'border-teal-200',
      ctaBg: 'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700',
      gradientBar: 'from-teal-500 via-emerald-400 to-sky-400',
    };
  }

  if (
    text.includes('secur') ||
    text.includes('guard') ||
    text.includes('watch') ||
    text.includes('facility')
  ) {
    return {
      imageUrl: HERO_IMAGES.security,
      alt: 'Indian security supervisor at modern business park',
      badgeText: 'Security & Facility',
      accentText: 'text-blue-700',
      softSurface: 'bg-blue-50/70',
      softBorder: 'border-blue-200',
      ctaBg: 'bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800',
      gradientBar: 'from-blue-600 via-indigo-500 to-amber-400',
    };
  }

  if (text.includes('carpent') || text.includes('wood') || text.includes('furniture')) {
    return {
      imageUrl: HERO_IMAGES.carpenter,
      alt: 'Indian carpenter crafting teak furniture',
      badgeText: 'Carpentry & Woodwork',
      accentText: 'text-amber-800',
      softSurface: 'bg-amber-50/75',
      softBorder: 'border-amber-200',
      ctaBg: 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700',
      gradientBar: 'from-amber-500 via-orange-400 to-yellow-500',
    };
  }

  if (text.includes('paint') || text.includes('decor') || text.includes('polish')) {
    return {
      imageUrl: HERO_IMAGES.painter,
      alt: 'Indian interior painter rolling teal and marigold paint',
      badgeText: 'Painting & Interiors',
      accentText: 'text-cyan-700',
      softSurface: 'bg-cyan-50/70',
      softBorder: 'border-cyan-200',
      ctaBg: 'bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700',
      gradientBar: 'from-cyan-500 via-teal-400 to-amber-400',
    };
  }

  if (text.includes('kirana') || text.includes('paan') || text.includes('small shop')) {
    return {
      imageUrl: HERO_IMAGES.kirana,
      alt: 'Indian neighbourhood Kirana and general retail shop counter',
      badgeText: 'Kirana & Small Shop',
      accentText: 'text-orange-700',
      softSurface: 'bg-orange-50/75',
      softBorder: 'border-orange-200',
      ctaBg: 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700',
      gradientBar: 'from-orange-500 via-amber-500 to-yellow-400',
    };
  }

  if (
    text.includes('retail') ||
    text.includes('sales') ||
    text.includes('cafe') ||
    text.includes('waiter') ||
    text.includes('cashier') ||
    text.includes('shop') ||
    text.includes('promoter') ||
    text.includes('event') ||
    text.includes('usher')
  ) {
    return {
      imageUrl: HERO_IMAGES.retail,
      alt: 'Indian retail store and cafe hospitality team',
      badgeText: 'Retail & Hospitality',
      accentText: 'text-rose-700',
      softSurface: 'bg-rose-50/70',
      softBorder: 'border-rose-200',
      ctaBg: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700',
      gradientBar: 'from-rose-500 via-pink-500 to-orange-400',
    };
  }

  if (
    text.includes('work from home') ||
    text.includes('wfh') ||
    text.includes('remote') ||
    text.includes('telecall') ||
    text.includes('bpo')
  ) {
    return {
      imageUrl: HERO_IMAGES.wfh,
      alt: 'Indian remote professional working from home desk with headset',
      badgeText: 'Work From Home & Remote',
      accentText: 'text-fuchsia-700',
      softSurface: 'bg-fuchsia-50/75',
      softBorder: 'border-fuchsia-200',
      ctaBg: 'bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-700 hover:to-purple-700',
      gradientBar: 'from-fuchsia-500 via-purple-500 to-indigo-500',
    };
  }

  if (
    text.includes('office') ||
    text.includes('admin') ||
    text.includes('data') ||
    text.includes('reception') ||
    text.includes('account') ||
    text.includes('support')
  ) {
    return {
      imageUrl: HERO_IMAGES.office,
      alt: 'Indian office coordinator and support desk',
      badgeText: 'Office & Support',
      accentText: 'text-purple-700',
      softSurface: 'bg-purple-50/70',
      softBorder: 'border-purple-200',
      ctaBg: 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700',
      gradientBar: 'from-purple-500 via-fuchsia-500 to-indigo-500',
    };
  }

  return {
    imageUrl: HERO_IMAGES.construction,
    alt: 'Verified Indian worksite staff and helpers',
    badgeText: 'Site, Helper & Operations',
    accentText: 'text-amber-800',
    softSurface: 'bg-amber-50/70',
    softBorder: 'border-amber-200',
    ctaBg: 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700',
    gradientBar: 'from-amber-500 via-orange-500 to-rose-400',
  };
}
