import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type SupportedLanguageCode = 'en' | 'hi' | 'te' | 'ta' | 'kn' | 'mr' | 'bn' | 'gu';
export type TextScale = 'normal' | 'lg' | 'xl';

export interface LanguageOption {
  code: SupportedLanguageCode;
  nativeName: string;
  englishName: string;
  speechLocale: string;
  regionLabel: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', speechLocale: 'en-IN', regionLabel: 'Pan-India' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', speechLocale: 'hi-IN', regionLabel: 'North & Central' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', speechLocale: 'te-IN', regionLabel: 'AP & Telangana' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', speechLocale: 'ta-IN', regionLabel: 'Tamil Nadu' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', speechLocale: 'kn-IN', regionLabel: 'Karnataka' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', speechLocale: 'mr-IN', regionLabel: 'Maharashtra' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', speechLocale: 'bn-IN', regionLabel: 'West Bengal' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', speechLocale: 'gu-IN', regionLabel: 'Gujarat' },
] as const;

export interface TranslationDictionary {
  skipToMain: string;
  brandName: string;
  // Nav — Employee
  navFindJobs: string;
  navMyShifts: string;
  navApplications: string;
  navProfile: string;
  navWorkspace: string;
  // Nav — Employer
  navMyJobs: string;
  navPostJob: string;
  navApplicants: string;
  navPlansEscrow: string;
  // Header & Mode Switcher
  switchToEmployer: string;
  switchToEmployee: string;
  employeeModeLabel: string;
  employerModeLabel: string;
  employeeModeDesc: string;
  employerModeDesc: string;
  policeHelpline: string;
  policeHelplineLong: string;
  signOut: string;
  signInGoogle: string;
  signingIn: string;
  tryAgain: string;
  // Footer
  footerTagline: string;
  termsPrivacy: string;
  employeeTerms: string;
  employerTerms: string;
  indiaCompliance: string;
  // AuthGate / Landing
  landingAllIndia: string;
  landingForEmployees: string;
  landingForEmployers: string;
  landingGallery: string;
  landingKicker: string;
  landingHeadline: string;
  landingSubheadline: string;
  landingOneAccountTitle: string;
  landingOneAccountDesc: string;
  landingEmpBullet1: string;
  landingEmpBullet2: string;
  landingEmpBullet3: string;
  landingEmprBullet1: string;
  landingEmprBullet2: string;
  landingEmprBullet3: string;
  // Employee Find Jobs
  empHeroKicker: string;
  empHeroTitle: string;
  empHeroSubtitle: string;
  useMyLocation: string;
  searchJobPlaceholder: string;
  searchCityPlaceholder: string;
  findJobsBtn: string;
  searchingLabel: string;
  aiIndiaBtn: string;
  voiceSearchBtn: string;
  stopVoiceBtn: string;
  workTypeAll: string;
  workTypeFullTime: string;
  workTypeDailyWage: string;
  workTypeMicroSlot: string;
  workTypePartTime: string;
  callHr: string;
  whatsappHr: string;
  applyNow: string;
  viewDetails: string;
  listenJob: string;
  // Employer Home
  emprHeroKicker: string;
  emprWelcomeBack: string;
  emprHeroSubtitle: string;
  postNewJobBtn: string;
  kpiActiveJobs: string;
  kpiActiveJobsSub: string;
  kpiApplications: string;
  kpiApplicationsSub: string;
  kpiShortlisted: string;
  kpiShortlistedSub: string;
  kpiTotalViews: string;
  kpiTotalViewsSub: string;
  complianceHubTitle: string;
  complianceHubHeading: string;
  complianceHubDesc: string;
  btnCompanyLicensing: string;
  btnEmployerKyc: string;
  btnUnitEconomics: string;
  statusActive: string;
  statusPaused: string;
  statusClosed: string;
  viewApplicants: string;
  boostJob: string;
  pauseJob: string;
  resumeJob: string;
  // Language & Accessibility Control
  langButtonLabel: string;
  a11yButtonLabel: string;
  a11yModalTitle: string;
  a11yModalSubtitle: string;
  chooseLanguageLabel: string;
  textSizeLabel: string;
  textSizeNormal: string;
  textSizeLarge: string;
  textSizeExtraLarge: string;
  highContrastLabel: string;
  highContrastDesc: string;
  reducedMotionLabel: string;
  reducedMotionDesc: string;
  readAloudBtn: string;
  stopReadingBtn: string;
  closeLabel: string;
  onLabel: string;
  offLabel: string;
  readSummaryEmployee: string;
  readSummaryEmployer: string;
  readSummaryLanding: string;
}

