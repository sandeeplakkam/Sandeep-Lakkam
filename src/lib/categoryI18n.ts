import type { SupportedLanguageCode as IndianLang } from './i18n.tsx';
import { GUIDE_IMAGES, HERO_IMAGES } from './jobVisuals.ts';

export interface LocalizedCategoryMeta {
  label: string;
  subtitle: string;
}

const CATEGORY_TRANSLATIONS: Record<string, Partial<Record<IndianLang, LocalizedCategoryMeta>>> = {
  'Delivery Boy': {
    en: { label: 'Delivery & Riders', subtitle: 'Bike, Parcel & Hyperlocal · Daily UPI' },
    hi: { label: 'डिलीवरी व राइडर', subtitle: 'बाइक और पार्सल डिलीवरी · दैनिक UPI' },
    te: { label: 'డెలివరీ & రైడర్లు', subtitle: 'బైక్ & పార్శిల్ డెలివరీ · డైలీ UPI' },
    ta: { label: 'டெலிவரி & ரைடர்கள்', subtitle: 'பைக் & பார்சல் டெலிவரி · தினசரி UPI' },
    kn: { label: 'ಡೆಲಿವರಿ & ರೈಡರ್‌ಗಳು', subtitle: 'ಬೈಕ್ ಮತ್ತು ಪಾರ್ಸೆಲ್ · ದಿನನಿತ್ಯ UPI' },
    mr: { label: 'डिलिव्हरी व रायडर', subtitle: 'बाईक व पार्सल डिलिव्हरी · दैनिक UPI' },
    bn: { label: 'ডেলিভারি ও রাইডার', subtitle: 'বাইক ও পার্সেল ডেলিভারি · দৈনিক UPI' },
    gu: { label: 'ડિલિવરી અને રાઇડર', subtitle: 'બાઇક અને પાર્સલ · દૈનિક UPI' },
  },
  Warehouse: {
    en: { label: 'Warehouse & Packing', subtitle: 'Day, Night & 2-Hr Overtime Slots' },
    hi: { label: 'वेयरहाउस व पैकिंग', subtitle: 'दिन, रात और 2-घंटे ओवरटाइम शिफ्ट' },
    te: { label: 'వేర్‌హౌస్ & ప్యాకింగ్', subtitle: 'డే, నైట్ & 2-గంటల ఓవర్‌టైమ్ స్లాట్లు' },
    ta: { label: 'வேர்ஹவுஸ் & பேக்கிங்', subtitle: 'பகல், இரவு & 2-மணிநேர ஷிப்ட்கள்' },
    kn: { label: 'ವೇರ್‌ಹೌಸ್ & ಪ್ಯಾಕಿಂಗ್', subtitle: 'ಹಗಲು, ರಾತ್ರಿ & 2-ಗಂಟೆ ಓವರ್‌ಟೈಮ್' },
    mr: { label: 'वेअरहाऊस व पॅकिंग', subtitle: 'दिवस, रात्र व 2-तास ओव्हरटाईम' },
    bn: { label: 'ওয়্যারহাউস ও প্যাকিং', subtitle: 'দিন, রাত ও ২ ঘণ্টার ওভারটাইম' },
    gu: { label: 'વેરહાઉસ અને પેકિંગ', subtitle: 'દિવસ, રાત અને 2-કલાક ઓવરટાઇમ' },
  },
  Driver: {
    en: { label: 'Drivers & Fleet', subtitle: 'Car, Cab, Tempo & Commercial DL' },
    hi: { label: 'ड्राइवर व कैब', subtitle: 'कार, कैब और टेम्पो · सीधा भुगतान' },
    te: { label: 'డ్రైవర్లు & ఫ్లీట్', subtitle: 'కారు, క్యాబ్ & టెంపో డ్రైవింగ్' },
    ta: { label: 'டிரைவர் & கேப்', subtitle: 'கார், கேப் & டெம்போ ஓட்டுநர்' },
    kn: { label: 'ಡ್ರೈವರ್ & ಕ್ಯಾಬ್', subtitle: 'ಕಾರ್, ಕ್ಯಾಬ್ & ಟೆಂಪೋ ಚಾಲಕರು' },
    mr: { label: 'ड्रायव्हर व कॅब', subtitle: 'कार, कॅब आणि टेम्पो चालक' },
    bn: { label: 'ড্রাইভার ও ক্যাব', subtitle: 'গাড়ি, ক্যাব ও টেম্পো চালক' },
    gu: { label: 'ડ્રાઇવર અને કેબ', subtitle: 'કાર, કેબ અને ટેમ્પો ડ્રાઇવર' },
  },
  'Small Shop / Kirana Helper': {
    en: { label: 'Kirana & Small Shops', subtitle: 'Kirana, Paan & Local Store Counter' },
    hi: { label: 'किराना व छोटी दुकान', subtitle: 'किराना, पान और लोकल दुकान हेल्पर' },
    te: { label: 'కిరాణా & చిన్న షాపులు', subtitle: 'కిరాణా, పాన్ & లోకల్ షాప్ హెల్పర్' },
    ta: { label: 'மளிகை & சிறு கடைகள்', subtitle: 'மளிகை, பான் & உள்ளூர் கடை உதவியாளர்' },
    kn: { label: 'ಕಿರಾಣಿ & ಸಣ್ಣ ಅಂಗಡಿ', subtitle: 'ಕಿರಾಣಿ, ಪಾನ್ ಮತ್ತು ಸ್ಥಳೀಯ ಅಂಗಡಿ' },
    mr: { label: 'किराणा व लहान दुकान', subtitle: 'किराणा, पान आणि लोकल दुकान मदतनीस' },
    bn: { label: 'মুদি ও ছোট দোকান', subtitle: 'মুদি, পান ও স্থানীয় দোকানের সহকারী' },
    gu: { label: 'કરિયાણા અને નાની દુકાન', subtitle: 'કરિયાણા, પાન અને સ્થાનિક દુકાન' },
  },
  'Retail & Sales': {
    en: { label: 'Retail & Sales', subtitle: 'Showrooms, Malls & Store Counter' },
    hi: { label: 'रिटेल व सेल्स', subtitle: 'शोरूम, मॉल और स्टोर काउंटर' },
    te: { label: 'రిటైల్ & సేల్స్', subtitle: 'షోరూమ్, మాల్ & స్టోర్ కౌంటర్' },
    ta: { label: 'ரீடெய்ல் & விற்பனை', subtitle: 'ஷோரூம், மால் & கடை கவுண்டர்' },
    kn: { label: 'ರಿಟೇಲ್ & ಸೇಲ್ಸ್', subtitle: 'ಶೋರೂಮ್, ಮಾಲ್ & ಸ್ಟೋರ್ ಕೌಂಟರ್' },
    mr: { label: 'रिटेल व सेल्स', subtitle: 'शोरूम, मॉल आणि स्टोअर काउंटर' },
    bn: { label: 'রিটেইল ও সেলস', subtitle: 'শোরুম, মল ও স্টোর কাউন্টার' },
    gu: { label: 'રિટેલ અને સેલ્સ', subtitle: 'શોરૂમ, મોલ અને સ્ટોર કાઉન્ટર' },
  },
  Cashier: {
    en: { label: 'Cashier & Billing', subtitle: 'POS Counter, UPI & Store Billing' },
    hi: { label: 'कैशियर व बिलिंग', subtitle: 'पीओएस काउंटर और स्टोर बिलिंग' },
    te: { label: 'క్యాషియర్ & బిల్లింగ్', subtitle: 'బిల్లింగ్ కౌంటర్ & UPI లెక్కలు' },
    ta: { label: 'காசாளர் & பில்லிங்', subtitle: 'பில்லிங் கவுண்டர் & UPI கணக்கு' },
    kn: { label: 'ಕ್ಯಾಷಿಯರ್ & ಬಿಲ್ಲಿಂಗ್', subtitle: 'ಬಿಲ್ಲಿಂಗ್ ಕೌಂಟರ್ ಮತ್ತು UPI' },
    mr: { label: 'कॅशियर व बिलिंग', subtitle: 'बिलिंग काउंटर आणि UPI हिशोब' },
    bn: { label: 'ক্যাশিয়ার ও বিলিং', subtitle: 'বিলিং কাউন্টার ও UPI হিসাব' },
    gu: { label: 'કેશિયર અને બિલિંગ', subtitle: 'બિલિંગ કાઉન્ટર અને UPI' },
  },
  Beautician: {
    en: { label: 'Beautician & Salon', subtitle: 'Bridal, Hair, Makeup & Home Beauty' },
    hi: { label: 'ब्यूटीशियन व सैलून', subtitle: 'ब्राइडल, हेयर व होम ब्यूटी सेवा' },
    te: { label: 'బ్యూటీషియన్ & సెలూన్', subtitle: 'బ్రైడల్, హెయిర్ & హోమ్ బ్యూటీ' },
    ta: { label: 'அழகுக்கலை & சலூன்', subtitle: 'மணப்பெண், ஹேர் & வீட்டு அழகு சேவை' },
    kn: { label: 'ಬ್ಯೂಟಿಷಿಯನ್ & ಸಲೂನ್', subtitle: 'ಬ್ರೈಡಲ್, ಹೇರ್ & ಹೋಮ್ ಬ್ಯೂಟಿ' },
    mr: { label: 'ब्युटीशियन व सलून', subtitle: 'ब्रायडल, हेअर आणि होम ब्युटी' },
    bn: { label: 'বিউটিশিয়ান ও স্যালুন', subtitle: 'ব্রাইডাল, হেয়ার ও হোম বিউটি' },
    gu: { label: 'બ્યુટીશિયન અને સલૂન', subtitle: 'બ્રાઇડલ, હેર અને હોમ બ્યુટી' },
  },
  'Spa & Wellness': {
    en: { label: 'Spa & Wellness', subtitle: 'Ayurveda, Therapy & Hotel Spas' },
    hi: { label: 'स्पा व वेलनेस', subtitle: 'आयुर्वेद व होटल स्पा थेरेपिस्ट' },
    te: { label: 'స్పా & వెల్‌నెస్', subtitle: 'ఆయుర్వేద & హోటల్ స్పా థెరపిస్ట్' },
    ta: { label: 'ஸ்பா & வெல்னஸ்', subtitle: 'ஆயுர்வேத & ஹோட்டல் ஸ்பா சேவை' },
    kn: { label: 'ಸ್ಪಾ & ವೆಲ್‌ನೆಸ್', subtitle: 'ಆಯುರ್ವೇದ & ಹೋಟೆಲ್ ಸ್ಪಾ ಥೆರಪಿ' },
    mr: { label: 'स्पा व वेलनेस', subtitle: 'आयुर्वेद आणि हॉटेल स्पा थेरपी' },
    bn: { label: 'স্পা ও ওয়েলনেস', subtitle: 'আয়ুর্বেদ ও হোটেল স্পা থেরাপিস্ট' },
    gu: { label: 'સ્પા અને વેલનેસ', subtitle: 'આયુર્વેદ અને હોટેલ સ્પા થેરાપી' },
  },
  'Maid & Home Help': {
    en: { label: 'Maid & Home Help', subtitle: 'Full-Time, Part-Time & Safe Homes' },
    hi: { label: 'मेड व घरेलू सहायिका', subtitle: 'फुल-टाइम, पार्ट-टाइम व सुरक्षित घर' },
    te: { label: 'మెయిడ్ & ఇంటి పని', subtitle: 'ఫుల్-టైమ్, పార్ట్-టైమ్ & సేఫ్ ఇళ్ళు' },
    ta: { label: 'வீட்டு உதவியாளர்', subtitle: 'முழுநேர & பகுதிநேர பாதுகாப்பான வீடுகள்' },
    kn: { label: 'ಮನೆ ಕೆಲಸ & ಸಹಾಯಕಿ', subtitle: 'ಪೂರ್ಣಾವಧಿ, ಅರೆಕಾಲಿಕ & ಸುರಕ್ಷಿತ ಮನೆ' },
    mr: { label: 'घरकाम व मदतनीस', subtitle: 'पूर्णवेळ, अर्धवेळ व सुरक्षित कुटुंबे' },
    bn: { label: 'গৃহকর্মী ও হোম হেল্প', subtitle: 'ফুল-টাইম ও পার্ট-টাইম নিরাপদ বাড়ি' },
    gu: { label: 'ઘરકામ અને મેઇડ', subtitle: 'ફુલ-ટાઇમ અને પાર્ટ-ટાઇમ સુરક્ષિત ઘર' },
  },
  'Salon & Barber': {
    en: { label: 'Salon & Barber', subtitle: 'Unisex Hair Stylist & Grooming' },
    hi: { label: 'सैलून व बार्बर', subtitle: 'हेयर स्टाइलिस्ट व ग्रूमिंग · टिप्स' },
    te: { label: 'సెలూన్ & బార్బర్', subtitle: 'హెయిర్ స్టైలిస్ట్ & గ్రూమింగ్ · టిప్స్' },
    ta: { label: 'சலூன் & பார்பர்', subtitle: 'ஹேர் ஸ்டைலிஸ்ட் & குரூமிங்' },
    kn: { label: 'ಸಲೂನ್ & ಬಾರ್ಬರ್', subtitle: 'ಹೇರ್ ಸ್ಟೈಲಿಸ್ಟ್ & ಗ್ರೂಮಿಂಗ್' },
    mr: { label: 'सलून व बार्बर', subtitle: 'हेअर स्टायलिस्ट व ग्रूमिंग · टिप्स' },
    bn: { label: 'স্যালুন ও নাপিত', subtitle: 'হেয়ার স্টাইলিস্ট ও গ্রুমিং' },
    gu: { label: 'સલૂન અને બાર્બર', subtitle: 'હેર સ્ટાઇલિસ્ટ અને ગ્રૂમિંગ' },
  },
  'Pet Trainer & Groomer': {
    en: { label: 'Pet Trainer & Groomer', subtitle: 'Dog Grooming, Walking & Training' },
    hi: { label: 'पेट ट्रेनर व ग्रूमर', subtitle: 'डॉग ग्रूमिंग, वॉकिंग व ट्रेनिंग' },
    te: { label: 'పెట్ ట్రైనర్ & గ్రూమర్', subtitle: 'డాగ్ గ్రూమింగ్, వాకింగ్ & ట్రైనింగ్' },
    ta: { label: 'பெட் டிரெய்னர் & குரூமர்', subtitle: 'நாய் பயிற்சி & பராமரிப்பு சேவை' },
    kn: { label: 'ಪೆಟ್ ಟ್ರೈನರ್ & ಗ್ರೂಮರ್', subtitle: 'ನಾಯಿ ತರಬೇತಿ ಮತ್ತು ಆರೈಕೆ' },
    mr: { label: 'पेट ट्रेनर व ग्रूमर', subtitle: 'डॉग ग्रूमिंग, वॉकिंग व ट्रेनिंग' },
    bn: { label: 'পেট ট্রেইনার ও গ্রুমার', subtitle: 'পোষা প্রাণীর যত্ন ও প্রশিক্ষণ' },
    gu: { label: 'પેટ ટ્રેનર અને ગ્રૂમર', subtitle: 'ડોગ ગ્રૂમિંગ, વોકિંગ અને ટ્રેનિંગ' },
  },
  'Nanny & Babysitter': {
    en: { label: 'Nanny & Babysitter', subtitle: 'Child & Elder Care Companion' },
    hi: { label: 'नैनी व बेबीसिटर', subtitle: 'बच्चों व बुजुर्गों की देखभाल' },
    te: { label: 'నానీ & బేబీసిటర్', subtitle: 'పిల్లలు & పెద్దల సంరక్షణ' },
    ta: { label: 'குழந்தை & முதியோர் பராமரிப்பு', subtitle: 'பாதுகாப்பான குடும்ப பணி' },
    kn: { label: 'ನ್ಯಾನಿ & ಬೇಬಿಸಿಟರ್', subtitle: 'ಮಕ್ಕಳು & ಹಿರಿಯರ ಆರೈಕೆ' },
    mr: { label: 'नॅनी व बेबीसिटर', subtitle: 'लहान मुले व ज्येष्ठांची काळजी' },
    bn: { label: 'ন্যানি ও বেবিসিটার', subtitle: 'শিশু ও প্রবীণদের যত্ন' },
    gu: { label: 'નેની અને બેબીસિટર', subtitle: 'બાળકો અને વડીલોની સંભાળ' },
  },
  'Tailor & Boutique': {
    en: { label: 'Tailor & Boutique', subtitle: 'Stitching, Cutting & Garment Craft' },
    hi: { label: 'टेलर व बुटीक', subtitle: 'सिलाई, कटिंग व गारमेंट कार्य' },
    te: { label: 'టైలర్ & బుటీక్', subtitle: 'కుట్టుపని & డిజైనర్ స్టూడియో' },
    ta: { label: 'தையல்காரர் & பொட்டிக்', subtitle: 'ஆடை தையல் & வடிவமைப்பு' },
    kn: { label: 'ಟೈಲರ್ & ಬುಟಿಕ್', subtitle: 'ಹೊಲಿಗೆ & ಗಾರ್ಮೆಂಟ್ ಕೆಲಸ' },
    mr: { label: 'टेलर व बुटीक', subtitle: 'शिलाईकाम व डिझायनर स्टुडिओ' },
    bn: { label: 'দর্জি ও বুটিক', subtitle: 'সেলাই ও গার্মেন্টস কাজ' },
    gu: { label: 'દરજી અને બુટિક', subtitle: 'સિલાઈ અને ગારમેન્ટ કામ' },
  },
  'AC & Plumber Technician': {
    en: { label: 'AC & Plumber Tech', subtitle: 'Split AC, Piping & Repair · UPI' },
    hi: { label: 'एसी व प्लंबर टेक्नीशियन', subtitle: 'एसी रिपेयर व प्लंबिंग · दैनिक UPI' },
    te: { label: 'AC & ప్లంబర్ టెక్నీషియన్', subtitle: 'AC రిపేర్ & ప్లంబింగ్ · డైలీ UPI' },
    ta: { label: 'AC & பிளம்பர் டெக்னீஷியன்', subtitle: 'AC பழுது & குழாய் பணி' },
    kn: { label: 'AC & ಪ್ಲಂಬರ್ ಟೆಕ್ನಿಷಿಯನ್', subtitle: 'AC ದುರಸ್ತಿ & ಪ್ಲಂಬಿಂಗ್' },
    mr: { label: 'AC व प्लंबर टेक्निशियन', subtitle: 'AC दुरुस्ती व प्लंबिंग · UPI' },
    bn: { label: 'AC ও প্লাম্বার টেকনিশিয়ান', subtitle: 'AC মেরামত ও প্লাম্বিং' },
    gu: { label: 'AC અને પ્લમ્બર ટેકનિશિયન', subtitle: 'AC રિપેર અને પ્લમ્બિંગ' },
  },
  'Fitness & Yoga Trainer': {
    en: { label: 'Fitness & Yoga', subtitle: 'Gym Trainer & Yoga Instructor' },
    hi: { label: 'फिटनेस व योगा ट्रेनर', subtitle: 'जिम व योगा प्रशिक्षक' },
    te: { label: 'ఫిట్‌నెస్ & యోగా ట్రైనర్', subtitle: 'జిమ్ & యోగా శిక్షకుడు' },
    ta: { label: 'பிட்னஸ் & யோகா பயிற்சியாளர்', subtitle: 'ஜிம் & யோகா வகுப்புகள்' },
    kn: { label: 'ಫಿಟ್‌ನೆಸ್ & ಯೋಗ ಟ್ರೈನರ್', subtitle: 'ಜಿಮ್ & ಯೋಗ ತರಬೇತುದಾರರು' },
    mr: { label: 'फिटनेस व योगा ट्रेनर', subtitle: 'जिम व योगा प्रशिक्षक' },
    bn: { label: 'ফিটনেস ও যোগব্যায়াম', subtitle: 'জিম ও যোগা প্রশিক্ষক' },
    gu: { label: 'ફિટનેસ અને યોગા ટ્રેનર', subtitle: 'જિમ અને યોગા પ્રશિક્ષક' },
  },
  'Private Investigator / Spy': {
    en: { label: 'Spy & Investigator', subtitle: 'Detective, Mystery Audit & BGV' },
    hi: { label: 'जासूस व इन्वेस्टिगेटर', subtitle: 'डिटेक्टिव, मिस्ट्री ऑडिट व जांच' },
    te: { label: 'స్పై & ఇన్వెస్టిగేటర్', subtitle: 'డిటెక్టివ్, మిస్టరీ ఆడిట్ & తనిఖీ' },
    ta: { label: 'துப்பறிவாளர் & ஆடிட்', subtitle: 'டிடெக்டிவ், மிஸ்டரி ஆடிட் & சரிபார்ப்பு' },
    kn: { label: 'ತನಿಖಾಧಿಕಾರಿ & ಸ್ಪೈ', subtitle: 'ಡಿಟೆಕ್ಟಿವ್, ಮಿಸ್ಟರಿ ಆಡಿಟ್ & ಪರಿಶೀಲನೆ' },
    mr: { label: 'गुप्तहेर व तपासणीस', subtitle: 'डिटेक्टिव्ह, मिस्ट्री ऑडिट व तपासणी' },
    bn: { label: 'গোয়েন্দা ও অডিটর', subtitle: 'ডিটেক্টিভ, মিস্ট্রি অডিট ও যাচাই' },
    gu: { label: 'જાસૂસ અને ઇન્વેસ્ટિગેટર', subtitle: 'ડિટેક્ટિવ, મિસ્ટરી ઓડિટ અને તપાસ' },
  },
  'Security Guard': {
    en: { label: 'Security & Facility', subtitle: '8-Hr Verified Tech Park & Society Shifts' },
    hi: { label: 'सिक्योरिटी गार्ड', subtitle: '8 घंटे की शिफ्ट · सुरक्षित परिसर' },
    te: { label: 'సెక్యూరిటీ గార్డ్', subtitle: '8 గంటల షిఫ్ట్ · టెక్ పార్క్ & సొసైటీ' },
    ta: { label: 'பாதுகாப்பு காவலர்', subtitle: '8 மணிநேர ஷிப்ட் · பாதுகாப்பான பணி' },
    kn: { label: 'ಸೆಕ್ಯುರಿಟಿ ಗಾರ್ಡ್', subtitle: '8 ಗಂಟೆ ಶಿಫ್ಟ್ · ಟೆಕ್ ಪಾರ್ಕ್ & ಸೊಸೈಟಿ' },
    mr: { label: 'सुरक्षा रक्षक', subtitle: '8 तास शिफ्ट · सुरक्षित सोसायटी व पार्क' },
    bn: { label: 'সিকিউরিটি গার্ড', subtitle: '৮ ঘণ্টার শিফট · নিরাপদ কর্মস্থল' },
    gu: { label: 'સિક્યુરિટી ગાર્ડ', subtitle: '8 કલાકની શિફ્ટ · સુરक्षित કેમ્પસ' },
  },
  Electrician: {
    en: { label: 'Electrician & Solar', subtitle: 'Wiring, Solar & Panel Maintenance' },
    hi: { label: 'इलेक्ट्रीशियन व सोलर', subtitle: 'वायरिंग, सोलर व इलेक्ट्रिकल कार्य' },
    te: { label: 'ఎలక్ట్రీషియన్ & సోలార్', subtitle: 'వైరింగ్, సోలార్ & రిపేర్ పనులు' },
    ta: { label: 'எலக்ட்ரீஷியன் & சோலார்', subtitle: 'வயரிங், சோலார் & பழுதுபார்த்தல்' },
    kn: { label: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ & ಸೋಲಾರ್', subtitle: 'ವೈರಿಂಗ್, ಸೋಲಾರ್ & ದುರಸ್ತಿ' },
    mr: { label: 'इलेक्ट्रिशियन व सोलर', subtitle: 'वायरिंग, सोलर व दुरुस्ती काम' },
    bn: { label: 'ইলেকট্রিশিয়ান ও সোলার', subtitle: 'ওয়্যারিং, সোলার ও মেরামত' },
    gu: { label: 'ઇલેક્ટ્રિશિયન અને સોલાર', subtitle: 'વાયરિંગ, સોલાર અને રિપેરિંગ' },
  },
  Plumber: {
    en: { label: 'Plumber & Fitting', subtitle: 'Piping, Sanitary & Home Repair' },
    hi: { label: 'प्लंबर व फिटिंग', subtitle: 'पाइपलाइन और घरेलू प्लंबिंग' },
    te: { label: 'ప్లంబర్ & ఫిట్టింగ్', subtitle: 'పైప్‌లైన్ & ఇంటి రిపేర్లు' },
    ta: { label: 'பிளம்பர் & பிட்டிங்', subtitle: 'குழாய் & வீட்டுப் பழுதுபார்த்தல்' },
    kn: { label: 'ಪ್ಲಂಬರ್ & ಫಿಟ್ಟಿಂಗ್', subtitle: 'ಪೈಪ್‌ಲೈನ್ ಮತ್ತು ಮನೆ ದುರಸ್ತಿ' },
    mr: { label: 'प्लंबर व फिटिंग', subtitle: 'पाईपलाईन व घरगुती दुरुस्ती' },
    bn: { label: 'প্লাম্বার ও ফিটিং', subtitle: 'পাইপলাইন ও ঘরোয়া মেরামত' },
    gu: { label: 'પ્લમ્બર અને ફિટિંગ', subtitle: 'પાઇપલાઇન અને ઘર રિપેરિંગ' },
  },
  'AC / Appliance Technician': {
    en: { label: 'AC & Appliance Tech', subtitle: 'Split AC, Fridge & Service Visits' },
    hi: { label: 'एसी व अप्लायंस टेक', subtitle: 'एसी, फ्रिज और सर्विस विज़िट' },
    te: { label: 'AC & అప్లయన్స్ టెక్', subtitle: 'స్ప్లిట్ AC, ఫ్రిడ్జ్ & సర్వీస్' },
    ta: { label: 'AC & சாதன டெக்னீஷியன்', subtitle: 'AC, பிரிட்ஜ் & சர்வீஸ் பணிகள்' },
    kn: { label: 'AC & ಅಪ್ಲೈಯನ್ಸ್ ಟೆಕ್', subtitle: 'AC, ಫ್ರಿಡ್ಜ್ & ಸರ್ವಿಸ್ ವಿಸಿಟ್' },
    mr: { label: 'AC व उपकरन तंत्रज्ञ', subtitle: 'एसी, फ्रिज आणि सर्व्हिसिंग' },
    bn: { label: 'AC ও অ্যাপ্লায়েন্স টেক', subtitle: 'এসি, ফ্রিজ ও সার্ভিস ভিজিট' },
    gu: { label: 'AC અને એપ્લાયન્સ ટેક', subtitle: 'AC, ફ્રીજ અને સર્વિસ વિઝિટ' },
  },
  'Work From Home': {
    en: { label: 'Work From Home', subtitle: 'Remote Calling, Chat & Data Tasks' },
    hi: { label: 'वर्क फ्रॉम होम', subtitle: 'घर बैठे कॉलिंग, चैट व डेटा काम' },
    te: { label: 'వర్క్ ఫ్రమ్ హోమ్', subtitle: 'ఇంటి నుండి కాలింగ్, చాట్ & డేటా పని' },
    ta: { label: 'வீட்டிலிருந்து வேலை', subtitle: 'ரிமோட் காலிங், சாட் & டேட்டா பணி' },
    kn: { label: 'ಮನೆಯಿಂದಲೇ ಕೆಲಸ', subtitle: 'ರಿಮೋಟ್ ಕಾಲಿಂಗ್, ಚಾಟ್ & ಡೇಟಾ' },
    mr: { label: 'वर्क फ्रॉम होम', subtitle: 'घरबसल्या कॉलिंग, चॅट व डेटा काम' },
    bn: { label: 'ওয়ার্ক ফ্রম হোম', subtitle: 'বাড়ি থেকে কলিং, চ্যাট ও ডেটা কাজ' },
    gu: { label: 'વર્ક ફ્રોમ હોમ', subtitle: 'ઘરે બેઠા કોલિંગ, ચેટ અને ડેટા કામ' },
  },
  'Telecaller / BPO': {
    en: { label: 'Telecaller & BPO', subtitle: 'Voice Support & Customer Desk' },
    hi: { label: 'टेलीकॉलर व बीपीओ', subtitle: 'कस्टमर सपोर्ट व कॉलिंग जॉब' },
    te: { label: 'టెలికాలర్ & BPO', subtitle: 'కస్టమర్ సపోర్ట్ & వాయిస్ కాల్స్' },
    ta: { label: 'டெலிகாலர் & BPO', subtitle: 'வாடிக்கையாளர் சேவை & அழைப்பு' },
    kn: { label: 'ಟೆಲಿಕಾಲರ್ & BPO', subtitle: 'ಗ್ರಾಹಕ ಸೇವೆ & ಕರೆ ಕೇಂದ್ರ' },
    mr: { label: 'टेलिकॉलर व बीपीओ', subtitle: 'ग्राहक सेवा व कॉलिंग काम' },
    bn: { label: 'টেলিকলার ও বিপিও', subtitle: 'কাস্টমার সাপোর্ট ও কলিং জব' },
    gu: { label: 'ટેલિકોલર અને BPO', subtitle: 'ગ્રાહક સેવા અને કોલિંગ જોબ' },
  },
  'Back Office': {
    en: { label: 'Back Office & Admin', subtitle: 'Front Desk, Excel & Coordination' },
    hi: { label: 'बैक ऑफिस व एडमिन', subtitle: 'ऑफिस सपोर्ट व डेटा एंट्री' },
    te: { label: 'బ్యాక్ ఆఫీస్ & అడ్మిన్', subtitle: 'ఆఫీస్ సపోర్ట్ & డేటా ఎంట్రీ' },
    ta: { label: 'பேக் ஆபீஸ் & அட்மின்', subtitle: 'அலுவலக நிர்வாகம் & டேட்டா' },
    kn: { label: 'ಬ್ಯಾಕ್ ಆಫೀಸ್ & ಅಡ್ಮಿನ್', subtitle: 'ಕಚೇರಿ ನಿರ್ವಹಣೆ & ಡೇಟಾ ಎಂಟ್ರಿ' },
    mr: { label: 'बॅक ऑफिस व ॲडमिन', subtitle: 'ऑफिस सहाय्य व डेटा एन्ट्री' },
    bn: { label: 'ব্যাক অফিস ও অ্যাডমিন', subtitle: 'অফিস সাপোর্ট ও ডেটা এন্ট্রি' },
    gu: { label: 'બેક ઓફિસ અને એડમિન', subtitle: 'ઓફિસ સપોર્ટ અને ડેટા એન્ટ્રી' },
  },
  'Healthcare & Nurse': {
    en: { label: 'Clinic & Pharmacy', subtitle: 'Nurses, Lab & Patient Care' },
    hi: { label: 'हेल्थकेयर व नर्स', subtitle: 'क्लिनिक, फार्मेसी व केयर स्टाफ' },
    te: { label: 'హెల్త్‌కేర్ & నర్స్', subtitle: 'క్లినిక్, ఫార్మసీ & రోగుల సంరక్షణ' },
    ta: { label: 'மருத்துவம் & செவிலியர்', subtitle: 'கிளினிக், பார்மசி & பராமரிப்பு' },
    kn: { label: 'ಹೆಲ್ತ್‌ಕೇರ್ & ನರ್ಸ್', subtitle: 'ಕ್ಲಿನಿಕ್, ಫಾರ್ಮಸಿ & ಆರೈಕೆ' },
    mr: { label: 'आरोग्य सेवा व नर्स', subtitle: 'क्लिनिक, फार्मसी व रुग्णसेवा' },
    bn: { label: 'স্বাস্থ্যসেবা ও নার্স', subtitle: 'ক্লিনিক, ফার্মেসি ও রোগী সেবা' },
    gu: { label: 'હેલ્થકેર અને નર્સ', subtitle: 'ક્લિનિક, ફાર્મસી અને સંભાળ' },
  },
  'Cook & Home Care': {
    en: { label: 'Cook, Chef & Care', subtitle: 'Home Kitchens, Hotels & Catering' },
    hi: { label: 'कुक, शेफ व होम केयर', subtitle: 'होटल, किचन व कैटरिंग टीम' },
    te: { label: 'కుక్, చెఫ్ & హోమ్ కేర్', subtitle: 'వంట, హోటల్ & క్యాటరింగ్ సేవలు' },
    ta: { label: 'சமையல்காரர் & பராமரிப்பு', subtitle: 'ஹோட்டல், சமையல் & கேட்டரிங்' },
    kn: { label: 'ಕುಕ್, ಶೆಫ್ & ಹೋಮ್ ಕೇರ್', subtitle: 'ಅಡುಗೆ, ಹೋಟೆಲ್ & ಕ್ಯಾಟರಿಂಗ್' },
    mr: { label: 'स्वयंपाकी व केटरिंग', subtitle: 'हॉटेल, किचन व घरगुती स्वयंपाक' },
    bn: { label: 'রাঁধুনি ও হোম কেয়ার', subtitle: 'হোটেল, রান্নাঘর ও ক্যাটারিং' },
    gu: { label: 'રસોઇયા અને હોમ કેર', subtitle: 'હોટેલ, રસોડું અને કેટરિંગ' },
  },
  Housekeeping: {
    en: { label: 'Housekeeping & Clean', subtitle: 'Hotels, Residences & Offices' },
    hi: { label: 'हाउसकीपिंग व सफाई', subtitle: 'होटल, ऑफिस व घर की देखभाल' },
    te: { label: 'హౌస్‌కీపింగ్ & క్లీనింగ్', subtitle: 'హోటళ్ళు, ఆఫీసులు & ఇళ్ళు' },
    ta: { label: 'ஹவுஸ்கீப்பிங் & சுத்தம்', subtitle: 'ஹோட்டல், அலுவலகம் & வீடுகள்' },
    kn: { label: 'ಹೌಸ್‌ಕೀಪಿಂಗ್ & ಸ್ವಚ್ಛತೆ', subtitle: 'ಹೋಟೆಲ್, ಕಚೇರಿ & ಮನೆಗಳು' },
    mr: { label: 'हाऊसकीपिंग व स्वच्छता', subtitle: 'हॉटेल, ऑफिस व घर देखभाल' },
    bn: { label: 'হাউসকিপিং ও পরিচ্ছন্নতা', subtitle: 'হোটেল, অফিস ও আবাসন' },
    gu: { label: 'હાઉસકીપિંગ અને સફાઈ', subtitle: 'હોટેલ, ઓફિસ અને ઘર સંભાળ' },
  },
  Tailor: {
    en: { label: 'Tailor & Boutique', subtitle: 'Garment Stitching & Craft Studios' },
    hi: { label: 'टेलर व बुटीक', subtitle: 'कपड़े की सिलाई व बुटीक काम' },
    te: { label: 'టైలర్ & బొటిక్', subtitle: 'వస్త్రాల కుట్టుపని & బొటిక్' },
    ta: { label: 'தையற்காரர் & பூட்டிக்', subtitle: 'ஆடை தையல் & வடிவமைப்பு' },
    kn: { label: 'ಟೈಲರ್ & ಬೊಟಿಕ್', subtitle: 'ಬಟ್ಟೆ ಹೊಲಿಗೆ & ಬೊಟಿಕ್ ಕೆಲಸ' },
    mr: { label: 'शिंपी व बुटीक', subtitle: 'कपडे शिलाई व बुटीक कारागीर' },
    bn: { label: 'দর্জি ও বুটিক', subtitle: 'পোশাক সেলাই ও বুটিক কাজ' },
    gu: { label: 'દરજી અને બુટિક', subtitle: 'કપડાંની સિલાઈ અને બુટિક કામ' },
  },
  Helper: {
    en: { label: 'Helper & Site Staff', subtitle: 'Construction, Loading & Daily Shifts' },
    hi: { label: 'हेल्पर व साइट स्टाफ', subtitle: 'कंस्ट्रक्शन व दैनिक शिफ्ट काम' },
    te: { label: 'హెల్పర్ & సైట్ స్టాఫ్', subtitle: 'నిర్మాణం, లోడింగ్ & డైలీ షిఫ్ట్' },
    ta: { label: 'உதவியாளர் & தளப் பணி', subtitle: 'கட்டுமானம், லோடிங் & தினக்கூலி' },
    kn: { label: 'ಹೆಲ್ಪರ್ & ಸೈಟ್ ಸ್ಟಾಫ್', subtitle: 'ನಿರ್ಮಾಣ, ಲೋಡಿಂಗ್ & ದಿನಗೂಲಿ' },
    mr: { label: 'हेल्पर व साईट कामगार', subtitle: 'बांधकाम, लोडिंग व दैनिक शिफ्ट' },
    bn: { label: 'হেল্পার ও সাইট কর্মী', subtitle: 'নির্মাণ, লোডিং ও দৈনিক কাজ' },
    gu: { label: 'હેલ્પર અને સાઇટ સ્ટાફ', subtitle: 'બાંધકામ, લોડિંગ અને દૈનિક કામ' },
  },
  'Home Injection & Nursing': {
    en: { label: 'Home Nurse & Injection', subtitle: 'INC Registered · S-01 / S-03 / S-04' },
    hi: { label: 'होम नर्स व इंजेक्शन', subtitle: 'INC पंजीकृत · घर पर नर्सिंग केयर' },
    te: { label: 'హోమ్ నర్స్ & ఇంజెక్షన్', subtitle: 'INC రిజిస్టర్డ్ · ఇంటి వద్ద నర్సింగ్' },
    ta: { label: 'வீட்டு செவிலியர் & ஊசி', subtitle: 'INC பதிவு · வீட்டு மருத்துவ சேவை' },
    kn: { label: 'ಹೋಮ್ ನರ್ಸ್ & ಇಂಜೆಕ್ಷನ್', subtitle: 'INC ನೋಂದಾಯಿತ · ಮನೆ ನರ್ಸಿಂಗ್' },
    mr: { label: 'होम नर्स व इंजेक्शन', subtitle: 'INC नोंदणीकृत · घरगुती नर्सिंग' },
    bn: { label: 'হোম নার্স ও ইনজেকশন', subtitle: 'INC নিবন্ধিত · বাড়িতে নার্সিং' },
    gu: { label: 'હોમ નર્સ અને ઇન્જેક્શન', subtitle: 'INC નોંધાયેલ · ઘરે નર્સિંગ સેવા' },
  },
  'GDA Attendant & Elder Care': {
    en: { label: 'GDA & Elder Care', subtitle: '12-Hr / 24-Hr Bedside Support · S-02' },
    hi: { label: 'GDA अटेंडेंट व बुजुर्ग देखभाल', subtitle: '12/24 घंटे पेशेंट व बुजुर्ग केयर' },
    te: { label: 'GDA అటెండెంట్ & పెద్దల సంరక్షణ', subtitle: '12/24 గంటల బెడ్‌సైడ్ కేర్' },
    ta: { label: 'GDA உதவியாளர் & முதியோர் பராமரிப்பு', subtitle: '12/24 மணி நேர பராமரிப்பு' },
    kn: { label: 'GDA ಅಟೆಂಡೆಂಟ್ & ಹಿರಿಯರ ಆರೈಕೆ', subtitle: '12/24 ಗಂಟೆಗಳ ಆರೈಕೆ' },
    mr: { label: 'GDA अटेंडंट व ज्येष्ठ काळजी', subtitle: '12/24 तास रुग्ण सेवा' },
    bn: { label: 'GDA অ্যাটেনডেন্ট ও প্রবীণ যত্ন', subtitle: '১২/২৪ ঘণ্টা রোগীর পরিচর্যা' },
    gu: { label: 'GDA અટેન્ડન્ટ અને વડીલ સંભાળ', subtitle: '12/24 કલાક બેડસાઇડ કેર' },
  },
  'Medical Equipment & Physio': {
    en: { label: 'Home Physio & O2 / BiPAP', subtitle: 'Post-Op Rehab & Device Setup · S-05' },
    hi: { label: 'होम फिजियो व O2 / BiPAP', subtitle: 'फिजियोथेरेपी व मेडिकल मशीन सेटअप' },
    te: { label: 'హోమ్ ఫిజియో & O2 / BiPAP', subtitle: 'ఫిజియోథెరపీ & మెడికల్ పరికరాలు' },
    ta: { label: 'வீட்டு பிசியோ & O2 / BiPAP', subtitle: 'பிசியோதெரபி & மருத்துவ கருவி' },
    kn: { label: 'ಹೋಮ್ ಫಿಸಿಯೋ & O2 / BiPAP', subtitle: 'ಫಿಸಿಯೋಥೆರಪಿ & ವೈದ್ಯಕೀಯ ಸಾಧನ' },
    mr: { label: 'होम फिजिओ व O2 / BiPAP', subtitle: 'फिजिओथेरपी व मेडिकल उपकरणे' },
    bn: { label: 'হোম ফিজিও ও O2 / BiPAP', subtitle: 'ফিজিওথেরাপি ও মেডিকেল যন্ত্র' },
    gu: { label: 'હોમ ફિઝિયો અને O2 / BiPAP', subtitle: 'ફિઝિયોથેરાપી અને મેડિકલ સાધન' },
  },
  'Bike-Taxi & Mobility': {
    en: { label: 'Bike-Taxi & EV Auto', subtitle: 'Per-Ride Mobility & Acting Driver · S-10/11' },
    hi: { label: 'बाइक-टैक्सी व ईवी ऑटो', subtitle: 'राइड मोबिलिटी व ऑन-डिमांड ड्राइवर' },
    te: { label: 'బైక్-టాక్సీ & EV ఆటో', subtitle: 'రైడ్ మొబిలిటీ & యాక్టింగ్ డ్రైవర్' },
    ta: { label: 'பைக்-டாக்ஸி & EV ஆட்டோ', subtitle: 'சவாரி & ஆன்-டிமாண்ட் டிரைவர்' },
    kn: { label: 'ಬೈಕ್-ಟ್ಯಾಕ್ಸಿ & EV ಆಟೋ', subtitle: 'ರೈಡ್ ಮೊಬಿಲಿಟಿ & ಆ್ಯಕ್ಟಿಂಗ್ ಡ್ರೈವರ್' },
    mr: { label: 'बाईक-टॅक्सी व ईव्ही ऑटो', subtitle: 'राईड मोबिलिटी व ड्रायव्हर' },
    bn: { label: 'বাইক-ট্যাক্সি ও ইভি অটো', subtitle: 'রাইড ও অন-ডিমান্ড ড্রাইভার' },
    gu: { label: 'બાઇક-ટેક્સી અને EV ઓટો', subtitle: 'રાઇડ મોબિલિટી અને ડ્રાઇવર' },
  },
  'Event Staff & Ushers': {
    en: { label: 'Event Ushers & BTL Staff', subtitle: 'Expo, Wedding & Brand Activation · S-13' },
    hi: { label: 'इवेंट अशर व BTL स्टाफ', subtitle: 'एक्सपो, शादी व ब्रांड प्रमोशन शिफ्ट' },
    te: { label: 'ఈవెంట్ అషర్స్ & BTL స్టాఫ్', subtitle: 'ఎక్స్‌పో, పెళ్లి & బ్రాండ్ ప్రమోషన్' },
    ta: { label: 'நிகழ்வு உதவியாளர் & BTL', subtitle: 'கண்காட்சி, திருமணம் & விளம்பரம்' },
    kn: { label: 'ಈವೆಂಟ್ ಅಶರ್ಸ್ & BTL ಸಿಬ್ಬಂದಿ', subtitle: 'ಎಕ್ಸ್‌ಪೋ, ಮದುವೆ & ಪ್ರಚಾರ' },
    mr: { label: 'इव्हेंट अशर व BTL स्टाफ', subtitle: 'एक्स्पो, लग्न व ब्रँड प्रमोशन' },
    bn: { label: 'ইভেন্ট আশার ও BTL স্টাফ', subtitle: 'এক্সপো, বিয়ে ও ব্র্যান্ড প্রমোশন' },
    gu: { label: 'ઇવેન્ટ અશર અને BTL સ્ટાફ', subtitle: 'એક્સ્પો, લગ્ન અને બ્રાન્ડ પ્રમોશન' },
  },
  'Agriculture & Rural Crew': {
    en: { label: 'Agriculture & Rural Crew', subtitle: 'Paddy Planting, Harvest & Mandi · S-16' },
    hi: { label: 'कृषि व ग्रामीण कार्य दल', subtitle: 'धान रोपाई, कटाई व मंडी ग्रेडिंग' },
    te: { label: 'వ్యవసాయం & గ్రామీణ బృందం', subtitle: 'వరి నాట్లు, కోత & మండి పని' },
    ta: { label: 'விவசாயம் & கிராமப்புற குழு', subtitle: 'நெல் நடவு, அறுவடை & மண்டி' },
    kn: { label: 'ಕೃಷಿ & ಗ್ರಾಮೀಣ ತಂಡ', subtitle: 'ಭತ್ತ ನಾಟಿ, ಕೊಯ್ಲು & ಮಂಡಿ' },
    mr: { label: 'कृषी व ग्रामीण कामगार गट', subtitle: 'भात लावणी, कापणी व मंडी काम' },
    bn: { label: 'কৃষি ও গ্রামীণ কর্মী দল', subtitle: 'ধান রোপণ, ফসল কাটা ও মান্ডি' },
    gu: { label: 'ખેતી અને ગ્રામીણ ટીમ', subtitle: 'ડાંગર રોપણી, લણણી અને મંડી' },
  },
  'Silent Delivery (PwD)': {
    en: { label: 'Silent Delivery (PwD)', subtitle: 'Speech & Hearing Impaired Friendly Hub' },
    hi: { label: 'साइलेंट डिलीवरी (दिव्यांग)', subtitle: 'विजुअल ऐप व साइन-लैंग्वेज सपोर्ट हब' },
    te: { label: 'సైలెంట్ డెలివరీ (PwD)', subtitle: 'విజువల్ యాప్ & సైన్ లాంగ్వేజ్ హబ్' },
    ta: { label: 'சைலண்ட் டெலிவரி (PwD)', subtitle: 'காட்சி செயலி & சைகை மொழி மையம்' },
    kn: { label: 'ಸೈಲೆಂಟ್ ಡೆಲಿವರಿ (PwD)', subtitle: 'ವಿಷುವಲ್ ಆ್ಯಪ್ & ಸೈನ್ ಲಾಂಗ್ವೇಜ್ ಹಬ್' },
    mr: { label: 'सायलेंट डिलिव्हरी (दिव्यांग)', subtitle: 'व्हिज्युअल अ‍ॅप व साईन लँग्वेज हब' },
    bn: { label: 'সাইলেন্ট ডেলিভারি (PwD)', subtitle: 'ভিজ্যুয়াল অ্যাপ ও সাইন ল্যাঙ্গুয়েজ হাব' },
    gu: { label: 'સાઇલન્ટ ડિલિવરી (PwD)', subtitle: 'વિઝ્યુઅલ એપ અને સાઇન લેંગ્વેજ હબ' },
  },
};

export function getLocalizedCategory(
  category: string,
  lang: IndianLang
): LocalizedCategoryMeta {
  const entry = CATEGORY_TRANSLATIONS[category];
  if (entry) {
    return entry[lang] ?? entry.en ?? { label: category, subtitle: 'Verified Local Roles' };
  }
  return { label: category, subtitle: 'Verified Local Roles' };
}

const SECTOR_TRANSLATIONS: Record<string, Partial<Record<IndianLang, string>>> = {
  home_healthcare: {
    en: 'Home Healthcare, Nursing & Elder Care (S-01–S-05)',
    hi: 'होम हेल्थकेयर, नर्सिंग व बुजुर्ग देखभाल (S-01–S-05)',
    te: 'హోమ్ హెల్త్‌కేర్, నర్సింగ్ & పెద్దల సంరక్షణ (S-01–S-05)',
    ta: 'வீட்டு மருத்துவம், செவிலியர் & முதியோர் பராமரிப்பு (S-01–S-05)',
    kn: 'ಹೋಮ್ ಹೆಲ್ತ್‌ಕೇರ್, ನರ್ಸಿಂಗ್ & ಹಿರಿಯರ ಆರೈಕೆ (S-01–S-05)',
    mr: 'होम हेल्थकेअर, नर्सिंग व ज्येष्ठ काळजी (S-01–S-05)',
    bn: 'হোম হেলথকেয়ার, নার্সিং ও প্রবীণ যত্ন (S-01–S-05)',
    gu: 'હોમ હેલ્થકેર, નર્સિંગ અને વડીલ સંભાળ (S-01–S-05)',
  },
  household_personal: {
    en: 'Household, Salon, Cook & Wellness (S-06–S-08)',
    hi: 'घरेलू काम, सैलून, कुक व वेलनेस (S-06–S-08)',
    te: 'గృహ సేవలు, సెలూన్, కుక్ & వెల్నెస్ (S-06–S-08)',
    ta: 'வீட்டு உதவி, சலூன், சமையல் & ஸ்பா (S-06–S-08)',
    kn: 'ಮನೆ ಕೆಲಸ, ಸಲೂನ್, ಅಡುಗೆ & ವೆಲ್ನೆಸ್ (S-06–S-08)',
    mr: 'घरकाम, सलून, स्वयंपाक व वेलनेस (S-06–S-08)',
    bn: 'গৃহস্থালি, স্যালুন, রাঁধুনি ও স্পা (S-06–S-08)',
    gu: 'ઘરકામ, સલૂન, રસોઈ અને વેલનેસ (S-06–S-08)',
  },
  mobility_delivery: {
    en: 'Delivery, Silent PwD, Bike-Taxi & Drivers (S-09–S-11)',
    hi: 'डिलीवरी, साइलेंट PwD, बाइक-टैक्सी व ड्राइवर (S-09–S-11)',
    te: 'డెలివరీ, సైలెంట్ PwD, బైక్-టాక్సీ & డ్రైవర్లు (S-09–S-11)',
    ta: 'டெலிவரி, சைலண்ட் PwD, பைக்-டாக்ஸி & டிரைவர் (S-09–S-11)',
    kn: 'ಡೆಲಿವರಿ, ಸೈಲೆಂಟ್ PwD, ಬೈಕ್-ಟ್ಯಾಕ್ಸಿ & ಡ್ರೈವರ್ (S-09–S-11)',
    mr: 'डिलिव्हरी, सायलेंट PwD, बाईक-टॅक्सी व ड्रायव्हर (S-09–S-11)',
    bn: 'ডেলিভারি, সাইলেন্ট PwD, বাইক-ট্যাক্সি ও ড্রাইভার (S-09–S-11)',
    gu: 'ડિલિવરી, સાઇલન્ટ PwD, બાઇક-ટેક્સી અને ડ્રાઇવર (S-09–S-11)',
  },
  events_retail_staffing: {
    en: 'Kirana, Events, Promoters & Warehouse (S-12–S-14)',
    hi: 'किराना, इवेंट्स, प्रमोटर व वेयरहाउस (S-12–S-14)',
    te: 'కిరాణా, ఈవెంట్స్, ప్రమోటర్లు & వేర్‌హౌస్ (S-12–S-14)',
    ta: 'மளிகை, நிகழ்வுகள், விளம்பரம் & வேர்ஹவுஸ் (S-12–S-14)',
    kn: 'ಕಿರಾಣಿ, ಈವೆಂಟ್ಸ್, ಪ್ರಮೋಟರ್ & ವೇರ್‌ಹೌಸ್ (S-12–S-14)',
    mr: 'किराणा, इव्हेंट्स, प्रमोटर व वेअरहाऊस (S-12–S-14)',
    bn: 'মুদি, ইভেন্ট, প্রমোটার ও ওয়্যারহাউস (S-12–S-14)',
    gu: 'કરિયાણા, ઇવેન્ટ્સ, પ્રમોટર અને વેરહાઉસ (S-12–S-14)',
  },
  trades_rural_chowk: {
    en: 'Trades, Site Labor & Rural Agriculture Crew (S-15–S-16)',
    hi: 'मिस्त्री, साइट लेबर व ग्रामीण कृषि दल (S-15–S-16)',
    te: 'టెక్నీషియన్స్, సైట్ లేబర్ & గ్రామీణ వ్యవసాయం (S-15–S-16)',
    ta: 'தொழில்நுட்பம், தளப் பணி & கிராம விவசாயம் (S-15–S-16)',
    kn: 'ತಂತ್ರಜ್ಞರು, ಸೈಟ್ ಲೇಬರ್ & ಗ್ರಾಮೀಣ ಕೃಷಿ (S-15–S-16)',
    mr: 'तंत्रज्ञ, साईट कामगार व ग्रामीण कृषी (S-15–S-16)',
    bn: 'টেকনিশিয়ান, সাইট লেবার ও গ্রামীণ কৃষি (S-15–S-16)',
    gu: 'ટેકનિશિયન, સાઇટ લેબર અને ગ્રામીણ ખેતી (S-15–S-16)',
  },
  security_office: {
    en: 'Security, Investigation, Telecaller & Office',
    hi: 'सिक्योरिटी, जासूस, टेलीकॉलर व ऑफिस',
    te: 'సెక్యూరిటీ, డిటెక్టివ్, టెలికాలర్ & ఆఫీస్',
    ta: 'பாதுகாப்பு, துப்பறிவாளர், டெலிகாலர் & அலுவலகம்',
    kn: 'ಸೆಕ್ಯುರಿಟಿ, ಡಿಟೆಕ್ಟಿವ್, ಟೆಲಿಕಾಲರ್ & ಕಚೇರಿ',
    mr: 'सुरक्षा, गुप्तहेर, टेलीकॉलर व ऑफिस',
    bn: 'সিকিউরিটি, গোয়েন্দা, টেলিকলার ও অফিস',
    gu: 'સિક્યુરિટી, ડિટેક્ટિવ, ટેલીકોલર અને ઓફિસ',
  },
  delivery_logistics: {
    en: 'Delivery, Driving & Warehouse',
    hi: 'डिलीवरी, ड्राइविंग व वेयरहाउस',
    te: 'డెలివరీ, డ్రైవింగ్ & వేర్‌హౌస్',
    ta: 'டெலிவரி, டிரைவிங் & வேர்ஹவுஸ்',
    kn: 'ಡೆಲಿವರಿ, ಡ್ರೈವಿಂಗ್ & ವೇರ್‌ಹೌಸ್',
    mr: 'डिलिव्हरी, ड्रायव्हिंग व वेअरहाऊस',
    bn: 'ডেলিভারি, ড্রাইভিং ও ওয়্যারহাউস',
    gu: 'ડિલિવરી, ડ્રાઇવિંગ અને વેરહાઉસ',
  },
  shops_retail: {
    en: 'Kirana, Small Shops & Retail',
    hi: 'किराना, छोटी दुकान व रिटेल',
    te: 'కిరాణా, చిన్న షాపులు & రిటైల్',
    ta: 'மளிகை, சிறு கடைகள் & ரீடெய்ல்',
    kn: 'ಕಿರಾಣಿ, ಸಣ್ಣ ಅಂಗಡಿ & ರಿಟೇಲ್',
    mr: 'किराणा, लहान दुकान व रिटेल',
    bn: 'মুদি, ছোট দোকান ও রিটেইল',
    gu: 'કરિયાણા, નાની દુકાન અને રિટેલ',
  },
};

export function getLocalizedSectorLabel(sectorId: string, fallback: string, lang: IndianLang): string {
  return SECTOR_TRANSLATIONS[sectorId]?.[lang] ?? SECTOR_TRANSLATIONS[sectorId]?.en ?? fallback;
}

export interface VisualUpdateGuideCard {
  id: string;
  imageUrl: string;
  badge: string;
  title: string;
  description: string;
  voiceText: string;
  actionType: 'ekyc' | 'advance' | 'training' | 'rewards' | 'shops';
}

const VISUAL_GUIDE_TRANSLATIONS: Record<
  IndianLang,
  { heading: string; subheading: string; listenLabel: string; cards: VisualUpdateGuideCard[] }
> = {
  en: {
    heading: 'Visual Platform Updates — Understand Everything with Pictures',
    subheading: 'Tap Listen on any card to hear how each feature works in your own language.',
    listenLabel: 'Listen',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: '4-Step Aadhaar + Bank & UPI',
        title: 'Aadhaar-Matched Bank & UPI eKYC',
        description:
          'Verify Aadhaar, PAN, RBI IFSC Bank Account, NPCI UPI & Face once so wages and petrol advances go straight to your own bank.',
        voiceText:
          'Verify your Aadhaar, PAN card, bank account with IFSC, UPI ID, and live selfie once so every salary and petrol advance is sent straight to your bank safely.',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'Petrol & Travel Advance',
        title: 'Request Instant Petrol / Travel Advance',
        description:
          'Need ₹100–₹500 for bike petrol, bus fare, or tools before work? Request an advance and receive direct UPI from your employer.',
        voiceText:
          'Need money for bike petrol, bus ticket, or work travel? Tap Request Advance to ask your employer for instant UPI money before starting work.',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'Remote Training Pack',
        title: 'Watch Work Videos, PDFs & Audio First',
        description:
          'Employers attach step-by-step training videos, PDF manuals, and audio instructions at hiring time so you understand the job clearly before starting.',
        voiceText:
          'Employers now share training videos, PDF guides, and voice instructions at hiring time so you can learn the work clearly before your first shift.',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'Ratings, Leaderboard & Rewards',
        title: 'Earn 5★ Ratings, Climb Rank & Claim UPI Bonus',
        description:
          'Rate each other after every job! Earn reward points for completed shifts & 5-star reviews and redeem them for ₹100–₹500 UPI cash & fuel vouchers.',
        voiceText:
          'After every job, both employee and employer rate each other. High ratings boost your leaderboard rank and unlock free UPI cash bonuses and petrol vouchers.',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'Kirana & Multi-Location Jobs',
        title: 'Zero-GST Small Shops & Opening-Wise Locations',
        description:
          'Kirana stores, paan shops, salons & multi-branch employers can enroll without GST and set individual locations for every single opening.',
        voiceText:
          'Small shops like Kirana stores, paan shops, and salons can register without GST and enter separate shop locations for each job opening.',
        actionType: 'shops',
      },
    ],
  },
  hi: {
    heading: 'तस्वीरों के साथ नए अपडेट — अपनी भाषा में सब कुछ समझें',
    subheading: 'किसी भी कार्ड पर "सुनें" दबाकर अपनी भाषा में पूरी जानकारी सुनें।',
    listenLabel: 'सुनें',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'आधार + बैंक और UPI eKYC',
        title: 'आधार से जुड़ा बैंक खाता व UPI सत्यापन',
        description:
          'आधार, पैन, बैंक खाता (IFSC), UPI ID और लाइव सेल्फी एक बार सत्यापित करें ताकि वेतन और पेट्रोल एडवांस सीधे आपके बैंक में आए।',
        voiceText:
          'अपना आधार, पैन कार्ड, बैंक खाता, यूपीआई आईडी और लाइव सेल्फी एक बार वेरीफाई करें ताकि हर वेतन और पेट्रोल एडवांस सीधे आपके खाते में आए।',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'पेट्रोल व यात्रा एडवांस',
        title: 'काम से पहले पेट्रोल और सफर का एडवांस पाएं',
        description:
          'बाइक पेट्रोल, बस किराए या टूल्स के लिए ₹100 से ₹500 एडवांस की रिक्वेस्ट भेजें और नियोक्ता से सीधे UPI पर पैसा पाएं।',
        voiceText:
          'काम पर जाने से पहले पेट्रोल या सफर के खर्च के लिए नियोक्ता से तुरंत यूपीआई एडवांस मांगें।',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'ट्रेनिंग वीडियो, PDF व ऑडियो',
        title: 'काम शुरू करने से पहले वीडियो व ऑडियो से सीखें',
        description:
          'नियोक्ता हायरिंग के समय ही ट्रेनिंग वीडियो, PDF गाइड और वॉइस निर्देश देते हैं ताकि आप रिमोट या साइट काम आसानी से समझ सकें।',
        voiceText:
          'हायरिंग के समय ही नियोक्ता ट्रेनिंग वीडियो, पीडीएफ और ऑडियो भेजते हैं ताकि काम शुरू करने से पहले आप सब कुछ समझ लें।',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'रेटिंग, लीडरबोर्ड व इनाम',
        title: '5★ रेटिंग पाएं और UPI कैश बोनस जीतें',
        description:
          'हर काम के बाद कर्मचारी व नियोक्ता एक-दूसरे को रेटिंग दें। रिवॉर्ड पॉइंट्स से ₹100–₹500 UPI कैश और पेट्रोल वाउचर पाएं।',
        voiceText:
          'हर काम के बाद एक दूसरे को रेटिंग दें। अच्छी रेटिंग से लीडरबोर्ड पर ऊपर आएं और मुफ्त यूपीआई बोनस व पेट्रोल वाउचर जीतें।',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'किराना व अलग-अलग लोकेशन',
        title: 'बिना GST छोटी दुकान और हर ओपनिंग की अलग लोकेशन',
        description:
          'किराना, पान दुकान और लोकल दुकानदार बिना GST रजिस्टर करें और हर वैकेंसी नंबर के लिए अलग दुकान का पता डालें।',
        voiceText:
          'किराना और पान दुकानदार बिना जीएसटी के रजिस्टर कर सकते हैं और हर ओपनिंग के लिए अलग-अलग लोकेशन डाल सकते हैं।',
        actionType: 'shops',
      },
    ],
  },
  te: {
    heading: 'చిత్రాలతో కొత్త అప్‌డేట్లు — మీ భాషలో సులభంగా అర్థం చేసుకోండి',
    subheading: 'ఏదైనా కార్డుపై "వినండి" నొక్కి మీ తెలుగు భాషలో వినండి.',
    listenLabel: 'వినండి',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'ఆధార్ + బ్యాంక్ & UPI eKYC',
        title: 'ఆధార్‌తో లింక్ అయిన బ్యాంక్ & UPI వెరిఫికేషన్',
        description:
          'ఆధార్, పాన్, బ్యాంక్ అకౌంట్ (IFSC), UPI మరియు లైవ్ సెల్ఫీ ఒక్కసారి వెరిఫై చేస్తే జీతం నేరుగా మీ ఖాతాలో జమ అవుతుంది.',
        voiceText:
          'మీ ఆధార్, పాన్, బ్యాంక్ అకౌంట్ మరియు యూపీఐ ఒకసారి వెరిఫై చేస్తే ప్రతి రోజు జీతం మరియు పెట్రోల్ అడ్వాన్స్ నేరుగా మీ బ్యాంకులో పడుతుంది.',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'పెట్రోల్ & ప్రయాణ అడ్వాన్స్',
        title: 'పనికి ముందు పెట్రోల్ & బస్సు ఖర్చు అడ్వాన్స్',
        description:
          'పెట్రోల్, ఆటో లేదా ప్రయాణ ఖర్చుల కోసం ₹100–₹500 అడ్వాన్స్ అడగండి మరియు యజమాని నుండి వెంటనే UPI పొందండి.',
        voiceText:
          'పెట్రోల్ లేదా ప్రయాణ ఖర్చుల కోసం పనికి ముందే మీ యజమాని నుండి తక్షణ యూపీఐ అడ్వాన్స్ అడగండి.',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'ట్రైనింగ్ వీడియో, PDF & ఆడియో',
        title: 'పని మొదలయ్యే ముందే వీడియోలతో నేర్చుకోండి',
        description:
          'యజమానులు హైరింగ్ సమయంలోనే ట్రైనింగ్ వీడియోలు, PDF గైడ్‌లు మరియు ఆడియో సూచనలు ఇస్తారు.',
        voiceText:
          'యజమానులు ఇచ్చే ట్రైనింగ్ వీడియోలు, పీడీఎఫ్ మరియు ఆడియో ద్వారా పనిని ముందుగానే సులభంగా అర్థం చేసుకోండి.',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'రేటింగ్స్, లీడర్‌బోర్డ్ & రివార్డ్స్',
        title: '5★ రేటింగ్స్ & UPI క్యాష్ బోనస్ పొందండి',
        description:
          'ప్రతి పని తర్వాత ఉద్యోగి మరియు యజమాని రేటింగ్ ఇచ్చుకోండి. రివార్డ్ పాయింట్లతో UPI క్యాష్ & ఫ్యూయల్ వౌచర్లు పొందండి.',
        voiceText:
          'ప్రతి పని తర్వాత రేటింగ్ ఇవ్వండి. లీడర్‌బోర్డ్‌లో టాప్‌లో నిలిచి యూపీఐ బోనస్ మరియు పెట్రోల్ వౌచర్లు గెలుచుకోండి.',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'కిరాణా & ప్రతి ఓపెనింగ్‌కు లొకేషన్',
        title: 'GST లేకుండా చిన్న షాపులు & వేర్వేరు లొకేషన్లు',
        description:
          'కిరాణా, పాన్ షాపులు GST లేకుండా నమోదు చేసుకొని, ప్రతి ఉద్యోగ ఓపెనింగ్‌కు వేర్వేరు షాప్ చిరునామా ఇవ్వవచ్చు.',
        voiceText:
          'కిరాణా మరియు చిన్న షాపులు జీఎస్టీ లేకుండా నమోదు చేసుకొని ప్రతి ఓపెనింగ్‌కు ప్రత్యేక లొకేషన్ ఇవ్వవచ్చు.',
        actionType: 'shops',
      },
    ],
  },
  ta: {
    heading: 'படங்களுடன் புதிய அப்டேட்கள் — உங்கள் தமிழில் புரிந்து கொள்ளுங்கள்',
    subheading: 'எந்த அட்டையிலும் "கேள்" என்பதை அழுத்தி தமிழில் கேளுங்கள்.',
    listenLabel: 'கேள்',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'ஆதார் + வங்கி & UPI eKYC',
        title: 'ஆதாருடன் இணைந்த வங்கி & UPI சரிபார்ப்பு',
        description:
          'ஆதார், பான், வங்கிக் கணக்கு (IFSC), UPI & நேரடி செல்ஃபி சரிபார்த்தால் சம்பளம் நேரடியாக உங்கள் வங்கிக்கு வரும்.',
        voiceText:
          'ஆதார், பான், வங்கி கணக்கு மற்றும் யூபிஐ சரிபார்த்தால் உங்கள் சம்பளம் நேரடியாக வங்கியில் சேரும்.',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'பெட்ரோல் & பயண முன்பணம்',
        title: 'வேலைக்கு முன் பெட்ரோல் / பயண முன்பணம் பெறுங்கள்',
        description:
          'பெட்ரோல், பஸ் அல்லது கருவிகள் செலவுக்கு ₹100–₹500 முன்பணம் கேட்டு உடனடி UPI பெறுங்கள்.',
        voiceText:
          'பெட்ரோல் அல்லது பயணச் செலவுக்கு வேலைக்கு முன்பே உடனடி யூபிஐ முன்பணம் கோரலாம்.',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'பயிற்சி வீடியோ, PDF & ஆடியோ',
        title: 'வேலை தொடங்கும் முன் வீடியோ & ஆடியோ மூலம் கற்கவும்',
        description:
          'நிறுவனங்கள் பணியமர்த்தும் போதே பயிற்சி வீடியோக்கள், PDF மற்றும் ஆடியோ வழிகாட்டிகளைப் பகிர்கின்றன.',
        voiceText:
          'நிறுவனங்கள் பகிரும் பயிற்சி வீடியோ, பிடிஎப் மற்றும் ஆடியோ மூலம் வேலையை எளிதாக கற்றுக்கொள்ளுங்கள்.',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'மதிப்பீடு, லீடர்போர்டு & பரிசுகள்',
        title: '5★ மதிப்பீடுகள் & UPI போனஸ் வெல்லுங்கள்',
        description:
          'ஒவ்வொரு வேலைக்குப் பிறகும் மதிப்பீடு கொடுங்கள். புள்ளிகள் சேர்த்து ₹100–₹500 UPI போனஸ் மற்றும் பெட்ரோல் வவுச்சர் பெறுங்கள்.',
        voiceText:
          'ஒவ்வொரு வேலைக்குப் பிறகும் மதிப்பீடு அளித்து லீடர்போர்டில் முன்னேறி யூபிஐ போனஸ் வெல்லுங்கள்.',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'மளிகை & தனித்தனி இடங்கள்',
        title: 'GST இல்லாமல் சிறு கடைகள் & ஒவ்வொரு பணிக்கும் தனி இடம்',
        description:
          'மளிகை, பான் கடைகள் GST இல்லாமல் இணைந்து ஒவ்வொரு காலிப்பணியிடத்திற்கும் தனி முகவரி சேர்க்கலாம்.',
        voiceText:
          'மளிகை மற்றும் சிறு கடைகள் ஜிஎஸ்டி இல்லாமல் இணைந்து ஒவ்வொரு வேலைக்கும் தனித்தனி இடம் அமைக்கலாம்.',
        actionType: 'shops',
      },
    ],
  },
  kn: {
    heading: 'ಚಿತ್ರಗಳೊಂದಿಗೆ ಹೊಸ ಅಪ್‌ಡೇಟ್‌ಗಳು — ಕನ್ನಡದಲ್ಲಿ ಸುಲಭವಾಗಿ ತಿಳಿಯಿರಿ',
    subheading: 'ಯಾವುದೇ ಕಾರ್ಡ್‌ನಲ್ಲಿ "ಕೇಳಿ" ಒತ್ತಿ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾಹಿತಿ ಕೇಳಿ.',
    listenLabel: 'ಕೇಳಿ',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'ಆಧಾರ್ + ಬ್ಯಾಂಕ್ & UPI eKYC',
        title: 'ಆಧಾರ್ ಲಿಂಕ್ ಆದ ಬ್ಯಾಂಕ್ & UPI ಪರಿಶೀಲನೆ',
        description:
          'ಆಧಾರ್, ಪ್ಯಾನ್, ಬ್ಯಾಂಕ್ ಖಾತೆ (IFSC), UPI ಮತ್ತು ಲೈವ್ ಸೆಲ್ಫಿ ಪರಿಶೀಲಿಸಿ ನೇರವಾಗಿ ಸಂಬಳ ಪಡೆಯಿರಿ.',
        voiceText:
          'ಆಧಾರ್, ಪ್ಯಾನ್, ಬ್ಯಾಂಕ್ ಖಾತೆ ಮತ್ತು ಯುಪಿಐ ಪರಿಶೀಲಿಸಿದರೆ ನಿಮ್ಮ ವೇತನ ನೇರವಾಗಿ ಖಾತೆಗೆ ಬರುತ್ತದೆ.',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'ಪೆಟ್ರೋಲ್ & ಪ್ರಯಾಣ ಮುಂಗಡ',
        title: 'ಕೆಲಸಕ್ಕೂ ಮುನ್ನ ಪೆಟ್ರೋಲ್ / ಪ್ರಯಾಣ ಮುಂಗಡ ಪಡೆಯಿರಿ',
        description:
          'ಪೆಟ್ರೋಲ್ ಅಥವಾ ಬಸ್ ವೆಚ್ಚಕ್ಕಾಗಿ ₹100–₹500 ಮುಂಗಡ ಕೇಳಿ ತಕ್ಷಣ UPI ಪಡೆಯಿರಿ.',
        voiceText: 'ಪೆಟ್ರೋಲ್ ಮತ್ತು ಪ್ರಯಾಣ ವೆಚ್ಚಕ್ಕಾಗಿ ತಕ್ಷಣ ಯುಪಿಐ ಮುಂಗಡ ವಿನಂತಿಸಿ.',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'ತರಬೇತಿ ವಿಡಿಯೋ, PDF & ಆಡಿಯೋ',
        title: 'ಕೆಲಸ ಆರಂಭಿಸುವ ಮುನ್ನ ವಿಡಿಯೋ ಮೂಲಕ ಕಲಿಯಿರಿ',
        description:
          'ಉದ್ಯೋಗದಾತರು ನೇಮಕಾತಿ ಸಮಯದಲ್ಲೇ ತರಬೇತಿ ವಿಡಿಯೋ, PDF ಮತ್ತು ಆಡಿಯೋ ಮಾರ್ಗದರ್ಶಿ ನೀಡುತ್ತಾರೆ.',
        voiceText:
          'ಉದ್ಯೋಗದಾತರು ನೀಡುವ ತರಬೇತಿ ವಿಡಿಯೋ, ಪಿಡಿಎಫ್ ಮತ್ತು ಆಡಿಯೋ ನೋಡಿ ಕೆಲಸವನ್ನು ಚೆನ್ನಾಗಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ.',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'ರೇಟಿಂಗ್, ಲೀಡರ್‌ಬೋರ್ಡ್ & ಬಹುಮಾನ',
        title: '5★ ರೇಟಿಂಗ್ ಮತ್ತು UPI ಕ್ಯಾಶ್ ಬೋನಸ್ ಗೆಲ್ಲಿರಿ',
        description:
          'ಪ್ರತಿ ಕೆಲಸದ ನಂತರ ಪರಸ್ಪರ ರೇಟಿಂಗ್ ನೀಡಿ. ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳಿಂದ UPI ಬೋನಸ್ ಮತ್ತು ಪೆಟ್ರೋಲ್ ವೋಚರ್ ಪಡೆಯಿರಿ.',
        voiceText:
          'ಪ್ರತಿ ಕೆಲಸದ ನಂತರ ರೇಟಿಂಗ್ ನೀಡಿ ಲೀಡರ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ಮೇಲೇರಿ ಯುಪಿಐ ಬೋನಸ್ ಗೆಲ್ಲಿರಿ.',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'ಕಿರಾಣಿ & ಪ್ರತ್ಯೇಕ ಸ್ಥಳಗಳು',
        title: 'GST ಇಲ್ಲದೆ ಸಣ್ಣ ಅಂಗಡಿ ಮತ್ತು ಪ್ರತಿ ಓಪನಿಂಗ್‌ಗೆ ಸ್ಥಳ',
        description:
          'ಕಿರಾಣಿ, ಪಾನ್ ಅಂಗಡಿಗಳು GST ಇಲ್ಲದೆ ನೋಂದಾಯಿಸಿ ಪ್ರತಿ ಹುದ್ದೆಗೂ ಪ್ರತ್ಯೇಕ ವಿಳಾಸ ಸೇರಿಸಬಹುದು.',
        voiceText:
          'ಕಿರಾಣಿ ಮತ್ತು ಸಣ್ಣ ಅಂಗಡಿಗಳು ಜಿಎಸ್‌ಟಿ ಇಲ್ಲದೆ ನೋಂದಾಯಿಸಿ ಪ್ರತಿ ಓಪನಿಂಗ್‌ಗೆ ಪ್ರತ್ಯೇಕ ಸ್ಥಳ ನೀಡಬಹುದು.',
        actionType: 'shops',
      },
    ],
  },
  mr: {
    heading: 'चित्रांसह नवीन अपडेट्स — तुमच्या मराठीत सर्व काही समजा',
    subheading: 'कोणत्याही कार्डवर "ऐका" दाबून मराठीत माहिती ऐका.',
    listenLabel: 'ऐका',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'आधार + बँक व UPI eKYC',
        title: 'आधारशी जोडलेले बँक खाते व UPI पडताळणी',
        description:
          'आधार, पॅन, बँक खाते (IFSC), UPI आणि लाइव्ह सेल्फी एकदाच व्हेरिफाय करा जेणेकरून पगार थेट बँकेत येईल.',
        voiceText:
          'आधार, पॅन, बँक खाते आणि यूपीआय एकदा पडताळणी करा म्हणजे प्रत्येक पगार थेट तुमच्या बँकेत जमा होईल.',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'पेट्रोल व प्रवास ॲडव्हान्स',
        title: 'कामापूर्वी पेट्रोल आणि प्रवासासाठी ॲडव्हान्स घ्या',
        description:
          'पेट्रोल, बस किंवा साधनांसाठी ₹100–₹500 ॲडव्हान्स मागवा आणि मालकाकडून थेट UPI मिळवा.',
        voiceText: 'कामापूर्वी पेट्रोल किंवा प्रवास खर्चासाठी मालकाकडून त्वरित यूपीआय ॲडव्हान्स मागवा.',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'ट्रेनिंग व्हिडिओ, PDF व ऑडिओ',
        title: 'काम सुरू करण्याआधी व्हिडिओ व ऑडिओ पहा',
        description:
          'नियोक्ते भरतीच्या वेळीच ट्रेनिंग व्हिडिओ, PDF आणि ऑडिओ सूचना देतात जेणेकरून काम सोपे होते.',
        voiceText:
          'नियोक्ते देत असलेल्या ट्रेनिंग व्हिडिओ, पीडीएफ आणि ऑडिओद्वारे काम सुरू करण्याआधी सर्व नीट समजून घ्या.',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'रेटिंग, लीडरबोर्ड व बक्षिसे',
        title: '5★ रेटिंग मिळवा आणि UPI बोनस जिंका',
        description:
          'प्रत्येक कामानंतर एकमेकांना रेटिंग द्या. पॉइंट्स जमा करून ₹100–₹500 UPI बोनस व पेट्रोल व्हाउचर मिळवा.',
        voiceText:
          'प्रत्येक कामानंतर रेटिंग द्या आणि लीडरबोर्डवर पुढे जाऊन मोफत यूपीआय बोनस जिंका.',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'किराणा व प्रत्येक जागेसाठी पत्ता',
        title: 'विना-GST लहान दुकाने व प्रत्येक ओपनिंगचा वेगळा पत्ता',
        description:
          'किराणा व पान दुकानदार विना-GST नोंदणी करून प्रत्येक जागेसाठी वेगळे लोकेशन देऊ शकतात.',
        voiceText:
          'किराणा व लहान दुकानदार जीएसटीशिवाय नोंदणी करून प्रत्येक ओपनिंगसाठी वेगळे लोकेशन टाकू शकतात.',
        actionType: 'shops',
      },
    ],
  },
  bn: {
    heading: 'ছবিসহ নতুন আপডেট — আপনার বাংলায় সবকিছু বুঝে নিন',
    subheading: 'যেকোনো কার্ডে "শুনুন" চাপুন এবং বাংলায় বিস্তারিত শুনুন।',
    listenLabel: 'শুনুন',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'আধার + ব্যাংক ও UPI eKYC',
        title: 'আধার-যুক্ত ব্যাংক ও UPI যাচাইকরণ',
        description:
          'আধার, প্যান, ব্যাংক অ্যাকাউন্ট (IFSC), UPI ও লাইভ সেলফি একবার যাচাই করলে বেতন সরাসরি ব্যাংকে আসবে।',
        voiceText:
          'আধার, প্যান, ব্যাংক অ্যাকাউন্ট এবং ইউপিআই একবার যাচাই করলে প্রতিদিনের বেতন সরাসরি আপনার ব্যাংকে জমা হবে।',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'পেট্রোল ও যাতায়াত অগ্রিম',
        title: 'কাজের আগে পেট্রোল / যাতায়াত অগ্রিম নিন',
        description:
          'বাইকের পেট্রোল বা বাস ভাড়ার জন্য ₹100–₹500 অগ্রিম অনুরোধ করুন এবং নিয়োগকর্তার কাছ থেকে সাথে সাথে UPI পান।',
        voiceText:
          'পেট্রোল বা যাতায়াত খরচের জন্য কাজের আগেই নিয়োগকর্তার কাছ থেকে তাৎক্ষণিক ইউপিআই অগ্রিম নিন।',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'ট্রেনিং ভিডিও, PDF ও অডিও',
        title: 'কাজ শুরুর আগে ভিডিও ও অডিও দেখে শিখুন',
        description:
          'নিয়োগকর্তারা নিয়োগের সময়ই ট্রেনিং ভিডিও, PDF গাইড ও অডিও নির্দেশনা দেন যাতে আপনি কাজটি সহজে বোঝেন।',
        voiceText:
          'নিয়োগের সময় দেওয়া ট্রেনিং ভিডিও, পিডিএফ ও অডিও দেখে কাজ শুরুর আগেই সবকিছু বুঝে নিন।',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'রেটিং, লিডারবোর্ড ও পুরস্কার',
        title: '5★ রেটিং পান ও UPI ক্যাশ বোনাস জিতুন',
        description:
          'প্রতিটি কাজের পর একে অপরকে রেটিং দিন। রিওয়ার্ড পয়েন্ট দিয়ে ₹100–₹500 UPI বোনাস ও ফুয়েল ভাউচার নিন।',
        voiceText:
          'প্রতিটি কাজের পর রেটিং দিন। লিডারবোর্ডে শীর্ষে উঠে ফ্রি ইউপিআই বোনাস ও পেট্রোল ভাউচার জিতুন।',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'মুদি দোকান ও আলাদা লোকেশন',
        title: 'GST ছাড়া ছোট দোকান ও প্রতিটি পদের আলাদা লোকেশন',
        description:
          'মুদি ও পান দোকানদাররা GST ছাড়াই যুক্ত হয়ে প্রতিটি ওপেনিংয়ের জন্য আলাদা ঠিকানা দিতে পারেন।',
        voiceText:
          'মুদি ও ছোট দোকানদাররা জিএসটি ছাড়াই যুক্ত হয়ে প্রতিটি ওপেনিংয়ের জন্য আলাদা লোকেশন দিতে পারবেন।',
        actionType: 'shops',
      },
    ],
  },
  gu: {
    heading: 'ચિત્રો સાથે નવા અપડેટ્સ — તમારી ગુજરાતીમાં બધું સમજો',
    subheading: 'કોઈપણ કાર્ડ પર "સાંભળો" દબાવો અને ગુજરાતીમાં માહિતી સાંભળો.',
    listenLabel: 'સાંભળો',
    cards: [
      {
        id: 'ekyc-bank',
        imageUrl: GUIDE_IMAGES.aadhaarKycBank,
        badge: 'આધાર + બેંક અને UPI eKYC',
        title: 'આધાર-લિંક્ડ બેંક અને UPI વેરિફિકેશન',
        description:
          'આધાર, પાન, બેંક ખાતું (IFSC), UPI અને લાઇવ સેલ્ફી એકવાર વેરિફાય કરો જેથી પગાર સીધો તમારા ખાતામાં આવે.',
        voiceText:
          'આધાર, પાન, બેંક ખાતું અને યુપીઆઈ એકવાર વેરિફાય કરો જેથી દરેક પગાર સીધો તમારા બેંકમાં આવે.',
        actionType: 'ekyc',
      },
      {
        id: 'petrol-advance',
        imageUrl: GUIDE_IMAGES.petrolTravelAdvance,
        badge: 'પેટ્રોલ અને મુસાફરી એડવાન્સ',
        title: 'કામ પહેલાં પેટ્રોલ / મુસાફરી એડવાન્સ મેળવો',
        description:
          'પેટ્રોલ, બસ ભાડા કે સાધનો માટે ₹100–₹500 એડવાન્સ માંગો અને માલિક પાસેથી તરત UPI મેળવો.',
        voiceText:
          'કામ પર જતાં પહેલાં પેટ્રોલ અથવા મુસાફરી ખર્ચ માટે તરત જ યુપીઆઈ એડવાન્સ માંગો.',
        actionType: 'advance',
      },
      {
        id: 'training-pack',
        imageUrl: GUIDE_IMAGES.voiceSearchWork,
        badge: 'ટ્રેનિંગ વિડિયો, PDF અને ઓડિયો',
        title: 'કામ શરૂ કરતાં પહેલાં વિડિયો અને ઓડિયોથી શીખો',
        description:
          'નોકરીદાતા ભરતી સમયે જ ટ્રેનિંગ વિડિયો, PDF ગાઇડ અને ઓડિયો સૂચનાઓ આપે છે જેથી કામ સરળતાથી સમજાય.',
        voiceText:
          'ભરતી સમયે મળતા ટ્રેનિંગ વિડિયો, પીડીએફ અને ઓડિયો જોઈને કામ શરૂ કરતાં પહેલાં બધું સમજી લો.',
        actionType: 'training',
      },
      {
        id: 'rewards-leaderboard',
        imageUrl: GUIDE_IMAGES.upiInstantPay,
        badge: 'રેટિંગ, લીડરબોર્ડ અને ઇનામ',
        title: '5★ રેટિંગ મેળવો અને UPI કેશ બોનસ જીતો',
        description:
          'દરેક કામ પછી એકબીજાને રેટિંગ આપો. રિવોર્ડ પોઈન્ટ્સથી ₹100–₹500 UPI બોનસ અને પેટ્રોલ વાઉચર મેળવો.',
        voiceText:
          'દરેક કામ પછી રેટિંગ આપો અને લીડરબોર્ડમાં આગળ વધીને ફ્રી યુપીઆઈ બોનસ જીતો.',
        actionType: 'rewards',
      },
      {
        id: 'small-shops',
        imageUrl: GUIDE_IMAGES.zeroFeeSafety,
        badge: 'કરિયાણા અને અલગ લોકેશન',
        title: 'GST વિના નાની દુકાન અને દરેક ઓપનિંગ માટે અલગ સ્થળ',
        description:
          'કરિયાણા અને પાન દુકાનદારો GST વિના નોંધણી કરીને દરેક ઓપનિંગ માટે અલગ દુકાનનું સરનામું આપી શકે છે.',
        voiceText:
          'કરિયાણા અને નાની દુકાનો જીએસટી વિના નોંધણી કરીને દરેક ઓપનિંગ માટે અલગ લોકેશન આપી શકે છે.',
        actionType: 'shops',
      },
    ],
  },
};

export function getVisualUpdateGuides(lang: IndianLang) {
  return VISUAL_GUIDE_TRANSLATIONS[lang] ?? VISUAL_GUIDE_TRANSLATIONS.en;
}
