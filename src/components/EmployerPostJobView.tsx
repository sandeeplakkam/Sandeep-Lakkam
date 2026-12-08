import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  Copy,
  Fuel,
  Home,
  Lock,
  MapPin,
  Megaphone,
  Mic,
  MicOff,
  Minus,
  Package,
  PawPrint,
  Plus,
  Scissors,
  Shield,
  ShieldAlert,
  Sparkles,
  Utensils,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { INDIA_CITIES, JOB_CATEGORIES } from '../db/panIndiaJobsSeed.ts';
import { getSpeechRecognitionCtor, parseVoiceSearchQuery } from '../lib/contactUtils.ts';
import { useI18n } from '../lib/i18n.tsx';
import type {
  OpeningLocationItem,
  ParsedShiftDraft,
  WorkspaceBootstrap,
} from '../types/kaamnear.ts';
import { PlaceSearchInput } from './HyperlocalMapPanel.tsx';
import { UpiEscrowQrCard } from './UpiEscrowQrCard.tsx';
import {
  EMPLOYER_SUGGESTED_ROLES,
  JOB_CATEGORY_GROUPS,
} from '../lib/jobSearchSuggestions.ts';

const LANGUAGES = ['Hindi', 'English', 'Telugu', 'Tamil', 'Kannada', 'Marathi', 'Bengali', 'Gujarati', 'Malayalam', 'Punjabi'];
const BENEFITS = ['On-Time Salary', 'Instant UPI Payout', 'PF & ESIC', 'Incentives', 'Fuel Allowance', 'Weekly Off', 'Free Meals', 'Overtime Pay'];

interface EmployerPostJobViewProps {
  workspace: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'success' | 'error'; text: string }) => void;
  onJobPublished: () => void;
  onOpenEkyc?: (reason?: string) => void;
}