const EN: TranslationDictionary = {
  skipToMain: 'Skip to main content',
  brandName: 'Daily Jobs',
  navFindJobs: 'Find Jobs',
  navMyShifts: 'My Shifts',
  navApplications: 'Applications',
  navProfile: 'Profile',
  navWorkspace: 'Workspace',
  navMyJobs: 'My Jobs',
  navPostJob: 'Post a Job',
  navApplicants: 'Applicants',
  navPlansEscrow: 'Plans & Escrow',
  switchToEmployer: 'Switch to Employer',
  switchToEmployee: 'Switch to Employee',
  employeeModeLabel: 'Employee · Find Jobs',
  employerModeLabel: 'Employer · Hire Staff',
  employeeModeDesc: 'Search jobs across every city & PIN code in India',
  employerModeDesc: 'Post jobs in 60 seconds and hire local verified staff',
  policeHelpline: 'Police Helpline 112',
  policeHelplineLong: 'Police Helpline (112 / 100)',
  signOut: 'Sign Out',
  signInGoogle: 'Sign in with Google',
  signingIn: 'Signing in…',
  tryAgain: 'Try Again',
  footerTagline: 'Daily Jobs · Domestic India Job-Matching Marketplace · 100% Free for Job Seekers',
  termsPrivacy: 'Terms & Privacy (DPDPA 2023)',
  employeeTerms: 'Employee Terms',
  employerTerms: 'Employer Terms',
  indiaCompliance: 'India Compliance Guide',
  landingAllIndia: 'All India Jobs',
  landingForEmployees: 'For Employees',
  landingForEmployers: 'For Employers',
  landingGallery: 'Worksite Gallery',
  landingKicker: 'Pan-India Jobs · Employees & Employers Across 28+ States',
  landingHeadline: 'Find daily & full-time jobs anywhere in India — or hire verified staff in minutes.',
  landingSubheadline:
    'Search delivery, warehouse, driver, electrician, retail, cafe, office, and helper jobs in any Indian city or PIN code. 100% free for job seekers with direct HR calls and instant same-day UPI shifts.',
  landingOneAccountTitle: 'One Account for Employee & Employer',
  landingOneAccountDesc:
    'Switch smoothly between finding jobs, hiring staff, and syncing with Google Workspace.',
  landingEmpBullet1: 'Search any role, city, or PIN code across India with map & voice',
  landingEmpBullet2: 'Book 2-hour micro-slots or apply in 10 seconds (no CV needed)',
  landingEmpBullet3: 'Direct Call & WhatsApp HR + guaranteed same-day UPI pay',
  landingEmprBullet1: 'Post a job in 60 seconds with regional Indian voice auto-fill',
  landingEmprBullet2: 'Shortlist, call, or WhatsApp verified local candidates instantly',
  landingEmprBullet3: '4-digit OTP shift check-in & transparent UPI settlement',
  empHeroKicker: 'Pan-India Verified Jobs · Zero Fees for Job Seekers',
  empHeroTitle: 'Find Your Next Job Anywhere in India',
  empHeroSubtitle: 'Daily wage shifts, 2-hour micro-slots, and full-time openings across every city & PIN code',
  useMyLocation: 'Use My Location',
  searchJobPlaceholder: 'Job title, skill, or company (e.g. Driver, Delivery, Cashier)…',
  searchCityPlaceholder: 'Any city, town, state, or PIN in India',
  findJobsBtn: 'Find Jobs',
  searchingLabel: 'Searching…',
  aiIndiaBtn: 'AI India',
  voiceSearchBtn: 'Search by voice',
  stopVoiceBtn: 'Stop & Search',
  workTypeAll: 'All Work',
  workTypeFullTime: 'Full-Time',
  workTypeDailyWage: 'Daily Wage',
  workTypeMicroSlot: '2-Hr Slots',
  workTypePartTime: 'Part-Time',
  callHr: 'Call HR',
  whatsappHr: 'WhatsApp',
  applyNow: 'Apply Now',
  viewDetails: 'Details',
  listenJob: 'Listen',
  emprHeroKicker: 'Employer Hiring Console · Verified Pan-India Workforce',
  emprWelcomeBack: 'Welcome back,',
  emprHeroSubtitle: 'Post openings in 60 seconds and hire local verified staff',
  postNewJobBtn: 'Post a New Job',
  kpiActiveJobs: 'Active Jobs',
  kpiActiveJobsSub: 'Live across India',
  kpiApplications: 'Applications',
  kpiApplicationsSub: 'Direct call & WhatsApp',
  kpiShortlisted: 'Shortlisted',
  kpiShortlistedSub: 'Ready for interview/hire',
  kpiTotalViews: 'Total Views',
  kpiTotalViewsSub: 'Local job seeker reach',
  complianceHubTitle: 'India Compliance, KYC Vault & 5 km Unit Economics',
  complianceHubHeading: 'MCA/GST/Shop Act Licensing, 50 m–150 m Geofence KYC & ₹680 Shift Financial Model',
  complianceHubDesc:
    'Track statutory filings, verify employer GST/Udyam & worker persona KYC, or export packs to Google Docs & Firestore.',
  btnCompanyLicensing: 'Company & Licensing',
  btnEmployerKyc: 'Employer KYC',
  btnUnitEconomics: '5×5 Unit Economics',
  statusActive: 'Active',
  statusPaused: 'Paused',
  statusClosed: 'Closed',
  viewApplicants: 'Applicants',
  boostJob: 'Boost',
  pauseJob: 'Pause',
  resumeJob: 'Resume',
  langButtonLabel: 'Language',
  a11yButtonLabel: 'Accessibility',
  a11yModalTitle: 'Language & Accessibility',
  a11yModalSubtitle: 'Choose your Indian language and readability settings for Employee & Employer modes.',
  chooseLanguageLabel: 'Choose App & Voice Language',
  textSizeLabel: 'Text Size',
  textSizeNormal: 'Normal',
  textSizeLarge: 'Large',
  textSizeExtraLarge: 'Extra Large',
  highContrastLabel: 'High Contrast Mode',
  highContrastDesc: 'Stronger borders and darker text for sunlight & low-vision readability.',
  reducedMotionLabel: 'Reduce Animations',
  reducedMotionDesc: 'Disable sliding and hover motion for calmer navigation.',
  readAloudBtn: 'Read Screen Aloud',
  stopReadingBtn: 'Stop Reading',
  closeLabel: 'Done',
  onLabel: 'On',
  offLabel: 'Off',
  readSummaryEmployee:
    'You are in Employee mode on Daily Jobs. Search verified daily wage shifts, 2-hour slots, or full-time jobs across India using text or voice, call or WhatsApp HR directly, and never pay any fee.',
  readSummaryEmployer:
    'You are in Employer mode on Daily Jobs. Post jobs in 60 seconds using voice dictation, shortlist verified local staff, check statutory compliance and KYC, and settle shifts via UPI.',
  readSummaryLanding:
    'Welcome to Daily Jobs India. Sign in with Google to find verified daily and full-time jobs with zero candidate fees, or switch to Employer mode to hire verified local staff in minutes.',
};

