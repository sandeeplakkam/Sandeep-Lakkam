export interface JobCategoryGroup {
  id: string;
  label: string;
  categories: string[];
}

export const JOB_CATEGORY_GROUPS: JobCategoryGroup[] = [
  {
    id: 'home_healthcare',
    label: 'Home Healthcare & Nursing (S-01–S-05)',
    categories: [
      'Home Injection & Nursing',
      'GDA Attendant & Elder Care',
      'Medical Equipment & Physio',
      'Healthcare & Nurse',
    ],
  },
  {
    id: 'household_personal',
    label: 'Household, Maid, Salon & Spa (S-06–S-08)',
    categories: [
      'Maid & Home Help',
      'Beautician',
      'Salon & Barber',
      'Spa & Wellness',
      'Cook & Home Care',
      'Nanny & Babysitter',
      'Pet Trainer & Groomer',
      'Tailor & Boutique',
      'Fitness & Yoga Trainer',
    ],
  },
  {
    id: 'mobility_delivery',
    label: 'Mobility, Bike-Taxi & Delivery (S-09–S-11)',
    categories: ['Delivery Boy', 'Silent Delivery (PwD)', 'Bike-Taxi & Mobility', 'Driver'],
  },
  {
    id: 'events_retail_staffing',
    label: 'Events, Catering, Retail & Warehouse (S-12–S-14)',
    categories: [
      'Catering',
      'Event Staff & Ushers',
      'Warehouse',
      'Helper',
      'Small Shop / Kirana Helper',
      'Retail Cashier',
      'In-Store Promoter',
      'Sales Executive',
    ],
  },
  {
    id: 'trades_rural_chowk',
    label: 'Trades, Construction & Rural Agri (S-15–S-16)',
    categories: [
      'Construction',
      'Agriculture & Rural Crew',
      'AC & Plumber Technician',
      'Electrician',
    ],
  },
  {
    id: 'security_office',
    label: 'Security, Spy & Office / WFH',
    categories: [
      'Security Guard',
      'Private Investigator / Spy',
      'Work From Home',
      'Telecaller',
      'Office Support',
      'Marketing Intern',
    ],
  },
];

export function getCategoryGroupId(category: string): string {
  const norm = category.trim().toLowerCase();
  for (const group of JOB_CATEGORY_GROUPS) {
    if (group.categories.some((c) => c.toLowerCase() === norm)) {
      return group.id;
    }
  }
  if (
    norm.includes('health') ||
    norm.includes('nurse') ||
    norm.includes('injection') ||
    norm.includes('gda') ||
    norm.includes('physio') ||
    norm.includes('medical') ||
    norm.includes('icu')
  ) {
    return 'home_healthcare';
  }
  if (
    norm.includes('beaut') ||
    norm.includes('spa') ||
    norm.includes('salon') ||
    norm.includes('barber') ||
    norm.includes('fitness') ||
    norm.includes('yoga') ||
    norm.includes('maid') ||
    norm.includes('nanny') ||
    norm.includes('pet') ||
    norm.includes('groom') ||
    norm.includes('tailor') ||
    norm.includes('cook') ||
    norm.includes('housekeep')
  ) {
    return 'household_personal';
  }
  if (
    norm.includes('deliver') ||
    norm.includes('silent') ||
    norm.includes('pwd') ||
    norm.includes('bike-taxi') ||
    norm.includes('mobility') ||
    norm.includes('driv')
  ) {
    return 'mobility_delivery';
  }
  if (
    norm.includes('cater') ||
    norm.includes('event') ||
    norm.includes('usher') ||
    norm.includes('shop') ||
    norm.includes('kirana') ||
    norm.includes('retail') ||
    norm.includes('sales') ||
    norm.includes('cashier') ||
    norm.includes('promoter') ||
    norm.includes('warehous') ||
    norm.includes('helper')
  ) {
    return 'events_retail_staffing';
  }
  if (
    norm.includes('agri') ||
    norm.includes('rural') ||
    norm.includes('paddy') ||
    norm.includes('farm') ||
    norm.includes('electr') ||
    norm.includes('plumb') ||
    norm.includes('ac ') ||
    norm.includes('construct') ||
    norm.includes('paint') ||
    norm.includes('carpent')
  ) {
    return 'trades_rural_chowk';
  }
  return 'security_office';
}

