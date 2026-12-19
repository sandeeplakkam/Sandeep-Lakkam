import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import {
  SUPPORTED_LANGUAGES,
  useI18n,
  type SupportedLanguageCode,
} from '../lib/i18n.tsx';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { GuideTargetAction } from './AiEndToEndGuide.tsx';

interface VoiceMessage {
  id: string;
  speaker: 'ai' | 'user';
  text: string;
  headline?: string;
  nextSteps?: string[];
  suggestedAction?: GuideTargetAction | 'general';
  suggestedActionLabel?: string;
  detectedLanguage?: SupportedLanguageCode;
}

interface VoiceGuideApiResponse {
  transcript: string;
  detectedLanguage: SupportedLanguageCode;
  spokenReply: string;
  headline: string;
  nextSteps: string[];
  suggestedAction: GuideTargetAction | 'general';
  suggestedActionLabel: string;
  quickReplies: string[];
  audioBase64?: string | null;
  audioMimeType?: string | null;
}

interface AiVoiceConciergeProps {
  mode: 'guest' | 'workspace';
  role: UserRole;
  userName?: string;
  workspace?: WorkspaceBootstrap | null;
  onSelectGuestRole?: (role: UserRole) => void;
  onNavigateAction?: (action: GuideTargetAction) => void;
  onOpenFullGuide?: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LOCALIZED_GREETINGS: Record<
  SupportedLanguageCode,
  {
    guest: string;
    worker: (name: string) => string;
    employer: (name: string) => string;
    quickGuest: string[];
    quickWorker: string[];
    quickEmployer: string[];
    tapToHear: string;
    listeningHint: string;
  }
> = {
  en: {
    guest:
      'Hello! Welcome to Daily Jobs. Please speak in your language—tell me if you are an Employee looking for a job, or an Employer hiring staff.',
    worker: (n) =>
      `Hello ${n}! Welcome to Daily Jobs. I am your voice guide. Speak in your language—I can help you find nearby jobs, upload docs, check map directions, finish KYC, link your bank and UPI, or rate completed shifts.`,
    employer: (n) =>
      `Hello ${n}! Welcome to Daily Jobs Business. I am your voice guide. Speak in your language—I can help you post a shift, review applicants, set map geofences, upload delivery docs, manage UPI escrow, or rate workers.`,
    quickGuest: ['I need a job (Employee)', 'I want to hire staff (Employer)', 'Speak in Hindi'],
    quickWorker: ['Find jobs near me', 'Complete KYC & Bank', 'Add UPI & check payout'],
    quickEmployer: ['Post a 60s shift', 'Upload DC / Weighment Slip', 'Check map & applicants'],
    tapToHear: 'Tap to Hear Hello & Speak',
    listeningHint: 'Listening… speak naturally in any Indian language',
  },
  hi: {
    guest:
      'नमस्ते! Daily Jobs में आपका स्वागत है। कृपया अपनी भाषा में बोलें—क्या आप नौकरी ढूँढ रहे हैं या स्टाफ रखना चाहते हैं?',
    worker: (n) =>
      `नमस्ते ${n}! Daily Jobs में आपका स्वागत है। मैं आपका AI वॉइस गाइड हूँ। नौकरी खोजने, डॉक्यूमेंट अपलोड, मैप लोकेशन, KYC, बैंक, UPI या शिफ्ट रेटिंग के लिए बोलें।`,
    employer: (n) =>
      `नमस्ते ${n}! Daily Jobs बिज़नेस में स्वागत है। शिफ्ट पोस्ट करने, आवेदक देखने, मैप जियोफेंस, DC/POD डॉक्यूमेंट या UPI भुगतान के लिए बोलकर पूछें।`,
    quickGuest: ['मुझे नौकरी चाहिए', 'मुझे स्टाफ चाहिए', 'English में बोलें'],
    quickWorker: ['पास में नौकरी खोजें', 'KYC और बैंक पूरा करें', 'UPI और पेमेंट देखें'],
    quickEmployer: ['60 सेकंड में शिफ्ट पोस्ट करें', 'DC / वेट स्लिप अपलोड करें', 'मैप और आवेदक देखें'],
    tapToHear: 'नमस्ते सुनने और बोलने के लिए दबाएं',
    listeningHint: 'सुन रहा हूँ… अपनी भाषा में बोलें',
  },
  te: {
    guest:
      'నమస్కారం! Daily Jobs కి స్వాగతం. దయచేసి మీ భాషలో మాట్లాడండి—మీరు ఉద్యోగం కోసం చూస్తున్నారా లేదా సిబ్బందిని నియమించాలా?',
    worker: (n) =>
      `నమస్కారం ${n}! నేను మీ AI వాయిస్ గైడ్. ఉద్యోగాలు వెతకడం, డాక్యుమెంట్స్, మ్యాప్ డైరెక్షన్, KYC, బ్యాంక్, UPI లేదా రేటింగ్ కోసం నాతో మాట్లాడండి.`,
    employer: (n) =>
      `నమస్కారం ${n}! Daily Jobs బిజినెస్‌కి స్వాగతం. షిఫ్ట్ పోస్ట్ చేయడం, అభ్యర్థులు, మ్యాప్, డాక్యుమెంట్స్ లేదా UPI చెల్లింపుల కోసం మాట్లాడండి.`,
    quickGuest: ['నాకు ఉద్యోగం కావాలి', 'సిబ్బందిని నియమించాలి', 'Speak in English'],
    quickWorker: ['దగ్గర్లో ఉద్యోగాలు', 'KYC & బ్యాంక్ పూర్తి', 'UPI & పేమెంట్'],
    quickEmployer: ['షిఫ్ట్ పోస్ట్ చేయండి', 'డాక్యుమెంట్స్ అప్‌లోడ్', 'మ్యాప్ & అభ్యర్థులు'],
    tapToHear: 'నమస్కారం విని మాట్లాడటానికి నొక్కండి',
    listeningHint: 'వింటున్నాను… మీ భాషలో మాట్లాడండి',
  },
  ta: {
    guest:
      'வணக்கம்! Daily Jobs-க்கு வரவேற்கிறோம். உங்கள் மொழியில் பேசுங்கள்—நீங்கள் வேலை தேடுகிறீர்களா அல்லது பணியாளர்களை நியமிக்கிறீர்களா?',
    worker: (n) =>
      `வணக்கம் ${n}! நான் உங்கள் AI குரல் வழிகாட்டி. வேலை தேட, ஆவணம் பதிவேற்ற, மேப், KYC, வங்கி, UPI அல்லது மதிப்பீடு செய்ய பேசுங்கள்.`,
    employer: (n) =>
      `வணக்கம் ${n}! Daily Jobs வணிகப் பகுதிக்கு வரவேற்கிறோம். ஷிப்ட் பதிவிட, விண்ணப்பதாரர்கள், மேப் அல்லது UPI கட்டணங்களுக்கு பேசுங்கள்.`,
    quickGuest: ['எனக்கு வேலை வேண்டும்', 'பணியாளர் தேவை', 'Speak in English'],
    quickWorker: ['அருகில் வேலைகள்', 'KYC & வங்கி', 'UPI & சம்பளம்'],
    quickEmployer: ['ஷிப்ட் பதிவிடு', 'DC / ஆவணம் பதிவேற்று', 'மேப் & விண்ணப்பதாரர்கள்'],
    tapToHear: 'வணக்கம் கேட்டு பேச தட்டவும்',
    listeningHint: 'கேட்கிறேன்… உங்கள் மொழியில் பேசுங்கள்',
  },
  kn: {
    guest:
      'ನಮಸ್ಕಾರ! Daily Jobs ಗೆ ಸ್ವಾಗತ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ—ನೀವು ಕೆಲಸ ಹುಡುಕುತ್ತಿದ್ದೀರಾ ಅಥವಾ ಸಿಬ್ಬಂದಿ ನೇಮಿಸುತ್ತಿದ್ದೀರಾ?',
    worker: (n) =>
      `ನಮಸ್ಕಾರ ${n}! ನಾನು ನಿಮ್ಮ AI ಧ್ವನಿ ಮಾರ್ಗದರ್ಶಿ. ಕೆಲಸ, ದಾಖಲೆಗಳು, ಮ್ಯಾಪ್, KYC, ಬ್ಯಾಂಕ್, UPI ಅಥವಾ ರೇಟಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ.`,
    employer: (n) =>
      `ನಮಸ್ಕಾರ ${n}! ಶಿಫ್ಟ್ ಪೋಸ್ಟ್ ಮಾಡಲು, ಅರ್ಜಿದಾರರು, ಮ್ಯಾಪ್, ದಾಖಲೆಗಳು ಅಥವಾ UPI ಪಾವತಿಗಾಗಿ ಮಾತನಾಡಿ.`,
    quickGuest: ['ನನಗೆ ಕೆಲಸ ಬೇಕು', 'ಸಿಬ್ಬಂದಿ ಬೇಕು', 'Speak in English'],
    quickWorker: ['ಹತ್ತಿರದ ಕೆಲಸಗಳು', 'KYC & ಬ್ಯಾಂಕ್', 'UPI & ಪಾವತಿ'],
    quickEmployer: ['ಶಿಫ್ಟ್ ಪೋಸ್ಟ್ ಮಾಡಿ', 'ದಾಖಲೆ ಅಪ್‌ಲೋಡ್', 'ಮ್ಯಾಪ್ & ಅರ್ಜಿದಾರರು'],
    tapToHear: 'ನಮಸ್ಕಾರ ಕೇಳಲು ಮತ್ತು ಮಾತನಾಡಲು ಒತ್ತಿ',
    listeningHint: 'ಕೇಳುತ್ತಿದ್ದೇನೆ… ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ',
  },
  mr: {
    guest:
      'नमस्कार! Daily Jobs मध्ये स्वागत आहे. कृपया तुमच्या भाषेत बोला—तुम्ही नोकरी शोधत आहात की कर्मचारी नेमायचे आहेत?',
    worker: (n) =>
      `नमस्कार ${n}! मी तुमचा AI व्हॉइस गाईड आहे. नोकरी, कागदपत्रे, मॅप, KYC, बँक, UPI किंवा रेटिंगसाठी बोला.`,
    employer: (n) =>
      `नमस्कार ${n}! शिफ्ट पोस्ट करणे, अर्जदार, मॅप, DC/POD कागदपत्रे किंवा UPI पेमेंटसाठी बोला.`,
    quickGuest: ['मला नोकरी हवी आहे', 'कर्मचारी हवे आहेत', 'Speak in English'],
    quickWorker: ['जवळची नोकरी शोधा', 'KYC आणि बँक', 'UPI आणि पेमेंट'],
    quickEmployer: ['शिफ्ट पोस्ट करा', 'कागदपत्रे अपलोड', 'मॅप आणि अर्जदार'],
    tapToHear: 'नमस्कार ऐकण्यासाठी आणि बोलण्यासाठी दाबा',
    listeningHint: 'ऐकत आहे… तुमच्या भाषेत बोला',
  },
  bn: {
    guest:
      'নমস্কার! Daily Jobs-এ স্বাগতম। আপনার ভাষায় বলুন—আপনি কি চাকরি খুঁজছেন নাকি কর্মী নিয়োগ করবেন?',
    worker: (n) =>
      `নমস্কার ${n}! আমি আপনার AI ভয়েস গাইড। কাজ খোঁজা, ডকুমেন্ট আপলোড, ম্যাপ, KYC, ব্যাংক, UPI বা রেটিংয়ের জন্য বলুন।`,
    employer: (n) =>
      `নমস্কার ${n}! শিফট পোস্ট করা, আবেদনকারী, ম্যাপ, ডকুমেন্ট বা UPI পেমেন্টের জন্য বলুন।`,
    quickGuest: ['আমার চাকরি দরকার', 'কর্মী নিয়োগ করব', 'Speak in English'],
    quickWorker: ['কাছের কাজ খুঁজুন', 'KYC ও ব্যাংক', 'UPI ও পেমেন্ট'],
    quickEmployer: ['শিফট পোস্ট করুন', 'ডকুমেন্ট আপলোড', 'ম্যাপ ও আবেদনকারী'],
    tapToHear: 'হ্যালো শুনতে ও বলতে ট্যাপ করুন',
    listeningHint: 'শুনছি… আপনার ভাষায় বলুন',
  },
  gu: {
    guest:
      'નમસ્તે! Daily Jobs માં સ્વાગત છે. કૃપા કરીને તમારી ભાષામાં બોલો—તમે નોકરી શોધી રહ્યા છો કે સ્ટાફ રાખવો છે?',
    worker: (n) =>
      `નમસ્તે ${n}! હું તમારો AI વૉઇસ ગાઇડ છું. નોકરી, ડોક્યુમેન્ટ, મેપ, KYC, બેંક, UPI અથવા રેટિંગ માટે બોલો.`,
    employer: (n) =>
      `નમસ્તે ${n}! શિફ્ટ પોસ્ટ કરવા, અરજદારો, મેપ, DC/POD ડોક્યુમેન્ટ અથવા UPI પેમેન્ટ માટે બોલો.`,
    quickGuest: ['મારે નોકરી જોઈએ છે', 'સ્ટાફ રાખવો છે', 'Speak in English'],
    quickWorker: ['નજીકની નોકરી શોધો', 'KYC અને બેંક', 'UPI અને પેમેન્ટ'],
    quickEmployer: ['શિફ્ટ પોસ્ટ કરો', 'ડોક્યુમેન્ટ અપલોડ', 'મેપ અને અરજદારો'],
    tapToHear: 'નમસ્તે સાંભળવા અને બોલવા ટેપ કરો',
    listeningHint: 'સાંભળી રહ્યો છું… તમારી ભાષામાં બોલો',
  },
};

function detectLocalLanguage(text: string, fallback: SupportedLanguageCode): SupportedLanguageCode {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0900-\u097F]/.test(text)) {
    if (/आहे|नाही|हवी|पाहिजे|माझ्या/.test(text)) return 'mr';
    return 'hi';
  }
  const lower = text.toLowerCase();
  if (/(hindi|हिन्दी|hinglish|namaste|mujhe|chahiye|naukri|kaam|paisa)/.test(lower)) return 'hi';
  if (/(telugu|తెలుగు|namaskaram|udyogam|kaavali|naaku)/.test(lower)) return 'te';
  if (/(tamil|தமிழ்|vanakkam|velai|vendum)/.test(lower)) return 'ta';
  if (/(kannada|ಕನ್ನಡ|kelasa|beku)/.test(lower)) return 'kn';
  if (/(marathi|मराठी|naukri havi|mala)/.test(lower)) return 'mr';
  if (/(bengali|বাংলা|nomoskar|chakri|kaj)/.test(lower)) return 'bn';
  if (/(gujarati|ગુજરાતી|nokri|joie)/.test(lower)) return 'gu';
  if (/(english|hello|hi|help|job|hire)/.test(lower)) return 'en';
  return fallback;
}