const HI: TranslationDictionary = {
  skipToMain: 'मुख्य सामग्री पर जाएं',
  brandName: 'Daily Jobs',
  navFindJobs: 'नौकरी खोजें',
  navMyShifts: 'मेरी शिफ्ट',
  navApplications: 'आवेदन',
  navProfile: 'प्रोफ़ाइल',
  navWorkspace: 'वर्कस्पेस',
  navMyJobs: 'मेरी नौकरियां',
  navPostJob: 'नौकरी पोस्ट करें',
  navApplicants: 'आवेदक',
  navPlansEscrow: 'प्लान और एस्क्रो',
  switchToEmployer: 'नियोक्ता मोड',
  switchToEmployee: 'कर्मचारी मोड',
  employeeModeLabel: 'कर्मचारी · नौकरी खोजें',
  employerModeLabel: 'नियोक्ता · स्टाफ रखें',
  employeeModeDesc: 'भारत के हर शहर और पिन कोड में सत्यापित नौकरी खोजें',
  employerModeDesc: '60 सेकंड में नौकरी पोस्ट करें और स्थानीय सत्यापित स्टाफ रखें',
  policeHelpline: 'पुलिस हेल्पलाइन 112',
  policeHelplineLong: 'पुलिस हेल्पलाइन (112 / 100)',
  signOut: 'साइन आउट',
  signInGoogle: 'Google से साइन इन करें',
  signingIn: 'साइन इन हो रहा है…',
  tryAgain: 'पुनः प्रयास करें',
  footerTagline: 'Daily Jobs · भारत का घरेलू जॉब मार्केटप्लेस · नौकरी चाहने वालों के लिए 100% मुफ़्त',
  termsPrivacy: 'नियम व गोपनीयता (DPDPA 2023)',
  employeeTerms: 'कर्मचारी नियम',
  employerTerms: 'नियोक्ता नियम',
  indiaCompliance: 'भारत अनुपालन गाइड',
  landingAllIndia: 'अखिल भारतीय नौकरियां',
  landingForEmployees: 'कर्मचारियों के लिए',
  landingForEmployers: 'नियोक्ताओं के लिए',
  landingGallery: 'कार्यस्थल गैलरी',
  landingKicker: 'पूरे भारत में नौकरियां · 28+ राज्यों में कर्मचारी और नियोक्ता',
  landingHeadline: 'भारत में कहीं भी दैनिक व फुल-टाइम नौकरी पाएं — या मिनटों में सत्यापित स्टाफ रखें।',
  landingSubheadline:
    'किसी भी भारतीय शहर या पिन कोड में डिलीवरी, वेयरहाउस, ड्राइवर, इलेक्ट्रीशियन, रिटेल, कैफ़े, ऑफिस और हेल्पर की नौकरी खोजें। उम्मीदवारों के लिए 100% मुफ़्त, सीधे HR कॉल और उसी दिन UPI भुगतान।',
  landingOneAccountTitle: 'कर्मचारी और नियोक्ता के लिए एक ही खाता',
  landingOneAccountDesc: 'नौकरी खोजने, स्टाफ रखने और Google Workspace सिंक के बीच आसानी से बदलें।',
  landingEmpBullet1: 'मैप और बोलकर (Voice) पूरे भारत में किसी भी शहर या पिन कोड में नौकरी खोजें',
  landingEmpBullet2: '2-घंटे के माइक्रो-स्लॉट बुक करें या 10 सेकंड में आवेदन करें (रिज़्यूमे ज़रूरी नहीं)',
  landingEmpBullet3: 'सीधे HR को कॉल व WhatsApp करें + उसी दिन सुनिश्चित UPI भुगतान',
  landingEmprBullet1: 'हिन्दी/अंग्रेज़ी व अन्य भारतीय भाषाओं में बोलकर 60 सेकंड में नौकरी पोस्ट करें',
  landingEmprBullet2: 'सत्यापित स्थानीय उम्मीदवारों को तुरंत शॉर्टलिस्ट, कॉल या WhatsApp करें',
  landingEmprBullet3: '4-अंकीय OTP शिफ्ट चेक-इन और पारदर्शी UPI भुगतान',
  empHeroKicker: 'पूरे भारत में सत्यापित नौकरियां · उम्मीदवारों के लिए शून्य शुल्क',
  empHeroTitle: 'भारत में कहीं भी अपनी अगली नौकरी खोजें',
  empHeroSubtitle: 'हर शहर और पिन कोड में दैनिक शिफ्ट, 2-घंटे के स्लॉट और फुल-टाइम अवसर',
  useMyLocation: 'मेरी लोकेशन चुनें',
  searchJobPlaceholder: 'नौकरी, कौशल या कंपनी लिखें (जैसे ड्राइवर, डिलीवरी, कैशियर)…',
  searchCityPlaceholder: 'भारत का कोई भी शहर, कस्बा, राज्य या पिन कोड',
  findJobsBtn: 'नौकरी खोजें',
  searchingLabel: 'खोज रहे हैं…',
  aiIndiaBtn: 'AI भारत',
  voiceSearchBtn: 'बोलकर खोजें',
  stopVoiceBtn: 'रोकें और खोजें',
  workTypeAll: 'सभी काम',
  workTypeFullTime: 'फुल-टाइम',
  workTypeDailyWage: 'दैनिक वेतन',
  workTypeMicroSlot: '2-घंटे स्लॉट',
  workTypePartTime: 'पार्ट-टाइम',
  callHr: 'HR को कॉल करें',
  whatsappHr: 'WhatsApp',
  applyNow: 'आवेदन करें',
  viewDetails: 'विवरण',
  listenJob: 'सुनें',
  emprHeroKicker: 'नियोक्ता हायरिंग कंसोल · सत्यापित अखिल भारतीय कार्यबल',
  emprWelcomeBack: 'वापसी पर स्वागत है,',
  emprHeroSubtitle: '60 सेकंड में नौकरी पोस्ट करें और स्थानीय सत्यापित स्टाफ रखें',
  postNewJobBtn: 'नई नौकरी पोस्ट करें',
  kpiActiveJobs: 'सक्रिय नौकरियां',
  kpiActiveJobsSub: 'पूरे भारत में लाइव',
  kpiApplications: 'आवेदन',
  kpiApplicationsSub: 'सीधा कॉल और WhatsApp',
  kpiShortlisted: 'शॉर्टलिस्टेड',
  kpiShortlistedSub: 'इंटरव्यू/भर्ती के लिए तैयार',
  kpiTotalViews: 'कुल व्यूज़',
  kpiTotalViewsSub: 'स्थानीय उम्मीदवारों तक पहुंच',
  complianceHubTitle: 'भारत अनुपालन, KYC वॉल्ट और 5 किमी यूनिट इकोनॉमिक्स',
  complianceHubHeading: 'MCA/GST/शॉप एक्ट लाइसेंस, 50m–150m जियोफ़ेंस KYC और ₹680 शिफ्ट मॉडल',
  complianceHubDesc: 'वैधानिक दस्तावेज़, नियोक्ता GST/उद्यम व कर्मचारी KYC जांचें या Google Docs में निर्यात करें।',
  btnCompanyLicensing: 'कंपनी व लाइसेंस',
  btnEmployerKyc: 'नियोक्ता KYC',
  btnUnitEconomics: '5×5 यूनिट इकोनॉमिक्स',
  statusActive: 'सक्रिय',
  statusPaused: 'रुकी हुई',
  statusClosed: 'बंद',
  viewApplicants: 'आवेदक',
  boostJob: 'बूस्ट करें',
  pauseJob: 'रोकें',
  resumeJob: 'फिर शुरू करें',
  langButtonLabel: 'भाषा',
  a11yButtonLabel: 'सुलभता',
  a11yModalTitle: 'भाषा और सुलभता (Accessibility)',
  a11yModalSubtitle: 'कर्मचारी और नियोक्ता दोनों के लिए अपनी भाषा और पठनीयता सेटिंग चुनें।',
  chooseLanguageLabel: 'ऐप और वॉइस भाषा चुनें',
  textSizeLabel: 'अक्षरों का आकार',
  textSizeNormal: 'सामान्य',
  textSizeLarge: 'बड़ा',
  textSizeExtraLarge: 'बहुत बड़ा',
  highContrastLabel: 'हाई कॉन्ट्रास्ट मोड',
  highContrastDesc: 'धूप और कम रोशनी में स्पष्ट पढ़ने के लिए गहरे रंग और स्पष्ट बॉर्डर।',
  reducedMotionLabel: 'एनीमेशन कम करें',
  reducedMotionDesc: 'शांत और आसान नेविगेशन के लिए स्क्रीन की हलचल कम करें।',
  readAloudBtn: 'स्क्रीन बोलकर सुनाएं',
  stopReadingBtn: 'सुनना बंद करें',
  closeLabel: 'पूर्ण',
  onLabel: 'चालू',
  offLabel: 'बंद',
  readSummaryEmployee:
    'आप Daily Jobs के कर्मचारी मोड में हैं। पूरे भारत में दैनिक वेतन, 2-घंटे के स्लॉट या फुल-टाइम नौकरी बोलकर या लिखकर खोजें और सीधे HR से संपर्क करें। उम्मीदवारों के लिए यह सेवा 100 प्रतिशत मुफ़्त है।',
  readSummaryEmployer:
    'आप Daily Jobs के नियोक्ता मोड में हैं। बोलकर 60 सेकंड में नौकरी पोस्ट करें, सत्यापित स्थानीय स्टाफ चुनें, भारत श्रम कानून अनुपालन जांचें और सुरक्षित UPI से भुगतान करें।',
  readSummaryLanding:
    'Daily Jobs भारत में आपका स्वागत है। मुफ़्त नौकरी खोजने या सत्यापित स्थानीय स्टाफ रखने के लिए Google से साइन इन करें।',
};

