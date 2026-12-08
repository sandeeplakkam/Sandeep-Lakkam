import React from 'react';
import {
  Camera,
  Clock,
  Fuel,
  HandCoins,
  MapPin,
  Mic,
  ShieldCheck,
  Volume2,
  Wallet,
} from 'lucide-react';
import type { JobListingRecord } from '../types/kaamnear.ts';
import { GUIDE_IMAGES, getJobCategoryVisual } from '../lib/jobVisuals.ts';
import { useI18n, type SupportedLanguageCode } from '../lib/i18n.tsx';
import { ValidatedImage } from './ValidatedImage.tsx';
import { computeTodayShiftRates } from './InstantShiftLockModal.tsx';

interface VisualCopySet {
  sectionTitle: string;
  sectionSub: string;
  listenAllLabel: string;
  listenCardLabel: string;
  cardWorkTitle: string;
  cardPayTitle: string;
  cardWhereTitle: string;
  cardCheckinTitle: string;
  cardBankTitle: string;
  cardSafeTitle: string;
  howTitle: string;
  howSub: string;
  howSteps: [
    { title: string; sub: string; voice: string },
    { title: string; sub: string; voice: string },
    { title: string; sub: string; voice: string },
    { title: string; sub: string; voice: string },
  ];
}

const VISUAL_COPY: Record<SupportedLanguageCode, VisualCopySet> = {
  en: {
    sectionTitle: 'Understand This Job in Clear Pictures (No Reading Needed)',
    sectionSub: 'Look at the 6 photos below or tap Listen to hear every rule in your language.',
    listenAllLabel: 'Listen Full Job',
    listenCardLabel: 'Listen',
    cardWorkTitle: '1. What Work You Do',
    cardPayTitle: '2. Today’s Money (UPI)',
    cardWhereTitle: '3. Shop Place & Petrol Help',
    cardCheckinTitle: '4. Time, Selfie & 4-Digit OTP',
    cardBankTitle: '5. Bank / UPI Direct Pay',
    cardSafeTitle: '6. ₹0 Fee · Safe Work',
    howTitle: 'How DailyJobs Works — 4 Clear Pictures',
    howSub: 'No typing or English reading needed. Tap Listen on any picture.',
    howSteps: [
      {
        title: '1. Speak or Tap Work',
        sub: 'Say your work in your language — find shops within 5 km',
        voice: 'Step 1. Tap the microphone and speak the work you want in your own language to see shops within 5 kilometers.',
      },
      {
        title: '2. Reach Shop & Take Selfie',
        sub: 'Stand at shop gate, take 1 selfie & show 4-digit OTP',
        voice: 'Step 2. Reach the shop, take one clear selfie at the entrance, and show your 4-digit OTP code to the owner.',
      },
      {
        title: '3. Get Today’s Money in UPI',
        sub: 'Finish shift and receive guaranteed daily cash directly in UPI',
        voice: 'Step 3. Finish your shift and receive your guaranteed daily wages directly in your UPI or bank account the same day.',
      },
      {
        title: '4. ₹0 Fee · 100% Free & Safe',
        sub: 'Never pay cash to anyone for a job · Police 112 safety',
        voice: 'Step 4. Joining any job is 100 percent free. Never pay money to anyone for a job. Call 112 anytime for emergency help.',
      },
    ],
  },
  hi: {
    sectionTitle: 'तस्वीरों में पूरा काम समझें (पढ़ने की ज़रूरत नहीं)',
    sectionSub: 'नीचे 6 साफ तस्वीरें देखें या "सुनें" बटन दबाकर अपनी भाषा में सब सुनें।',
    listenAllLabel: 'पूरा काम सुनें',
    listenCardLabel: 'सुनें',
    cardWorkTitle: '1. क्या काम करना है',
    cardPayTitle: '2. आज कितने पैसे मिलेंगे',
    cardWhereTitle: '3. दुकान की जगह और पेट्रोल मदद',
    cardCheckinTitle: '4. समय, सेल्फी और 4-अंक OTP',
    cardBankTitle: '5. सीधा बैंक / UPI में पैसा',
    cardSafeTitle: '6. ₹0 फीस · बिल्कुल सुरक्षित',
    howTitle: 'काम कैसे मिलेगा — 4 साफ तस्वीरों में समझें',
    howSub: 'अंग्रेजी पढ़ने या टाइप करने की ज़रूरत नहीं। किसी भी तस्वीर पर "सुनें" दबाएं।',
    howSteps: [
      {
        title: '1. बोलकर काम चुनें',
        sub: 'माइक दबाकर अपनी भाषा में बोलें और 5 km के अंदर काम पाएं',
        voice: 'पहला कदम। माइक दबाएं और अपनी भाषा में बोलें कि आपको कौन सा काम चाहिए। 5 किलोमीटर के अंदर की दुकानें तुरंत दिख जाएंगी।',
      },
      {
        title: '2. दुकान पहुँचकर सेल्फी लें',
        sub: 'दुकान के बाहर सेल्फी लें और मालिक को 4-अंक OTP दिखाएं',
        voice: 'दूसरा कदम। दुकान पर पहुँचकर एक साफ सेल्फी लें और दुकान मालिक को अपना 4 अंकों का ओटीपी बताएं।',
      },
      {
        title: '3. आज ही UPI में पैसे पाएं',
        sub: 'काम खत्म होते ही पक्की मजदूरी सीधे आपके UPI या बैंक में',
        voice: 'तीसरा कदम। शिफ्ट खत्म होते ही आपकी पक्की दिहाड़ी सीधे आपके यूपीआई या बैंक खाते में आ जाएगी।',
      },
      {
        title: '4. ₹0 फीस · कोई पैसा न दें',
        sub: 'नौकरी के लिए किसी को पैसे न दें · मदद के लिए पुलिस 112',
        voice: 'चौथा कदम। काम लगवाने के लिए एक भी रुपया न दें। यह पूरी तरह मुफ्त और सुरक्षित है।',
      },
    ],
  },
  te: {
    sectionTitle: 'స్పష్టమైన చిత్రాలతో పని పూర్తిగా అర్థం చేసుకోండి',
    sectionSub: 'కింది 6 చిత్రాలు చూడండి లేదా "వినండి" నొక్కి తెలుగులో వినండి.',
    listenAllLabel: 'పూర్తిగా వినండి',
    listenCardLabel: 'వినండి',
    cardWorkTitle: '1. మీరు చేయాల్సిన పని',
    cardPayTitle: '2. ఈరోజు వచ్చే డబ్బు (UPI)',
    cardWhereTitle: '3. షాప్ స్థలం & పెట్రోల్ అడ్వాన్స్',
    cardCheckinTitle: '4. సమయం, సెల్ఫీ & 4-అంకెల OTP',
    cardBankTitle: '5. నేరుగా బ్యాంక్ / UPI లో జీతం',
    cardSafeTitle: '6. ₹0 ఫీజు · సురక్షితమైన పని',
    howTitle: 'పని ఎలా పొందాలి — 4 సులభమైన చిత్రాలు',
    howSub: 'చదవాల్సిన అవసరం లేదు. ఏ చిత్రంపైనా "వినండి" నొక్కండి.',
    howSteps: [
      {
        title: '1. మాట్లాడి పని ఎంచుకోండి',
        sub: 'మైక్ నొక్కి మీ భాషలో చెప్పండి — 5 km లోపల పనులు చూడండి',
        voice: 'మొదటి అడుగు. మైక్ నొక్కి మీకు కావాల్సిన పనిని తెలుగులో చెప్పండి. 5 కిలోమీటర్ల లోపల పనులు కనిపిస్తాయి.',
      },
      {
        title: '2. షాప్‌కు వెళ్లి సెల్ఫీ తీసుకోండి',
        sub: 'షాప్ వద్ద సెల్ఫీ తీసి యజమానికి 4-అంకెల OTP చెప్పండి',
        voice: 'రెండవ అడుగు. షాప్ దగ్గరకు వెళ్లి ఒక సెల్ఫీ తీసుకొని 4 అంకెల ఓటీపీని యజమానికి చూపించండి.',
      },
      {
        title: '3. ఈరోజే UPI లో డబ్బు పొందండి',
        sub: 'పని పూర్తి అయిన వెంటనే మీ UPI లేదా బ్యాంకులో జీతం',
        voice: 'మూడవ అడుగు. పని పూర్తయిన వెంటనే మీ రోజువారీ జీతం నేరుగా మీ యూపీఐ ఖాతాలో జమ అవుతుంది.',
      },
      {
        title: '4. ₹0 ఫీజు · ఎవరికీ డబ్బు ఇవ్వకండి',
        sub: 'ఉద్యోగానికి ఫీజు లేదు · అత్యవసర సహాయానికి పోలీస్ 112',
        voice: 'నాలుగవ అడుగు. ఉద్యోగం కోసం ఎవరికీ ఒక్క రూపాయి కూడా ఇవ్వకండి. ఇది 100 శాతం ఉచితం మరియు సురక్షితం.',
      },
    ],
  },
  ta: {
    sectionTitle: 'தெளிவான படங்களில் வேலையைப் புரிந்து கொள்ளுங்கள்',
    sectionSub: 'கீழே உள்ள 6 படங்களைப் பாருங்கள் அல்லது "கேள்" என்பதை அழுத்தவும்.',
    listenAllLabel: 'முழுவதும் கேள்',
    listenCardLabel: 'கேள்',
    cardWorkTitle: '1. நீங்கள் செய்யும் வேலை',
    cardPayTitle: '2. இன்றைய சம்பளம் (UPI)',
    cardWhereTitle: '3. கடை இடம் & பெட்ரோல் உதவி',
    cardCheckinTitle: '4. நேரம், செல்ஃபி & 4-இலக்க OTP',
    cardBankTitle: '5. நேரடி வங்கி / UPI பணம்',
    cardSafeTitle: '6. ₹0 கட்டணம் · பாதுகாப்பான வேலை',
    howTitle: 'வேலை பெறுவது எப்படி — 4 எளிய படங்கள்',
    howSub: 'படிக்கத் தேவையில்லை. எந்தப் படத்திலும் "கேள்" அழுத்தவும்.',
    howSteps: [
      {
        title: '1. பேசி வேலையைத் தேடுங்கள்',
        sub: 'மைக்கில் தமிழில் பேசுங்கள் — 5 km உள்ள கடைகள் தெரியும்',
        voice: 'முதல் படி. மைக்கை அழுத்தி உங்களுக்கு தேவையான வேலையை தமிழில் பேசுங்கள்.',
      },
      {
        title: '2. கடைக்குச் சென்று செல்ஃபி எடுங்கள்',
        sub: 'கடை வாசலில் செல்ஃபி எடுத்து 4-இலக்க OTP காட்டுங்கள்',
        voice: 'இரண்டாம் படி. கடைக்குச் சென்று செல்ஃபி எடுத்து 4 இலக்க ஓடிபியை முதலாளியிடம் காட்டுங்கள்.',
      },
      {
        title: '3. இன்றே UPI பணம் பெறுங்கள்',
        sub: 'வேலை முடிந்ததும் சம்பளம் நேரடியாக உங்கள் UPI-இல் வரும்',
        voice: 'மூன்றாம் படி. வேலை முடிந்தவுடன் அன்றைய சம்பளம் நேரடியாக உங்கள் யூபிஐ கணக்கில் வரும்.',
      },
      {
        title: '4. ₹0 கட்டணம் · பணம் தராதீர்கள்',
        sub: 'வேலைக்கு யாருக்கும் பணம் கொடுக்க வேண்டாம் · போலீஸ் 112',
        voice: 'நான்காம் படி. வேலைக்காக யாருக்கும் ஒரு ரூபாய் கூட கொடுக்க வேண்டாம்.',
      },
    ],
  },
  kn: {
    sectionTitle: 'ಸ್ಪಷ್ಟ ಚಿತ್ರಗಳೊಂದಿಗೆ ಕೆಲಸವನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ',
    sectionSub: 'ಕೆಳಗಿನ 6 ಚಿತ್ರಗಳನ್ನು ನೋಡಿ ಅಥವಾ "ಕೇಳಿ" ಒತ್ತಿ ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ.',
    listenAllLabel: 'ಪೂರ್ತಿ ಕೇಳಿ',
    listenCardLabel: 'ಕೇಳಿ',
    cardWorkTitle: '1. ನೀವು ಮಾಡುವ ಕೆಲಸ',
    cardPayTitle: '2. ಇಂದಿನ ಹಣ (UPI)',
    cardWhereTitle: '3. ಅಂಗಡಿ ಸ್ಥಳ & ಪೆಟ್ರೋಲ್ ಸಹಾಯ',
    cardCheckinTitle: '4. ಸಮಯ, ಸೆಲ್ಫಿ & 4-ಅಂಕಿಯ OTP',
    cardBankTitle: '5. ನೇರ ಬ್ಯಾಂಕ್ / UPI ಪಾವತಿ',
    cardSafeTitle: '6. ₹0 ಶುಲ್ಕ · ಸುರಕ್ಷಿತ ಕೆಲಸ',
    howTitle: 'ಕೆಲಸ ಹೇಗೆ ಸಿಗುತ್ತದೆ — 4 ಸ್ಪಷ್ಟ ಚಿತ್ರಗಳು',
    howSub: 'ಓದುವ ಅಗತ್ಯವಿಲ್ಲ. ಯಾವುದೇ ಚಿತ್ರದಲ್ಲಿ "ಕೇಳಿ" ಒತ್ತಿ.',
    howSteps: [
      {
        title: '1. ಮಾತನಾಡಿ ಕೆಲಸ ಹುಡುಕಿ',
        sub: 'ಮೈಕ್ ಒತ್ತಿ ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿ — 5 km ಒಳಗೆ ಕೆಲಸ ಸಿಗುತ್ತದೆ',
        voice: 'ಮೊದಲ ಹಂತ. ಮೈಕ್ ಒತ್ತಿ ನಿಮಗೆ ಬೇಕಾದ ಕೆಲಸವನ್ನು ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿ.',
      },
      {
        title: '2. ಅಂಗಡಿಗೆ ಬಂದು ಸೆಲ್ಫಿ ತೆಗೆಯಿರಿ',
        sub: 'ಅಂಗಡಿ ಬಳಿ ಸೆಲ್ಫಿ ತೆಗೆದು 4-ಅಂಕಿಯ OTP ತೋರಿಸಿ',
        voice: 'ಎರಡನೇ ಹಂತ. ಅಂಗಡಿಗೆ ಬಂದು ಸೆಲ್ಫಿ ತೆಗೆದು 4 ಅಂಕಿಯ ಓಟಿಪಿ ತೋರಿಸಿ.',
      },
      {
        title: '3. ಇಂದೇ UPI ಹಣ ಪಡೆಯಿರಿ',
        sub: 'ಕೆಲಸ ಮುಗಿದ ತಕ್ಷಣ ನಿಮ್ಮ UPI ಅಥವಾ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಹಣ',
        voice: 'ಮೂರನೇ ಹಂತ. ಕೆಲಸ ಮುಗಿದ ತಕ್ಷಣ ದಿನದ ವೇತನ ನೇರವಾಗಿ ನಿಮ್ಮ ಯುಪಿಐ ಖಾತೆಗೆ ಬರುತ್ತದೆ.',
      },
      {
        title: '4. ₹0 ಶುಲ್ಕ · ಯಾರಿಗೂ ಹಣ ಕೊಡಬೇಡಿ',
        sub: 'ಕೆಲಸಕ್ಕಾಗಿ ಯಾವುದೇ ಶುಲ್ಕವಿಲ್ಲ · ಪೊಲೀಸ್ ಸಹಾಯ 112',
        voice: 'ನಾಲ್ಕನೇ ಹಂತ. ಕೆಲಸಕ್ಕಾಗಿ ಯಾರಿಗೂ ಹಣ ಕೊಡಬೇಡಿ. ಇದು ಸಂಪೂರ್ಣ ಉಚಿತ.',
      },
    ],
  },
  mr: {
    sectionTitle: 'स्पष्ट चित्रांमधून पूर्ण काम समजून घ्या (वाचण्याची गरज नाही)',
    sectionSub: 'खालील 6 फोटो पहा किंवा "ऐका" दाबून मराठीत माहिती ऐका.',
    listenAllLabel: 'पूर्ण काम ऐका',
    listenCardLabel: 'ऐका',
    cardWorkTitle: '1. कोणते काम करायचे आहे',
    cardPayTitle: '2. आज किती पैसे मिळतील (UPI)',
    cardWhereTitle: '3. दुकानाचा पत्ता व पेट्रोल मदत',
    cardCheckinTitle: '4. वेळ, सेल्फी व 4-अंकी OTP',
    cardBankTitle: '5. थेट बँक / UPI मध्ये पैसे',
    cardSafeTitle: '6. ₹0 फी · सुरक्षित काम',
    howTitle: 'काम कसे मिळते — 4 सोपी चित्रे',
    howSub: 'टाईप किंवा वाचायची गरज नाही. कोणत्याही चित्रावर "ऐका" दाबा.',
    howSteps: [
      {
        title: '1. बोलून काम निवडा',
        sub: 'माईक दाबून मराठीत बोला — 5 km मध्ये कामे पहा',
        voice: 'पहिली पायरी. माईक दाबा आणि तुम्हाला कोणते काम हवे ते मराठीत बोला.',
      },
      {
        title: '2. दुकानात पोहोचून सेल्फी घ्या',
        sub: 'दुकानाबाहेर सेल्फी घ्या आणि मालकाला 4-अंकी OTP सांगा',
        voice: 'दुसरी पायरी. दुकानात पोहोचून सेल्फी घ्या आणि 4 अंकी ओटीपी मालकाला दाखवा.',
      },
      {
        title: '3. आजच UPI मध्ये पैसे घ्या',
        sub: 'काम पूर्ण होताच पक्की मजुरी थेट तुमच्या UPI मध्ये',
        voice: 'तिसरी पायरी. काम पूर्ण झाल्यावर आजचे पैसे थेट तुमच्या यूपीआय किंवा बँकेत येतील.',
      },
      {
        title: '4. ₹0 फी · कोणालाही पैसे देऊ नका',
        sub: 'कामासाठी एकही रुपया देऊ नका · मदतीसाठी पोलिस 112',
        voice: 'चौथी पायरी. नोकरीसाठी कोणालाही पैसे देऊ नका. हे पूर्णपणे मोफत आहे.',
      },
    ],
  },
  bn: {
    sectionTitle: 'স্পষ্ট ছবির মাধ্যমে পুরো কাজ বুঝে নিন (পড়ার দরকার নেই)',
    sectionSub: 'নিচের ৬টি ছবি দেখুন অথবা "শুনুন" চেপে বাংলায় শুনুন।',
    listenAllLabel: 'পুরো কাজ শুনুন',
    listenCardLabel: 'শুনুন',
    cardWorkTitle: '1. কী কাজ করতে হবে',
    cardPayTitle: '2. আজকের মজুরি (UPI)',
    cardWhereTitle: '3. দোকানের ঠিকানা ও পেট্রোল সাহায্য',
    cardCheckinTitle: '4. সময়, সেলফি ও ৪-সংখ্যার OTP',
    cardBankTitle: '5. সরাসরি ব্যাংক / UPI পেমেন্ট',
    cardSafeTitle: '6. ₹0 ফি · নিরাপদ কাজ',
    howTitle: 'কীভাবে কাজ পাবেন — ৪টি সহজ ছবি',
    howSub: 'পড়া বা টাইপ করার দরকার নেই। যেকোনো ছবিতে "শুনুন" চাপুন।',
    howSteps: [
      {
        title: '1. বলে কাজ খুঁজুন',
        sub: 'মাইক চেপে বাংলায় বলুন — ৫ কিমির মধ্যে কাজ দেখুন',
        voice: 'প্রথম ধাপ। মাইক চেপে আপনার পছন্দের কাজ বাংলায় বলুন।',
      },
      {
        title: '2. দোকানে গিয়ে সেলফি তুলুন',
        sub: 'দোকানের সামনে সেলফি তুলুন ও মালিককে ৪-সংখ্যার OTP দিন',
        voice: 'দ্বিতীয় ধাপ। দোকানে পৌঁছে সেলফি তুলুন এবং মালিককে ৪ সংখ্যার ওটিপি দেখান।',
      },
      {
        title: '3. আজই UPI-তে টাকা পান',
        sub: 'কাজ শেষ হলেই প্রতিদিনের মজুরি সরাসরি আপনার UPI-তে',
        voice: 'তৃতীয় ধাপ। কাজ শেষ হলেই আজকের টাকা সরাসরি আপনার ইউপিআই বা ব্যাংকে চলে আসবে।',
      },
      {
        title: '4. ₹0 ফি · কাউকে টাকা দেবেন না',
        sub: 'কাজের জন্য কোনো ফি নেই · জরুরি সাহায্যে পুলিশ 112',
        voice: 'চতুর্থ ধাপ। কাজের জন্য কাউকে এক টাকাও দেবেন না। এটি সম্পূর্ণ বিনামূল্যে।',
      },
    ],
  },
  gu: {
    sectionTitle: 'સ્પષ્ટ ચિત્રોથી આખું કામ સમજો (વાંચવાની જરૂર નથી)',
    sectionSub: 'નીચેના 6 ફોટા જુઓ અથવા "સાંભળો" દબાવી ગુજરાતીમાં સાંભળો.',
    listenAllLabel: 'આખું કામ સાંભળો',
    listenCardLabel: 'સાંભળો',
    cardWorkTitle: '1. શું કામ કરવાનું છે',
    cardPayTitle: '2. આજના પૈસા (UPI)',
    cardWhereTitle: '3. દુકાનની જગ્યા અને પેટ્રોલ મદદ',
    cardCheckinTitle: '4. સમય, સેલ્ફી અને 4-અંકનો OTP',
    cardBankTitle: '5. સીધા બેંક / UPI માં પગાર',
    cardSafeTitle: '6. ₹0 ફી · સુરક્ષિત કામ',
    howTitle: 'કામ કેવી રીતે મળે — 4 સરળ ચિત્રો',
    howSub: 'વાંચવા કે ટાઇપ કરવાની જરૂર નથી. કોઈપણ ફોટા પર "સાંભળો" દબાવો.',
    howSteps: [
      {
        title: '1. બોલીને કામ પસંદ કરો',
        sub: 'માઇક દબાવી ગુજરાતીમાં બોલો — 5 km માં કામ જુઓ',
        voice: 'પહેલું પગલું. માઇક દબાવો અને તમને જોઈતું કામ ગુજરાતીમાં બોલો.',
      },
      {
        title: '2. દુકાને પહોંચી સેલ્ફી લો',
        sub: 'દુકાન પાસે સેલ્ફી લો અને માલિકને 4-અંકનો OTP બતાવો',
        voice: 'બીજું પગલું. દુકાને પહોંચીને એક સેલ્ફી લો અને માલિકને 4 અંકનો ઓટીપી બતાવો.',
      },
      {
        title: '3. આજે જ UPI માં પૈસા મેળવો',
        sub: 'કામ પૂરું થતાં જ આજની મજૂરી સીધી તમારા UPI માં',
        voice: 'ત્રીજું પગલું. કામ પૂરું થતાં જ આજના પૈસા સીધા તમારા યુપીઆઈ ખાતામાં આવશે.',
      },
      {
        title: '4. ₹0 ફી · કોઈને પૈસા ન આપો',
        sub: 'નોકરી માટે કોઈ ફી નથી · મદદ માટે પોલીસ 112',
        voice: 'ચોથું પગલું. કામ માટે કોઈને એક પણ રૂપિયો ન આપો. આ બિલકુલ મફત છે.',
      },
    ],
  },
};

