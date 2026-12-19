import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bike,
  Car,
  Crosshair,
  EarOff,
  FileText,
  Film,
  Fuel,
  Globe,
  HeartPulse,
  Home,
  Landmark,
  List,
  Lock,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Mic,
  MicOff,
  Navigation,
  Package,
  PawPrint,
  Scissors,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sprout,
  Train,
  Trophy,
  Truck,
  UserCheck,
  Utensils,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  HYPERLOCAL_PILLARS,
  HYPERLOCAL_ROLES,
  classifyJobDigitalChowkProfile,
  estimateCommuteByRadiusKm,
} from '../lib/hyperlocalTaxonomy.ts';
import { apiFetch } from '../lib/apiClient.ts';
import { useI18n } from '../lib/i18n.tsx';
import { INDIA_CITIES, JOB_CATEGORIES } from '../db/panIndiaJobsSeed.ts';
import { haversineKm } from '../lib/geo.ts';
import {
  getSpeechRecognitionCtor,
  parseVoiceSearchQuery,
} from '../lib/contactUtils.ts';
import type { JobListingRecord, WorkspaceBootstrap } from '../types/kaamnear.ts';
import {
  HERO_IMAGES,
  VISUAL_CATEGORY_CARDS,
  WORKFORCE_GALLERY_CAPTIONS,
  WORKFORCE_GALLERY_URLS,
  getJobCategoryVisual,
} from '../lib/jobVisuals.ts';
import {
  getLocalizedCategory,
  getLocalizedSectorLabel,
  getVisualUpdateGuides,
} from '../lib/categoryI18n.ts';
import { ValidatedImage } from './ValidatedImage.tsx';
import { MasonryImageGallery } from './MasonryImageGallery.tsx';
import { PanIndiaJobMap } from './PanIndiaJobMap.tsx';
import { JobDetailModal } from './JobDetailModal.tsx';
import { EmployeeShiftsView } from './EmployeeShiftsView.tsx';
import {
  EmployeeApplicationsView,
  EmployeeProfileView,
} from './EmployeeApplicationsProfile.tsx';
import { GoogleWorkspaceHub } from './GoogleWorkspaceHub.tsx';
import { WebJobSearchPostModal } from './WebJobSearchPostModal.tsx';
import { WorkFeedbackModal, type FeedbackTargetContext } from './WorkFeedbackModal.tsx';
import { LeaderboardRewardsPanel } from './LeaderboardRewardsPanel.tsx';
import {
  DailyPayslipsPanel,
  buildDailyPayslipsForWorkspace,
} from './DailyPayslipsPanel.tsx';
import { DeliveryDocumentsPanel } from './DeliveryDocumentsPanel.tsx';
import { TrainingMediaHub } from './TrainingMediaHub.tsx';
import { PetrolAdvancePanel } from './PetrolAdvancePanel.tsx';
import { InstantShiftLockModal, computeTodayShiftRates } from './InstantShiftLockModal.tsx';
import { OnboardingVideoReels } from './OnboardingVideoReels.tsx';
import { WorkerExplainerVideos } from './WorkerExplainerVideos.tsx';
import { JobCardPictureCues } from './VisualDescriptionStory.tsx';
import { DigitalChowkFormalHub } from './DigitalChowkFormalHub.tsx';
import {
  JOB_CATEGORY_GROUPS,
  QUICK_SUGGESTED_WORDS,
  expandSearchAliases,
  filterSearchSuggestions,
  getCategoryGroupId,
  matchesWorkTimeFilter,
  type SearchSuggestionItem,
} from '../lib/jobSearchSuggestions.ts';

export type EmployeeTab = 'find' | 'shifts' | 'applications' | 'profile' | 'workspace';

interface WorkerWorkspaceProps {
  workspace: WorkspaceBootstrap;
  activeTab: EmployeeTab;
  onChangeTab: (tab: EmployeeTab) => void;
  onRefresh: () => Promise<void>;
  onOpenEkyc: (reason?: string) => void;
}

const WORK_TYPES = [
  { id: 'all', label: 'All Times & Types' },
  { id: 'full_time', label: 'Full-Time' },
  { id: 'part_time', label: 'Part-Time' },
  { id: 'daily_wage', label: 'Daily Wage' },
  { id: 'micro_slot', label: '2-Hr Slots' },
  { id: 'overtime', label: 'Night / Overtime' },
  { id: 'wfh', label: 'Work From Home' },
  { id: 'flexible', label: 'Weekend / Flexible' },
] as const;

function formatJobPay(job: JobListingRecord): string {
  const unit =
    job.salaryPeriod === 'month'
      ? '/ month'
      : job.salaryPeriod === 'day'
        ? '/ day'
        : job.salaryPeriod === 'slot'
          ? '/ slot'
          : '/ hr';
  return `₹${job.salaryMinInr.toLocaleString('en-IN')} – ₹${job.salaryMaxInr.toLocaleString('en-IN')} ${unit}`;
}

function formatJobType(jobType: string): string {
  switch (jobType) {
    case 'full_time':
      return 'Full-Time';
    case 'part_time':
      return 'Part-Time';
    case 'daily_wage':
      return 'Daily Wage';
    case 'micro_slot':
      return '2-Hr Slots';
    case 'overtime':
      return 'Overtime';
    default:
      return 'Full-Time';
  }
}