const TE: TranslationDictionary = {
  ...EN,
  skipToMain: 'ప్రధాన కంటెంట్‌కు వెళ్ళండి',
  navFindJobs: 'ఉద్యోగాలు వెతకండి',
  navMyShifts: 'నా షిఫ్ట్‌లు',
  navApplications: 'దరఖాస్తులు',
  navProfile: 'ప్రొఫైల్',
  navWorkspace: 'వర్క్‌స్పేస్',
  navMyJobs: 'నా ఉద్యోగాలు',
  navPostJob: 'ఉద్యోగం పోస్ట్ చేయండి',
  navApplicants: 'దరఖాస్తుదారులు',
  navPlansEscrow: 'ప్లాన్స్ & ఎస్క్రో',
  switchToEmployer: 'యజమాని మోడ్',
  switchToEmployee: 'ఉద్యోగి మోడ్',
  employeeModeLabel: 'ఉద్యోగి · ఉద్యోగాలు వెతకండి',
  employerModeLabel: 'యజమాని · సిబ్బందిని నియమించండి',
  employeeModeDesc: 'భారతదేశంలోని ఏ నగరం లేదా పిన్ కోడ్‌లోనైనా ఉద్యోగాలు వెతకండి',
  employerModeDesc: '60 సెకన్లలో ఉద్యోగం పోస్ట్ చేసి స్థానిక ధృవీకరించబడిన సిబ్బందిని నియమించండి',
  policeHelpline: 'పోలీస్ హెల్ప్‌లైన్ 112',
  policeHelplineLong: 'పోలీస్ హెల్ప్‌లైన్ (112 / 100)',
  signOut: 'సైన్ అవుట్',
  signInGoogle: 'Google తో సైన్ ఇన్ చేయండి',
  signingIn: 'సైన్ ఇన్ అవుతోంది…',
  tryAgain: 'మళ్ళీ ప్రయత్నించండి',
  footerTagline: 'Daily Jobs · భారతదేశ జాబ్ మార్కెట్‌ప్లేస్ · ఉద్యోగార్థులకు 100% ఉచితం',
  termsPrivacy: 'నిబంధనలు & గోప్యత (DPDPA 2023)',
  employeeTerms: 'ఉద్యోగి నిబంధనలు',
  employerTerms: 'యజమాని నిబంధనలు',
  indiaCompliance: 'భారత నియమాల గైడ్',
  landingAllIndia: 'ఆల్ ఇండియా ఉద్యోగాలు',
  landingForEmployees: 'ఉద్యోగుల కోసం',
  landingForEmployers: 'యజమానుల కోసం',
  landingGallery: 'పని ప్రదేశం గ్యాలరీ',
  landingKicker: 'పాన్-ఇండియా ఉద్యోగాలు · 28+ రాష్ట్రాలలో ఉద్యోగులు & యజమానులు',
  landingHeadline: 'భారతదేశంలో ఎక్కడైనా రోజువారీ & ఫుల్-టైమ్ ఉద్యోగాలు పొందండి — లేదా నిమిషాల్లో సిబ్బందిని నియమించండి.',
  landingSubheadline:
    'ఏ భారతీయ నగరం లేదా పిన్ కోడ్‌లోనైనా డెలివరీ, వేర్‌హౌస్, డ్రైవర్, ఎలక్ట్రీషియన్, రిటైల్, కేఫ్, ఆఫీస్ మరియు హెల్పర్ ఉద్యోగాలను వెతకండి. ఉద్యోగార్థులకు 100% ఉచితం.',
  landingOneAccountTitle: 'ఉద్యోగి & యజమాని కోసం ఒకే ఖాతా',
  landingOneAccountDesc: 'ఉద్యోగాలు వెతకడం, సిబ్బందిని నియమించడం మరియు Google Workspace సింక్ మధ్య సులభంగా మారండి.',
  empHeroKicker: 'భారతదేశవ్యాప్తంగా ధృవీకరించబడిన ఉద్యోగాలు · ఉద్యోగార్థులకు ఫీజు లేదు',
  empHeroTitle: 'భారతదేశంలో ఎక్కడైనా మీ తదుపరి ఉద్యోగాన్ని కనుగొనండి',
  empHeroSubtitle: 'రోజువారీ వేతన షిఫ్ట్‌లు, 2-గంటల స్లాట్‌లు మరియు ఫుల్-టైమ్ ఉద్యోగాలు',
  useMyLocation: 'నా లొకేషన్ ఉపయోగించండి',
  searchJobPlaceholder: 'ఉద్యోగం, నైపుణ్యం లేదా కంపెనీ (ఉదా: డ్రైవర్, డెలివరీ, క్యాషియర్)…',
  searchCityPlaceholder: 'భారతదేశంలోని ఏ నగరం, పట్టణం, రాష్ట్రం లేదా పిన్ కోడ్',
  findJobsBtn: 'ఉద్యోగాలు వెతకండి',
  searchingLabel: 'వెతుకుతోంది…',
  voiceSearchBtn: 'మాట్లాడి వెతకండి',
  stopVoiceBtn: 'ఆపి వెతకండి',
  workTypeAll: 'అన్ని పనులు',
  workTypeFullTime: 'ఫుల్-టైమ్',
  workTypeDailyWage: 'రోజువారీ వేతనం',
  workTypeMicroSlot: '2-గంటల స్లాట్‌లు',
  workTypePartTime: 'పార్ట్-టైమ్',
  callHr: 'HR కు కాల్ చేయండి',
  whatsappHr: 'WhatsApp',
  applyNow: 'దరఖాస్తు చేయండి',
  viewDetails: 'వివరాలు',
  listenJob: 'వినండి',
  emprHeroKicker: 'యజమాని నియామక కన్సోల్ · ధృవీకరించబడిన శ్రామిక శక్తి',
  emprWelcomeBack: 'తిరిగి స్వాగతం,',
  emprHeroSubtitle: '60 సెకన్లలో ఉద్యోగాలు పోస్ట్ చేసి స్థానిక సిబ్బందిని నియమించండి',
  postNewJobBtn: 'కొత్త ఉద్యోగం పోస్ట్ చేయండి',
  kpiActiveJobs: 'యాక్టివ్ ఉద్యోగాలు',
  kpiApplications: 'దరఖాస్తులు',
  kpiShortlisted: 'షార్ట్‌లిస్ట్ అయినవి',
  kpiTotalViews: 'మొత్తం వ్యూస్',
  btnCompanyLicensing: 'కంపెనీ & లైసెన్సింగ్',
  btnEmployerKyc: 'యజమాని KYC',
  btnUnitEconomics: '5×5 యూనిట్ ఎకనామిక్స్',
  statusActive: 'యాక్టివ్',
  statusPaused: 'ఆపివేసినవి',
  statusClosed: 'మూసివేసినవి',
  viewApplicants: 'దరఖాస్తుదారులు',
  boostJob: 'బూస్ట్',
  pauseJob: 'ఆపండి',
  resumeJob: 'కొనసాగించండి',
  langButtonLabel: 'భాష',
  a11yButtonLabel: 'సౌలభ్యం',
  a11yModalTitle: 'భాష & సౌలభ్యం (Accessibility)',
  a11yModalSubtitle: 'ఉద్యోగి & యజమాని మోడ్‌ల కోసం మీ భాష మరియు చదవడానికి అనుకూల సెట్టింగ్‌లను ఎంచుకోండి.',
  chooseLanguageLabel: 'యాప్ & వాయిస్ భాషను ఎంచుకోండి',
  textSizeLabel: 'అక్షరాల పరిమాణం',
  textSizeNormal: 'సాధారణం',
  textSizeLarge: 'పెద్దది',
  textSizeExtraLarge: 'చాలా పెద్దది',
  highContrastLabel: 'హై కాంట్రాస్ట్ మోడ్',
  highContrastDesc: 'సూర్యరశ్మిలో మరియు స్పష్టంగా చదవడానికి బలమైన రంగులు.',
  reducedMotionLabel: 'యానిమేషన్‌లను తగ్గించండి',
  reducedMotionDesc: 'సులభమైన నావిగేషన్ కోసం స్క్రీన్ కదలికలను తగ్గించండి.',
  readAloudBtn: 'స్క్రీన్ చదివి వినిపించండి',
  stopReadingBtn: 'చదవడం ఆపండి',
  closeLabel: 'పూర్తయింది',
  onLabel: 'ఆన్',
  offLabel: 'ఆఫ్',
  readSummaryEmployee:
    'మీరు Daily Jobs ఉద్యోగి మోడ్‌లో ఉన్నారు. భారతదేశం అంతటా రోజువారీ మరియు ఫుల్-టైమ్ ఉద్యోగాలను వాయిస్ లేదా టెక్స్ట్ ద్వారా వెతకండి. ఉద్యోగార్థులకు ఎటువంటి ఫీజు లేదు.',
  readSummaryEmployer:
    'మీరు Daily Jobs యజమాని మోడ్‌లో ఉన్నారు. 60 సెకన్లలో ఉద్యోగం పోస్ట్ చేసి, ధృవీకరించబడిన స్థానిక సిబ్బందిని నియమించుకోండి.',
  readSummaryLanding:
    'Daily Jobs కు స్వాగతం. ఉచితంగా ఉద్యోగాలు వెతకడానికి లేదా స్థానిక సిబ్బందిని నియమించడానికి Google తో సైన్ ఇన్ చేయండి.',
};