export function matchesWorkTimeFilter(
  job: {
    jobType: string;
    shiftTiming: string;
    workingDays: string;
    workMode: string;
    category: string;
    title: string;
  },
  selectedWorkType: string
): boolean {
  if (selectedWorkType === 'all') return true;
  if (selectedWorkType === 'wfh') {
    const hay = `${job.workMode} ${job.category} ${job.title}`.toLowerCase();
    return hay.includes('home') || hay.includes('remote');
  }
  if (selectedWorkType === 'overtime') {
    const hay = `${job.jobType} ${job.shiftTiming} ${job.title}`.toLowerCase();
    return (
      job.jobType === 'overtime' ||
      hay.includes('night') ||
      hay.includes('overtime') ||
      hay.includes('9:00 pm') ||
      hay.includes('8:00 pm')
    );
  }
  if (selectedWorkType === 'flexible') {
    const hay = `${job.workingDays} ${job.shiftTiming} ${job.title}`.toLowerCase();
    return hay.includes('flexible') || hay.includes('weekend') || hay.includes('event');
  }
  return job.jobType === selectedWorkType;
}

export interface SearchSuggestionItem {
  label: string;
  query: string;
  badge: string;
  category?: string;
  workType?: string;
  keywords: string[];
}

export const JOB_SEARCH_SUGGESTIONS: SearchSuggestionItem[] = [
  // Maid, Domestic Help, Pet Care, Beauty, Salon & Spa
  {
    label: 'House Maid & Home Cleaning Helper',
    query: 'Maid',
    badge: 'Home Help',
    category: 'Maid & Home Help',
    keywords: ['maid', 'bai', 'kaamwali', 'domestic', 'housekeeping', 'home help', 'cleaning', 'utensils'],
  },
  {
    label: 'Unisex Salon Hair Stylist & Barber',
    query: 'Salon',
    badge: 'Salon & Barber',
    category: 'Salon & Barber',
    keywords: ['salon', 'seloon', 'saloon', 'barber', 'haircut', 'hair stylist', 'beard', 'grooming', 'men salon'],
  },
  {
    label: 'Pet Trainer, Dog Groomer & Walker',
    query: 'Pet',
    badge: 'Pet Care',
    category: 'Pet Trainer & Groomer',
    keywords: ['pet', 'dog', 'groomer', 'grommer', 'pet trainer', 'pet trainner', 'dog trainer', 'pet walker', 'kennel', 'vet'],
  },
  {
    label: 'Nanny, Babysitter & Elder Caretaker',
    query: 'Nanny',
    badge: 'Family Care',
    category: 'Nanny & Babysitter',
    keywords: ['nanny', 'babysitter', 'baby care', 'elder care', 'caretaker', 'ayah', 'japa maid'],
  },
  {
    label: 'Beautician & Bridal Makeup Artist',
    query: 'Beautician',
    badge: 'Salon & Home',
    category: 'Beautician',
    keywords: ['beautician', 'beauty', 'parlour', 'parlor', 'makeup', 'bridal', 'salon', 'hair', 'mehndi', 'facial'],
  },
  {
    label: 'At-Home Beautician (Daily UPI)',
    query: 'At-Home Beautician',
    badge: 'Daily Wage',
    category: 'Beautician',
    workType: 'daily_wage',
    keywords: ['beautician', 'home beauty', 'daily', 'waxing', 'hair stylist', 'salon'],
  },
  {
    label: 'Spa & Ayurvedic Wellness Therapist',
    query: 'Spa',
    badge: 'Spa & Wellness',
    category: 'Spa & Wellness',
    keywords: ['spa', 'wellness', 'massage', 'ayurveda', 'therapist', 'reflexology', 'hotel spa'],
  },
  {
    label: 'Boutique Tailor & Master Stitcher',
    query: 'Tailor',
    badge: 'Craft & Garment',
    category: 'Tailor & Boutique',
    keywords: ['tailor', 'stitching', 'boutique', 'darzi', 'garment', 'blouse', 'sewing'],
  },
  {
    label: 'AC Service & Plumber Technician',
    query: 'AC',
    badge: 'Daily UPI + Petrol',
    category: 'AC & Plumber Technician',
    keywords: ['ac', 'plumber', 'appliance', 'fridge', 'repair', 'technician'],
  },
  {
    label: 'Gym Fitness & Yoga Trainer',
    query: 'Yoga',
    badge: 'Fitness',
    category: 'Fitness & Yoga Trainer',
    keywords: ['gym', 'fitness', 'yoga', 'trainer', 'instructor', 'personal trainer'],
  },
  // Private Investigator / Spy / Mystery Audit
  {
    label: 'Private Investigator / Spy Executive',
    query: 'Spy',
    badge: 'PSARA / Field',
    category: 'Private Investigator / Spy',
    keywords: ['spy', 'detective', 'investigator', 'private detective', 'surveillance', 'field investigation'],
  },
  {
    label: 'Mystery Shopper & Undercover Store Auditor',
    query: 'Mystery Shopper',
    badge: 'Flexible / Daily',
    category: 'Private Investigator / Spy',
    workType: 'daily_wage',
    keywords: ['spy', 'mystery', 'auditor', 'undercover', 'store audit', 'part time', 'student'],
  },
  {
    label: 'Background Verification & Risk Officer',
    query: 'Background Verification',
    badge: 'Full-Time',
    category: 'Private Investigator / Spy',
    keywords: ['bgv', 'verification', 'spy', 'detective', 'investigator', 'corporate'],
  },
  // Small Shops (Kirana, Paan, Tea, Local Store)
  {
    label: 'Kirana / Paan / Small Shop Helper',
    query: 'Kirana',
    badge: 'Local Shop',
    keywords: ['kirana', 'paan', 'pan shop', 'dukaan', 'small shop', 'grocery', 'store helper', 'counter', 'tea stall'],
  },
  {
    label: 'Shop Billing Cashier & Store Associate',
    query: 'Cashier',
    badge: 'Retail & Shop',
    category: 'Retail Cashier',
    keywords: ['cashier', 'billing', 'supermarket', 'dmart', 'store', 'retail', 'shop'],
  },
  // All Work Times & Schedules
  {
    label: 'Part-Time & Evening Shift Jobs (4 Hours)',
    query: 'Part-Time',
    badge: 'Part-Time',
    workType: 'part_time',
    keywords: ['part time', 'part-time', 'evening', 'student', '4 hours', 'half day', 'college'],
  },
  {
    label: 'Work From Home / Remote Telecaller & Data Entry',
    query: 'Work From Home',
    badge: 'Work From Home',
    workType: 'wfh',
    keywords: ['wfh', 'work from home', 'remote', 'online', 'data entry', 'typing', 'telecaller', 'home job'],
  },
  {
    label: 'Night Shift & Overtime Jobs (Extra Pay)',
    query: 'Night Shift',
    badge: 'Night / OT',
    workType: 'overtime',
    keywords: ['night', 'night shift', 'overtime', 'ot', 'late night', '24x7', 'extra pay'],
  },
  {
    label: '2-Hour Micro-Slots (Instant UPI)',
    query: 'Delivery',
    badge: '2-Hr Slots',
    workType: 'micro_slot',
    keywords: ['2 hour', 'micro slot', 'quick', 'instant upi', 'flexible', 'blinkit', 'zepto'],
  },
  {
    label: 'Daily Wage Jobs (Same-Day UPI Payout)',
    query: 'Daily',
    badge: 'Daily Wage',
    workType: 'daily_wage',
    keywords: ['daily', 'daily wage', 'dihadi', 'same day', 'today', 'instant upi', 'escrow'],
  },
  {
    label: 'Weekend & Flexible Shift Jobs',
    query: 'Flexible',
    badge: 'Weekend / Flex',
    workType: 'flexible',
    keywords: ['weekend', 'flexible', 'saturday', 'sunday', 'events', 'catering', 'freelance'],
  },
  // Core Pan-India Frontline & Skilled Roles
  {
    label: 'Delivery Boy / 2-Wheeler Rider',
    query: 'Delivery',
    badge: 'High Demand',
    category: 'Delivery Boy',
    keywords: ['delivery', 'rider', 'blinkit', 'zepto', 'swiggy', 'zomato', 'parcel', 'courier', 'bike'],
  },
  {
    label: 'Cab, Van & Commercial Driver',
    query: 'Driver',
    badge: 'Driving & Fleet',
    category: 'Driver',
    keywords: ['driver', 'cab', 'car', 'van', 'tempo', 'truck', 'chauffeur', 'lmv'],
  },
  {
    label: 'Warehouse Picker, Packer & Loader',
    query: 'Warehouse',
    badge: 'Warehouse',
    category: 'Warehouse',
    keywords: ['warehouse', 'picker', 'packer', 'godown', 'inventory', 'loader', 'logistics'],
  },
  {
    label: 'Clinic Nurse & Pharmacy Assistant',
    query: 'Nurse',
    badge: 'Healthcare',
    category: 'Healthcare & Nurse',
    keywords: ['nurse', 'pharmacy', 'medical', 'clinic', 'hospital', 'lab', 'healthcare', 'caretaker'],
  },
  {
    label: 'Home Cook, Chef & Event Catering',
    query: 'Cook',
    badge: 'Kitchen & Care',
    keywords: ['cook', 'chef', 'kitchen', 'catering', 'hotel', 'restaurant', 'maid', 'nanny', 'caregiver', 'khana'],
  },
  {
    label: 'Electrician, AC & Solar Technician',
    query: 'Electrician',
    badge: 'Skilled Trade',
    category: 'Electrician',
    keywords: ['electrician', 'ac', 'technician', 'plumber', 'solar', 'repair', 'mechanic', 'iti'],
  },
  {
    label: 'Security Guard (Day / Night Shift)',
    query: 'Security Guard',
    badge: 'Security',
    category: 'Security Guard',
    keywords: ['security', 'guard', 'watchman', 'bouncer', 'supervisor', 'facility'],
  },
  {
    label: 'In-Store Promoter & Field Sales Executive',
    query: 'Sales',
    badge: 'Sales & Promo',
    keywords: ['sales', 'promoter', 'marketing', 'showroom', 'mall', 'fintech', 'qr', 'field sales'],
  },
  {
    label: 'Telecaller, BPO & Office Support',
    query: 'Telecaller',
    badge: 'Office / BPO',
    keywords: ['telecaller', 'bpo', 'customer support', 'office', 'reception', 'admin', 'back office', 'computer'],
  },
  {
    label: 'Construction Mason, Painter & Carpenter',
    query: 'Construction',
    badge: 'Site & Trade',
    category: 'Construction',
    keywords: ['construction', 'mason', 'mistri', 'painter', 'carpenter', 'helper', 'labour', 'site'],
  },
  {
    label: 'Home Injection Nurse (IM/SC/IV · 60–90 Min)',
    query: 'Injection',
    badge: 'S-01 · Tier 3 INC',
    category: 'Home Injection & Nursing',
    keywords: ['injection', 'nurse', 'iv', 'im', 'sc', 'insulin', 'vaccination', 'inc', 'home nurse', 'icu'],
  },
  {
    label: 'Trained Attendant / GDA (12-Hr Elder Care)',
    query: 'GDA',
    badge: 'S-02 · Elder Care',
    category: 'GDA Attendant & Elder Care',
    keywords: ['gda', 'attendant', 'elder care', 'caretaker', 'patient care', 'senior care', 'non-clinical'],
  },
  {
    label: 'Home Physiotherapist & BiPAP / O2 Equipment Tech',
    query: 'Physio',
    badge: 'S-05 · Rehab & O2',
    category: 'Medical Equipment & Physio',
    keywords: ['physio', 'physiotherapist', 'bipap', 'oxygen', 'hospital bed', 'air mattress', 'equipment'],
  },
  {
    label: 'Bike-Taxi, Auto & EV Mobility Partner',
    query: 'Bike-Taxi',
    badge: 'S-10 · Mobility',
    category: 'Bike-Taxi & Mobility',
    keywords: ['bike taxi', 'bike-taxi', 'auto', 'cab', 'rapido', 'mobility', 'rider', 'ev'],
  },
  {
    label: 'Silent Delivery Station & Visual Packer (PwD)',
    query: 'Silent',
    badge: 'PwD · Zero Calls',
    category: 'Silent Delivery (PwD)',
    keywords: ['silent', 'pwd', 'deaf', 'hearing', 'speech', 'visual', 'zero calls', 'inclusive'],
  },
  {
    label: 'Event Staff, Conference Ushers & BTL Promoters',
    query: 'Event',
    badge: 'S-13 · ₹900–₹2.5k',
    category: 'Event Staff & Ushers',
    keywords: ['event', 'usher', 'btl', 'atl', 'promoter', 'expo', 'exhibition', 'conference', 'wedding'],
  },
  {
    label: 'Agricultural Paddy Planting & Harvest Migrant Crew',
    query: 'Paddy',
    badge: 'S-16 · Rural Team',
    category: 'Agriculture & Rural Crew',
    keywords: ['paddy', 'agri', 'agriculture', 'farm', 'sowing', 'harvest', 'transplanting', 'rural', 'migrant'],
  },
  {
    label: 'Fresher & No-Resume Instant Jobs',
    query: 'Fresher',
    badge: 'No Resume',
    keywords: ['fresher', 'no resume', '10th pass', '12th pass', '8th pass', 'beginner', 'urgent'],
  },
];