interface VisualDescriptionStoryProps {
  job: JobListingRecord;
}

export const VisualDescriptionStory: React.FC<VisualDescriptionStoryProps> = ({ job }) => {
  const { lang, speakText } = useI18n();
  const copy = VISUAL_COPY[lang] ?? VISUAL_COPY.en;
  const visual = getJobCategoryVisual(job.category, job.title);
  const rates = computeTodayShiftRates(job);
  const advanceAmt = job.advanceAvailable ? (job.advanceMaxInr ?? 300) : 0;

  const fullAudioSummary = `${job.title} at ${job.companyName}, ${job.locality}, ${job.city}. Guaranteed today pay is ${rates.fullDay} rupees full day, ${rates.slot4Hr} rupees for 4 hours, or ${rates.slot2Hr} rupees for 2 hours, paid directly by UPI escrow. Shift timing is ${job.shiftTiming}, ${job.workingDays}. ${
    advanceAmt > 0 ? `Petrol and travel advance up to ${advanceAmt} rupees is available before work. ` : ''
  }Reach the shop within 50 meters, take one selfie, and show your 4 digit OTP to start. Joining is 100 percent free. Never pay any money for this job.`;

  const storyCards = [
    {
      id: 'work',
      imageUrl: visual.imageUrl,
      imageAlt: visual.alt,
      title: copy.cardWorkTitle,
      bigValue: job.title,
      shortNote: `${job.category} · ${job.companyName} (${job.positions} ${job.positions === 1 ? 'slot' : 'slots'})`,
      icon: BriefcaseIcon,
      accentBorder: 'border-indigo-200',
      accentText: 'text-indigo-800',
      voiceText: `Work details: ${job.title} in ${job.category} at ${job.companyName}. Work mode: ${job.workMode}. Experience: ${job.experience}. ${
        job.benefits.length > 0 ? `Benefits: ${job.benefits.slice(0, 3).join(', ')}.` : ''
      }`,
    },
    {
      id: 'pay',
      imageUrl: GUIDE_IMAGES.upiInstantPay,
      imageAlt: 'Worker receiving instant same-day UPI payment with green checkmark at shop counter',
      title: copy.cardPayTitle,
      bigValue: `₹${rates.fullDay.toLocaleString('en-IN')}/day`,
      shortNote: `2-hr ₹${rates.slot2Hr} · 4-hr ₹${rates.slot4Hr} · Pre-funded UPI Escrow`,
      icon: HandCoins,
      accentBorder: 'border-emerald-200',
      accentText: 'text-emerald-800',
      voiceText: `Guaranteed payment today: ${rates.fullDay} rupees for full day, ${rates.slot4Hr} rupees for 4 hours, or ${rates.slot2Hr} rupees for 2 hours. Paid directly to your UPI account.`,
    },
    {
      id: 'where',
      imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
      imageAlt: 'Rider refueling scooter at petrol station for reaching nearby local worksite',
      title: copy.cardWhereTitle,
      bigValue: `${job.locality}, ${job.city}`,
      shortNote:
        advanceAmt > 0
          ? `Petrol / Travel Advance up to ₹${advanceAmt} · ${typeof job.distanceKm === 'number' ? `${job.distanceKm} km away` : 'Nearby local shop'}`
          : typeof job.distanceKm === 'number'
            ? `${job.distanceKm} km from you · Easy local commute`
            : `Local worksite in ${job.locality}, ${job.city}`,
      icon: Fuel,
      accentBorder: 'border-orange-200',
      accentText: 'text-orange-800',
      voiceText: `Work location is ${job.locality}, ${job.city}. ${
        advanceAmt > 0
          ? `You can request up to ${advanceAmt} rupees petrol or bus advance before starting.`
          : 'Easy local shop location.'
      }`,
    },
    {
      id: 'checkin',
      imageUrl: GUIDE_IMAGES.gpsSelfieOtp,
      imageAlt: 'Worker standing outside shop taking attendance selfie while shopkeeper gives thumbs up',
      title: copy.cardCheckinTitle,
      bigValue: job.shiftTiming,
      shortNote: `${job.workingDays} · Reach shop (50m GPS) → Selfie → 4-Digit OTP`,
      icon: Camera,
      accentBorder: 'border-amber-200',
      accentText: 'text-amber-800',
      voiceText: `Shift timing is ${job.shiftTiming}, ${job.workingDays}. Reach within 50 meters of the shop, take one selfie, and show your 4 digit OTP to the manager.`,
    },
    {
      id: 'bank',
      imageUrl: GUIDE_IMAGES.aadhaarKycBank,
      imageAlt: 'Worker holding blue bank passbook and verified ID next to smartphone with green check shield',
      title: copy.cardBankTitle,
      bigValue: 'Aadhaar + UPI Once',
      shortNote: 'Verify ID & Bank/UPI once → Same-day payout straight to your account',
      icon: Wallet,
      accentBorder: 'border-sky-200',
      accentText: 'text-sky-800',
      voiceText:
        'Verify your Aadhaar and bank or UPI ID one time so your daily wages go straight into your own bank account safely.',
    },
    {
      id: 'safe',
      imageUrl: GUIDE_IMAGES.zeroFeeSafety,
      imageAlt: 'Smiling worker and honest local store owner shaking hands warmly outside shop',
      title: copy.cardSafeTitle,
      bigValue: '₹0 Fee · Police 112',
      shortNote: 'Never pay cash to join · Verified Employer · In-App Escrow Safety',
      icon: ShieldCheck,
      accentBorder: 'border-teal-200',
      accentText: 'text-teal-800',
      voiceText:
        'This job is 100 percent free to join. Never pay any registration fee or cash deposit to anyone. Emergency police helpline 112 is always available.',
    },
  ];

  return (
    <section
      aria-label="Job Description Explained in Pictures"
      className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            {copy.sectionTitle}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">{copy.sectionSub}</p>
        </div>
        <button
          type="button"
          onClick={() => speakText(fullAudioSummary)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl shadow-xs cursor-pointer min-h-[44px] shrink-0"
        >
          <Volume2 className="w-4 h-4" aria-hidden="true" />
          <span>{copy.listenAllLabel}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {storyCards.map((card) => {
          const CardIcon = card.icon;
          return (
            <div
              key={card.id}
              className={`bg-white border ${card.accentBorder} rounded-xl overflow-hidden flex flex-col justify-between shadow-2xs`}
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <ValidatedImage
                    src={card.imageUrl}
                    alt={card.imageAlt}
                    className="w-full h-full object-cover"
                    fallbackLabel={card.title}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent pt-8 pb-2 px-2.5">
                    <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1">
                      <CardIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{card.title}</span>
                    </div>
                  </div>
                </div>
                <div className="p-3 space-y-1">
                  <div className={`text-sm font-extrabold leading-snug font-mono tabular-nums ${card.accentText}`}>
                    {card.bigValue}
                  </div>
                  <p className="text-xs text-slate-700 leading-snug">{card.shortNote}</p>
                </div>
              </div>
              <div className="px-3 pb-3 pt-1">
                <button
                  type="button"
                  onClick={() => speakText(card.voiceText)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer min-h-[38px]"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.listenCardLabel}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

// Lightweight icon alias to avoid extra import clutter
const BriefcaseIcon: React.FC<{ className?: string }> = ({ className }) => (
  <MapPin className={className} aria-hidden="true" />
);

interface JobCardPictureCuesProps {
  job: JobListingRecord;
  fullDayPay: number;
  onOpenPictures: (e: React.MouseEvent) => void;
}

export const JobCardPictureCues: React.FC<JobCardPictureCuesProps> = ({
  job,
  fullDayPay,
  onOpenPictures,
}) => {
  const advanceAmt = job.advanceAvailable ? (job.advanceMaxInr ?? 300) : 0;

  const tiles = [
    {
      id: 'pay',
      src: GUIDE_IMAGES.upiInstantPay,
      alt: 'Instant UPI daily pay',
      caption: `₹${fullDayPay} UPI`,
      tone: 'text-emerald-800',
    },
    {
      id: 'checkin',
      src: GUIDE_IMAGES.gpsSelfieOtp,
      alt: 'Selfie and 4-digit OTP at shop',
      caption: 'Selfie + OTP',
      tone: 'text-amber-800',
    },
    {
      id: 'travel',
      src: GUIDE_IMAGES.petrolTravelAdvance,
      alt: advanceAmt > 0 ? 'Petrol advance available' : 'Nearby local work',
      caption: advanceAmt > 0 ? `₹${advanceAmt} Petrol` : `${job.distanceKm ?? '5'} km Near`,
      tone: 'text-orange-800',
    },
    {
      id: 'safe',
      src: GUIDE_IMAGES.zeroFeeSafety,
      alt: 'Free verified job with zero fee',
      caption: '₹0 Free · Safe',
      tone: 'text-teal-800',
    },
  ];

  return (
    <div className="mt-3 pt-2.5 border-t border-slate-100">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-bold text-slate-700">
          See What Is Written — In Clear Pictures:
        </span>
        <button
          type="button"
          onClick={onOpenPictures}
          className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
        >
          See All 6 Pictures →
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={onOpenPictures}
            className="group text-left rounded-xl overflow-hidden border border-slate-200 hover:border-emerald-400 bg-slate-50 transition-all cursor-pointer"
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
              <ValidatedImage
                src={tile.src}
                alt={tile.alt}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                fallbackLabel={tile.caption}
              />
            </div>
            <div className={`px-1.5 py-1 text-[10px] sm:text-[11px] font-extrabold truncate text-center font-mono tabular-nums ${tile.tone}`}>
              {tile.caption}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

interface HowItWorksPictureStripProps {
  compact?: boolean;
}

export const HowItWorksPictureStrip: React.FC<HowItWorksPictureStripProps> = ({
  compact = false,
}) => {
  const { lang, speakText } = useI18n();
  const copy = VISUAL_COPY[lang] ?? VISUAL_COPY.en;

  const stepMeta = [
    {
      img: GUIDE_IMAGES.voiceSearchWork,
      alt: 'Worker speaking into smartphone microphone on local street to find nearby work',
      icon: Mic,
      border: 'border-emerald-200',
      accent: 'text-emerald-800',
    },
    {
      img: GUIDE_IMAGES.gpsSelfieOtp,
      alt: 'Worker taking attendance selfie outside local shop while shopkeeper smiles',
      icon: Camera,
      border: 'border-amber-200',
      accent: 'text-amber-800',
    },
    {
      img: GUIDE_IMAGES.upiInstantPay,
      alt: 'Worker receiving same-day cash and UPI payment confirmation at shop counter',
      icon: HandCoins,
      border: 'border-indigo-200',
      accent: 'text-indigo-800',
    },
    {
      img: GUIDE_IMAGES.zeroFeeSafety,
      alt: 'Worker and honest shop owner shaking hands warmly outside shop for free safe work',
      icon: ShieldCheck,
      border: 'border-teal-200',
      accent: 'text-teal-800',
    },
  ] as const;

  const allStepsAudio = copy.howSteps.map((s) => s.voice).join(' ');

  return (
    <section
      aria-label="How DailyJobs Works in Pictures"
      className={`bg-white border border-slate-200 rounded-2xl ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-4 shadow-xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{copy.howTitle}</h2>
          <p className="text-xs text-slate-600 mt-0.5">{copy.howSub}</p>
        </div>
        <button
          type="button"
          onClick={() => speakText(allStepsAudio)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#1E2A4A] hover:bg-[#16203A] rounded-xl cursor-pointer min-h-[44px] shrink-0"
        >
          <Volume2 className="w-4 h-4" aria-hidden="true" />
          <span>{copy.listenAllLabel}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {copy.howSteps.map((step, idx) => {
          const meta = stepMeta[idx];
          const StepIcon = meta.icon;
          return (
            <div
              key={step.title}
              className={`border ${meta.border} rounded-2xl overflow-hidden bg-slate-50/60 flex flex-col justify-between`}
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <ValidatedImage
                    src={meta.img}
                    alt={meta.alt}
                    className="w-full h-full object-cover"
                    fallbackLabel={step.title}
                  />
                  <div className="absolute top-2.5 left-2.5 w-8 h-8 rounded-full bg-slate-950/85 text-white text-sm font-extrabold font-mono flex items-center justify-center shadow-sm">
                    {idx + 1}
                  </div>
                </div>
                <div className="p-3.5 space-y-1">
                  <div className={`text-sm font-extrabold flex items-center gap-1.5 ${meta.accent}`}>
                    <StepIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{step.title}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{step.sub}</p>
                </div>
              </div>
              <div className="px-3.5 pb-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => speakText(step.voice)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl cursor-pointer min-h-[40px]"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.listenCardLabel}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

// Re-export Clock icon reference if needed by consumers
export { Clock as ShiftClockIcon };