const TA: TranslationDictionary = {
  ...EN,
  skipToMain: 'முக்கிய உள்ளடக்கத்திற்குச் செல்லவும்',
  navFindJobs: 'வேலை தேடு',
  navMyShifts: 'என் ஷிப்டுகள்',
  navApplications: 'விண்ணப்பங்கள்',
  navProfile: 'சுயவிவரம்',
  navWorkspace: 'வொர்க்ஸ்பேஸ்',
  navMyJobs: 'என் வேலைகள்',
  navPostJob: 'வேலை பதிவிடு',
  navApplicants: 'விண்ணப்பதாரர்கள்',
  navPlansEscrow: 'திட்டங்கள் & எஸ்க்ரோ',
  switchToEmployer: 'நிறுவன முறை',
  switchToEmployee: 'பணியாளர் முறை',
  employeeModeLabel: 'பணியாளர் · வேலை தேடு',
  employerModeLabel: 'நிறுவனம் · பணியாளர் தேர்வு',
  employeeModeDesc: 'இந்தியாவின் எந்த நகரம் மற்றும் பின்கோடிலும் வேலைகளைத் தேடுங்கள்',
  employerModeDesc: '60 வினாடிகளில் வேலை பதிவிட்டு உள்ளூர் பணியாளர்களை நியமிக்கவும்',
  policeHelpline: 'காவல்துறை உதவி 112',
  policeHelplineLong: 'காவல்துறை உதவி (112 / 100)',
  signOut: 'வெளியேறு',
  signInGoogle: 'Google மூலம் உள்நுழையவும்',
  signingIn: 'உள்நுழைகிறது…',
  tryAgain: 'மீண்டும் முயற்சிக்கவும்',
  footerTagline: 'Daily Jobs · இந்திய வேலைவாய்ப்பு தளம் · வேலை தேடுவோருக்கு 100% இலவசம்',
  landingHeadline: 'இந்தியாவில் எங்கும் தினசரி & முழுநேர வேலைகளைப் பெறுங்கள் — அல்லது நிமிடங்களில் பணியாளர்களை நியமிக்கவும்.',
  empHeroKicker: 'இந்தியா முழுவதும் சரிபார்க்கப்பட்ட வேலைகள் · கட்டணம் இல்லை',
  empHeroTitle: 'இந்தியாவில் எங்கும் உங்கள் அடுத்த வேலையைக் கண்டறியுங்கள்',
  empHeroSubtitle: 'தினசரி கூலி ஷிப்டுகள், 2-மணி நேர ஸ்லாட்டுகள் மற்றும் முழுநேர வேலைகள்',
  useMyLocation: 'என் இருப்பிடம்',
  searchJobPlaceholder: 'வேலை, திறன் அல்லது நிறுவனம் (எ.கா. டிரைவர், டெலிவரி)…',
  searchCityPlaceholder: 'இந்தியாவின் எந்த நகரம், மாநிலம் அல்லது பின்கோடு',
  findJobsBtn: 'வேலை தேடு',
  searchingLabel: 'தேடுகிறது…',
  voiceSearchBtn: 'குரல் தேடல்',
  stopVoiceBtn: 'நிறுத்தி தேடு',
  workTypeAll: 'அனைத்து வேலைகள்',
  workTypeFullTime: 'முழுநேரம்',
  workTypeDailyWage: 'தினசரி கூலி',
  workTypeMicroSlot: '2-மணி ஸ்லாட்',
  workTypePartTime: 'பகுதிநேரம்',
  callHr: 'HR அழைப்பு',
  whatsappHr: 'WhatsApp',
  applyNow: 'விண்ணப்பி',
  viewDetails: 'விவரங்கள்',
  listenJob: 'கேள்',
  emprHeroKicker: 'நிறுவன பணியமர்த்தல் · சரிபார்க்கப்பட்ட பணியாளர்கள்',
  emprWelcomeBack: 'மீண்டும் வருக,',
  postNewJobBtn: 'புதிய வேலை பதிவிடு',
  kpiActiveJobs: 'செயலில் உள்ள வேலைகள்',
  kpiApplications: 'விண்ணப்பங்கள்',
  kpiShortlisted: 'தேர்வு செய்யப்பட்டோர்',
  kpiTotalViews: 'மொத்த பார்வைகள்',
  langButtonLabel: 'மொழி',
  a11yButtonLabel: 'அணுகல்',
  a11yModalTitle: 'மொழி மற்றும் அணுகல் (Accessibility)',
  a11yModalSubtitle: 'பணியாளர் மற்றும் நிறுவன பயன்பாட்டிற்கான மொழி மற்றும் எழுத்து அளவைத் தேர்வு செய்யவும்.',
  chooseLanguageLabel: 'செயலி & குரல் மொழியைத் தேர்வு செய்க',
  textSizeLabel: 'எழுத்து அளவு',
  textSizeNormal: 'இயல்பு',
  textSizeLarge: 'பெரியது',
  textSizeExtraLarge: 'மிகப் பெரியது',
  highContrastLabel: 'அதிக தெளிவு (High Contrast)',
  reducedMotionLabel: 'அனிமேஷன் குறைப்பு',
  readAloudBtn: 'திரையை வாசித்துக் காட்டு',
  stopReadingBtn: 'வாசிப்பை நிறுத்து',
  closeLabel: 'முடிந்தது',
  onLabel: 'ஆன்',
  offLabel: 'ஆஃப்',
  readSummaryEmployee:
    'நீங்கள் Daily Jobs பணியாளர் முறையில் உள்ளீர்கள். இந்தியா முழுவதும் உள்ள வேலைகளை குரல் அல்லது எழுத்து மூலம் தேடுங்கள். வேலை தேடுவோருக்கு எந்தக் கட்டணமும் இல்லை.',
  readSummaryEmployer:
    'நீங்கள் Daily Jobs நிறுவன முறையில் உள்ளீர்கள். 60 வினாடிகளில் வேலை பதிவிட்டு உள்ளூர் சரிபார்க்கப்பட்ட பணியாளர்களைத் தேர்ந்தெடுக்கவும்.',
  readSummaryLanding:
    'Daily Jobs இந்தியாவிற்கு வரவேற்கிறோம். இலவசமாக வேலை தேட அல்லது பணியாளர்களை நியமிக்க Google மூலம் உள்நுழையவும்.',
};