export const QUICK_SUGGESTED_WORDS: Array<{
  label: string;
  query: string;
  workType?: string;
}> = [
  { label: 'Home Injection / Nurse', query: 'Injection' },
  { label: 'GDA / Elder Care', query: 'GDA' },
  { label: 'Physio & BiPAP', query: 'Physio' },
  { label: 'Maid & Home Help', query: 'Maid' },
  { label: 'Beautician / Spa', query: 'Beautician' },
  { label: 'Bike-Taxi & Mobility', query: 'Bike-Taxi' },
  { label: 'Silent Delivery (PwD)', query: 'Silent' },
  { label: 'Acting Driver', query: 'Driver' },
  { label: 'Event Ushers / BTL', query: 'Event' },
  { label: 'Paddy & Rural Crew', query: 'Paddy' },
  { label: 'Kirana / SVANidhi', query: 'Kirana' },
  { label: 'AC & Plumber', query: 'AC' },
  { label: 'Work From Home', query: 'Work From Home', workType: 'wfh' },
  { label: 'Cook / Catering', query: 'Catering' },
];

export const EMPLOYER_SUGGESTED_ROLES: Array<{
  title: string;
  category: string;
  jobType: 'full_time' | 'part_time' | 'daily_wage' | 'micro_slot';
  salaryPeriod: 'month' | 'day' | 'slot';
  salaryMin: number;
  salaryMax: number;
}> = [
  { title: 'Single-Visit Home Injection Nurse (IM/SC/IV · INC + Rx)', category: 'Home Injection & Nursing', jobType: 'micro_slot', salaryPeriod: 'slot', salaryMin: 600, salaryMax: 1500 },
  { title: 'Trained Attendant / GDA (12-Hr Non-Clinical Elder Care)', category: 'GDA Attendant & Elder Care', jobType: 'full_time', salaryPeriod: 'month', salaryMin: 14000, salaryMax: 22000 },
  { title: 'Post-Operative / ICU Home Nurse (ANM/GNM/BSc)', category: 'Home Injection & Nursing', jobType: 'full_time', salaryPeriod: 'month', salaryMin: 24000, salaryMax: 60000 },
  { title: 'Home Physiotherapist / Medical Equipment Tech (O2 & BiPAP)', category: 'Medical Equipment & Physio', jobType: 'daily_wage', salaryPeriod: 'slot', salaryMin: 800, salaryMax: 1400 },
  { title: 'Silent Delivery Station & Visual Packing Associate (PwD)', category: 'Silent Delivery (PwD)', jobType: 'daily_wage', salaryPeriod: 'day', salaryMin: 650, salaryMax: 950 },
  { title: 'Event Staff, Conference Ushers & BTL Brand Promoters', category: 'Event Staff & Ushers', jobType: 'daily_wage', salaryPeriod: 'day', salaryMin: 900, salaryMax: 2500 },
  { title: 'Agricultural Paddy Planting & Harvest Migrant Crew', category: 'Agriculture & Rural Crew', jobType: 'daily_wage', salaryPeriod: 'day', salaryMin: 600, salaryMax: 900 },
  { title: 'Full-Time / Part-Time House Maid & Cleaning Helper', category: 'Maid & Home Help', jobType: 'full_time', salaryPeriod: 'month', salaryMin: 12000, salaryMax: 18000 },
  { title: 'Bike-Taxi / Auto Mobility & Acting Driver Partner', category: 'Bike-Taxi & Mobility', jobType: 'daily_wage', salaryPeriod: 'day', salaryMin: 750, salaryMax: 1800 },
  { title: 'Kirana / Paan / PM SVANidhi Street Vendor Helper', category: 'Small Shop / Kirana Helper', jobType: 'daily_wage', salaryPeriod: 'day', salaryMin: 450, salaryMax: 750 },
];