export const WorkerWorkspace: React.FC<WorkerWorkspaceProps> = ({
  workspace,
  activeTab,
  onChangeTab,
  onRefresh,
  onOpenEkyc,
}) => {
  const { lang, t, currentLanguage, speakText } = useI18n();
  const myWorker = workspace.myWorkerProfile;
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
  const [workerSubView, setWorkerSubView] = useState<
    | 'jobs'
    | 'digital_chowk'
    | 'training'
    | 'advances'
    | 'delivery_docs'
    | 'payslips'
    | 'rewards'
  >('jobs');
  const workerPayslipsCount = useMemo(
    () => buildDailyPayslipsForWorkspace(workspace, 'worker').length,
    [workspace]
  );
  const [feedbackTarget, setFeedbackTarget] = useState<FeedbackTargetContext | null>(null);
  const visualGuides = useMemo(() => getVisualUpdateGuides(lang), [lang]);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [cityQuery, setCityQuery] = useState('All India');
  const [selectedCategoryGroup, setSelectedCategoryGroup] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedJobType, setSelectedJobType] = useState<string>('all');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [mobileViewMode, setMobileViewMode] = useState<'list' | 'map'>('list');

  const [searchedJobs, setSearchedJobs] = useState<JobListingRecord[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [aiExpanding, setAiExpanding] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [navTargetJobId, setNavTargetJobId] = useState<number | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [detailJob, setDetailJob] = useState<JobListingRecord | null>(null);
  const [instantLockJob, setInstantLockJob] = useState<JobListingRecord | null>(null);
  const [radar5KmOnly, setRadar5KmOnly] = useState(false);
  const [radarRadiusKm, setRadarRadiusKm] = useState<number>(5);
  const [onDuty, setOnDuty] = useState<boolean>(true);
  const [headingHomeActive, setHeadingHomeActive] = useState<boolean>(false);
  const [neighborhoodLockActive, setNeighborhoodLockActive] = useState<boolean>(false);
  const [silentPwdOnly, setSilentPwdOnly] = useState<boolean>(false);
  const [womenFlexibleOnly, setWomenFlexibleOnly] = useState<boolean>(false);
  const [ruralAgriOnly, setRuralAgriOnly] = useState<boolean>(false);
  const [regulatedCareOnly, setRegulatedCareOnly] = useState<boolean>(false);
  const [hometownRadarCity, setHometownRadarCity] = useState<string>('');
  const [homeAreaLabel, setHomeAreaLabel] = useState<string>(
    myWorker?.baseArea || 'Madhapur, Hyderabad'
  );
  const [taxonomyPillar, setTaxonomyPillar] = useState<string>('retail');
  const [showTaxonomyDrawer, setShowTaxonomyDrawer] = useState<boolean>(false);
  const [webSearchOpen, setWebSearchOpen] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [customGalleryUrls, setCustomGalleryUrls] = useState<string[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecognitionRef = useRef<any>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore cleanup stop errors
        }
      }
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Ignore cleanup stop errors
        }
      }
    };
  }, []);

  const galleryImages = useMemo(
    () => [...customGalleryUrls, ...WORKFORCE_GALLERY_URLS],
    [customGalleryUrls]
  );

  const knownCityNames = useMemo(() => INDIA_CITIES.map((c) => c.city), []);

  const baseJobs = searchedJobs ?? workspace.jobListings;

  const liveSuggestions = useMemo(
    () => filterSearchSuggestions(searchQuery),
    [searchQuery]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const job of baseJobs) {
      counts[job.category] = (counts[job.category] || 0) + 1;
    }
    return counts;
  }, [baseJobs]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const job of baseJobs) {
      const gid = getCategoryGroupId(job.category);
      counts[gid] = (counts[gid] || 0) + 1;
    }
    return counts;
  }, [baseJobs]);

  const visibleSubCategories = useMemo(() => {
    if (selectedCategoryGroup === 'all') {
      return [...JOB_CATEGORIES];
    }
    const group = JOB_CATEGORY_GROUPS.find((g) => g.id === selectedCategoryGroup);
    return group ? group.categories : [...JOB_CATEGORIES];
  }, [selectedCategoryGroup]);

  const applySearchSuggestion = (item: SearchSuggestionItem) => {
    setSearchQuery(item.query);
    if (item.workType) {
      setSelectedJobType(item.workType);
    }
    if (item.category) {
      setSelectedCategory(item.category);
      setSelectedCategoryGroup(getCategoryGroupId(item.category));
    } else {
      setSelectedCategory('All');
      setSelectedCategoryGroup('all');
    }
    setSearchedJobs(null);
    setShowSuggestions(false);
  };

  const homeAnchorCoords = useMemo(() => {
    const matchedHomeCity = INDIA_CITIES.find((c) =>
      homeAreaLabel.toLowerCase().includes(c.city.toLowerCase())
    );
    return {
      lat: matchedHomeCity?.lat ?? myWorker?.baseLat ?? 17.4483,
      lng: matchedHomeCity?.lng ?? myWorker?.baseLng ?? 78.3915,
    };
  }, [homeAreaLabel, myWorker]);

  const filteredJobs = useMemo(() => {
    const qNorm = searchQuery.trim().toLowerCase();
    const effectiveCityQuery = hometownRadarCity.trim() || cityQuery;
    const cNorm = effectiveCityQuery.trim().toLowerCase();
    const catNorm = selectedCategory.toLowerCase();
    const currentLat = userCoords?.lat ?? myWorker?.baseLat ?? 17.4483;
    const currentLng = userCoords?.lng ?? myWorker?.baseLng ?? 78.3915;
    const directHomeKm = haversineKm(
      currentLat,
      currentLng,
      homeAnchorCoords.lat,
      homeAnchorCoords.lng
    );

    const list = baseJobs
      .map((job) => {
        const distFromCurrent = userCoords
          ? Number(haversineKm(userCoords.lat, userCoords.lng, job.lat, job.lng).toFixed(1))
          : job.distanceKm;
        const distToHomeKm = Number(
          haversineKm(job.lat, job.lng, homeAnchorCoords.lat, homeAnchorCoords.lng).toFixed(1)
        );
        const legToJobKm = haversineKm(currentLat, currentLng, job.lat, job.lng);
        const detourKm = Number(
          Math.max(0, legToJobKm + distToHomeKm - directHomeKm).toFixed(1)
        );
        const isOnWayHome = distToHomeKm <= 6 || detourKm <= 3.5;

        return {
          ...job,
          distanceKm: distFromCurrent,
          distToHomeKm,
          detourKm,
          isOnWayHome,
        };
      })
      .filter((job) => {
        if (cNorm && cNorm !== 'all' && cNorm !== 'all india') {
          const hay = `${job.city} ${job.state} ${job.locality} ${job.address} ${job.pincode}`.toLowerCase();
          if (!hay.includes(cNorm)) return false;
        }
        if (selectedCategoryGroup !== 'all') {
          if (getCategoryGroupId(job.category) !== selectedCategoryGroup) return false;
        }
        if (catNorm !== 'all') {
          const hay = `${job.category} ${job.title}`.toLowerCase();
          if (job.category.toLowerCase() !== catNorm && !hay.includes(catNorm)) return false;
        }
        if (!matchesWorkTimeFilter(job, selectedJobType)) {
          return false;
        }
        if (qNorm) {
          const tokens = qNorm.split(/\s+/).filter(Boolean);
          const hay = [
            job.title,
            job.companyName,
            job.category,
            job.jobType,
            job.workMode,
            job.shiftTiming,
            job.workingDays,
            job.experience,
            job.city,
            job.state,
            job.locality,
            job.address,
            job.pincode,
            ...(job.benefits ?? []),
            ...(job.requiredLanguages ?? []),
          ]
            .join(' ')
            .toLowerCase();
          const allMatched = tokens.every((tok) => {
            const aliases = expandSearchAliases(tok);
            return aliases.some((alias) => hay.includes(alias));
          });
          if (!allMatched) return false;
        }
        const chowkProfile = classifyJobDigitalChowkProfile(job);
        if (silentPwdOnly && !chowkProfile.isSilentPwdFriendly) {
          return false;
        }
        if (womenFlexibleOnly && !chowkProfile.isWomenFlexible) {
          return false;
        }
        if (ruralAgriOnly && !chowkProfile.isRuralAgri) {
          return false;
        }
        if (regulatedCareOnly && !chowkProfile.isRegulatedCare) {
          return false;
        }
        if (neighborhoodLockActive) {
          const maxLockKm = Math.min(3, Math.max(1, radarRadiusKm));
          if (job.distToHomeKm > maxLockKm) {
            return false;
          }
        } else if (radar5KmOnly) {
          const refLat = userCoords?.lat ?? myWorker?.baseLat ?? 17.4483;
          const refLng = userCoords?.lng ?? myWorker?.baseLng ?? 78.3915;
          const dist =
            typeof job.distanceKm === 'number'
              ? job.distanceKm
              : Number(haversineKm(refLat, refLng, job.lat, job.lng).toFixed(1));
          if (dist > radarRadiusKm) {
            return false;
          }
        }
        return true;
      });

    if (headingHomeActive) {
      list.sort((a, b) => a.distToHomeKm - b.distToHomeKm || a.detourKm - b.detourKm);
    } else if (neighborhoodLockActive) {
      list.sort((a, b) => a.distToHomeKm - b.distToHomeKm);
    } else if (userCoords || radar5KmOnly) {
      list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  }, [
    baseJobs,
    searchQuery,
    cityQuery,
    hometownRadarCity,
    selectedCategoryGroup,
    selectedCategory,
    selectedJobType,
    userCoords,
    myWorker,
    homeAnchorCoords,
    headingHomeActive,
    neighborhoodLockActive,
    silentPwdOnly,
    womenFlexibleOnly,
    ruralAgriOnly,
    regulatedCareOnly,
    radar5KmOnly,
    radarRadiusKm,
  ]);

  const appliedJobIds = useMemo(
    () => new Set(workspace.myApplications.map((a) => a.jobId)),
    [workspace.myApplications]
  );

  const runServerSearch = async (aiExpand = false) => {
    setBanner(null);
    if (aiExpand) setAiExpanding(true);
    else setSearching(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (cityQuery.trim() && cityQuery !== 'All India') params.set('city', cityQuery.trim());
      if (selectedCategory !== 'All') params.set('category', selectedCategory);
      if (['full_time', 'part_time', 'daily_wage', 'micro_slot'].includes(selectedJobType)) {
        params.set('jobType', selectedJobType);
      }
      if (userCoords) {
        params.set('lat', String(userCoords.lat));
        params.set('lng', String(userCoords.lng));
      }
      if (aiExpand) params.set('aiExpand', 'true');

      const res = await apiFetch<{ jobs: JobListingRecord[]; aiExpanded: boolean }>(
        `/api/jobs?${params.toString()}`
      );
      setSearchedJobs(res.jobs);
      if (res.jobs.length > 0) setSelectedJobId(res.jobs[0].id);
      if (aiExpand) {
        await onRefresh();
        setBanner({
          type: 'success',
          text:
            res.jobs.length > 0
              ? `Found ${res.jobs.length} live job matches across ${cityQuery || 'India'}.`
              : 'No new openings matched. Try a broader city or role.',
        });
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Search failed. Please try again.' });
    } finally {
      setSearching(false);
      setAiExpanding(false);
    }
  };

  const handleUseMyLocation = () => {
    setGpsStatus('Detecting your location…');
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable in this browser. Type any Indian city or PIN above.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setCityQuery('All India');
        setGpsStatus('Showing nearest jobs in India first');
      },
      () => {
        if (myWorker) {
          setUserCoords({ lat: myWorker.baseLat, lng: myWorker.baseLng });
          setGpsStatus(`Sorted near ${myWorker.baseArea}`);
        } else {
          setGpsStatus('Location access declined. Type any Indian city or PIN above.');
        }
      },
      { timeout: 6000 }
    );
  };

  const applyVoiceTranscript = (rawTranscript: string) => {
    const cleaned = rawTranscript.trim();
    if (!cleaned) {
      setVoiceStatus(null);
      setBanner({
        type: 'error',
        text: 'No speech detected. Speak clearly near the microphone and try again.',
      });
      return;
    }

    const parsed = parseVoiceSearchQuery(cleaned, knownCityNames);
    setSearchQuery(parsed.query);
    if (parsed.city) {
      setCityQuery(parsed.city);
    }
    setSearchedJobs(null);
    setVoiceStatus(null);
    setBanner({
      type: 'success',
      text: parsed.city
        ? `Voice search applied: "${parsed.query || 'All roles'}" in ${parsed.city}.`
        : `Voice search applied: "${parsed.query}".`,
    });
  };

  const startBrowserSpeechFallback = (): boolean => {
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) return false;
    try {
      const recognition = new SpeechRec();
      recognition.lang = currentLanguage.speechLocale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsRecording(true);
        setVoiceStatus(`Listening (${currentLanguage.nativeName})… Speak role or Indian city`);
      };

      recognition.onresult = (event: any) => {
        const spoken = event?.results?.[0]?.[0]?.transcript || '';
        setIsRecording(false);
        speechRecognitionRef.current = null;
        applyVoiceTranscript(spoken);
      };

      recognition.onerror = () => {
        setIsRecording(false);
        setVoiceStatus(null);
        speechRecognitionRef.current = null;
        setBanner({
          type: 'error',
          text: 'Voice recognition could not hear clearly. Please try again or type your search.',
        });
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

  const toggleVoiceSearch = async () => {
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

    setBanner(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      if (!startBrowserSpeechFallback()) {
        setBanner({
          type: 'error',
          text: 'Voice search is not supported in this browser. Type your role or city instead.',
        });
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
        setVoiceStatus('Transcribing your voice search…');
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = String(reader.result || '').split(',')[1] || '';
          if (!base64) {
            setVoiceStatus(null);
            return;
          }
          setSearching(true);
          try {
            const { transcript } = await apiFetch<{ transcript: string }>('/api/ai/transcribe', {
              method: 'POST',
              body: { audioBase64: base64, mimeType: blob.type || 'audio/webm' },
            });
            applyVoiceTranscript(transcript || '');
          } catch (err: any) {
            setVoiceStatus(null);
            if (!startBrowserSpeechFallback()) {
              setBanner({
                type: 'error',
                text: err?.message || 'Voice search failed. Please type your role or city.',
              });
            }
          } finally {
            setSearching(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setVoiceStatus('Listening… Speak job role & Indian city (Hindi/English), then tap Mic to search');
    } catch {
      if (!startBrowserSpeechFallback()) {
        setBanner({
          type: 'error',
          text: 'Microphone access was blocked. Allow microphone permission or type your job search.',
        });
      }
    }
  };

  const handleApplyToJob = async (payload: {
    jobId: number;
    applicantName: string;
    applicantPhone: string;
    applicantGender: string;
    applicantAge: number;
    preferredRole: string;
    applicantLocation: string;
  }) => {
    await apiFetch(`/api/jobs/${payload.jobId}/apply`, {
      method: 'POST',
      body: payload,
    });
    await onRefresh();
    setBanner({
      type: 'success',
      text: 'Application sent! Track HR updates anytime in the Applications tab.',
    });
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-8">
      {banner && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'find' && (
        <div className="space-y-5">
          {/* Quick Employee Feature Hub Switcher (Jobs · Training · Petrol Advance · Rewards) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                {
                  id: 'jobs' as const,
                  label: 'Browse All Jobs',
                  icon: Search,
                  badge: `${filteredJobs.length}`,
                },
                {
                  id: 'digital_chowk' as const,
                  label: '16 Categories · e-Shram & Credit',
                  icon: Landmark,
                  badge: 'S-01–S-16',
                },
                {
                  id: 'training' as const,
                  label: 'Training Videos / PDF / Audio',
                  icon: Film,
                  badge: `${(workspace.trainingMaterials ?? []).length}`,
                },
                {
                  id: 'advances' as const,
                  label: 'Petrol & Travel Advance',
                  icon: Fuel,
                  badge: `${(workspace.advanceRequests ?? []).filter((a) => a.workerUid === workspace.user.uid).length}`,
                },
                {
                  id: 'delivery_docs' as const,
                  label: 'DC / POD / Weighment',
                  icon: Truck,
                  badge: `${(workspace.deliveryDocuments ?? []).length}`,
                },
                {
                  id: 'payslips' as const,
                  label: 'Daily Payslips & Remarks',
                  icon: FileText,
                  badge: `${workerPayslipsCount}`,
                },
                {
                  id: 'rewards' as const,
                  label: 'Leaderboard & Rewards',
                  icon: Trophy,
                  badge: `${(myWorker?.rewardPoints ?? 0).toLocaleString('en-IN')} pts`,
                },
              ].map((hub) => {
                const Icon = hub.icon;
                const active = workerSubView === hub.id;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => setWorkerSubView(hub.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[38px] ${
                      active
                        ? 'bg-[#0F7B58] text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{hub.label}</span>
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {hub.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {workerSubView === 'digital_chowk' && (
            <DigitalChowkFormalHub
              workspace={workspace}
              mode="worker"
              onOpenEkyc={onOpenEkyc}
              onFilterJobsByCategory={(category, query) => {
                setSelectedCategory(category);
                setSelectedCategoryGroup(getCategoryGroupId(category));
                if (query) setSearchQuery('');
                setSilentPwdOnly(false);
                setWomenFlexibleOnly(false);
                setRuralAgriOnly(false);
                setRegulatedCareOnly(false);
                setWorkerSubView('jobs');
              }}
            />
          )}

          {workerSubView === 'training' && (
            <TrainingMediaHub
              mode="worker"
              currentUserUid={workspace.user.uid}
              materials={workspace.trainingMaterials ?? []}
              onRefresh={onRefresh}
            />
          )}

          {workerSubView === 'advances' && (
            <PetrolAdvancePanel
              mode="worker"
              currentUserUid={workspace.user.uid}
              advances={workspace.advanceRequests ?? []}
              verifiedUpiId={workspace.ekyc?.upiId}
              myWorkerProfile={myWorker}
              myApplications={workspace.myApplications}
              shifts={workspace.shifts}
              onRefresh={onRefresh}
              onOpenEkyc={onOpenEkyc}
            />
          )}

          {workerSubView === 'delivery_docs' && (
            <DeliveryDocumentsPanel
              mode="worker"
              workspace={workspace}
              onRefresh={onRefresh}
              onNotify={(msg) => setBanner(msg)}
            />
          )}

          {workerSubView === 'payslips' && (
            <DailyPayslipsPanel
              mode="worker"
              workspace={workspace}
              onGiveRatingRemarks={(target) => setFeedbackTarget(target)}
            />
          )}

          {workerSubView === 'rewards' && (
            <LeaderboardRewardsPanel
              mode="worker"
              currentUserUid={workspace.user.uid}
              myWorkerProfile={myWorker}
              verifiedUpiId={workspace.ekyc?.upiId}
              leaderboard={workspace.leaderboard ?? []}
              redemptions={workspace.myRewardRedemptions ?? []}
              recentReviews={workspace.workReviews ?? []}
              onRefresh={onRefresh}
              onOpenEkyc={onOpenEkyc}
            />
          )}

          {workerSubView === 'jobs' && (
            <>
          {/* Persistent ON DUTY · Heading Home Corridor · Neighborhood-Lock (1-3 km) · Hometown Radar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={onDuty}
                  onClick={() => setOnDuty((v) => !v)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-extrabold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    onDuty
                      ? 'bg-[#0F7B58] text-white border-[#0F7B58] shadow-xs'
                      : 'bg-slate-100 text-slate-600 border-slate-300'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${onDuty ? 'bg-emerald-200' : 'bg-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{onDuty ? 'ON DUTY · Live 5 km Alerts' : 'OFFLINE · Paused'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={headingHomeActive}
                  onClick={() => {
                    const next = !headingHomeActive;
                    setHeadingHomeActive(next);
                    if (next) {
                      setNeighborhoodLockActive(false);
                      setHometownRadarCity('');
                      setBanner({
                        type: 'success',
                        text: `Heading Home corridor active toward ${homeAreaLabel}. Shifts along your return route are prioritized with multi-stop navigation.`,
                      });
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    headingHomeActive
                      ? 'bg-[#1E2A4A] text-white border-[#1E2A4A] shadow-xs'
                      : 'bg-indigo-50/70 text-indigo-950 border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Heading Home</span>
                </button>

                <button
                  type="button"
                  aria-pressed={neighborhoodLockActive}
                  onClick={() => {
                    const next = !neighborhoodLockActive;
                    setNeighborhoodLockActive(next);
                    if (next) {
                      setHeadingHomeActive(false);
                      setHometownRadarCity('');
                      setRadarRadiusKm((r) => Math.min(3, Math.max(1, r)));
                      setRadar5KmOnly(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    neighborhoodLockActive
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-amber-50/70 text-amber-950 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Neighborhood-Lock (1–3 km)</span>
                </button>

                <button
                  type="button"
                  aria-pressed={silentPwdOnly}
                  onClick={() => setSilentPwdOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    silentPwdOnly
                      ? 'bg-violet-700 text-white border-violet-700 shadow-xs'
                      : 'bg-violet-50/80 text-violet-950 border-violet-200 hover:bg-violet-100'
                  }`}
                >
                  <EarOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Silent / PwD Shifts</span>
                </button>

                <button
                  type="button"
                  aria-pressed={womenFlexibleOnly}
                  onClick={() => setWomenFlexibleOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    womenFlexibleOnly
                      ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                      : 'bg-rose-50/80 text-rose-950 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Women Flexible</span>
                </button>

                <button
                  type="button"
                  aria-pressed={ruralAgriOnly}
                  onClick={() => setRuralAgriOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    ruralAgriOnly
                      ? 'bg-lime-800 text-white border-lime-800 shadow-xs'
                      : 'bg-lime-50/80 text-lime-950 border-lime-300 hover:bg-lime-100'
                  }`}
                >
                  <Sprout className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rural &amp; Agri Crew</span>
                </button>

                <button
                  type="button"
                  aria-pressed={regulatedCareOnly}
                  onClick={() => setRegulatedCareOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer min-h-[42px] ${
                    regulatedCareOnly
                      ? 'bg-teal-800 text-white border-teal-800 shadow-xs'
                      : 'bg-teal-50/80 text-teal-950 border-teal-200 hover:bg-teal-100'
                  }`}
                >
                  <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Regulated Care (Nurse/ICU)</span>
                </button>
              </div>

              {/* Hometown Radar (Native Place) Secondary Pin Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Train className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                  <span>Hometown Radar:</span>
                </label>
                <select
                  aria-label="Hometown Radar native place selector"
                  value={hometownRadarCity}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHometownRadarCity(val);
                    if (val) {
                      setHeadingHomeActive(false);
                      setNeighborhoodLockActive(false);
                      setRadar5KmOnly(false);
                      setBanner({
                        type: 'success',
                        text: `Hometown Radar switched to ${val} — previewing upcoming daily shifts near your native place before traveling.`,
                      });
                    }
                  }}
                  className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl min-h-[40px]"
                >
                  <option value="">Current City ({cityQuery})</option>
                  {[
                    'Patna',
                    'Gorakhpur',
                    'Warangal',
                    'Salem',
                    'Lucknow',
                    'Jaipur',
                    'Varanasi',
                    'Indore',
                    'Nagpur',
                    'Coimbatore',
                    'Bhubaneswar',
                    'Ranchi',
                    'Hyderabad',
                    'Mumbai',
                    'Bengaluru',
                    'Delhi',
                    'Chennai',
                    'Pune',
                    'Kolkata',
                  ].map((town) => (
                    <option key={town} value={town}>
                      Native Place: {town}
                    </option>
                  ))}
                </select>
                {hometownRadarCity && (
                  <button
                    type="button"
                    onClick={() => setHometownRadarCity('')}
                    className="text-xs font-bold text-orange-700 hover:underline cursor-pointer"
                  >
                    Back to Local
                  </button>
                )}
              </div>
            </div>

            {(headingHomeActive || neighborhoodLockActive || hometownRadarCity) && (
              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                {headingHomeActive && (
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <span className="font-bold text-[#1E2A4A]">Return Corridor Target:</span>
                    <input
                      type="text"
                      value={homeAreaLabel}
                      onChange={(e) => setHomeAreaLabel(e.target.value)}
                      placeholder="Saved home area (e.g. Madhapur, Hyderabad)"
                      className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg min-w-[200px] min-h-[36px]"
                    />
                    <span className="text-slate-600">
                      Showing shifts on your way home with 1-tap multi-stop Google Maps routing
                      (Current → Job → Home).
                    </span>
                  </div>
                )}
                {neighborhoodLockActive && (
                  <div className="flex flex-wrap items-center gap-2 text-amber-950">
                    <span className="font-bold">Home-Anchored Micro-Slots (1–3 km):</span>
                    <span>
                      Strict walking/cycling distance from {homeAreaLabel} with guaranteed on-time
                      shift finish for homemakers, students &amp; caregivers.
                    </span>
                  </div>
                )}
                {hometownRadarCity && (
                  <div className="flex flex-wrap items-center gap-2 text-orange-950">
                    <span className="font-bold">Native Place Preview ({hometownRadarCity}):</span>
                    <span>
                      Browse upcoming shifts near your hometown before booking travel home.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4-Step eKYC Status Prompt Banner (Aadhaar + PAN + Bank/UPI + Face) */}
          {!isEkycVerified ? (
            <div className="bg-gradient-to-r from-amber-50 via-orange-50/70 to-emerald-50 border border-amber-300 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-950">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold">Complete 4-Step eKYC &amp; Bank/UPI Verification:</span>{' '}
                  Verify <strong>Aadhaar OTP, PAN Card, Aadhaar-Matched Bank Account &amp; UPI, and Live Face</strong> once to unlock 1-Tap Apply, Petrol Advances &amp; Instant Payouts.
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenEkyc(
                    'Complete Aadhaar OTP, PAN Card, Aadhaar-Matched Bank & UPI, and Live Face Verification to unlock 1-Tap Quick Apply.'
                  )
                }
                className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shrink-0 cursor-pointer min-h-[38px]"
              >
                Verify Aadhaar, Bank &amp; UPI
              </button>
            </div>
          ) : (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
              <div className="inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>
                  4-Step eKYC Verified ({workspace.ekyc?.aadhaarMasked} · {workspace.ekyc?.bankName} · UPI {workspace.ekyc?.upiId} · {workspace.ekyc?.bankNameMatchScore}% Aadhaar Match)
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenEkyc()}
                className="text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
              >
                Update Bank / UPI
              </button>
            </div>
          )}

          {/* Localized Visual Platform Updates (Picture Guide in Your Own Language) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  {visualGuides.heading}
                </h2>
                <p className="text-xs text-slate-600">{visualGuides.subheading}</p>
              </div>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                {currentLanguage.nativeName}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {visualGuides.cards.map((guide) => (
                <div
                  key={guide.id}
                  className="border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between bg-slate-50/50 hover:border-emerald-300 transition-colors"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      <ValidatedImage
                        src={guide.imageUrl}
                        alt={guide.title}
                        className="w-full h-full object-cover"
                        fallbackLabel={guide.badge}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
                      <span className="absolute bottom-2 left-2.5 right-2.5 text-[11px] font-bold text-amber-200 truncate">
                        {guide.badge}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1">
                      <div className="text-xs font-bold text-slate-900 leading-snug">
                        {guide.title}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-3">
                        {guide.description}
                      </p>
                    </div>
                  </div>
                  <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakText(guide.voiceText)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" aria-hidden="true" />
                      <span>{visualGuides.listenLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (guide.actionType === 'ekyc') onOpenEkyc();
                        else if (guide.actionType === 'advance') setWorkerSubView('advances');
                        else if (guide.actionType === 'training') setWorkerSubView('training');
                        else if (guide.actionType === 'rewards') setWorkerSubView('rewards');
                        else {
                          setSelectedCategory('Small Shop / Kirana Helper');
                          setSelectedCategoryGroup('events_retail_staffing');
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-lg cursor-pointer"
                    >
                      Open →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Colorful Pan-India Workforce Photo Hero + Search */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="relative h-40 sm:h-48 w-full overflow-hidden">
              <ValidatedImage
                src={HERO_IMAGES.panIndiaWorkforce}
                alt="Indian workforce across delivery, retail, warehouse, and skilled trades"
                className="w-full h-full object-cover object-center"
                fallbackLabel="Pan-India Verified Jobs"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-teal-800/80 to-indigo-900/75" />
              <div className="absolute inset-0 p-4 sm:p-6 flex flex-col justify-between">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-xl">
                    <div className="text-xs font-semibold text-amber-300 tracking-wide">
                      {t.empHeroKicker}
                    </div>
                    <h1 className="text-xl sm:text-3xl font-bold text-white tracking-tight mt-0.5 [text-wrap:balance]">
                      {t.empHeroTitle}
                    </h1>
                    <p className="text-xs sm:text-sm text-emerald-50/95 mt-1">
                      {t.empHeroSubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-900 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 rounded-xl shadow-sm cursor-pointer min-h-[44px] transition-colors shrink-0"
                  >
                    <Crosshair className="w-4 h-4" aria-hidden="true" />
                    {t.useMyLocation}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4 bg-gradient-to-b from-amber-50/40 via-emerald-50/30 to-white">
              {/* Voice-First Primary Action Bar + 5km Instant Radar Toggle */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleVoiceSearch()}
                  className={`flex-1 inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-bold rounded-xl shadow-sm cursor-pointer min-h-[52px] transition-colors ${
                    isRecording
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  }`}
                >
                  {isRecording ? (
                    <MicOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {isRecording
                      ? `Listening (${currentLanguage.nativeName}) — Tap to Stop`
                      : `Speak to Find Today's Shifts (${currentLanguage.nativeName})`}
                  </span>
                </button>

                <div className="inline-flex p-1 bg-slate-100 rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!userCoords) {
                        handleUseMyLocation();
                      }
                      setRadar5KmOnly(true);
                    }}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer min-h-[44px] transition-colors ${
                      radar5KmOnly
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Strict {radarRadiusKm} km Radar
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadar5KmOnly(false)}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer min-h-[44px] transition-colors ${
                      !radar5KmOnly
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    All Nearby
                  </button>
                </div>
              </div>

              {/* Interactive 1 km – 10 km Hyperlocal & AI Top-5 Radar Slider + Commute Estimator */}
              <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className="shrink-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                      Hyperlocal Radar (1–5 km · up to 10 km AI Scan)
                    </div>
                    <div className="text-xs font-mono tabular-nums font-bold text-slate-900">
                      Within {radarRadiusKm} km · {estimateCommuteByRadiusKm(radarRadiusKm)}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    aria-label="Hyperlocal shift radius in kilometers"
                    value={radarRadiusKm}
                    onChange={(e) => {
                      setRadarRadiusKm(Number(e.target.value));
                      setRadar5KmOnly(true);
                    }}
                    className="flex-1 accent-emerald-700 h-2 cursor-pointer min-w-[110px]"
                  />
                  <span className="text-xs font-mono tabular-nums font-bold text-emerald-800 shrink-0">
                    {radarRadiusKm} km
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer min-h-[36px]"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Auto-Detect GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTaxonomyDrawer((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg cursor-pointer min-h-[36px]"
                  >
                    <span>
                      {showTaxonomyDrawer
                        ? 'Hide Rate Card'
                        : `All ${HYPERLOCAL_ROLES.length} Shift Types & Rates`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Bilingual Graphical Role Carousel (English + Hindi, Zero Typing Required) */}
              <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-2">
                {(
                  [
                    { label: 'Promoter', hi: 'प्रमोटर', cat: 'Field Sales', icon: Megaphone },
                    { label: 'Delivery', hi: 'डिलीवरी', cat: 'Delivery Boy', icon: Bike },
                    { label: 'Driver', hi: 'ड्राइवर', cat: 'Driver', icon: Car },
                    { label: 'Helper', hi: 'हेल्पर', cat: 'Helper', icon: Package },
                    { label: 'Catering', hi: 'केटरिंग', cat: 'Catering / Hotel', icon: Utensils },
                    { label: 'Maid', hi: 'मेड', cat: 'Maid & Home Help', icon: Home },
                    { label: 'Salon', hi: 'सैलून', cat: 'Salon & Barber', icon: Scissors },
                    { label: 'Beauty', hi: 'ब्यूटी', cat: 'Beautician', icon: Sparkles },
                    { label: 'Spa', hi: 'स्पा', cat: 'Spa & Wellness', icon: Sparkles },
                    { label: 'Pet Care', hi: 'पेट केयर', cat: 'Pet Trainer & Groomer', icon: PawPrint },
                    { label: 'Guard', hi: 'गार्ड', cat: 'Security Guard', icon: Shield },
                  ] as const
                ).map(({ label, hi, cat, icon: RoleIcon }) => {
                  const active = selectedCategory.toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setSelectedCategory('All');
                          setSelectedCategoryGroup('all');
                        } else {
                          setSelectedCategory(cat);
                          setSelectedCategoryGroup(getCategoryGroupId(cat));
                        }
                      }}
                      className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1.5 rounded-xl border text-center cursor-pointer min-h-[68px] transition-colors ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300'
                      }`}
                    >
                      <RoleIcon className="w-5 h-5 shrink-0 mb-0.5" aria-hidden="true" />
                      <span className="text-[11px] font-bold leading-tight truncate max-w-full">
                        {label}
                      </span>
                      <span
                        className={`text-[10px] leading-tight truncate max-w-full ${
                          active ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {hi}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Expandable 6-Pillar 5 km Hyperlocal Job Taxonomy & Market Rate Guide */}
              {showTaxonomyDrawer && (
                <div className="bg-white border border-indigo-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        5 km Hyperlocal Micro-Shift Taxonomy &amp; Benchmark Today Payouts
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Tap any role below to filter live shifts in your area
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {HYPERLOCAL_PILLARS.map((pillar) => (
                      <button
                        key={pillar.id}
                        type="button"
                        onClick={() => setTaxonomyPillar(pillar.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer min-h-[36px] ${
                          taxonomyPillar === pillar.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {pillar.shortTag} · {pillar.hindiName}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {HYPERLOCAL_ROLES.filter((r) => r.pillarId === taxonomyPillar).map((role) => (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery(role.title.split(' ')[0]);
                          setSelectedCategory('All');
                          setSelectedCategoryGroup('all');
                          setShowTaxonomyDrawer(false);
                        }}
                        className="text-left border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 rounded-xl p-3 space-y-1 cursor-pointer transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900">{role.title}</div>
                            <div className="text-[11px] text-slate-500">{role.hindiLabel}</div>
                          </div>
                          <span className="text-xs font-bold font-mono tabular-nums text-emerald-700 shrink-0">
                            ₹{role.payoutMinInr}–₹{role.payoutMaxInr}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600">{role.typicalShift}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {role.verification}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runServerSearch(false);
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5"
            >
              <div className="md:col-span-5 relative">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label={t.searchJobPlaceholder}
                    aria-expanded={showSuggestions}
                    aria-autocomplete="list"
                    value={searchQuery}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => window.setTimeout(() => setShowSuggestions(false), 180)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSuggestions(true);
                      setSearchedJobs(null);
                    }}
                    placeholder="Search Beautician, Spa, Spy, Kirana, WFH, Night Shift, Driver…"
                    className="w-full pl-10 pr-12 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E2A4A]/20 focus:border-[#1E2A4A] min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => void toggleVoiceSearch()}
                    aria-label={isRecording ? t.stopVoiceBtn : `${t.voiceSearchBtn} (${currentLanguage.nativeName})`}
                    title={isRecording ? t.stopVoiceBtn : `${t.voiceSearchBtn} (${currentLanguage.nativeName})`}
                    className={`absolute right-1.5 w-9 h-9 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                      isRecording
                        ? 'bg-[#DC2626] text-white'
                        : 'text-[#475569] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {isRecording ? <MicOff className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>

                {showSuggestions && liveSuggestions.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Suggested job searches"
                    className="absolute left-0 right-0 top-[48px] z-30 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-80 overflow-y-auto"
                  >
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                      <span>Suggested Words &amp; Roles</span>
                      <span className="text-emerald-700 font-semibold">Tap to search</span>
                    </div>
                    {liveSuggestions.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySearchSuggestion(item);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 flex items-center justify-between gap-2 border-b border-slate-100 last:border-b-0 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-800">
                          <Search className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md shrink-0">
                          {item.badge}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-4 relative flex items-center">
                <MapPin className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none" aria-hidden="true" />
                <input
                  type="text"
                  aria-label={t.searchCityPlaceholder}
                  list="india-cities-datalist"
                  value={cityQuery}
                  onChange={(e) => {
                    setCityQuery(e.target.value);
                    setSearchedJobs(null);
                  }}
                  placeholder={t.searchCityPlaceholder}
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E2A4A]/20 focus:border-[#1E2A4A] min-h-[44px]"
                />
                <datalist id="india-cities-datalist">
                  <option value="All India" />
                  {INDIA_CITIES.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city}, {c.state}
                    </option>
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-3 flex gap-2">
                <button
                  type="submit"
                  disabled={searching}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#16203A] disabled:opacity-50 cursor-pointer min-h-[44px]"
                >
                  {searching ? t.searchingLabel : t.findJobsBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setWebSearchOpen(true)}
                  title="Search live Indian jobs on the web & post them into our app"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-[#0284C7] text-white rounded-lg hover:bg-[#0369A1] cursor-pointer min-h-[44px] shrink-0"
                >
                  <Globe className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden xl:inline">Web Jobs</span>
                </button>
                <button
                  type="button"
                  onClick={() => void runServerSearch(true)}
                  disabled={aiExpanding}
                  title="Discover live jobs in any Indian town, district, or PIN"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px] shrink-0"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden 2xl:inline">{aiExpanding ? t.searchingLabel : t.aiIndiaBtn}</span>
                </button>
              </div>
            </form>

            {voiceStatus && (
              <div role="status" className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 font-medium flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{voiceStatus}</span>
                </span>
                {isRecording && (
                  <button
                    type="button"
                    onClick={() => void toggleVoiceSearch()}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-red-600 text-white rounded-md hover:bg-red-700 cursor-pointer shrink-0"
                  >
                    {t.stopVoiceBtn}
                  </button>
                )}
              </div>
            )}

            {gpsStatus && (
              <div className="text-xs text-[#0F7B58] font-medium flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{gpsStatus}</span>
              </div>
            )}

            {/* 1-Tap Suggested Search Words Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0 pr-1">
                Suggested:
              </span>
              {QUICK_SUGGESTED_WORDS.map((word) => {
                const isActive =
                  (word.query && searchQuery.toLowerCase() === word.query.toLowerCase()) ||
                  (word.workType && selectedJobType === word.workType && !word.query);
                return (
                  <button
                    key={word.label}
                    type="button"
                    onClick={() => {
                      setSearchQuery(word.query);
                      setSelectedJobType(word.workType ?? 'all');
                      setSelectedCategory('All');
                      setSelectedCategoryGroup('all');
                      setSearchedJobs(null);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-full border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-50 hover:border-amber-400'
                    }`}
                  >
                    {word.label}
                  </button>
                );
              })}
            </div>

            {/* All Job Times & Shift Schedules Strip + Quick Cities */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {WORK_TYPES.map((wt) => {
                  const localizedWtLabel =
                    wt.id === 'all'
                      ? t.workTypeAll
                      : wt.id === 'full_time'
                        ? t.workTypeFullTime
                        : wt.id === 'daily_wage'
                          ? t.workTypeDailyWage
                          : wt.id === 'micro_slot'
                            ? t.workTypeMicroSlot
                            : wt.id === 'part_time'
                              ? t.workTypePartTime
                              : wt.label;
                  return (
                    <button
                      key={wt.id}
                      type="button"
                      aria-pressed={selectedJobType === wt.id}
                      onClick={() => setSelectedJobType(wt.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer min-h-[36px] ${
                        selectedJobType === wt.id
                          ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                          : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {localizedWtLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
                {['All India', 'Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi', 'Chennai', 'Pune', 'Kolkata'].map(
                  (city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => {
                        setCityQuery(city);
                        setSearchedJobs(null);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                        cityQuery.toLowerCase() === city.toLowerCase()
                          ? 'bg-[#ECFDF5] text-[#0F7B58] font-semibold'
                          : 'text-[#475569] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {city}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Structured Categorization: Step 1 Industry Groups -> Step 2 Exact Role Categories with Live Counts */}
            <div className="space-y-2 pt-1 border-t border-slate-200/70">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryGroup('all');
                    setSelectedCategory('All');
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedCategoryGroup === 'all'
                      ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'
                  }`}
                >
                  All Sectors ({baseJobs.length})
                </button>
                {JOB_CATEGORY_GROUPS.map((group) => {
                  const active = selectedCategoryGroup === group.id;
                  const count = groupCounts[group.id] || 0;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategoryGroup(active ? 'all' : group.id);
                        setSelectedCategory('All');
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'
                      }`}
                    >
                      {getLocalizedSectorLabel(group.id, group.label, lang)} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === 'All'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50/70 hover:border-emerald-300'
                  }`}
                >
                  All Roles
                </button>
                {visibleSubCategories.map((cat) => {
                  const count = categoryCounts[cat] || 0;
                  const locCat = getLocalizedCategory(cat, lang);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setSelectedCategoryGroup(getCategoryGroupId(cat));
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50/70 hover:border-emerald-300'
                      }`}
                    >
                      {locCat.label}
                      {count > 0 ? ` (${count})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          </div>

          {/* 16-Second Official English & Hindi Worker Explainer Videos */}
          <WorkerExplainerVideos
            compact
            onCtaClick={() => {
              const topJob = filteredJobs[0] ?? baseJobs[0] ?? null;
              if (topJob) {
                setInstantLockJob(topJob);
              }
            }}
            ctaLabel="Accept Top Nearby Shift"
          />

          {/* 30-Second Localized Onboarding Video Reels (Zomato Partner Style) */}
          <OnboardingVideoReels
            onAcceptFirstShift={() => {
              const topJob = filteredJobs[0] ?? baseJobs[0] ?? null;
              if (topJob) {
                setInstantLockJob(topJob);
              }
            }}
          />

          {/* Visual Job Category Photo Cards */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Explore {VISUAL_CATEGORY_CARDS.length} Popular Job Categories
                </h2>
                <span className="text-xs font-medium text-emerald-700 hidden sm:inline">
                  Tap any photo to filter live openings
                </span>
              </div>
              {(selectedCategory !== 'All' || selectedCategoryGroup !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSelectedCategoryGroup('all');
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Show all categories
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {VISUAL_CATEGORY_CARDS.map((card) => {
                const active = selectedCategory.toLowerCase() === card.category.toLowerCase();
                const localized = getLocalizedCategory(card.category, lang);
                return (
                  <button
                    key={card.category}
                    type="button"
                    onClick={() => {
                      if (active) {
                        setSelectedCategory('All');
                        setSelectedCategoryGroup('all');
                      } else {
                        setSelectedCategory(card.category);
                        setSelectedCategoryGroup(getCategoryGroupId(card.category));
                      }
                    }}
                    className={`group relative h-28 sm:h-32 rounded-xl overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md ${
                      active
                        ? `ring-2 ${card.ringColor} ring-offset-2 shadow-sm`
                        : 'border border-slate-200'
                    }`}
                  >
                    <ValidatedImage
                      src={card.imageUrl}
                      alt={localized.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      fallbackLabel={localized.label}
                    />
                    <div className={`absolute inset-0 bg-gradient-to-t ${card.tintClass}`} />
                    <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                      <div className="text-xs font-bold leading-tight">{localized.label}</div>
                      <div className="text-[10px] text-white/90 truncate mt-0.5">
                        {localized.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-xs sm:text-sm text-[#475569]">
              Showing{' '}
              <span className="font-semibold font-mono tabular-nums text-[#0F172A]">
                {filteredJobs.length}
              </span>{' '}
              verified jobs in{' '}
              <span className="font-semibold text-[#0F172A]">
                {cityQuery.trim() || 'All India'}
              </span>
            </div>

            <div className="flex lg:hidden items-center bg-white border border-[#CBD5E1] rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setMobileViewMode('list')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mobileViewMode === 'list' ? 'bg-[#1E2A4A] text-white' : 'text-[#475569]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setMobileViewMode('map')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mobileViewMode === 'map' ? 'bg-[#1E2A4A] text-white' : 'text-[#475569]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Map
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div
              className={`lg:col-span-7 space-y-3 ${
                mobileViewMode === 'map' ? 'hidden lg:block' : 'block'
              }`}
            >
              {filteredJobs.length === 0 ? (
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center space-y-3">
                  <div className="text-base font-semibold text-[#0F172A]">
                    No local listings matched &ldquo;{searchQuery || cityQuery}&rdquo; yet
                  </div>
                  <p className="text-xs text-[#475569] max-w-md mx-auto">
                    We can instantly search openings in any Indian town, district, or PIN code and
                    add them to your list.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setWebSearchOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#0284C7] text-white rounded-lg hover:bg-[#0369A1] cursor-pointer min-h-[44px]"
                    >
                      <Globe className="w-4 h-4" aria-hidden="true" />
                      <span>Search Web &amp; Post Jobs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void runServerSearch(true)}
                      disabled={aiExpanding}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px]"
                    >
                      <Sparkles className="w-4 h-4" />
                      {aiExpanding
                        ? 'Searching across India…'
                        : `Search Live Jobs in ${cityQuery || 'India'}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setCityQuery('All India');
                        setSelectedCategory('All');
                        setSelectedCategoryGroup('all');
                        setSelectedJobType('all');
                        setSearchedJobs(null);
                      }}
                      className="px-4 py-2.5 text-xs font-medium bg-white border border-[#CBD5E1] text-[#0F172A] rounded-lg hover:bg-[#F8FAFC] cursor-pointer min-h-[44px]"
                    >
                      Reset Filters
                    </button>
                  </div>
                </div>
              ) : (
                filteredJobs.map((job, idx) => {
                  const isSelected = selectedJobId === job.id;
                  const visual = getJobCategoryVisual(job.category, job.title);
                  const todayRates = computeTodayShiftRates(job);
                  const delayClass = `job-card-delay-${Math.min(idx, 8)}`;

                  return (
                    <div
                      key={job.id}
                      onClick={() => setSelectedJobId(job.id)}
                      className={`group job-listing-card ${delayClass} bg-white border rounded-2xl overflow-hidden cursor-pointer ${
                        isSelected
                          ? 'border-[#0F7B58] ring-2 ring-[#0F7B58]/15 shadow-lg'
                          : 'border-slate-200 hover:border-emerald-300 hover:shadow-lg'
                      }`}
                    >
                      <div className={`h-1 w-full bg-gradient-to-r ${visual.gradientBar}`} />
                      <div className="p-4">
                      <div className="flex items-start gap-3.5">
                        {/* Category Workplace Photo */}
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 border border-slate-200 shadow-xs">
                          <ValidatedImage
                            src={visual.imageUrl}
                            alt={visual.alt}
                            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                            fallbackLabel={job.category}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                                <span className={`font-semibold ${visual.accentText}`}>
                                  {job.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-slate-900">{job.companyName}</span>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 font-semibold inline-flex items-center gap-0.5">
                                  <Lock className="w-3 h-3" aria-hidden="true" />
                                  UPI Escrow Locked
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-slate-900 mt-0.5 leading-snug">
                                {job.title}
                              </h3>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
                                ₹{todayRates.fullDay}/day
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-600">
                                2-hr ₹{todayRates.slot2Hr} · 4-hr ₹{todayRates.slot4Hr}
                              </div>
                            </div>
                          </div>

                          <div className="mt-2 text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-orange-500" />
                              {job.locality}, {job.city}
                            </span>
                            {typeof job.distanceKm === 'number' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                                  {job.distanceKm} km away
                                </span>
                              </>
                            )}
                            {headingHomeActive && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums font-bold text-[#1E2A4A]">
                                  {job.isOnWayHome
                                    ? `On your way home · ${job.distToHomeKm} km from home`
                                    : `${job.distToHomeKm} km from home`}
                                </span>
                              </>
                            )}
                            {neighborhoodLockActive && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums font-bold text-amber-800">
                                  Finishes on time · ~{Math.max(4, Math.round(job.distToHomeKm * 12))} min walk home
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{job.shiftTiming}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-700 font-medium">
                              150 m / 50 m Dual GPS + OTP
                            </span>
                          </div>

                          {Array.isArray(job.openingLocations) && job.openingLocations.length > 0 && (
                            <div className="mt-1.5 text-[11px] text-sky-900 bg-sky-50/80 border border-sky-200 rounded-lg px-2.5 py-1.5">
                              <span className="font-bold">Opening Sites: </span>
                              {job.openingLocations
                                .slice(0, 3)
                                .map((loc) => `#${loc.openingNo} ${loc.label} (${loc.locality})`)
                                .join(' · ')}
                              {job.openingLocations.length > 3
                                ? ` +${job.openingLocations.length - 3} more`
                                : ''}
                            </div>
                          )}

                          {(() => {
                            const chowk = classifyJobDigitalChowkProfile(job);
                            const tierTone =
                              chowk.tier === 'high'
                                ? 'text-indigo-900 bg-indigo-50 border-indigo-200'
                                : chowk.tier === 'low'
                                  ? 'text-lime-900 bg-lime-50 border-lime-300'
                                  : 'text-emerald-900 bg-emerald-50 border-emerald-200';
                            return (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className={`font-bold px-2 py-0.5 rounded border ${tierTone}`}>
                                  {chowk.tierShortLabel}
                                </span>
                                {chowk.isSilentPwdFriendly && (
                                  <span className="font-bold px-2 py-0.5 rounded border text-violet-900 bg-violet-50 border-violet-200">
                                    Silent / PwD Accessible · Zero Calls
                                  </span>
                                )}
                                {chowk.isRuralAgri && (
                                  <span className="font-bold px-2 py-0.5 rounded border text-lime-950 bg-lime-100/70 border-lime-300">
                                    Rural Migrant Crew · Voice/SMS OTP
                                  </span>
                                )}
                                {chowk.requiresPrescription && (
                                  <span className="font-bold px-2 py-0.5 rounded border text-teal-900 bg-teal-50 border-teal-200">
                                    INC Reg + Doctor Rx Verified
                                  </span>
                                )}
                              </div>
                            );
                          })()}

                          {job.advanceAvailable && (job.advanceMaxInr ?? 300) > 0 && (
                            <div className="mt-1.5 text-[11px] font-semibold text-orange-800 inline-flex items-center gap-1">
                              <Fuel className="w-3 h-3 text-orange-600" aria-hidden="true" />
                              <span>Petrol &amp; Travel Advance up to ₹{job.advanceMaxInr ?? 300}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 4 Clear Explanatory Pictures right on the Job Card */}
                      <JobCardPictureCues
                        job={job}
                        fullDayPay={todayRates.fullDay}
                        onOpenPictures={(e) => {
                          e.stopPropagation();
                          setDetailJob(job);
                        }}
                      />

                      <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-slate-600">
                          Instant 15-min match · {job.positions} slots · Zero off-platform cash risk
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              speakText(
                                `${job.title} at ${job.companyName}, ${job.locality}, ${job.city}. Guaranteed today payout ${todayRates.fullDay} rupees full day, or ${todayRates.slot2Hr} rupees for 2 hours. Pre-funded UPI escrow protected.`
                              );
                            }}
                            aria-label={`${t.listenJob}: ${job.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-lg hover:bg-indigo-100 min-h-[40px] cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                            <span>{t.listenJob}</span>
                          </button>
                          {headingHomeActive ? (
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                                userCoords
                                  ? `${userCoords.lat},${userCoords.lng}`
                                  : `${myWorker?.baseLat ?? 17.4483},${myWorker?.baseLng ?? 78.3915}`
                              )}&waypoints=${encodeURIComponent(
                                `${job.lat},${job.lng}`
                              )}&destination=${encodeURIComponent(
                                `${homeAnchorCoords.lat},${homeAnchorCoords.lng}`
                              )}&travelmode=driving`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#162039] min-h-[40px]"
                            >
                              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Route via Job → Home</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedJobId(job.id);
                                setNavTargetJobId(job.id);
                                setMobileViewMode('map');
                                window.setTimeout(() => {
                                  mapContainerRef.current?.scrollIntoView({
                                    behavior: 'smooth',
                                    block: 'nearest',
                                  });
                                }, 60);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-blue-50 border border-blue-200 text-blue-800 rounded-lg hover:bg-blue-100 min-h-[40px] cursor-pointer"
                            >
                              <Navigation className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                              <span>Navigate</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailJob(job);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 min-h-[40px] cursor-pointer"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInstantLockJob(job);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg cursor-pointer min-h-[42px] bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
                          >
                            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Accept Shift · ₹{todayRates.slot2Hr}+</span>
                          </button>
                        </div>
                      </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div
              ref={mapContainerRef}
              className={`lg:col-span-5 lg:sticky lg:top-20 ${
                mobileViewMode === 'list' ? 'hidden lg:block' : 'block'
              }`}
            >
              <PanIndiaJobMap
                jobs={filteredJobs}
                selectedJobId={selectedJobId}
                onSelectJob={(job) => setSelectedJobId(job.id)}
                onOpenDetail={(job) => setDetailJob(job)}
                userCoords={userCoords}
                onRequestGps={handleUseMyLocation}
                navigateJobId={navTargetJobId}
                onClearNavigation={() => setNavTargetJobId(null)}
                cityFocusLabel={cityQuery.trim() || 'All India'}
                heightClass="h-[460px]"
              />
            </div>
          </div>

          {/* Responsive Masonry Worksite & Workforce Photo Gallery */}
          <MasonryImageGallery
            images={galleryImages}
            captions={WORKFORCE_GALLERY_CAPTIONS}
            title="Verified Worksites & Role Gallery"
            subtitle="Inspect real workplaces across India. Click any photo to view full-screen or jump directly to matching jobs."
            allowCustomUrl
            customUrls={customGalleryUrls}
            onAddImageUrl={(url) => setCustomGalleryUrls((prev) => [url, ...prev])}
            onRemoveImageUrl={(url) =>
              setCustomGalleryUrls((prev) => prev.filter((item) => item !== url))
            }
            onFilterByCategory={(cat) => {
              if (cat !== 'Workforce') {
                setSelectedCategory(cat);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          />
            </>
          )}
        </div>
      )}

      {activeTab === 'shifts' && (
        <EmployeeShiftsView
          workspace={workspace}
          onRefresh={onRefresh}
          onNotify={setBanner}
          onRateEmployer={(target) => setFeedbackTarget(target)}
        />
      )}

      {activeTab === 'applications' && (
        <div className="space-y-4">
          {/* Live Locked Shift Tracker Shortcut (Replaces Passive HR Waiting) */}
          {myWorker &&
            workspace.shifts.some((s) =>
              s.assignments.some(
                (a) => a.workerId === myWorker.id && a.status !== 'verified_completed'
              )
            ) && (
              <div className="bg-emerald-950 text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Active Locked Shift Ready · Pre-Funded UPI Escrow
                  </div>
                  <div className="text-base font-bold">
                    Navigate to Site &amp; Punch In within 50m GPS Geofence
                  </div>
                  <div className="text-xs text-emerald-100/90">
                    No HR callback wait — open your Live Shift Tracker for turn-by-turn directions,
                    selfie punch-in &amp; 4-digit OTP.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeTab('shifts')}
                  className="px-4 py-2.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl cursor-pointer min-h-[44px] shrink-0"
                >
                  Open Live Shift Tracker →
                </button>
              </div>
            )}

          <EmployeeApplicationsView
            workspace={workspace}
            onBrowseJobs={() => onChangeTab('find')}
            onRateEmployer={(target) => setFeedbackTarget(target)}
          />
        </div>
      )}

      {activeTab === 'profile' && (
        <EmployeeProfileView workspace={workspace} onRefresh={onRefresh} onNotify={setBanner} />
      )}

      {activeTab === 'workspace' && (
        <GoogleWorkspaceHub workspace={workspace} role="worker" onNotify={setBanner} />
      )}

      {detailJob && (
        <JobDetailModal
          job={detailJob}
          workerProfile={myWorker}
          userDisplayName={workspace.user.displayName}
          alreadyApplied={appliedJobIds.has(detailJob.id)}
          ekyc={workspace.ekyc}
          onOpenEkyc={onOpenEkyc}
          onInstantLock={(job) => {
            setDetailJob(null);
            setInstantLockJob(job);
          }}
          onNavigateOnMap={(job) => {
            setDetailJob(null);
            setSelectedJobId(job.id);
            setNavTargetJobId(job.id);
            setMobileViewMode('map');
            window.setTimeout(() => {
              mapContainerRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
              });
            }, 80);
          }}
          onClose={() => setDetailJob(null)}
          onApply={handleApplyToJob}
        />
      )}

      <InstantShiftLockModal
        job={instantLockJob}
        userCoords={userCoords}
        ekyc={workspace.ekyc}
        onClose={() => setInstantLockJob(null)}
        onLocked={async (summaryText) => {
          await onRefresh();
          setBanner({ type: 'success', text: summaryText });
        }}
        onGoToClockIn={() => onChangeTab('shifts')}
        onNavigateToJob={(job) => {
          setSelectedJobId(job.id);
          setNavTargetJobId(job.id);
          setMobileViewMode('map');
          window.setTimeout(() => {
            mapContainerRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'nearest',
            });
          }, 80);
        }}
        onOpenEkyc={onOpenEkyc}
      />

      <WorkFeedbackModal
        open={feedbackTarget !== null}
        target={feedbackTarget}
        onClose={() => setFeedbackTarget(null)}
        onSubmitted={async () => {
          await onRefresh();
          setBanner({
            type: 'success',
            text: 'Rating & remarks submitted! +25 Reward Points added to your balance.',
          });
        }}
      />

      <WebJobSearchPostModal
        open={webSearchOpen}
        onClose={() => setWebSearchOpen(false)}
        initialQuery={searchQuery}
        initialCity={cityQuery}
        initialCategory={selectedCategory}
        onJobsPosted={async (summaryText) => {
          setSearchedJobs(null);
          await onRefresh();
          setBanner({ type: 'success', text: summaryText });
        }}
      />
      {/* WhatsApp-Style Floating Voice-First Mic FAB (Hindi / Telugu / Tamil / Marathi) */}
      {activeTab === 'find' && (
        <button
          type="button"
          onClick={() => void toggleVoiceSearch()}
          aria-label={
            isRecording
              ? 'Stop voice search'
              : `Speak to search shifts in ${currentLanguage.nativeName}`
          }
          title={
            isRecording
              ? 'Tap to stop listening'
              : `Speak in ${currentLanguage.nativeName} (e.g. "Kirana helper chahiye")`
          }
          className={`fixed bottom-20 lg:bottom-6 right-5 z-40 w-14 h-14 rounded-full shadow-lg flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
            isRecording
              ? 'bg-red-600 hover:bg-red-700 text-white ring-4 ring-red-200 animate-pulse'
              : 'bg-[#0F7B58] hover:bg-[#0B6346] text-white ring-4 ring-emerald-200/80'
          }`}
        >
          {isRecording ? (
            <MicOff className="w-6 h-6" aria-hidden="true" />
          ) : (
            <Mic className="w-6 h-6" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
};