const KN: TranslationDictionary = {
  ...EN,
  skipToMain: 'ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ',
  navFindJobs: 'ಕೆಲಸ ಹುಡುಕಿ',
  navMyShifts: 'ನನ್ನ ಶಿಫ್ಟ್‌ಗಳು',
  navApplications: 'ಅರ್ಜಿಗಳು',
  navProfile: 'ಪ್ರೊಫೈಲ್',
  navWorkspace: 'ವರ್ಕ್‌ಸ್ಪೇಸ್',
  navMyJobs: 'ನನ್ನ ಕೆಲಸಗಳು',
  navPostJob: 'ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಿ',
  navApplicants: 'ಅರ್ಜಿದಾರರು',
  navPlansEscrow: 'ಪ್ಲಾನ್ಸ್ & ಎಸ್ಕ್ರೋ',
  switchToEmployer: 'ಉದ್ಯೋಗದಾತ ಮೋಡ್',
  switchToEmployee: 'ಉದ್ಯೋಗಿ ಮೋಡ್',
  employeeModeLabel: 'ಉದ್ಯೋಗಿ · ಕೆಲಸ ಹುಡುಕಿ',
  employerModeLabel: 'ಉದ್ಯೋಗದಾತ · ಸಿಬ್ಬಂದಿ ನೇಮಿಸಿ',
  employeeModeDesc: 'ಭಾರತದ ಯಾವುದೇ ನಗರ ಅಥವಾ ಪಿನ್ ಕೋಡ್‌ನಲ್ಲಿ ಕೆಲಸ ಹುಡುಕಿ',
  employerModeDesc: '60 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಿ ಮತ್ತು ಸ್ಥಳೀಯ ಸಿಬ್ಬಂದಿ ನೇಮಿಸಿ',
  policeHelpline: 'ಪೊಲೀಸ್ ಸಹಾಯವಾಣಿ 112',
  policeHelplineLong: 'ಪೊಲೀಸ್ ಸಹಾಯವಾಣಿ (112 / 100)',
  signOut: 'ಸೈನ್ ಔಟ್',
  signInGoogle: 'Google ಮೂಲಕ ಸೈನ್ ಇನ್ ಮಾಡಿ',
  signingIn: 'ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ…',
  tryAgain: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  landingHeadline: 'ಭಾರತದಲ್ಲಿ ಎಲ್ಲಿಯಾದರೂ ದೈನಂದಿನ & ಪೂರ್ಣ-ಸಮಯದ ಕೆಲಸ ಪಡೆಯಿರಿ — ಅಥವಾ ನಿಮಿಷಗಳಲ್ಲಿ ಸಿಬ್ಬಂದಿ ನೇಮಿಸಿ.',
  empHeroTitle: 'ಭಾರತದಲ್ಲಿ ಎಲ್ಲಿಯಾದರೂ ನಿಮ್ಮ ಮುಂದಿನ ಕೆಲಸವನ್ನು ಹುಡುಕಿ',
  useMyLocation: 'ನನ್ನ ಸ್ಥಳ ಬಳಸಿ',
  findJobsBtn: 'ಕೆಲಸ ಹುಡುಕಿ',
  voiceSearchBtn: 'ಧ್ವನಿ ಹುಡುಕಾಟ',
  workTypeAll: 'ಎಲ್ಲಾ ಕೆಲಸ',
  workTypeFullTime: 'ಪೂರ್ಣ-ಸಮಯ',
  workTypeDailyWage: 'ದೈನಂದಿನ ವೇತನ',
  workTypeMicroSlot: '2-ಗಂಟೆ ಸ್ಲಾಟ್',
  workTypePartTime: 'ಅರೆ-ಸಮಯ',
  callHr: 'HR ಕರೆ ಮಾಡಿ',
  applyNow: 'ಅರ್ಜಿ ಸಲ್ಲಿಸಿ',
  listenJob: 'ಆಲಿಸಿ',
  emprWelcomeBack: 'ಮತ್ತೆ ಸ್ವಾಗತ,',
  postNewJobBtn: 'ಹೊಸ ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಿ',
  kpiActiveJobs: 'ಸಕ್ರಿಯ ಕೆಲಸಗಳು',
  kpiApplications: 'ಅರ್ಜಿಗಳು',
  kpiShortlisted: 'ಆಯ್ಕೆಯಾದವರು',
  kpiTotalViews: 'ಒಟ್ಟು ವೀಕ್ಷಣೆಗಳು',
  langButtonLabel: 'ಭಾಷೆ',
  a11yButtonLabel: 'ಸುಲಭ ಬಳಕೆ',
  a11yModalTitle: 'ಭಾಷೆ ಮತ್ತು ಸುಲಭ ಬಳಕೆ (Accessibility)',
  chooseLanguageLabel: 'ಆ್ಯಪ್ & ಧ್ವನಿ ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ',
  textSizeLabel: 'ಅಕ್ಷರ ಗಾತ್ರ',
  textSizeNormal: 'ಸಾಮಾನ್ಯ',
  textSizeLarge: 'ದೊಡ್ಡದು',
  textSizeExtraLarge: 'ಅತಿ ದೊಡ್ಡದು',
  highContrastLabel: 'ಹೈ ಕಾಂಟ್ರಾಸ್ಟ್ ಮೋಡ್',
  reducedMotionLabel: 'ಅನಿಮೇಷನ್ ಕಡಿಮೆ ಮಾಡಿ',
  readAloudBtn: 'ಪರದೆಯನ್ನು ಓದಿ ಹೇಳಿ',
  stopReadingBtn: 'ಓದುವುದನ್ನು ನಿಲ್ಲಿಸಿ',
  closeLabel: 'ಮುಗಿದಿದೆ',
  onLabel: 'ಆನ್',
  offLabel: 'ಆಫ್',
  readSummaryEmployee:
    'ನೀವು Daily Jobs ಉದ್ಯೋಗಿ ಮೋಡ್‌ನಲ್ಲಿದ್ದೀರಿ. ಭಾರತದಾದ್ಯಂತ ದೈನಂದಿನ ಮತ್ತು ಪೂರ್ಣ-ಸಮಯದ ಕೆಲಸಗಳನ್ನು ಧ್ವನಿ ಅಥವಾ ಪಠ್ಯದ ಮೂಲಕ ಹುಡುಕಿ.',
  readSummaryEmployer:
    'ನೀವು Daily Jobs ಉದ್ಯೋಗದಾತ ಮೋಡ್‌ನಲ್ಲಿದ್ದೀರಿ. 60 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಿ ಮತ್ತು ಸ್ಥಳೀಯ ಸಿಬ್ಬಂದಿಯನ್ನು ನೇಮಿಸಿ.',
};

