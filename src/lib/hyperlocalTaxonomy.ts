export interface HyperlocalRoleSpec {
  id: string;
  title: string;
  hindiLabel: string;
  categoryKey: string;
  pillarId:
    | 'retail'
    | 'logistics'
    | 'hospitality'
    | 'events'
    | 'trades'
    | 'care'
    | 'agri_rural';
  onboardingTier?: 'low' | 'medium' | 'high';
  typicalShift: string;
  defaultDurationHours: 2 | 4 | 8;
  payoutMinInr: number;
  payoutMaxInr: number;
  suggestedWageInr: number;
  payoutUnit: string;
  employers: string;
  verification: string;
  iconKey:
    | 'megaphone'
    | 'shopping_cart'
    | 'credit_card'
    | 'store'
    | 'tag'
    | 'bike'
    | 'footprints'
    | 'car'
    | 'truck'
    | 'package'
    | 'utensils'
    | 'sparkles'
    | 'chef'
    | 'coffee'
    | 'file_text'
    | 'tent'
    | 'shield'
    | 'hammer'
    | 'dumbbell'
    | 'blocks'
    | 'paintbrush'
    | 'broom'
    | 'leaf'
    | 'paw'
    | 'scissors';
}

export interface HyperlocalPillar {
  id: HyperlocalRoleSpec['pillarId'];
  name: string;
  hindiName: string;
  shortTag: string;
  accentClass: string;
}