export const EmployerPostJobView: React.FC<EmployerPostJobViewProps> = ({
  workspace,
  onRefresh,
  onNotify,
  onJobPublished,
  onOpenEkyc,
}) => {
  const { currentLanguage } = useI18n();
  const isEkycVerified = Boolean(
    workspace.ekyc &&
      workspace.ekyc.overallStatus === 'verified' &&
      workspace.ekyc.aadhaarVerified &&
      workspace.ekyc.panVerified &&
      workspace.ekyc.faceVerified &&
      workspace.ekyc.bankVerified &&
      workspace.ekyc.upiVerified &&
      workspace.ekyc.aadhaarBankLinked
  );
  const [title, setTitle] = useState('Kirana Store Helper / Unloading Shift');
  const [companyName, setCompanyName] = useState(
    workspace.worksites[0]?.businessName.split('—')[0]?.trim() ||
      `${workspace.user.displayName} Enterprises`
  );
  const [category, setCategory] = useState<string>('Helper');
  const [jobType, setJobType] = useState<
    'full_time' | 'part_time' | 'daily_wage' | 'micro_slot' | 'overtime'
  >('daily_wage');
  const [salaryPeriod, setSalaryPeriod] = useState<'month' | 'day' | 'slot'>('day');
  const [salaryMinInr, setSalaryMinInr] = useState(450);
  const [salaryMaxInr, setSalaryMaxInr] = useState(550);
  const [incentives, setIncentives] = useState('Instant same-day UPI escrow payout');
  const [positions, setPositions] = useState(2);
  const [shiftTiming, setShiftTiming] = useState('Today: 4:00 PM - 8:00 PM (4 hrs)');
  const [workingDays, setWorkingDays] = useState('Today / Flexible');
  const [workMode, setWorkMode] = useState('Field / 5km Radius');
  const [experience, setExperience] = useState('Fresher welcome');
  const [education, setEducation] = useState('Any');
  const [gender, setGender] = useState('Any');
  const [resumeRequired, setResumeRequired] = useState(false);
  const [requiredLanguages, setRequiredLanguages] = useState<string[]>(['Hindi', 'Telugu']);
  const [benefits, setBenefits] = useState<string[]>(['Instant UPI Payout', 'Fuel Allowance']);

  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [locality, setLocality] = useState('Madhapur');
  const [pincode, setPincode] = useState('500081');
  const [address, setAddress] = useState('Main Road, Madhapur, Hyderabad');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 17.4483, lng: 78.3915 });

  const [hrName, setHrName] = useState(workspace.user.displayName || 'Site Manager');
  const [hrPhone, setHrPhone] = useState('+91 98201 44120');
  const [isBoosted, setIsBoosted] = useState(false);
  const [alsoBroadcastEscrow, setAlsoBroadcastEscrow] = useState(true);
  const [priorityFeeInr, setPriorityFeeInr] = useState<0 | 50 | 75>(0);
  const [showAdvancedForm, setShowAdvancedForm] = useState(false);
  const [advanceAvailable, setAdvanceAvailable] = useState(true);
  const [advanceMaxInr, setAdvanceMaxInr] = useState(300);
  const [useIndividualOpeningLocations, setUseIndividualOpeningLocations] = useState(false);
  const [openingLocations, setOpeningLocations] = useState<OpeningLocationItem[]>(() =>
    Array.from({ length: 2 }, (_, idx) => ({
      openingNo: idx + 1,
      label: `Opening #${idx + 1}`,
      locality: 'Madhapur',
      city: 'Hyderabad',
      address: 'Main Road, Madhapur, Hyderabad',
      pincode: '500081',
    }))
  );

  const [quickPrompt, setQuickPrompt] = useState('');
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecognitionRef = useRef<any>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  // Synchronize individual opening location rows whenever `positions` changes (up to 20 editable rows)
  useEffect(() => {
    const targetCount = Math.min(20, Math.max(1, Math.round(Number(positions) || 1)));
    setOpeningLocations((prev) => {
      if (prev.length === targetCount) return prev;
      if (prev.length > targetCount) return prev.slice(0, targetCount);
      const next = [...prev];
      for (let i = prev.length; i < targetCount; i += 1) {
        next.push({
          openingNo: i + 1,
          label: `Opening #${i + 1}`,
          locality: locality.trim() || city.trim(),
          city: city.trim() || 'Hyderabad',
          address: address.trim() || `${locality || city}, ${city}`,
          pincode: pincode.trim(),
        });
      }
      return next;
    });
  }, [positions, locality, city, address, pincode]);

  const updateOpeningLocation = (
    idx: number,
    patch: Partial<OpeningLocationItem>
  ) => {
    setOpeningLocations((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch, openingNo: i + 1 } : row))
    );
  };

  const copyMainAddressToAllOpenings = () => {
    setOpeningLocations((prev) =>
      prev.map((row, i) => ({
        ...row,
        openingNo: i + 1,
        locality: locality.trim() || city.trim(),
        city: city.trim(),
        address: address.trim() || `${locality}, ${city}, ${stateName}`,
        pincode: pincode.trim(),
      }))
    );
  };

  const handleCitySelect = (nextCity: string) => {
    setCity(nextCity);
    const found = INDIA_CITIES.find((c) => c.city.toLowerCase() === nextCity.trim().toLowerCase());
    if (found) {
      setStateName(found.state);
      setCoords({ lat: found.lat, lng: found.lng });
      if (!address || address.includes('Main Road')) {
        setAddress(`${locality || found.city}, ${found.city}, ${found.state}`);
      }
    }
  };

  const applyAiParse = async (textToParse: string) => {
    if (!textToParse.trim()) return;
    setParsing(true);
    try {
      const draft = await apiFetch<ParsedShiftDraft>('/api/ai/parse-shift', {
        method: 'POST',
        body: { text: textToParse },
      });
      setTitle(draft.title);
      if (JOB_CATEGORIES.some((c) => c.toLowerCase() === draft.category.toLowerCase())) {
        setCategory(draft.category);
      }
      setPositions(draft.headcountRequired);
      setJobType('daily_wage');
      setSalaryPeriod('day');
      setSalaryMinInr(draft.dailyWageInr);
      setSalaryMaxInr(draft.dailyWageInr + 150);
      setShiftTiming(`${draft.shiftTime} (Full Shift)`);
      onNotify({ type: 'success', text: 'Job details auto-filled! Review and click Publish Job.' });
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Could not auto-fill from description.' });
    } finally {
      setParsing(false);
    }
  };

  const handleDictatedTranscript = async (transcript: string) => {
    const cleaned = transcript.trim();
    if (!cleaned) {
      setVoiceStatus(null);
      onNotify({ type: 'error', text: 'No speech detected. Speak clearly and try again.' });
      return;
    }
    setQuickPrompt(cleaned);
    const parsedCity = parseVoiceSearchQuery(
      cleaned,
      INDIA_CITIES.map((c) => c.city)
    ).city;
    if (parsedCity) {
      handleCitySelect(parsedCity);
    }
    setVoiceStatus(null);
    await applyAiParse(cleaned);
  };

  const startBrowserDictationFallback = (): boolean => {
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) return false;
    try {
      const recognition = new SpeechRec();
      recognition.lang = currentLanguage.speechLocale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsRecording(true);
        setVoiceStatus(
          `Listening (${currentLanguage.nativeName})… Speak job role, headcount, city, and pay`
        );
      };

      recognition.onresult = (event: any) => {
        const spoken = event?.results?.[0]?.[0]?.transcript || '';
        setIsRecording(false);
        speechRecognitionRef.current = null;
        void handleDictatedTranscript(spoken);
      };

      recognition.onerror = () => {
        setIsRecording(false);
        setVoiceStatus(null);
        speechRecognitionRef.current = null;
        onNotify({ type: 'error', text: 'Could not hear clearly. Type your job details below.' });
      };

      recognition.onend = () => {
        setIsRecording(false);
        speechRecognitionRef.current = null;
      };

      speechRecognitionRef.current = recognition;
      recognition.start();
      return true;
    } catch {
      return false;
    }
  };

  const toggleVoiceDictation = async () => {
    if (isRecording) {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Ignore stop race
        }
        speechRecognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      if (!startBrowserDictationFallback()) {
        onNotify({ type: 'error', text: 'Voice dictation unavailable in this browser. Type your job details below.' });
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          setVoiceStatus(null);
          return;
        }
        setVoiceStatus('Transcribing & auto-filling your job details…');
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = String(reader.result || '').split(',')[1] || '';
          if (!base64) {
            setVoiceStatus(null);
            return;
          }
          setParsing(true);
          try {
            const { transcript } = await apiFetch<{ transcript: string }>('/api/ai/transcribe', {
              method: 'POST',
              body: { audioBase64: base64, mimeType: blob.type || 'audio/webm' },
            });
            await handleDictatedTranscript(transcript || '');
          } catch (err: any) {
            setVoiceStatus(null);
            if (!startBrowserDictationFallback()) {
              onNotify({ type: 'error', text: err?.message || 'Voice dictation failed.' });
            }
          } finally {
            setParsing(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setVoiceStatus('Listening… Speak role, city, workers needed & pay (Hindi/English), then tap Stop Mic');
    } catch {
      if (!startBrowserDictationFallback()) {
        onNotify({ type: 'error', text: 'Microphone blocked. Type your job details below.' });
      }
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEkycVerified) {
      onOpenEkyc?.(
        'Complete Employer eKYC (Aadhaar OTP, PAN Card & Live Face Verification) before publishing a job.'
      );
      onNotify({
        type: 'error',
        text: 'Employer eKYC (Aadhaar, PAN Card & Live Face) is required before posting a job.',
      });
      return;
    }
    if (!title.trim() || !companyName.trim() || !city.trim()) {
      onNotify({ type: 'error', text: 'Please fill in Job Title, Company Name, and City.' });
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/jobs', {
        method: 'POST',
        body: {
          title,
          companyName,
          category,
          jobType,
          salaryMinInr,
          salaryMaxInr: Math.max(salaryMinInr, salaryMaxInr),
          salaryPeriod,
          incentives,
          positions,
          gender,
          education,
          experience,
          shiftTiming,
          workingDays,
          workMode,
          resumeRequired,
          requiredLanguages,
          benefits,
          address: address.trim() || `${locality}, ${city}, ${stateName}`,
          locality: locality.trim() || city.trim(),
          city: city.trim(),
          state: stateName.trim() || 'India',
          pincode: pincode.trim(),
          lat: coords.lat,
          lng: coords.lng,
          hrName,
          hrPhone,
          isBoosted,
          openingLocations: useIndividualOpeningLocations ? openingLocations : [],
          advanceAvailable,
          advanceMaxInr: advanceAvailable ? Math.max(50, Math.min(5000, Number(advanceMaxInr) || 300)) : 0,
        },
      });

      if (alsoBroadcastEscrow) {
        let worksiteId = workspace.worksites[0]?.id;
        if (!worksiteId) {
          const createdSite = await apiFetch<{ worksite: { id: number } }>('/api/worksites', {
            method: 'POST',
            body: {
              businessName: companyName.trim(),
              gstNumber: 'NO-GST',
              siteManagerName: hrName.trim() || workspace.user.displayName,
              address: address.trim() || `${locality}, ${city}, ${stateName}`,
              lat: coords.lat,
              lng: coords.lng,
              geofenceRadiusMeters: 80,
            },
          });
          worksiteId = createdSite.worksite.id;
        }
        const dailyRate =
          salaryPeriod === 'month'
            ? Math.max(400, Math.round(salaryMinInr / 26))
            : Math.max(150, salaryMinInr);
        await apiFetch('/api/shifts', {
          method: 'POST',
          body: {
            worksiteId,
            title,
            category,
            headcountRequired: Math.min(25, Math.max(1, positions)),
            dailyWageInr: dailyRate,
            priorityBroadcastFeeInr: priorityFeeInr,
            shiftDate: new Date().toISOString().slice(0, 10),
            shiftTime: shiftTiming || 'Today (4 hrs)',
            rawPrompt: quickPrompt || title,
          },
        });
      }

      await onRefresh();
      onNotify({
        type: 'success',
        text: `Shift "${title}" is LIVE on the 5 km Radar in ${city}! UPI Escrow locked · Verified workers can accept in 1 tap.`,
      });
      onJobPublished();
    } catch (err: any) {
      onNotify({ type: 'error', text: err?.message || 'Failed to publish job.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      {!isEkycVerified && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5 max-w-2xl">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sm">Employer eKYC Required Before Posting</div>
              <p className="mt-0.5 text-amber-900">
                Complete your 3-step Aadhaar OTP, PAN Card &amp; Live Face Verification first. Small
                shops (Kirana, Paan, Tea stall) do not need GST — only Owner eKYC.
              </p>
            </div>
          </div>
          {onOpenEkyc && (
            <button
              type="button"
              onClick={() =>
                onOpenEkyc(
                  'Complete Employer eKYC (Aadhaar OTP, PAN Card & Live Face Verification) to publish jobs.'
                )
              }
              className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg cursor-pointer shrink-0 min-h-[40px]"
            >
              Complete eKYC Now
            </button>
          )}
        </div>
      )}
      {/* 60-Second Voice-to-Shift AI & 4-Step Micro-Shift Creator */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F7B58]">
              ₹0 Free Listing · 12% Commission Only on Completed Shifts
            </div>
            <h1 className="text-xl font-bold text-[#0F172A] mt-0.5">
              60-Second 5 km Micro-Shift Creator
            </h1>
            <p className="text-xs text-[#475569] mt-0.5">
              Speak in Hindi, Telugu, Tamil or English — or tap 4 visual steps to pre-fund UPI
              Escrow and match verified workers within 15 minutes.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#0F7B58] font-bold">
            ₹0 to Post · No Subscriptions
          </span>
        </div>

        {/* Voice-to-Shift AI Mic Input */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-slate-900">
            Voice-to-Shift AI (Hindi / Regional / English)
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder='e.g. "Mujhe aaj sham 4 se 8 baje tak 2 ladke chahiye unloading ke liye, 400 rupaye dunga"'
              className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg min-h-[46px]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void toggleVoiceDictation()}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-lg border cursor-pointer min-h-[46px] ${
                  isRecording
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-[#0F7B58] text-white border-[#0F7B58] hover:bg-[#0B6346]'
                }`}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {isRecording ? 'Stop Mic' : 'Speak Shift'}
              </button>
              <button
                type="button"
                disabled={parsing || !quickPrompt.trim()}
                onClick={() => void applyAiParse(quickPrompt)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] disabled:opacity-50 cursor-pointer min-h-[46px]"
              >
                <Sparkles className="w-4 h-4" />
                {parsing ? 'Filling…' : 'AI Fill'}
              </button>
            </div>
          </div>
          {voiceStatus && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 font-medium flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>{voiceStatus}</span>
            </div>
          )}
        </div>

        {/* Step 1: Select Role Icon (Auto-fills Market Wage) */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#0F172A]">
            Step 1 · Tap Role Icon (Auto-Fills Benchmark Market Pay)
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {(
              [
                { label: 'Helper', hi: 'हेल्पर / लोडिंग', cat: 'Helper', wage: 450, title: 'Kirana & Unloading Helper Shift', icon: Package },
                { label: 'Delivery', hi: 'डिलीवरी राइडर', cat: 'Delivery Boy', wage: 250, title: 'Quick-Commerce 2-Hr Delivery Rider', icon: Bike },
                { label: 'Promoter', hi: 'प्रमोटर', cat: 'Field Sales', wage: 700, title: 'In-Store Brand Promoter Shift', icon: Megaphone },
                { label: 'Driver', hi: 'एक्टिंग ड्राइवर', cat: 'Driver', wage: 900, title: 'On-Demand Acting Driver Shift', icon: Car },
                { label: 'Catering', hi: 'केटरिंग वेटर', cat: 'Catering / Hotel', wage: 750, title: 'Banquet & Catering Waiter Shift', icon: Utensils },
                { label: 'Maid / Clean', hi: 'सफाई / मेड', cat: 'Maid & Home Help', wage: 450, title: 'Home & Deep Cleaning Shift', icon: Home },
                { label: 'Salon', hi: 'सैलून स्टाफ', cat: 'Salon & Barber', wage: 650, title: 'Salon Stylist / Assistant Shift', icon: Scissors },
                { label: 'Beautician', hi: 'ब्यूटीशियन', cat: 'Beautician', wage: 800, title: 'Beautician / Makeup Shift', icon: Sparkles },
                { label: 'Spa', hi: 'स्पा थेरेपिस्ट', cat: 'Spa & Wellness', wage: 850, title: 'Certified Spa Therapist Shift', icon: Sparkles },
                { label: 'Pet Care', hi: 'पेट ग्रूमर', cat: 'Pet Trainer & Groomer', wage: 300, title: 'Pet Walker & Groomer Slot', icon: PawPrint },
                { label: 'Guard', hi: 'सिक्योरिटी गार्ड', cat: 'Security Guard', wage: 800, title: 'Relief Security Guard Shift', icon: Shield },
                { label: 'Warehouse', hi: 'गोदाम पैकर', cat: 'Warehouse / Logistics', wage: 550, title: 'Dark Store Picker & Packer Shift', icon: Package },
              ] as const
            ).map((role) => {
              const RoleIcon = role.icon;
              const selected = category === role.cat && title.toLowerCase().includes(role.label.toLowerCase().split(' ')[0]);
              return (
                <button
                  key={role.label}
                  type="button"
                  onClick={() => {
                    setCategory(role.cat);
                    setTitle(role.title);
                    setJobType(role.wage <= 300 ? 'micro_slot' : 'daily_wage');
                    setSalaryPeriod(role.wage <= 300 ? 'slot' : 'day');
                    setSalaryMinInr(role.wage);
                    setSalaryMaxInr(role.wage + 100);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2.5 px-2 rounded-xl border text-center cursor-pointer min-h-[72px] transition-colors ${
                    selected
                      ? 'bg-[#0F7B58] text-white border-[#0F7B58] shadow-xs'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300'
                  }`}
                >
                  <RoleIcon className="w-5 h-5 mb-0.5" aria-hidden="true" />
                  <span className="text-[11px] font-bold leading-tight">{role.label}</span>
                  <span
                    className={`text-[10px] font-mono tabular-nums ${
                      selected ? 'text-emerald-100' : 'text-emerald-700 font-semibold'
                    }`}
                  >
                    ₹{role.wage}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2, 3 & 4: Time Slot + Worker Stepper + Market Wage + Priority Broadcast */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-5 space-y-1.5">
            <div className="text-xs font-bold text-[#0F172A]">Step 2 · Pick Time Slot</div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'Urgent: Next 30m', timing: 'Instant Urgent: Next 30 Mins (4 hrs)', jt: 'daily_wage' as const, per: 'day' as const },
                { label: '2-Hr Micro-Slot', timing: 'Today: 2:00 PM - 4:00 PM (2 hrs)', jt: 'micro_slot' as const, per: 'slot' as const },
                { label: '4-Hr Evening', timing: 'Today: 4:00 PM - 8:00 PM (4 hrs)', jt: 'daily_wage' as const, per: 'day' as const },
                { label: '8-Hr Full-Day', timing: 'Tomorrow: 9:00 AM - 5:00 PM (8 hrs)', jt: 'daily_wage' as const, per: 'day' as const },
              ].map((slot) => (
                <button
                  key={slot.label}
                  type="button"
                  onClick={() => {
                    setShiftTiming(slot.timing);
                    setJobType(slot.jt);
                    setSalaryPeriod(slot.per);
                  }}
                  className={`px-2.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer min-h-[42px] ${
                    shiftTiming === slot.timing
                      ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <div className="text-xs font-bold text-[#0F172A]">Step 3 · Workers</div>
            <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white min-h-[46px]">
              <button
                type="button"
                onClick={() => setPositions((p) => Math.max(1, p - 1))}
                aria-label="Decrease workers needed"
                className="px-3.5 py-2.5 text-slate-800 hover:bg-slate-100 cursor-pointer min-h-[44px]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="flex-1 text-center text-base font-extrabold font-mono tabular-nums text-slate-900">
                {positions}
              </span>
              <button
                type="button"
                onClick={() => setPositions((p) => Math.min(25, p + 1))}
                aria-label="Increase workers needed"
                className="px-3.5 py-2.5 text-slate-800 hover:bg-slate-100 cursor-pointer min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs font-bold text-[#0F172A]">Step 4 · Guaranteed Pay / Worker (₹)</div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={150}
                max={10000}
                step={25}
                value={salaryMinInr}
                onChange={(e) => {
                  const v = Math.max(150, Number(e.target.value) || 150);
                  setSalaryMinInr(v);
                  setSalaryMaxInr(Math.max(v, salaryMaxInr));
                }}
                className="w-full px-3 py-2 text-base font-extrabold font-mono tabular-nums border border-slate-300 rounded-xl min-h-[46px]"
              />
              <select
                value={priorityFeeInr}
                onChange={(e) => {
                  const val = Number(e.target.value) as 0 | 50 | 75;
                  setPriorityFeeInr(val);
                  setIsBoosted(val > 0);
                }}
                aria-label="Broadcast priority speed"
                className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white min-h-[46px]"
              >
                <option value={0}>Standard (₹0)</option>
                <option value={50}>15m Alert (+₹50)</option>
                <option value={75}>2km Surge (+₹75)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Dynamic UPI Escrow QR Pre-Funding Summary + 1-Tap Broadcast */}
        <UpiEscrowQrCard
          shiftLabel={title || category}
          workersCount={positions}
          wagePerWorkerInr={
            salaryPeriod === 'month' ? Math.max(400, Math.round(salaryMinInr / 26)) : salaryMinInr
          }
          priorityFeeInr={priorityFeeInr}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowAdvancedForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer min-h-[42px]"
          >
            {showAdvancedForm ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>
              {showAdvancedForm
                ? 'Hide Custom Address, Petrol Advance & Multi-Branch Options'
                : 'Customize Shop Address, Petrol Advance & Multi-Branch Openings'}
            </span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={(e) => void handlePublish(e)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[48px] shadow-sm"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>
              {submitting
                ? 'Locking Escrow & Publishing…'
                : 'Pre-Fund UPI Escrow & Broadcast Shift Live'}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Full Custom Shift & Multi-Opening Form */}
      {showAdvancedForm && (
      <form
        onSubmit={handlePublish}
        className="bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 space-y-5"
      >
        {/* Quick-Pick Suggested Job Roles (All Types & Times) */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Quick Suggested Roles (Tap to Auto-Fill Title, Category &amp; Pay)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EMPLOYER_SUGGESTED_ROLES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => {
                  setTitle(tpl.title);
                  setCategory(tpl.category);
                  setJobType(tpl.jobType);
                  setSalaryPeriod(tpl.salaryPeriod);
                  setSalaryMinInr(tpl.salaryMin);
                  setSalaryMaxInr(tpl.salaryMax);
                }}
                className="px-2.5 py-1 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 rounded-lg cursor-pointer transition-colors"
              >
                {tpl.title}
              </button>
            ))}
          </div>
        </div>

        {/* Basic Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Job Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Beautician, Spa Therapist, Spy / Investigator, Kirana Shop Helper, Delivery Boy"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Company / Shop Name *
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Job Category (Properly Grouped) *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white min-h-[44px]"
            >
              {JOB_CATEGORY_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Work Type / Shift Schedule
            </label>
            <select
              value={jobType}
              onChange={(e) => {
                const next = e.target.value as typeof jobType;
                setJobType(next);
                if (next === 'daily_wage' || next === 'overtime') {
                  setSalaryPeriod('day');
                  if (salaryMinInr > 2500) {
                    setSalaryMinInr(next === 'overtime' ? 900 : 650);
                    setSalaryMaxInr(next === 'overtime' ? 1300 : 850);
                  }
                } else if (next === 'micro_slot') {
                  setSalaryPeriod('slot');
                  if (salaryMinInr > 1000) {
                    setSalaryMinInr(200);
                    setSalaryMaxInr(350);
                  }
                } else if (salaryMinInr < 2500) {
                  setSalaryPeriod('month');
                  setSalaryMinInr(14000);
                  setSalaryMaxInr(18500);
                }
              }}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white min-h-[44px]"
            >
              <option value="full_time">Full-Time Job</option>
              <option value="part_time">Part-Time / Half-Day Job</option>
              <option value="daily_wage">Daily Wage Shift (Same-Day UPI)</option>
              <option value="micro_slot">2-Hour Micro-Slot</option>
              <option value="overtime">Night Shift / Overtime (Extra Pay)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Number of Openings
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={positions}
              onChange={(e) => setPositions(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
            />
          </div>
        </div>

        {/* Salary & Shift */}
        <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Min Pay (₹) *
            </label>
            <input
              type="number"
              min={100}
              required
              value={salaryMinInr}
              onChange={(e) => setSalaryMinInr(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Max Pay (₹) *
            </label>
            <input
              type="number"
              min={100}
              required
              value={salaryMaxInr}
              onChange={(e) => setSalaryMaxInr(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Pay Cycle</label>
            <select
              value={salaryPeriod}
              onChange={(e) => setSalaryPeriod(e.target.value as typeof salaryPeriod)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white min-h-[44px]"
            >
              <option value="month">Per Month</option>
              <option value="day">Per Day (Daily UPI)</option>
              <option value="slot">Per 2-Hr Slot</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Shift Timings</label>
            <input
              type="text"
              value={shiftTiming}
              onChange={(e) => setShiftTiming(e.target.value)}
              placeholder="e.g. 9:00 AM - 6:00 PM"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Working Days</label>
            <input
              type="text"
              value={workingDays}
              onChange={(e) => setWorkingDays(e.target.value)}
              placeholder="e.g. Mon-Sat"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Bonus / Incentives
            </label>
            <input
              type="text"
              value={incentives}
              onChange={(e) => setIncentives(e.target.value)}
              placeholder="e.g. Petrol allowance + bonus"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
            />
          </div>
        </div>

        {/* Location Anywhere in India */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
          <div className="text-xs font-semibold text-[#0F172A] uppercase tracking-wide">
            Job Location (Anywhere in India)
          </div>

          <PlaceSearchInput
            placeholder="Search any address, mall, hub, or landmark in India…"
            initialValue={address}
            onSelectPlace={(place) => {
              setAddress(place.address);
              setCoords({ lat: place.lat, lng: place.lng });
              const parts = place.address.split(',').map((p) => p.trim());
              if (parts.length >= 2) {
                setLocality(parts[0]);
              }
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">City *</label>
              <input
                type="text"
                required
                list="post-india-cities"
                value={city}
                onChange={(e) => handleCitySelect(e.target.value)}
                placeholder="Any Indian city"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
              />
              <datalist id="post-india-cities">
                {INDIA_CITIES.map((c) => (
                  <option key={c.city} value={c.city} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Area / Locality</label>
              <input
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g. Madhapur"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">State</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g. Telangana"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">PIN Code</label>
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="500081"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
              />
            </div>
          </div>

          {/* Per-Opening Individual Job Locations (Based on Number of Openings) */}
          <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-indigo-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useIndividualOpeningLocations}
                    onChange={(e) => setUseIndividualOpeningLocations(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                  <MapPin className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                  <span>
                    Individual Location per Opening ({openingLocations.length} opening
                    {openingLocations.length > 1 ? 's' : ''})
                  </span>
                </label>
                <p className="text-[11px] text-slate-600">
                  Assign a specific branch, store, or reporting address for each opening so workers
                  can pick the exact opening closest to them.
                </p>
              </div>
              {useIndividualOpeningLocations && (
                <button
                  type="button"
                  onClick={copyMainAddressToAllOpenings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg cursor-pointer min-h-[34px]"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Main Address to All</span>
                </button>
              )}
            </div>

            {useIndividualOpeningLocations && (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {openingLocations.map((loc, idx) => (
                  <div
                    key={loc.openingNo}
                    className="bg-white border border-indigo-200/80 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <div className="sm:col-span-2">
                      <span className="text-[11px] font-bold font-mono text-indigo-800">
                        Opening #{loc.openingNo}
                      </span>
                      <input
                        type="text"
                        value={loc.label}
                        onChange={(e) => updateOpeningLocation(idx, { label: e.target.value })}
                        placeholder={`Branch ${loc.openingNo}`}
                        className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        Area / Locality
                      </label>
                      <input
                        type="text"
                        value={loc.locality}
                        onChange={(e) => updateOpeningLocation(idx, { locality: e.target.value })}
                        placeholder="e.g. Gachibowli"
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        City
                      </label>
                      <input
                        type="text"
                        list="post-india-cities"
                        value={loc.city}
                        onChange={(e) => updateOpeningLocation(idx, { city: e.target.value })}
                        placeholder="City"
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        Reporting Address
                      </label>
                      <input
                        type="text"
                        value={loc.address}
                        onChange={(e) => updateOpeningLocation(idx, { address: e.target.value })}
                        placeholder="Shop / Gate / Landmark"
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        PIN Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={loc.pincode ?? ''}
                        onChange={(e) =>
                          updateOpeningLocation(idx, {
                            pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                          })
                        }
                        placeholder="500081"
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                      />
                    </div>
                  </div>
                ))}
                {positions > 20 && (
                  <div className="text-[11px] text-slate-600 px-1">
                    Showing first 20 editable opening locations; openings #21–#{positions} inherit
                    the primary job address.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Petrol, Travel & Meal Advance Policy */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={advanceAvailable}
                  onChange={(e) => setAdvanceAvailable(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <Fuel className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Offer Petrol, Travel &amp; Work Expense Advance (Instant UPI)</span>
              </label>
              {advanceAvailable && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {[200, 300, 500, 1000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAdvanceMaxInr(amt)}
                      className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md border cursor-pointer ${
                        advanceMaxInr === amt
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    step={50}
                    aria-label="Maximum advance INR"
                    value={advanceMaxInr}
                    onChange={(e) => setAdvanceMaxInr(Number(e.target.value))}
                    className="w-24 px-2.5 py-1 text-xs font-mono font-bold border border-emerald-300 bg-white rounded-md"
                  />
                </div>
              )}
            </div>
            <p className="text-[11px] text-emerald-900/80">
              Workers can request up to{' '}
              <span className="font-mono font-bold">
                ₹{advanceAvailable ? advanceMaxInr.toLocaleString('en-IN') : 0}
              </span>{' '}
              for bike petrol, bus/auto fare, or shift meals once hired — you approve &amp; pay
              instantly via UPI.
            </p>
          </div>
        </div>

        {/* Eligibility, Languages, Benefits & HR Contact */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Experience</label>
              <input
                type="text"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Education</label>
              <input
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white min-h-[44px]"
              >
                <option value="Any">Any</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Work Mode</label>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white min-h-[44px]"
              >
                <option value="On-Site">On-Site / Store</option>
                <option value="Field / 5km Radius">Field / 5km Radius</option>
                <option value="Work from Office">Work from Office</option>
                <option value="Work from Home">Work from Home</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-2">
              Preferred Languages
            </label>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((lang) => {
                const active = requiredLanguages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() =>
                      setRequiredLanguages((prev) =>
                        prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      active
                        ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                        : 'bg-white text-[#475569] border-[#CBD5E1]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-2">Benefits</label>
            <div className="flex flex-wrap gap-1.5">
              {BENEFITS.map((b) => {
                const active = benefits.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() =>
                      setBenefits((prev) =>
                        prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      active
                        ? 'bg-[#0F7B58] text-white border-[#0F7B58]'
                        : 'bg-white text-[#475569] border-[#CBD5E1]'
                    }`}
                  >
                    {b}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">HR Contact Name</label>
              <input
                type="text"
                value={hrName}
                onChange={(e) => setHrName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                HR Phone / WhatsApp Number
              </label>
              <input
                type="tel"
                value={hrPhone}
                onChange={(e) => setHrPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-lg font-mono min-h-[44px]"
              />
            </div>
          </div>

          {/* Simple Checkboxes */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1 text-xs text-[#334155]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={resumeRequired}
                onChange={(e) => setResumeRequired(e.target.checked)}
                className="w-4 h-4 accent-[#1E2A4A]"
              />
              <span>Require Resume (unchecked = faster frontline hiring)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isBoosted}
                onChange={(e) => setIsBoosted(e.target.checked)}
                className="w-4 h-4 accent-[#0F7B58]"
              />
              <span className="inline-flex items-center gap-1 font-medium text-[#0F7B58]">
                <Zap className="w-3.5 h-3.5" /> Mark as Urgent / Boosted
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoBroadcastEscrow}
                onChange={(e) => setAlsoBroadcastEscrow(e.target.checked)}
                className="w-4 h-4 accent-[#1E2A4A]"
              />
              <span>Also broadcast as 5km Escrow Shift</span>
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 text-sm font-semibold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[46px]"
          >
            {submitting ? 'Publishing…' : 'Pre-Fund Escrow & Publish Shift Live'}
          </button>
        </div>
      </form>
      )}
    </div>
  );
};