const MR: TranslationDictionary = {
  ...EN,
  skipToMain: 'मुख्य मजकुरावर जा',
  navFindJobs: 'नोकरी शोधा',
  navMyShifts: 'माझ्या शिफ्ट्स',
  navApplications: 'अर्ज',
  navProfile: 'प्रोफाइल',
  navWorkspace: 'वर्कस्पेस',
  navMyJobs: 'माझ्या नोकऱ्या',
  navPostJob: 'नोकरी पोस्ट करा',
  navApplicants: 'अर्जदार',
  navPlansEscrow: 'प्लॅन्स व एस्क्रो',
  switchToEmployer: 'नियोक्ता मोड',
  switchToEmployee: 'कर्मचारी मोड',
  employeeModeLabel: 'कर्मचारी · नोकरी शोधा',
  employerModeLabel: 'नियोक्ता · कर्मचारी नेमा',
  employeeModeDesc: 'भारतातील कोणत्याही शहर आणि पिन कोडमध्ये नोकरी शोधा',
  employerModeDesc: '60 सेकंदांत नोकरी पोस्ट करा आणि स्थानिक सत्यापित कर्मचारी नेमा',
  policeHelpline: 'पोलीस हेल्पलाइन 112',
  policeHelplineLong: 'पोलीस हेल्पलाइन (112 / 100)',
  signOut: 'साइन आउट',
  signInGoogle: 'Google ने साइन इन करा',
  signingIn: 'साइन इन होत आहे…',
  tryAgain: 'पुन्हा प्रयत्न करा',
  landingHeadline: 'भारतात कोठेही दैनंदिन व फुल-टाइम नोकरी मिळवा — किंवा मिनिटांत सत्यापित कर्मचारी नेमा.',
  empHeroTitle: 'भारतात कोठेही तुमची पुढील नोकरी शोधा',
  useMyLocation: 'माझे स्थान वापरा',
  findJobsBtn: 'नोकरी शोधा',
  voiceSearchBtn: 'बोलून शोधा',
  workTypeAll: 'सर्व कामे',
  workTypeFullTime: 'फुल-टाइम',
  workTypeDailyWage: 'रोजंदारी',
  workTypeMicroSlot: '2-तास स्लॉट',
  workTypePartTime: 'पार्ट-टाइम',
  callHr: 'HR ला कॉल करा',
  applyNow: 'अर्ज करा',
  listenJob: 'ऐका',
  emprWelcomeBack: 'पुन्हा स्वागत आहे,',
  postNewJobBtn: 'नवीन नोकरी पोस्ट करा',
  kpiActiveJobs: 'सक्रिय नोकऱ्या',
  kpiApplications: 'अर्ज',
  kpiShortlisted: 'निवडलेले',
  kpiTotalViews: 'एकूण व्ह्यूज',
  langButtonLabel: 'भाषा',
  a11yButtonLabel: 'सुलभता',
  a11yModalTitle: 'भाषा आणि सुलभता (Accessibility)',
  chooseLanguageLabel: 'अ‍ॅप व आवाज भाषा निवडा',
  textSizeLabel: 'मजकूर आकार',
  textSizeNormal: 'सामान्य',
  textSizeLarge: 'मोठा',
  textSizeExtraLarge: 'खूप मोठा',
  highContrastLabel: 'हाय कॉन्ट्रास्ट मोड',
  reducedMotionLabel: 'अ‍ॅनिमेशन कमी करा',
  readAloudBtn: 'स्क्रीन वाचून दाखवा',
  stopReadingBtn: 'वाचन थांबवा',
  closeLabel: 'पूर्ण',
  onLabel: 'चालू',
  offLabel: 'बंद',
  readSummaryEmployee:
    'तुम्ही Daily Jobs कर्मचारी मोडमध्ये आहात. भारतभरातील दैनंदिन व पूर्णवेळ नोकऱ्या बोलून किंवा लिहून शोधा.',
  readSummaryEmployer:
    'तुम्ही Daily Jobs नियोक्ता मोडमध्ये आहात. 60 सेकंदांत नोकरी पोस्ट करा आणि स्थानिक कर्मचारी नेमा.',
};

const BN: TranslationDictionary = {
  ...EN,
  skipToMain: 'মূল বিষয়বস্তুতে যান',
  navFindJobs: 'কাজ খুঁজুন',
  navMyShifts: 'আমার শিফট',
  navApplications: 'আবেদন',
  navProfile: 'প্রোফাইল',
  navWorkspace: 'ওয়ার্কস্পেস',
  navMyJobs: 'আমার পোস্ট',
  navPostJob: 'কাজ পোস্ট করুন',
  navApplicants: 'আবেদনকারী',
  navPlansEscrow: 'প্ল্যান ও এসক্রো',
  switchToEmployer: 'নিয়োগকর্তা মোড',
  switchToEmployee: 'কর্মচারী মোড',
  employeeModeLabel: 'কর্মচারী · কাজ খুঁজুন',
  employerModeLabel: 'নিয়োগকর্তা · কর্মী নিয়োগ',
  employeeModeDesc: 'ভারতের যেকোনো শহর ও পিন কোডে যাচাইকৃত কাজ খুঁজুন',
  employerModeDesc: '৬০ সেকেন্ডে কাজ পোস্ট করুন এবং স্থানীয় যাচাইকৃত কর্মী নিয়োগ করুন',
  policeHelpline: 'পুলিশ হেল্পলাইন 112',
  policeHelplineLong: 'পুলিশ হেল্পলাইন (112 / 100)',
  signOut: 'সাইন আউট',
  signInGoogle: 'Google দিয়ে সাইন ইন করুন',
  signingIn: 'সাইন ইন হচ্ছে…',
  tryAgain: 'আবার চেষ্টা করুন',
  landingHeadline: 'ভারতের যেকোনো জায়গায় দৈনিক ও ফুল-টাইম কাজ খুঁজুন — অথবা মিনিটে যাচাইকৃত কর্মী নিয়োগ করুন।',
  empHeroTitle: 'ভারতের যেকোনো জায়গায় আপনার পরবর্তী কাজ খুঁজুন',
  useMyLocation: 'আমার লোকেশন',
  findJobsBtn: 'কাজ খুঁজুন',
  voiceSearchBtn: 'ভয়েস সার্চ',
  workTypeAll: 'সব কাজ',
  workTypeFullTime: 'ফুল-টাইম',
  workTypeDailyWage: 'দৈনিক মজুরি',
  workTypeMicroSlot: '২-ঘণ্টা স্লট',
  workTypePartTime: 'পার্ট-টাইম',
  callHr: 'HR কল করুন',
  applyNow: 'আবেদন করুন',
  listenJob: 'শুনুন',
  emprWelcomeBack: 'আবার স্বাগতম,',
  postNewJobBtn: 'নতুন কাজ পোস্ট করুন',
  kpiActiveJobs: 'সক্রিয় কাজ',
  kpiApplications: 'আবেদন',
  kpiShortlisted: 'বাছাইকৃত',
  kpiTotalViews: 'মোট ভিউ',
  langButtonLabel: 'ভাষা',
  a11yButtonLabel: 'অ্যাক্সেসিবিলিটি',
  a11yModalTitle: 'ভাষা এবং অ্যাক্সেসিবিলিটি',
  chooseLanguageLabel: 'অ্যাপ ও ভয়েস ভাষা বেছে নিন',
  textSizeLabel: 'লেখার আকার',
  textSizeNormal: 'সাধারণ',
  textSizeLarge: 'বড়',
  textSizeExtraLarge: 'অনেক বড়',
  highContrastLabel: 'হাই কনট্রাস্ট মোড',
  reducedMotionLabel: 'অ্যানিমেশন কমান',
  readAloudBtn: 'স্ক্রিন পড়ে শোনান',
  stopReadingBtn: 'পড়া বন্ধ করুন',
  closeLabel: 'সম্পন্ন',
  onLabel: 'চালু',
  offLabel: 'বন্ধ',
  readSummaryEmployee:
    'আপনি Daily Jobs কর্মচারী মোডে আছেন। সারা ভারতে দৈনিক ও ফুল-টাইম কাজ ভয়েস বা টেক্সটে খুঁজুন।',
  readSummaryEmployer:
    'আপনি Daily Jobs নিয়োগকর্তা মোডে আছেন। ৬০ সেকেন্ডে কাজ পোস্ট করুন এবং স্থানীয় কর্মী নিয়োগ করুন।',
};