export function filterSearchSuggestions(input: string): SearchSuggestionItem[] {
  const q = input.trim().toLowerCase();
  if (!q) {
    return JOB_SEARCH_SUGGESTIONS.slice(0, 10);
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = JOB_SEARCH_SUGGESTIONS.map((item) => {
    const hay = `${item.label} ${item.query} ${item.badge} ${item.category || ''} ${item.keywords.join(' ')}`.toLowerCase();
    let score = 0;
    if (item.label.toLowerCase().startsWith(q) || item.query.toLowerCase().startsWith(q)) {
      score += 100;
    }
    for (const token of tokens) {
      if (item.keywords.some((k) => k.startsWith(token))) score += 40;
      else if (hay.includes(token)) score += 20;
      else return { item, score: 0 };
    }
    return { item, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 8).map((s) => s.item);
}

/** Expands colloquial Indian search words so typing "dukaan", "parlour", "detective", "wfh" finds all matching listings */
export function expandSearchAliases(token: string): string[] {
  const t = token.toLowerCase();
  const map: Record<string, string[]> = {
    parlour: ['beautician', 'salon', 'makeup', 'parlour'],
    parlor: ['beautician', 'salon', 'makeup', 'parlour'],
    seloon: ['salon', 'barber', 'hair stylist', 'beautician'],
    saloon: ['salon', 'barber', 'hair stylist', 'beautician'],
    salon: ['salon', 'barber', 'hair stylist', 'beautician'],
    barber: ['salon', 'barber', 'hair stylist', 'grooming'],
    haircut: ['salon', 'barber', 'hair stylist'],
    makeup: ['beautician', 'makeup', 'bridal', 'salon'],
    beauty: ['beautician', 'beauty', 'salon', 'spa'],
    hair: ['beautician', 'hair', 'salon', 'barber'],
    massage: ['spa', 'wellness', 'ayurvedic', 'therapist'],
    maid: ['maid', 'domestic', 'housekeeping', 'home help', 'cleaning', 'nanny'],
    bai: ['maid', 'domestic', 'housekeeping', 'home help', 'cook'],
    kaamwali: ['maid', 'domestic', 'housekeeping', 'home help'],
    domestic: ['maid', 'home help', 'nanny', 'cook'],
    nanny: ['nanny', 'babysitter', 'elder care', 'maid'],
    babysitter: ['nanny', 'babysitter', 'care'],
    pet: ['pet', 'groomer', 'dog', 'trainer', 'walker'],
    dog: ['pet', 'dog', 'trainer', 'groomer', 'walker'],
    groomer: ['pet', 'groomer', 'dog', 'trainer'],
    grommer: ['pet', 'groomer', 'dog', 'trainer'],
    trainner: ['trainer', 'pet', 'dog', 'fitness', 'yoga'],
    trainer: ['trainer', 'pet', 'dog', 'fitness', 'yoga'],
    tailor: ['tailor', 'boutique', 'stitching', 'garment'],
    darzi: ['tailor', 'boutique', 'stitching'],
    plumber: ['plumber', 'ac', 'technician', 'repair'],
    gym: ['gym', 'fitness', 'yoga', 'trainer'],
    detective: ['spy', 'detective', 'investigator', 'verification', 'mystery'],
    spy: ['spy', 'detective', 'investigator', 'mystery', 'surveillance', 'undercover'],
    investigator: ['spy', 'detective', 'investigator', 'verification'],
    mystery: ['spy', 'mystery', 'auditor', 'undercover'],
    dukaan: ['kirana', 'shop', 'store', 'paan', 'helper'],
    kirana: ['kirana', 'grocery', 'shop', 'store', 'paan'],
    paan: ['paan', 'kirana', 'shop', 'counter'],
    pan: ['paan', 'kirana', 'shop'],
    wfh: ['work from home', 'remote', 'home', 'telecaller', 'data entry'],
    remote: ['work from home', 'remote'],
    night: ['night', 'overtime', '9:00 pm', '8:00 pm', '24x7'],
    ot: ['overtime', 'night', 'ot'],
    cook: ['cook', 'chef', 'catering', 'kitchen'],
    khana: ['cook', 'chef', 'catering', 'kitchen'],
    medical: ['nurse', 'injection', 'gda', 'physio', 'bipap', 'oxygen', 'pharmacy', 'clinic', 'healthcare'],
    doctor: ['nurse', 'injection', 'prescription', 'pharmacy', 'clinic', 'healthcare'],
    injection: ['injection', 'nurse', 'iv', 'im', 'sc', 'insulin', 'inc'],
    gda: ['gda', 'attendant', 'elder', 'caretaker', 'patient'],
    attendant: ['gda', 'attendant', 'elder', 'caretaker'],
    icu: ['icu', 'critical', 'ventilator', 'bipap', 'nurse'],
    bipap: ['bipap', 'oxygen', 'physio', 'equipment', 'icu'],
    oxygen: ['oxygen', 'bipap', 'physio', 'equipment'],
    physio: ['physio', 'physiotherapist', 'rehab', 'equipment'],
    biketaxi: ['bike-taxi', 'mobility', 'auto', 'rider', 'driver'],
    rapido: ['bike-taxi', 'mobility', 'delivery', 'rider'],
    usher: ['event', 'usher', 'promoter', 'btl', 'expo'],
    btl: ['event', 'usher', 'promoter', 'btl', 'sales'],
    paddy: ['paddy', 'agri', 'agriculture', 'farm', 'sowing', 'harvest', 'rural'],
    farm: ['paddy', 'agri', 'agriculture', 'farm', 'harvest', 'rural'],
    agri: ['paddy', 'agri', 'agriculture', 'farm', 'harvest', 'rural'],
    silent: ['silent', 'pwd', 'hearing', 'visual', 'zero calls'],
    pwd: ['silent', 'pwd', 'hearing', 'visual', 'zero calls'],
    svanidhi: ['svanidhi', 'street', 'kirana', 'vendor', 'cart'],
    fresher: ['fresher', 'no resume', 'any'],
    student: ['part', 'student', 'flexible', 'intern', 'event', 'usher', 'mystery'],
  };
  return map[t] ?? [t];
}