function buildProgressSummary(role: UserRole, workspace?: WorkspaceBootstrap | null): string {
  if (!workspace) return 'Guest session — not signed in yet.';
  const docs = workspace.deliveryDocuments ?? [];
  const hasTransitDc = docs.some((d) => d.docType === 'transit_dc' || d.docType === 'weighment_slip');
  const hasPod = docs.some((d) => d.docType === 'received_copy');
  const allAssigns = workspace.shifts.flatMap((s) => s.assignments);
  const completed = allAssigns.some((a) => a.status === 'verified_completed');
  const lines = [
    `Role: ${role === 'employer' ? 'Employer' : 'Employee'}`,
    `Find/Post Jobs: ${role === 'employer' ? `${workspace.myEmployerJobs.length} posted` : `${workspace.jobListings.length} visible, ${workspace.myApplications.length} applied`}`,
    `Upload Transit DC / Weighment Slip: ${hasTransitDc ? 'DONE' : 'PENDING'}`,
    `Received Copy / POD: ${hasPod ? 'DONE' : 'PENDING'}`,
    `Worksites / Map Pins: ${workspace.worksites.length > 0 ? 'DONE' : 'PENDING'}`,
    `KYC (Aadhaar + PAN): ${workspace.ekyc?.aadhaarVerified && workspace.ekyc?.panVerified ? 'DONE' : 'PENDING'}`,
    `Bank Details: ${workspace.ekyc?.bankVerified ? 'DONE' : 'PENDING'}`,
    `UPI Verified: ${workspace.ekyc?.upiVerified || workspace.myWorkerProfile?.upiId ? 'DONE' : 'PENDING'}`,
    `Completed Verified Shift: ${completed ? 'DONE' : 'PENDING'}`,
    `Ratings Given: ${(workspace.workReviews ?? []).filter((r) => r.reviewerUid === workspace.user.uid).length}`,
  ];
  return lines.join('\n');
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read audio clip'));
    reader.readAsDataURL(blob);
  });
}