const GU: TranslationDictionary = {
  ...EN,
  skipToMain: 'મુખ્ય સામગ્રી પર જાઓ',
  navFindJobs: 'નોકરી શોધો',
  navMyShifts: 'મારી શિફ્ટ',
  navApplications: 'અરજીઓ',
  navProfile: 'પ્રોફાઇલ',
  navWorkspace: 'વર્કસ્પેસ',
  navMyJobs: 'મારી નોકરીઓ',
  navPostJob: 'નોકરી પોસ્ટ કરો',
  navApplicants: 'અરજદારો',
  navPlansEscrow: 'પ્લાન્સ અને એસ્ક્રો',
  switchToEmployer: 'નોકરીદાતા મોડ',
  switchToEmployee: 'કર્મચારી મોડ',
  employeeModeLabel: 'કર્મચારી · નોકરી શોધો',
  employerModeLabel: 'નોકરીદાતા · સ્ટાફ રાખો',
  employeeModeDesc: 'ભારતના કોઈપણ શહેર અને પિન કોડમાં નોકરી શોધો',
  employerModeDesc: '60 સેકન્ડમાં નોકરી પોસ્ટ કરો અને સ્થાનિક ચકાસાયેલ સ્ટાફ રાખો',
  policeHelpline: 'પોલીસ હેલ્પલાઇન 112',
  policeHelplineLong: 'પોલીસ હેલ્પલાઇન (112 / 100)',
  signOut: 'સાઇન આઉટ',
  signInGoogle: 'Google થી સાઇન ઇન કરો',
  signingIn: 'સાઇન ઇન થઈ રહ્યું છે…',
  tryAgain: 'ફરી પ્રયાસ કરો',
  landingHeadline: 'ભારતમાં ગમે ત્યાં દૈનિક અને ફુલ-ટાઇમ નોકરી મેળવો — અથવા મિનિટોમાં ચકાસાયેલ સ્ટાફ રાખો.',
  empHeroTitle: 'ભારતમાં ગમે ત્યાં તમારી આગામી નોકરી શોધો',
  useMyLocation: 'મારું લોકેશન',
  findJobsBtn: 'નોકરી શોધો',
  voiceSearchBtn: 'બોલીને શોધો',
  workTypeAll: 'બધા કામ',
  workTypeFullTime: 'ફુલ-ટાઇમ',
  workTypeDailyWage: 'દૈનિક વેતન',
  workTypeMicroSlot: '2-કલાક સ્લોટ',
  workTypePartTime: 'પાર્ટ-ટાઇમ',
  callHr: 'HR ને કોલ કરો',
  applyNow: 'અરજી કરો',
  listenJob: 'સાંભળો',
  emprWelcomeBack: 'ફરી સ્વાગત છે,',
  postNewJobBtn: 'નવી નોકરી પોસ્ટ કરો',
  kpiActiveJobs: 'સક્રિય નોકરીઓ',
  kpiApplications: 'અરજીઓ',
  kpiShortlisted: 'શોર્ટલિસ્ટેડ',
  kpiTotalViews: 'કુલ વ્યૂઝ',
  langButtonLabel: 'ભાષા',
  a11yButtonLabel: 'સુલભતા',
  a11yModalTitle: 'ભાષા અને સુલભતા (Accessibility)',
  chooseLanguageLabel: 'એપ અને વોઇસ ભાષા પસંદ કરો',
  textSizeLabel: 'અક્ષરનું કદ',
  textSizeNormal: 'સામાન્ય',
  textSizeLarge: 'મોટું',
  textSizeExtraLarge: 'ખૂબ મોટું',
  highContrastLabel: 'હાઈ કોન્ટ્રાસ્ટ મોડ',
  reducedMotionLabel: 'એનિમેશન ઘટાડો',
  readAloudBtn: 'સ્ક્રીન વાંચી સંભળાવો',
  stopReadingBtn: 'વાંચવાનું બંધ કરો',
  closeLabel: 'પૂર્ણ',
  onLabel: 'ચાલુ',
  offLabel: 'બંધ',
  readSummaryEmployee:
    'તમે Daily Jobs કર્મચારી મોડમાં છો. ભારતભરમાં દૈનિક અને ફુલ-ટાઇમ નોકરીઓ અવાજ અથવા લખાણથી શોધો.',
  readSummaryEmployer:
    'તમે Daily Jobs નોકરીદાતા મોડમાં છો. 60 સેકન્ડમાં નોકરી પોસ્ટ કરો અને સ્થાનિક સ્ટાફ રાખો.',
};

const DICTIONARIES: Record<SupportedLanguageCode, TranslationDictionary> = {
  en: EN,
  hi: HI,
  te: TE,
  ta: TA,
  kn: KN,
  mr: MR,
  bn: BN,
  gu: GU,
};

const STORAGE_KEY = 'dailyjobs_lang_a11y_v1';

interface StoredPrefs {
  lang: SupportedLanguageCode;
  textScale: TextScale;
  highContrast: boolean;
  reducedMotion: boolean;
}

function loadStoredPrefs(): StoredPrefs {
  const defaults: StoredPrefs = {
    lang: 'en',
    textScale: 'normal',
    highContrast: false,
    reducedMotion: false,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    const validLang = SUPPORTED_LANGUAGES.some((l) => l.code === parsed.lang)
      ? (parsed.lang as SupportedLanguageCode)
      : 'en';
    const validScale: TextScale =
      parsed.textScale === 'lg' || parsed.textScale === 'xl' ? parsed.textScale : 'normal';
    return {
      lang: validLang,
      textScale: validScale,
      highContrast: Boolean(parsed.highContrast),
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return defaults;
  }
}

interface I18nContextValue {
  lang: SupportedLanguageCode;
  currentLanguage: LanguageOption;
  t: TranslationDictionary;
  setLang: (next: SupportedLanguageCode) => void;
  textScale: TextScale;
  setTextScale: (scale: TextScale) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
  isSpeaking: boolean;
  speakText: (text: string) => void;
  stopSpeaking: () => void;
  announcement: string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<StoredPrefs>(() => loadStoredPrefs());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const currentLanguage = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === prefs.lang) ?? SUPPORTED_LANGUAGES[0],
    [prefs.lang]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    html.lang = prefs.lang;
    html.classList.toggle('a11y-text-lg', prefs.textScale === 'lg');
    html.classList.toggle('a11y-text-xl', prefs.textScale === 'xl');
    html.classList.toggle('a11y-high-contrast', prefs.highContrast);
    html.classList.toggle('a11y-reduced-motion', prefs.reducedMotion);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const cleaned = text.trim();
      if (!cleaned) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = currentLanguage.speechLocale;
        utterance.rate = 0.96;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [currentLanguage.speechLocale]
  );

  const setLang = useCallback((next: SupportedLanguageCode) => {
    setPrefs((prev) => ({ ...prev, lang: next }));
    const meta = SUPPORTED_LANGUAGES.find((l) => l.code === next);
    if (meta) {
      setAnnouncement(`Language changed to ${meta.nativeName} (${meta.englishName})`);
    }
  }, []);

  const setTextScale = useCallback((textScale: TextScale) => {
    setPrefs((prev) => ({ ...prev, textScale }));
    setAnnouncement(`Text size set to ${textScale}`);
  }, []);

  const setHighContrast = useCallback((highContrast: boolean) => {
    setPrefs((prev) => ({ ...prev, highContrast }));
    setAnnouncement(`High contrast mode ${highContrast ? 'enabled' : 'disabled'}`);
  }, []);

  const setReducedMotion = useCallback((reducedMotion: boolean) => {
    setPrefs((prev) => ({ ...prev, reducedMotion }));
    setAnnouncement(`Reduced animations ${reducedMotion ? 'enabled' : 'disabled'}`);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang: prefs.lang,
      currentLanguage,
      t: DICTIONARIES[prefs.lang],
      setLang,
      textScale: prefs.textScale,
      setTextScale,
      highContrast: prefs.highContrast,
      setHighContrast,
      reducedMotion: prefs.reducedMotion,
      setReducedMotion,
      isSpeaking,
      speakText,
      stopSpeaking,
      announcement,
    }),
    [
      prefs,
      currentLanguage,
      setLang,
      setTextScale,
      setHighContrast,
      setReducedMotion,
      isSpeaking,
      speakText,
      stopSpeaking,
      announcement,
    ]
  );

  return (
    <I18nContext.Provider value={value}>
      {children}
      {/* Screen reader live region for language & accessibility changes */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