export const HYPERLOCAL_PILLARS: HyperlocalPillar[] = [
  {
    id: 'retail',
    name: 'Retail, Kirana & Modern Trade',
    hindiName: 'किराना व रिटेल स्टोर',
    shortTag: 'Retail & Store',
    accentClass: 'text-indigo-800 bg-indigo-50 border-indigo-200',
  },
  {
    id: 'logistics',
    name: 'Logistics, Delivery & Transport',
    hindiName: 'डिलीवरी व ड्राइवर',
    shortTag: 'Quick Logistics',
    accentClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  {
    id: 'hospitality',
    name: 'Food, Hospitality & Catering',
    hindiName: 'होटल व केटरिंग',
    shortTag: 'Hospitality & Food',
    accentClass: 'text-amber-900 bg-amber-50 border-amber-200',
  },
  {
    id: 'events',
    name: 'Brand Activation & Events',
    hindiName: 'इवेंट व प्रमोशन',
    shortTag: 'Events & Promo',
    accentClass: 'text-rose-800 bg-rose-50 border-rose-200',
  },
  {
    id: 'trades',
    name: 'Construction, Trade & Daily Labor',
    hindiName: 'लोडिंग व दैनिक मजदूरी',
    shortTag: 'Trades & Labor',
    accentClass: 'text-orange-900 bg-orange-50 border-orange-200',
  },
  {
    id: 'care',
    name: 'Residential, Regulated Care, Salon & Pet',
    hindiName: 'होम नर्स, घरेलू व सैलून केयर',
    shortTag: 'Care & Nursing',
    accentClass: 'text-teal-800 bg-teal-50 border-teal-200',
  },
  {
    id: 'agri_rural',
    name: 'Agriculture, Paddy Crew & Rural Labour',
    hindiName: 'खेती, धान रोपाई व ग्रामीण क्रू',
    shortTag: 'Rural & Agri Crew',
    accentClass: 'text-lime-900 bg-lime-50 border-lime-200',
  },
];

export type OnboardingBarrierTier = 'low' | 'medium' | 'high';

export interface OnboardingTierMatrixSpec {
  tier: OnboardingBarrierTier;
  title: string;
  hindiTitle: string;
  barrierLabel: string;
  examples: string;
  requirements: string;
  channels: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const ONBOARDING_TIER_MATRIX: OnboardingTierMatrixSpec[] = [
  {
    tier: 'low',
    title: 'General & Rural Labour',
    hindiTitle: 'सामान्य व ग्रामीण मजदूरी',
    barrierLabel: 'Low Barrier · Voice/SMS + OTP',
    examples: 'Paddy planting, sowing/transplanting crews, harvest teams, daily construction helpers',
    requirements: 'Phone number + Missed Call / SMS / WhatsApp OTP only — zero smartphone or app required',
    channels: 'Feature-Phone SMS/IVR · WhatsApp Voice · Offline Digital Chowk Kiosk',
    accentBg: 'bg-lime-50',
    accentText: 'text-lime-900',
    accentBorder: 'border-lime-300',
  },
  {
    tier: 'medium',
    title: 'Platform Gig & Quick Commerce',
    hindiTitle: 'प्लेटफ़ॉर्म गिग व क्विक कॉमर्स',
    barrierLabel: 'Medium Barrier · Aadhaar + Auto-GPS',
    examples: 'Dark-store delivery, Silent Delivery Stations (PwD), warehousing, catering, kirana & retail',
    requirements: 'Aadhaar eKYC + UPI VPA + Zero-Touch Auto-Geofence ("Auto") or Hybrid OTP attendance',
    channels: 'Worker App · WhatsApp 1-Tap YES · Silent Visual/Text Mode',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-900',
    accentBorder: 'border-emerald-300',
  },
  {
    tier: 'high',
    title: 'Regulated Care & Wellness',
    hindiTitle: 'होम नर्सिंग व हेल्थकेयर',
    barrierLabel: 'High Barrier · BGV + State Reg + Rx',
    examples: 'Home nurses (₹500–₹1,200/visit), ICU care attendants, post-surgery & physiotherapy visits',
    requirements: 'Strict Background Verification (BGV), State Nursing/Medical Council Reg & Doctor’s Prescription check',
    channels: 'Verified Care Registry · IT Rules 2021 Safety Guardrails',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-900',
    accentBorder: 'border-indigo-300',
  },
];

export const HYPERLOCAL_ROLES: HyperlocalRoleSpec[] = [
  // Category 1: Retail, Kirana & Modern Trade
  {
    id: 'promoter',
    title: 'In-Store Brand Promoter',
    hindiLabel: 'ब्रांड प्रमोटर',
    categoryKey: 'Sales / Marketing',
    pillarId: 'retail',
    typicalShift: '4 to 8 Hours (Mall/Supermarket peak)',
    defaultDurationHours: 4,
    payoutMinInr: 600,
    payoutMaxInr: 1200,
    suggestedWageInr: 750,
    payoutUnit: '/shift',
    employers: 'Supermarkets, FMCG brands, electronics stores',
    verification: 'Aadhaar KYC, live selfie, clear local speaking',
    iconKey: 'megaphone',
  },
  {
    id: 'restocker',
    title: 'Shelf Restocker & Merchandiser',
    hindiLabel: 'शेल्फ स्टॉकर',
    categoryKey: 'Retail / Counter Sales',
    pillarId: 'retail',
    typicalShift: '3 to 6 Hours (Morning/Night restock)',
    defaultDurationHours: 4,
    payoutMinInr: 350,
    payoutMaxInr: 600,
    suggestedWageInr: 450,
    payoutUnit: '/shift',
    employers: 'Supermarkets, clothing retail, pharmacy chains',
    verification: 'Smartphone check-in, lift 15–20 kg',
    iconKey: 'shopping_cart',
  },
  {
    id: 'cashier',
    title: 'Billing & Counter Cashier',
    hindiLabel: 'बिलिंग कैशियर',
    categoryKey: 'Retail / Counter Sales',
    pillarId: 'retail',
    typicalShift: '4 to 8 Hours (Peak retail rush)',
    defaultDurationHours: 4,
    payoutMinInr: 500,
    payoutMaxInr: 900,
    suggestedWageInr: 650,
    payoutUnit: '/shift',
    employers: 'Kirana marts, retail clothing, hardware shops',
    verification: 'Basic POS / arithmetic screening, Aadhaar KYC',
    iconKey: 'credit_card',
  },
  {
    id: 'kirana_helper',
    title: 'Kirana Store Helper / Runner',
    hindiLabel: 'किराना हेल्पर',
    categoryKey: 'Helper / Packing',
    pillarId: 'retail',
    typicalShift: '4 to 8 Hours (Flexible daily split)',
    defaultDurationHours: 4,
    payoutMinInr: 400,
    payoutMaxInr: 700,
    suggestedWageInr: 500,
    payoutUnit: '/shift',
    employers: 'Neighborhood provision stores, wholesale mandis',
    verification: 'Local address proof, Aadhaar KYC',
    iconKey: 'store',
  },
  {
    id: 'auditor',
    title: 'Inventory & Barcode Auditor',
    hindiLabel: 'स्टॉक ऑडिटर',
    categoryKey: 'Warehouse / Logistics',
    pillarId: 'retail',
    typicalShift: '4 to 6 Hours (Stock-taking shifts)',
    defaultDurationHours: 4,
    payoutMinInr: 450,
    payoutMaxInr: 800,
    suggestedWageInr: 550,
    payoutUnit: '/shift',
    employers: 'Department stores, local warehouses, electronics marts',
    verification: '10th pass, mobile barcode scanning',
    iconKey: 'tag',
  },

  // Category 2: Logistics, Delivery & Transportation
  {
    id: 'dark_store_rider',
    title: 'Quick-Commerce Dark Store Rider',
    hindiLabel: 'डिलीवरी राइडर',
    categoryKey: 'Delivery Boy',
    pillarId: 'logistics',
    typicalShift: '2-Hr Micro Slots or 4-Hr Blocks',
    defaultDurationHours: 2,
    payoutMinInr: 180,
    payoutMaxInr: 320,
    suggestedWageInr: 250,
    payoutUnit: '/2-hr slot',
    employers: 'Dark stores, grocery hubs, pharmacies',
    verification: 'Two-wheeler, Driving Licence, Aadhaar KYC',
    iconKey: 'bike',
  },
  {
    id: 'cycle_courier',
    title: 'Cycle / Walking Neighborhood Courier',
    hindiLabel: 'साइकिल / पैदल कूरियर',
    categoryKey: 'Delivery Boy',
    pillarId: 'logistics',
    typicalShift: '2 to 4 Hours (<1.5 km radius)',
    defaultDurationHours: 2,
    payoutMinInr: 160,
    payoutMaxInr: 360,
    suggestedWageInr: 220,
    payoutUnit: '/slot',
    employers: 'Local bakeries, dry cleaners, medicine shops',
    verification: 'Aadhaar KYC, live GPS tracking',
    iconKey: 'footprints',
  },
  {
    id: 'acting_driver',
    title: 'On-Demand Relief Driver (Car/SUV)',
    hindiLabel: 'एक्टिंग ड्राइवर',
    categoryKey: 'Driver',
    pillarId: 'logistics',
    typicalShift: '4 to 8 Hours (Family / commercial duty)',
    defaultDurationHours: 8,
    payoutMinInr: 800,
    payoutMaxInr: 1800,
    suggestedWageInr: 950,
    payoutUnit: '/shift',
    employers: 'Private vehicle owners, car rentals, fleets',
    verification: 'Valid LMV/Commercial DL, Aadhaar KYC',
    iconKey: 'car',
  },
  {
    id: 'mini_truck_driver',
    title: 'Mini-Truck Driver (Tata Ace/Pickup)',
    hindiLabel: 'टेम्पो / पिकअप ड्राइवर',
    categoryKey: 'Driver',
    pillarId: 'logistics',
    typicalShift: 'Per-Trip or 6-Hour Shift',
    defaultDurationHours: 8,
    payoutMinInr: 700,
    payoutMaxInr: 1500,
    suggestedWageInr: 900,
    payoutUnit: '/shift',
    employers: 'Hardware merchants, furniture stores, wholesale markets',
    verification: 'Commercial Transport DL, vehicle RC',
    iconKey: 'truck',
  },
  {
    id: 'dark_store_picker',
    title: 'Dark Store Picker & Sorter',
    hindiLabel: 'पिकर व पैकर',
    categoryKey: 'Warehouse / Logistics',
    pillarId: 'logistics',
    typicalShift: '4 to 8 Hours (Rotational shifts)',
    defaultDurationHours: 4,
    payoutMinInr: 450,
    payoutMaxInr: 850,
    suggestedWageInr: 550,
    payoutUnit: '/shift',
    employers: 'E-commerce hubs, dark stores, courier offices',
    verification: 'Barcode scanning, Aadhaar KYC',
    iconKey: 'package',
  },

  // Category 3: Food, Hospitality & Catering
  {
    id: 'banquet_waiter',
    title: 'Banquet & Wedding Catering Waiter',
    hindiLabel: 'केटरिंग वेटर',
    categoryKey: 'Catering / Hotel',
    pillarId: 'hospitality',
    typicalShift: '5 to 8 Hours (Evening/Late Night)',
    defaultDurationHours: 8,
    payoutMinInr: 600,
    payoutMaxInr: 1200,
    suggestedWageInr: 750,
    payoutUnit: '/shift',
    employers: 'Wedding halls, banquet venues, caterers',
    verification: 'Grooming check, black shoes/trousers, Aadhaar KYC',
    iconKey: 'utensils',
  },
  {
    id: 'kitchen_steward',
    title: 'Kitchen Steward & Dishwasher',
    hindiLabel: 'किचन हेल्पर / स्टीवर्ड',
    categoryKey: 'Catering / Hotel',
    pillarId: 'hospitality',
    typicalShift: '4 to 8 Hours (Post-service rush)',
    defaultDurationHours: 4,
    payoutMinInr: 400,
    payoutMaxInr: 700,
    suggestedWageInr: 500,
    payoutUnit: '/shift',
    employers: 'Cloud kitchens, restaurants, sweet shops',
    verification: 'Kitchen hygiene compliance, Aadhaar KYC',
    iconKey: 'sparkles',
  },
  {
    id: 'prep_cook',
    title: 'Line & Prep Cook Assistant',
    hindiLabel: 'कुक असिस्टेंट',
    categoryKey: 'Cook / Chef',
    pillarId: 'hospitality',
    typicalShift: '4 to 6 Hours (Pre-meal prep)',
    defaultDurationHours: 4,
    payoutMinInr: 500,
    payoutMaxInr: 900,
    suggestedWageInr: 650,
    payoutUnit: '/shift',
    employers: 'Cafes, tiffin centers, biryani outlets, cloud kitchens',
    verification: 'Food safety briefing, basic knife skills',
    iconKey: 'chef',
  },
  {
    id: 'barista_helper',
    title: 'Event Bartender / Barista Helper',
    hindiLabel: 'बारिस्टा / काउंटर हेल्पर',
    categoryKey: 'Catering / Hotel',
    pillarId: 'hospitality',
    typicalShift: '4 to 8 Hours (Weekend / Event rush)',
    defaultDurationHours: 4,
    payoutMinInr: 800,
    payoutMaxInr: 1600,
    suggestedWageInr: 950,
    payoutUnit: '/shift',
    employers: 'Coffee shops, banquet counters, exhibitions',
    verification: 'Neat presentation, counter experience',
    iconKey: 'coffee',
  },

  // Category 4: Brand Activation, Events & Field Promotion
  {
    id: 'flyer_distributor',
    title: 'Pamphlet & Flyer Distributor',
    hindiLabel: 'पंपलेट वितरण',
    categoryKey: 'Sales / Marketing',
    pillarId: 'events',
    typicalShift: '2 to 4 Hours (Metro exits / markets)',
    defaultDurationHours: 2,
    payoutMinInr: 250,
    payoutMaxInr: 500,
    suggestedWageInr: 320,
    payoutUnit: '/3-hr slot',
    employers: 'Coaching institutes, gyms, salons, real estate',
    verification: 'Route GPS validation + live photo proof',
    iconKey: 'file_text',
  },
  {
    id: 'event_usher',
    title: 'Event Usher & Registration Host',
    hindiLabel: 'इवेंट होस्ट / अशर',
    categoryKey: 'Event / Promoter',
    pillarId: 'events',
    typicalShift: '6 to 9 Hours (Expo / seminar hours)',
    defaultDurationHours: 8,
    payoutMinInr: 800,
    payoutMaxInr: 2000,
    suggestedWageInr: 1100,
    payoutUnit: '/shift',
    employers: 'Trade expos, corporate seminars, flea markets',
    verification: 'Clear communication, neat attire, Aadhaar KYC',
    iconKey: 'tent',
  },
  {
    id: 'event_bouncer',
    title: 'Bouncer / Event Security Guard',
    hindiLabel: 'इवेंट बाउंसर / गार्ड',
    categoryKey: 'Security Guard',
    pillarId: 'events',
    typicalShift: '6 to 9 Hours (Evening/Night shifts)',
    defaultDurationHours: 8,
    payoutMinInr: 900,
    payoutMaxInr: 1800,
    suggestedWageInr: 1200,
    payoutUnit: '/shift',
    employers: 'Concerts, weddings, private clubs',
    verification: 'Fitness check, Aadhaar & security verification',
    iconKey: 'shield',
  },
  {
    id: 'stall_setup',
    title: 'Exhibition Stall Setup Crew',
    hindiLabel: 'स्टॉल सेटअप क्रू',
    categoryKey: 'Helper / Packing',
    pillarId: 'events',
    typicalShift: '4 to 6 Hours (Setup / tear-down)',
    defaultDurationHours: 4,
    payoutMinInr: 500,
    payoutMaxInr: 900,
    suggestedWageInr: 650,
    payoutUnit: '/shift',
    employers: 'Event management agencies, exhibition contractors',
    verification: 'Physical lifting, basic tool handling',
    iconKey: 'hammer',
  },

  // Category 5: Construction, Trade & Daily Labor (Chowk Digitization)
  {
    id: 'loading_hamali',
    title: 'Loading & Unloading Hamali',
    hindiLabel: 'लोडिंग / हमाली',
    categoryKey: 'Warehouse / Logistics',
    pillarId: 'trades',
    typicalShift: '2 to 5 Hours (Truck arrivals / godowns)',
    defaultDurationHours: 4,
    payoutMinInr: 400,
    payoutMaxInr: 800,
    suggestedWageInr: 500,
    payoutUnit: '/slot',
    employers: 'Wholesale mandis, logistics godowns, timber yards',
    verification: '50m GPS check-in + 4-digit OTP',
    iconKey: 'dumbbell',
  },
  {
    id: 'mason_helper',
    title: 'Mason & Construction Helper (Beldar)',
    hindiLabel: 'बेलदार / निर्माण हेल्पर',
    categoryKey: 'Construction / Mason',
    pillarId: 'trades',
    typicalShift: '8 Hours (8:30 AM – 5:30 PM)',
    defaultDurationHours: 8,
    payoutMinInr: 600,
    payoutMaxInr: 850,
    suggestedWageInr: 700,
    payoutUnit: '/day',
    employers: 'Home builders, sub-contractors, renovation sites',
    verification: 'Site safety briefing, OTP-verified clock-in',
    iconKey: 'blocks',
  },
  {
    id: 'painter_helper',
    title: 'Painter Assistant & Masking Helper',
    hindiLabel: 'पेंटर हेल्पर',
    categoryKey: 'Painter / Carpenter',
    pillarId: 'trades',
    typicalShift: '6 to 8 Hours',
    defaultDurationHours: 8,
    payoutMinInr: 550,
    payoutMaxInr: 800,
    suggestedWageInr: 650,
    payoutUnit: '/day',
    employers: 'Painting contractors, interior renovation firms',
    verification: 'Surface sanding, masking tape experience',
    iconKey: 'paintbrush',
  },
  {
    id: 'site_cleanup',
    title: 'Post-Construction Site Clean-up',
    hindiLabel: 'साइट क्लीनिंग लेबर',
    categoryKey: 'Housekeeping / Cleaner',
    pillarId: 'trades',
    typicalShift: '4 to 8 Hours',
    defaultDurationHours: 4,
    payoutMinInr: 500,
    payoutMaxInr: 750,
    suggestedWageInr: 600,
    payoutUnit: '/shift',
    employers: 'Real estate handovers, commercial fit-outs',
    verification: 'Dust mask compliance, Aadhaar KYC',
    iconKey: 'broom',
  },

  // Category 6: Residential, Domestic, Salon, Spa & Pet Care
  {
    id: 'car_washer',
    title: 'Apartment Car Washer (Morning)',
    hindiLabel: 'कार वॉशर',
    categoryKey: 'Housekeeping / Cleaner',
    pillarId: 'care',
    typicalShift: '2 to 3 Hours (6:00 AM – 9:00 AM)',
    defaultDurationHours: 2,
    payoutMinInr: 300,
    payoutMaxInr: 500,
    suggestedWageInr: 350,
    payoutUnit: '/morning',
    employers: 'Gated societies, apartment associations',
    verification: 'Resident trust check, Aadhaar KYC',
    iconKey: 'car',
  },
  {
    id: 'society_guard',
    title: 'Relief Security Guard (Day/Night)',
    hindiLabel: 'सिक्योरिटी गार्ड',
    categoryKey: 'Security Guard',
    pillarId: 'care',
    typicalShift: '8 or 12 Hours (Fixed gate shift)',
    defaultDurationHours: 8,
    payoutMinInr: 700,
    payoutMaxInr: 1200,
    suggestedWageInr: 850,
    payoutUnit: '/shift',
    employers: 'Residential societies, commercial complexes, ATMs',
    verification: 'Uniformed presence, police/Aadhaar check',
    iconKey: 'shield',
  },
  {
    id: 'deep_cleaner_maid',
    title: 'Maid & Deep Cleaning Helper',
    hindiLabel: 'घरेलू सफाई / मेड',
    categoryKey: 'Maid / Domestic Help',
    pillarId: 'care',
    typicalShift: '2 to 6 Hours (Home / sofa cleaning)',
    defaultDurationHours: 4,
    payoutMinInr: 400,
    payoutMaxInr: 800,
    suggestedWageInr: 500,
    payoutUnit: '/task',
    employers: 'Home cleaning agencies, families, gated societies',
    verification: 'Aadhaar KYC, live selfie check-in',
    iconKey: 'broom',
  },
  {
    id: 'beautician_salon',
    title: 'Beautician / Salon & Spa Therapist',
    hindiLabel: 'ब्यूटीशियन / सैलून / स्पा',
    categoryKey: 'Beautician',
    pillarId: 'care',
    typicalShift: '4 to 8 Hours (Home visit / salon rush)',
    defaultDurationHours: 4,
    payoutMinInr: 600,
    payoutMaxInr: 1400,
    suggestedWageInr: 800,
    payoutUnit: '/shift',
    employers: 'Neighborhood salons, spas, home beauty bookings',
    verification: 'Skill demo, hygiene kit, Aadhaar KYC',
    iconKey: 'scissors',
  },
  {
    id: 'gardener',
    title: 'Gardener & Society Groundskeeper',
    hindiLabel: 'माली / गार्डनर',
    categoryKey: 'Housekeeping / Cleaner',
    pillarId: 'care',
    typicalShift: '3 to 6 Hours',
    defaultDurationHours: 4,
    payoutMinInr: 400,
    payoutMaxInr: 700,
    suggestedWageInr: 500,
    payoutUnit: '/shift',
    employers: 'Independent villas, nurseries, society parks',
    verification: 'Plant care & trimming experience',
    iconKey: 'leaf',
  },
  {
    id: 'pet_walker',
    title: 'Pet Walker, Trainer & Groomer',
    hindiLabel: 'पेट वॉकर व ग्रूमर',
    categoryKey: 'Pet Groomer',
    pillarId: 'care',
    typicalShift: '1 to 2 Hours (Morning/Evening walks)',
    defaultDurationHours: 2,
    payoutMinInr: 180,
    payoutMaxInr: 450,
    suggestedWageInr: 250,
    payoutUnit: '/slot',
    employers: 'Urban pet parents, pet salons & boarding homes',
    verification: 'Animal handling comfort, live GPS tracking',
    iconKey: 'paw',
  },
  {
    id: 'home_nurse_icu',
    title: 'Regulated Home Nurse & ICU Care Visit',
    hindiLabel: 'होम नर्स / आईसीयू केयर',
    categoryKey: 'Healthcare & Nurse',
    pillarId: 'care',
    onboardingTier: 'high',
    typicalShift: 'Per-Visit (2–4 hrs) or 8-Hr Care Slot',
    defaultDurationHours: 4,
    payoutMinInr: 500,
    payoutMaxInr: 1200,
    suggestedWageInr: 850,
    payoutUnit: '/visit',
    employers: 'Families, post-surgery recovery homes, elder-care agencies',
    verification: 'High Barrier: Strict BGV + State Nursing Reg + Doctor Prescription',
    iconKey: 'shield',
  },
  {
    id: 'silent_delivery_pwd',
    title: 'Silent Delivery Station & Visual Packer (PwD)',
    hindiLabel: 'साइलेंट डिलीवरी / पैकर (PwD)',
    categoryKey: 'Silent Delivery (PwD)',
    pillarId: 'logistics',
    onboardingTier: 'medium',
    typicalShift: '4-Hr Visual-Only Slot (Zero Phone Calls)',
    defaultDurationHours: 4,
    payoutMinInr: 450,
    payoutMaxInr: 850,
    suggestedWageInr: 650,
    payoutUnit: '/shift',
    employers: 'Inclusive dark stores, Silent Delivery Stations, e-commerce hubs',
    verification: 'Visual/Text app cues only · Zero voice call requirement · Aadhaar KYC',
    iconKey: 'package',
  },
  {
    id: 'paddy_planting_crew',
    title: 'Agricultural Paddy Planting & Transplanting Crew',
    hindiLabel: 'धान रोपाई व बुवाई टीम (ग्रामीण)',
    categoryKey: 'Agriculture & Rural Crew',
    pillarId: 'agri_rural',
    onboardingTier: 'low',
    typicalShift: 'Full-Day Farm Slot / Piece-Rate Acre Crew',
    defaultDurationHours: 8,
    payoutMinInr: 600,
    payoutMaxInr: 900,
    suggestedWageInr: 720,
    payoutUnit: '/day',
    employers: 'Farms, FPO cooperatives, seasonal agri-contractors',
    verification: 'Low Barrier: Feature-Phone Voice/SMS + OTP (Migrant Team Booking)',
    iconKey: 'leaf',
  },
  {
    id: 'harvest_grading_team',
    title: 'Seasonal Harvest, Sorting & Mandi Grading Team',
    hindiLabel: 'कटाई व मंडी ग्रेडिंग क्रू',
    categoryKey: 'Agriculture & Rural Crew',
    pillarId: 'agri_rural',
    onboardingTier: 'low',
    typicalShift: '6 to 8 Hours (Group Dispatch via Kiosk/SMS)',
    defaultDurationHours: 8,
    payoutMinInr: 550,
    payoutMaxInr: 850,
    suggestedWageInr: 680,
    payoutUnit: '/day',
    employers: 'Rural mandis, cold storages, orchard owners',
    verification: 'Low Barrier: Offline Digital Chowk Kiosk or SMS OTP only',
    iconKey: 'leaf',
  },
  {
    id: 'svanidhi_vendor_helper',
    title: 'PM SVANidhi Street Food & Digital UPI Cart Helper',
    hindiLabel: 'स्ट्रीट वेंडर / UPI कार्ट हेल्पर',
    categoryKey: 'Small Shop / Kirana Helper',
    pillarId: 'retail',
    onboardingTier: 'low',
    typicalShift: '4 to 6 Hours (Evening street market rush)',
    defaultDurationHours: 4,
    payoutMinInr: 400,
    payoutMaxInr: 750,
    suggestedWageInr: 550,
    payoutUnit: '/shift',
    employers: 'PM SVANidhi street vendors, chaat/food carts, neighbourhood kiosks',
    verification: 'Low Barrier: Mobile OTP + Instant UPI payout',
    iconKey: 'store',
  },
];

export interface DigitalChowkJobProfile {
  tier: OnboardingBarrierTier;
  tierShortLabel: string;
  onboardingSummary: string;
  isRuralAgri: boolean;
  isRegulatedCare: boolean;
  isSilentPwdFriendly: boolean;
  isWomenFlexible: boolean;
  isStreetVendorSvanidhi: boolean;
  requiresPrescription: boolean;
}

export function classifyJobDigitalChowkProfile(job: {
  title?: string;
  category?: string;
  workMode?: string;
  gender?: string;
  shiftTiming?: string;
  benefits?: string[];
  companyName?: string;
}): DigitalChowkJobProfile {
  const hay = [
    job.title || '',
    job.category || '',
    job.workMode || '',
    job.shiftTiming || '',
    job.companyName || '',
    ...(job.benefits || []),
  ]
    .join(' ')
    .toLowerCase();

  const isRegulatedCare =
    hay.includes('nurse') ||
    hay.includes('icu') ||
    hay.includes('healthcare') ||
    hay.includes('prescription') ||
    hay.includes('medical') ||
    hay.includes('clinic');

  const isRuralAgri =
    hay.includes('paddy') ||
    hay.includes('agri') ||
    hay.includes('harvest') ||
    hay.includes('sowing') ||
    hay.includes('transplanting') ||
    hay.includes('farm') ||
    hay.includes('rural') ||
    hay.includes('migrant team');

  const isSilentPwdFriendly =
    hay.includes('silent') ||
    hay.includes('pwd') ||
    hay.includes('hearing') ||
    hay.includes('visual-only') ||
    hay.includes('zero calls') ||
    hay.includes('picker') ||
    hay.includes('packer') ||
    hay.includes('sorter');

  const isWomenFlexible =
    (job.gender || '').toLowerCase() === 'female' ||
    hay.includes('women') ||
    hay.includes('beautician') ||
    hay.includes('nurse') ||
    hay.includes('nanny') ||
    hay.includes('maid') ||
    hay.includes('boutique') ||
    hay.includes('work from home') ||
    hay.includes('flexible');

  const isStreetVendorSvanidhi =
    hay.includes('svanidhi') ||
    hay.includes('street') ||
    hay.includes('kirana') ||
    hay.includes('cart') ||
    hay.includes('small shop');

  const isLowBarrierGeneral =
    isRuralAgri ||
    isStreetVendorSvanidhi ||
    hay.includes('construction') ||
    hay.includes('helper') ||
    hay.includes('hamali') ||
    hay.includes('loader');

  const tier: OnboardingBarrierTier = isRegulatedCare
    ? 'high'
    : isLowBarrierGeneral
      ? 'low'
      : 'medium';

  const tierShortLabel =
    tier === 'high'
      ? 'Tier 3 · Regulated Care (BGV + State Reg)'
      : tier === 'low'
        ? 'Tier 1 · Low-Barrier (Voice/SMS OTP)'
        : 'Tier 2 · Platform Gig (Aadhaar + Auto-GPS)';

  const onboardingSummary =
    tier === 'high'
      ? 'Strict BGV + State Nursing Registration + Doctor’s Prescription check'
      : tier === 'low'
        ? 'Voice/SMS + OTP only — works on feature phones & Digital Chowk Kiosks'
        : 'Aadhaar KYC + Zero-Touch Auto-Geofence ("Auto") attendance';

  return {
    tier,
    tierShortLabel,
    onboardingSummary,
    isRuralAgri,
    isRegulatedCare,
    isSilentPwdFriendly,
    isWomenFlexible,
    isStreetVendorSvanidhi,
    requiresPrescription: isRegulatedCare,
  };
}

export function estimateCommuteByRadiusKm(km: number): string {
  const walkMins = Math.round(km * 12);
  const bikeMins = Math.max(3, Math.round(km * 3));
  if (km <= 1) return `~${walkMins} min walk · ${bikeMins} min bike`;
  if (km <= 2) return `~${walkMins} min walk · ${bikeMins} min cycle/bike`;
  if (km <= 5) return `~${bikeMins} min bike · ${Math.round(km * 6)} min cycle`;
  return `~${bikeMins} min bike · 10 km AI Top-5 Zone`;
}