export const AiVoiceConcierge: React.FC<AiVoiceConciergeProps> = ({
  mode,
  role,
  userName,
  workspace,
  onSelectGuestRole,
  onNavigateAction,
  onOpenFullGuide,
}) => {
  const { lang, setLang, currentLanguage } = useI18n();
  const sessionKey = mode === 'guest' ? 'dj_ai_greet_guest' : `dj_ai_greet_${role}`;

  const [open, setOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [messages, setMessages] = useState<VoiceMessage[]>([]);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const greetedRef = useRef(false);

  const firstName = useMemo(() => {
    const cleaned = (userName || '').trim().split(/\s+/)[0];
    return cleaned && cleaned.length <= 24 ? cleaned : role === 'employer' ? 'Partner' : 'Friend';
  }, [userName, role]);

  const greetingPack = LOCALIZED_GREETINGS[lang] ?? LOCALIZED_GREETINGS.en;

  const stopAllAudio = useCallback(() => {
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeakingLocal(false);
  }, []);

  const playBrowserSpeech = useCallback(
    (text: string, targetLang: SupportedLanguageCode): Promise<boolean> => {
      return new Promise((resolve) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          resolve(false);
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const meta = SUPPORTED_LANGUAGES.find((l) => l.code === targetLang) ?? currentLanguage;
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = meta.speechLocale;
          utterance.rate = 0.96;
          let started = false;
          utterance.onstart = () => {
            started = true;
            setAutoplayBlocked(false);
            setIsSpeakingLocal(true);
          };
          utterance.onend = () => {
            setIsSpeakingLocal(false);
          };
          utterance.onerror = () => {
            setIsSpeakingLocal(false);
            if (!started) resolve(false);
          };
          window.speechSynthesis.speak(utterance);
          // Detect silent autoplay block quickly on strict browsers
          window.setTimeout(() => {
            if (!started && !window.speechSynthesis.speaking) {
              setAutoplayBlocked(true);
              resolve(false);
            } else {
              resolve(true);
            }
          }, 450);
        } catch {
          setIsSpeakingLocal(false);
          resolve(false);
        }
      });
    },
    [currentLanguage]
  );

  const playBase64Audio = useCallback(
    async (base64: string, mimeType: string, fallbackText: string, targetLang: SupportedLanguageCode) => {
      stopAllAudio();
      if (!voiceEnabled) return;
      try {
        const audio = new Audio(`data:${mimeType || 'audio/wav'};base64,${base64}`);
        audioElRef.current = audio;
        audio.onplay = () => {
          setAutoplayBlocked(false);
          setIsSpeakingLocal(true);
        };
        audio.onended = () => setIsSpeakingLocal(false);
        audio.onerror = () => {
          setIsSpeakingLocal(false);
          void playBrowserSpeech(fallbackText, targetLang);
        };
        await audio.play();
      } catch {
        setIsSpeakingLocal(false);
        setAutoplayBlocked(true);
        void playBrowserSpeech(fallbackText, targetLang);
      }
    },
    [voiceEnabled, stopAllAudio, playBrowserSpeech]
  );

  const speakGreeting = useCallback(
    async (targetLang: SupportedLanguageCode, text: string, tryServerTts: boolean) => {
      if (!voiceEnabled) return;
      if (tryServerTts && mode === 'workspace') {
        try {
          const res = await apiFetch<{ audioBase64?: string | null; audioMimeType?: string | null }>(
            '/api/ai/tts',
            {
              method: 'POST',
              body: { text, language: targetLang },
            }
          );
          if (res.audioBase64) {
            await playBase64Audio(res.audioBase64, res.audioMimeType || 'audio/wav', text, targetLang);
            return;
          }
        } catch {
          // fall through to browser speech
        }
      }
      await playBrowserSpeech(text, targetLang);
    },
    [voiceEnabled, mode, playBase64Audio, playBrowserSpeech]
  );

  // Auto-open & say Hello right when the app opens (once per session/role)
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;

    const alreadyGreeted = (() => {
      try {
        return window.sessionStorage.getItem(sessionKey) === '1';
      } catch {
        return false;
      }
    })();

    const text =
      mode === 'guest'
        ? greetingPack.guest
        : role === 'employer'
          ? greetingPack.employer(firstName)
          : greetingPack.worker(firstName);

    const chips =
      mode === 'guest'
        ? greetingPack.quickGuest
        : role === 'employer'
          ? greetingPack.quickEmployer
          : greetingPack.quickWorker;

    setMessages([
      {
        id: `greet-${Date.now()}`,
        speaker: 'ai',
        text,
        headline: mode === 'guest' ? 'Hello! Welcome to Daily Jobs' : `Hello ${firstName}!`,
        detectedLanguage: lang,
      },
    ]);
    setQuickReplies(chips);

    if (!alreadyGreeted) {
      setOpen(true);
      try {
        window.sessionStorage.setItem(sessionKey, '1');
      } catch {
        // ignore storage errors
      }
      const timer = window.setTimeout(() => {
        void speakGreeting(lang, text, mode === 'workspace');
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [sessionKey, mode, role, firstName, lang, greetingPack, speakGreeting]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  useEffect(() => {
    return () => {
      stopAllAudio();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [stopAllAudio]);

  const handleLanguageSwitch = useCallback(
    (nextLang: SupportedLanguageCode) => {
      setLang(nextLang);
      setErrorMsg(null);
      const pack = LOCALIZED_GREETINGS[nextLang] ?? LOCALIZED_GREETINGS.en;
      const text =
        mode === 'guest'
          ? pack.guest
          : role === 'employer'
            ? pack.employer(firstName)
            : pack.worker(firstName);
      const chips =
        mode === 'guest'
          ? pack.quickGuest
          : role === 'employer'
            ? pack.quickEmployer
            : pack.quickWorker;
      setMessages((prev) => [
        ...prev,
        {
          id: `lang-${Date.now()}`,
          speaker: 'ai',
          text,
          detectedLanguage: nextLang,
        },
      ]);
      setQuickReplies(chips);
      void speakGreeting(nextLang, text, mode === 'workspace');
    },
    [setLang, mode, role, firstName, speakGreeting]
  );

  const handleGuestUtterance = useCallback(
    (text: string) => {
      const detected = detectLocalLanguage(text, lang);
      if (detected !== lang) {
        setLang(detected);
      }
      const lower = text.toLowerCase();
      const wantsEmployer =
        /(employer|hire|staff|worker chahiye|staff chahiye|post job|business|नियोक्ता|स्टाफ चाहिए|कर्मचारी हवे|నియమించ|సిబ్బంది|பணியாளர்|ಸಿಬ್ಬಂದಿ|কর্মী|સ્ટાફ)/.test(
          lower
        );
      const wantsEmployee =
        /(employee|job|work|shift|naukri|kaam|chahiye|नौकरी|काम|ఉద్యోగం|వేலை|ಕೆಲಸ|চাকরি|નોકરી)/.test(
          lower
        ) && !wantsEmployer;

      if (wantsEmployer && onSelectGuestRole) {
        onSelectGuestRole('employer');
      } else if (wantsEmployee && onSelectGuestRole) {
        onSelectGuestRole('worker');
      }

      const pack = LOCALIZED_GREETINGS[detected] ?? LOCALIZED_GREETINGS.en;
      let replyText = pack.guest;
      if (wantsEmployer) {
        replyText =
          detected === 'hi'
            ? 'बहुत बढ़िया! मैंने आपके लिए Employer लॉगिन चुन लिया है। ऊपर Employer बॉक्स में अपने फ़ोन या Google से साइन इन करें, फिर मैं आपकी शिफ्ट पोस्ट और स्टाफ हायरिंग में मदद करूँगा।'
            : detected === 'te'
              ? 'చాలా మంచిది! నేను Employer లాగిన్ ఎంచుకున్నాను. పైనున్న Employer బాక్స్‌లో సైన్ ఇన్ చేయండి, ఆ తర్వాత షిఫ్ట్ పోస్ట్ చేయడానికి నేను మీకు సహాయం చేస్తాను.'
              : 'Great! I selected the Employer Portal for you at the top. Please sign in with your Phone OTP or Google inside the Employer banner, and I will guide your shift posting and hiring step by step.';
      } else if (wantsEmployee) {
        replyText =
          detected === 'hi'
            ? 'बहुत बढ़िया! मैंने आपके लिए Employee लॉगिन चुन लिया है। ऊपर Employee बॉक्स में अपने फ़ोन या Google से साइन इन करें, फिर मैं नौकरी खोजने, KYC और UPI में मदद करूँगा।'
            : detected === 'te'
              ? 'చాలా మంచిది! నేను Employee లాగిన్ ఎంచుకున్నాను. పైనున్న Employee బాక్స్‌లో సైన్ ఇన్ చేయండి, ఆ తర్వాత ఉద్యోగం, KYC మరియు UPI కోసం నేను మీకు సహాయం చేస్తాను.'
              : 'Great! I selected the Employee Portal for you at the top. Please sign in with your Phone OTP or Google inside the Employee banner, and I will guide you to nearby jobs, KYC, and UPI payouts.';
      }

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, speaker: 'user', text },
        { id: `a-${Date.now() + 1}`, speaker: 'ai', text: replyText, detectedLanguage: detected },
      ]);
      setQuickReplies(pack.quickGuest);
      void playBrowserSpeech(replyText, detected);
    },
    [lang, setLang, onSelectGuestRole, playBrowserSpeech]
  );

  const sendToVoiceGuide = useCallback(
    async (payload: { transcript?: string; audioBase64?: string; mimeType?: string }) => {
      setErrorMsg(null);
      if (mode === 'guest') {
        if (payload.transcript) {
          handleGuestUtterance(payload.transcript);
        }
        return;
      }

      setIsThinking(true);
      try {
        const history = messages.slice(-6).map((m) => ({ speaker: m.speaker, text: m.text }));
        const res = await apiFetch<VoiceGuideApiResponse>('/api/ai/voice-guide', {
          method: 'POST',
          body: {
            role,
            userName: firstName,
            transcript: payload.transcript,
            audioBase64: payload.audioBase64,
            mimeType: payload.mimeType,
            currentLanguage: lang,
            progressSummary: buildProgressSummary(role, workspace),
            history,
            skipTts: !voiceEnabled,
          },
        });

        if (res.detectedLanguage && res.detectedLanguage !== lang) {
          setLang(res.detectedLanguage);
        }

        const userText = payload.transcript || res.transcript;
        setMessages((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, speaker: 'user', text: userText },
          {
            id: `a-${Date.now() + 1}`,
            speaker: 'ai',
            text: res.spokenReply,
            headline: res.headline,
            nextSteps: res.nextSteps,
            suggestedAction: res.suggestedAction,
            suggestedActionLabel: res.suggestedActionLabel,
            detectedLanguage: res.detectedLanguage,
          },
        ]);
        if (Array.isArray(res.quickReplies) && res.quickReplies.length > 0) {
          setQuickReplies(res.quickReplies);
        }

        if (voiceEnabled) {
          if (res.audioBase64) {
            await playBase64Audio(
              res.audioBase64,
              res.audioMimeType || 'audio/wav',
              res.spokenReply,
              res.detectedLanguage
            );
          } else {
            void playBrowserSpeech(res.spokenReply, res.detectedLanguage);
          }
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Voice guide could not respond right now.');
      } finally {
        setIsThinking(false);
      }
    },
    [
      mode,
      handleGuestUtterance,
      messages,
      role,
      firstName,
      lang,
      workspace,
      voiceEnabled,
      setLang,
      playBase64Audio,
      playBrowserSpeech,
    ]
  );

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsRecording(false);
  }, []);

  const startVoiceCapture = useCallback(async () => {
    setErrorMsg(null);
    stopAllAudio();
    setAutoplayBlocked(false);

    // For logged-in workspace: prefer MediaRecorder -> Gemini 3.5 Transcribe (supports ALL Indian languages!)
    if (
      mode === 'workspace' &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        chunksRef.current = [];
        const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          const mime = recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: mime });
          if (blob.size < 400) {
            setErrorMsg('Voice clip was too short. Tap the mic and speak clearly.');
            return;
          }
          void blobToBase64(blob).then((audioBase64) =>
            sendToVoiceGuide({ audioBase64, mimeType: mime })
          );
        };

        recorder.start();
        setIsRecording(true);
        // Auto-stop after 15 seconds so clips stay fast & concise
        window.setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            stopRecording();
          }
        }, 15000);
        return;
      } catch {
        // Fallback to Web SpeechRecognition below
      }
    }

    // Browser Web SpeechRecognition fallback (also used on guest screen)
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Voice input is not supported in this browser. Please type below or tap a quick button.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = currentLanguage.speechLocale;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setIsRecording(true);
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript) {
          void sendToVoiceGuide({ transcript });
        }
      };
      rec.onerror = () => {
        setIsRecording(false);
        setErrorMsg('Could not access microphone. Please allow mic permission or type below.');
      };
      rec.onend = () => {
        setIsRecording(false);
      };
      rec.start();
    } catch {
      setIsRecording(false);
      setErrorMsg('Microphone could not start. Please allow mic permission or type below.');
    }
  }, [mode, stopAllAudio, sendToVoiceGuide, stopRecording, currentLanguage.speechLocale]);

  const handleSubmitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedInput.trim();
    if (!cleaned || isThinking) return;
    setTypedInput('');
    void sendToVoiceGuide({ transcript: cleaned });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          const lastAi = [...messages].reverse().find((m) => m.speaker === 'ai');
          if (lastAi && voiceEnabled) {
            void speakGreeting(lang, lastAi.text, mode === 'workspace');
          }
        }}
        aria-label="Open Daily Jobs AI Voice Guide"
        className="fixed bottom-20 lg:bottom-5 left-4 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 text-white text-xs font-bold shadow-lg hover:opacity-95 cursor-pointer min-h-[44px]"
      >
        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
        </span>
        <Mic className="w-4 h-4" aria-hidden="true" />
        <span>AI Voice Guide</span>
      </button>
    );
  }

  return (
    <aside
      role="dialog"
      aria-label="Daily Jobs AI Voice Assistant"
      className="fixed bottom-20 lg:bottom-5 left-3 right-3 sm:right-auto sm:left-5 sm:w-[400px] max-h-[78vh] z-40 bg-white border border-indigo-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 text-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight truncate">
              AI Voice Guide · {mode === 'guest' ? 'Welcome' : role === 'employer' ? 'Employer' : 'Employee'}
            </div>
            <div className="text-[11px] text-white/90 flex items-center gap-1 truncate">
              <Globe className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{currentLanguage.nativeName} · Speak in any language</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (voiceEnabled) {
                stopAllAudio();
                setVoiceEnabled(false);
              } else {
                setVoiceEnabled(true);
              }
            }}
            aria-label={voiceEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
            className="w-8 h-8 rounded-lg hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              stopRecording();
              setOpen(false);
            }}
            aria-label="Minimize AI Voice Guide"
            className="w-8 h-8 rounded-lg hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Language Selector Pills */}
      <div className="px-3 py-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5 overflow-x-auto shrink-0">
        {SUPPORTED_LANGUAGES.map((l) => {
          const active = l.code === lang;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => handleLanguageSwitch(l.code)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-indigo-300'
              }`}
            >
              {l.nativeName}
            </button>
          );
        })}
      </div>

      {/* Autoplay Helper Button if browser blocked initial voice greeting */}
      {autoplayBlocked && voiceEnabled && (
        <button
          type="button"
          onClick={() => {
            setAutoplayBlocked(false);
            const lastAi = [...messages].reverse().find((m) => m.speaker === 'ai');
            if (lastAi) {
              void speakGreeting(lang, lastAi.text, mode === 'workspace');
            }
          }}
          className="mx-3 mt-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-center justify-center gap-2 hover:bg-amber-100 cursor-pointer shrink-0"
        >
          <Volume2 className="w-4 h-4 text-amber-700" aria-hidden="true" />
          <span>{greetingPack.tapToHear}</span>
        </button>
      )}

      {/* Conversation Feed */}
      <div className="p-3 space-y-2.5 overflow-y-auto flex-1" aria-live="polite">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.speaker === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.speaker === 'user'
                  ? 'bg-slate-900 text-white rounded-br-sm'
                  : 'bg-indigo-50/80 border border-indigo-100 text-slate-900 rounded-bl-sm space-y-2'
              }`}
            >
              {m.headline && m.speaker === 'ai' && (
                <div className="font-bold text-indigo-900 text-[12px]">{m.headline}</div>
              )}
              <div>{m.text}</div>
              {m.nextSteps && m.nextSteps.length > 0 && (
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 pt-1 border-t border-indigo-100">
                  {m.nextSteps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              )}
              {m.speaker === 'ai' && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      void speakGreeting(m.detectedLanguage || lang, m.text, mode === 'workspace')
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-white border border-indigo-200 text-indigo-800 rounded-lg cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" aria-hidden="true" />
                    <span>{isSpeakingLocal ? 'Speaking…' : 'Listen'}</span>
                  </button>
                  {m.suggestedAction &&
                    m.suggestedAction !== 'general' &&
                    onNavigateAction && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateAction(m.suggestedAction as GuideTargetAction);
                          setOpen(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                      >
                        <span>{m.suggestedActionLabel || 'Open Step'}</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                </div>
              )}
            </div>
          </div>
        ))}

        {isThinking && (
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-800">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Understanding your voice &amp; language…</span>
          </div>
        )}

        {errorMsg && (
          <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800">
            {errorMsg}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Quick Replies */}
      {quickReplies.length > 0 && (
        <div className="px-3 pb-2 flex flex-wrap gap-1.5 shrink-0">
          {quickReplies.map((qr) => (
            <button
              key={qr}
              type="button"
              disabled={isThinking}
              onClick={() => void sendToVoiceGuide({ transcript: qr })}
              className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-indigo-100 text-slate-800 hover:text-indigo-900 rounded-full border border-slate-200 cursor-pointer disabled:opacity-50"
            >
              {qr}
            </button>
          ))}
        </div>
      )}

      {/* Voice Mic + Input Bar */}
      <div className="p-3 border-t border-slate-200 bg-white space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (isRecording ? stopRecording() : void startVoiceCapture())}
            disabled={isThinking}
            aria-label={isRecording ? 'Stop recording and send voice' : 'Tap to speak in your language'}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 h-11 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0 transition-all disabled:opacity-50 ${
              isRecording
                ? 'bg-red-600 hover:bg-red-700 animate-pulse'
                : 'bg-gradient-to-r from-indigo-600 to-emerald-600 hover:opacity-95'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Speak</span>
              </>
            )}
          </button>
          <form onSubmit={handleSubmitTyped} className="flex-1 flex items-center gap-1.5">
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={isRecording ? greetingPack.listeningHint : 'Type or tap Speak…'}
              className="flex-1 min-w-0 h-11 px-3 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={!typedInput.trim() || isThinking}
              aria-label="Send message to AI guide"
              className="w-11 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            {isRecording ? (
              <>
                <MicOff className="w-3 h-3 text-red-500" aria-hidden="true" />
                <span className="text-red-600 font-semibold">{greetingPack.listeningHint}</span>
              </>
            ) : (
              <span>Auto-detects English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ, मराठी, বাংলা, ગુજરાતી</span>
            )}
          </span>
          {onOpenFullGuide && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenFullGuide();
              }}
              className="font-bold text-indigo-700 hover:underline shrink-0 cursor-pointer ml-2"
            >
              10-Step Guide
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
