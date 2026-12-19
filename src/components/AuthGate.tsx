import React, { useEffect, useState } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import {
  Bike,
  Briefcase,
  Building2,
  CheckCircle2,
  FileText,
  HeartPulse,
  KeyRound,
  Landmark,
  Lock,
  MapPin,
  PhoneCall,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sprout,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import { ONBOARDING_TIER_MATRIX } from '../lib/hyperlocalTaxonomy.ts';
import {
  CATALOGUE_DOMAINS,
  INDIA_MICRO_SERVICES_CATALOGUE,
} from '../lib/microServicesCatalogue.ts';
import {
  clearPhoneRecaptcha,
  confirmFirebasePhoneOtp,
  sendFirebasePhoneOtp,
  setPhoneSession,
  signInWithGoogleWorkspace,
  type PhoneOtpSession,
} from '../lib/firebase.ts';
import type { UserRole } from '../types/kaamnear.ts';
import {
  HERO_IMAGES,
  WORKFORCE_GALLERY_CAPTIONS,
  WORKFORCE_GALLERY_URLS,
} from '../lib/jobVisuals.ts';
import { ValidatedImage } from './ValidatedImage.tsx';
import { MasonryImageGallery } from './MasonryImageGallery.tsx';
import { LegalComplianceModal, type LegalTab } from './LegalComplianceModal.tsx';
import { OnboardingVideoReels } from './OnboardingVideoReels.tsx';
import { WorkerExplainerVideos } from './WorkerExplainerVideos.tsx';
import { DailyJobsLogo } from './DailyJobsLogo.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { SUPPORTED_LANGUAGES, useI18n } from '../lib/i18n.tsx';
import { LanguageAccessibilityControl } from './LanguageAccessibilityControl.tsx';
import { HowItWorksPictureStrip } from './VisualDescriptionStory.tsx';

interface AuthGateProps {
  selectedPortalRole?: UserRole;
  onSelectPortalRole?: (role: UserRole) => void;
  onOpenPoliceHelpline?: () => void;
  onOpenLegalTab?: (tab: LegalTab) => void;
  onPhoneSessionReady?: (session: PhoneOtpSession, intendedRole: UserRole) => void;
  onRequestAdminLogin?: () => void;
}

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

export const AuthGate: React.FC<AuthGateProps> = ({
  selectedPortalRole = 'worker',
  onSelectPortalRole,
  onOpenPoliceHelpline,
  onOpenLegalTab,
  onPhoneSessionReady,
  onRequestAdminLogin,
}) => {
  const { lang, setLang, t } = useI18n();
  const [portalChoice, setPortalChoice] = useState<UserRole>(selectedPortalRole);
  const [authMethod, setAuthMethod] = useState<'phone' | 'google'>('phone');
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localLegalTab, setLocalLegalTab] = useState<LegalTab | null>(null);
  const [customGalleryUrls, setCustomGalleryUrls] = useState<string[]>([]);

  const handleChoosePortal = (next: UserRole) => {
    setPortalChoice(next);
    onSelectPortalRole?.(next);
    setError(null);
    if (next === 'worker') {
      setAuthMethod('phone');
    }
  };

  // Phone Number OTP Login state
  const [phoneDigits, setPhoneDigits] = useState('');
  const [phoneDisplayName, setPhoneDisplayName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpProviderMode, setOtpProviderMode] = useState<'firebase' | 'server'>('firebase');
  const [firebaseConfirmation, setFirebaseConfirmation] = useState<ConfirmationResult | null>(null);
  const [serverPreviewOtp, setServerPreviewOtp] = useState<string | null>(null);
  const [otpStatusNote, setOtpStatusNote] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    return () => {
      clearPhoneRecaptcha();
    };
  }, []);

  const openLegal = (tab: LegalTab) => {
    if (onOpenLegalTab) {
      onOpenLegalTab(tab);
    } else {
      setLocalLegalTab(tab);
    }
  };

  const galleryImages = [...customGalleryUrls, ...WORKFORCE_GALLERY_URLS];

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogleWorkspace(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google Sign-In.';
      setError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleAdminConsoleSignIn = async () => {
    onRequestAdminLogin?.();
    await handleGoogleSignIn();
  };

  const handleSendPhoneOtp = async () => {
    setError(null);
    setOtpStatusNote(null);
    setServerPreviewOtp(null);

    const cleaned = phoneDigits.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      setError('Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).');
      return;
    }

    const phoneE164 = `+91${cleaned}`;
    setSendingOtp(true);

    // 1) Try native Firebase Phone Auth SMS OTP first
    try {
      const confirmation = await sendFirebasePhoneOtp(phoneE164, 'dailyjobs-phone-recaptcha');
      setFirebaseConfirmation(confirmation);
      setOtpProviderMode('firebase');
      setOtpSent(true);
      setResendCooldown(30);
      setOtpStatusNote(`6-digit SMS OTP sent to +91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)} via Firebase Auth.`);
      setSendingOtp(false);
      return;
    } catch (fbErr: unknown) {
      clearPhoneRecaptcha();
      const code =
        typeof fbErr === 'object' && fbErr !== null && 'code' in fbErr
          ? String((fbErr as { code?: unknown }).code)
          : '';
      const isConfigPending =
        code === 'auth/operation-not-allowed' ||
        code === 'auth/billing-not-enabled' ||
        code === 'auth/unauthorized-domain' ||
        code === 'auth/captcha-check-failed' ||
        code === 'auth/invalid-app-credential' ||
        code === 'auth/missing-client-identifier' ||
        code === 'auth/internal-error' ||
        !code;

      if (!isConfigPending && code === 'auth/too-many-requests') {
        setError('Too many SMS requests for this number. Please wait a few minutes and try again.');
        setSendingOtp(false);
        return;
      }

      // 2) Graceful Server-Verified OTP fallback so Phone OTP Login works immediately before Firebase Console Phone toggle is enabled
      try {
        const res = await fetch('/api/auth/phone/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: cleaned,
            displayName: phoneDisplayName.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          sent?: boolean;
          formattedPhone?: string;
          previewOtp?: string;
          error?: string;
        };
        if (!res.ok || !data.sent) {
          setError(data.error || 'Could not send OTP right now. Please try again.');
        } else {
          setFirebaseConfirmation(null);
          setOtpProviderMode('server');
          setOtpSent(true);
          setResendCooldown(25);
          setServerPreviewOtp(data.previewOtp || null);
          setOtpStatusNote(
            `Instant verification OTP generated for ${data.formattedPhone || phoneE164}. (Enable Phone sign-in in Firebase Console for carrier SMS delivery.)`
          );
        }
      } catch {
        setError('Unable to reach the OTP verification service. Please retry.');
      } finally {
        setSendingOtp(false);
      }
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanedOtp = otpInput.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setError('Enter the exact 6-digit OTP to verify your mobile number.');
      return;
    }

    setVerifyingOtp(true);
    try {
      if (otpProviderMode === 'firebase' && firebaseConfirmation) {
        await confirmFirebasePhoneOtp(firebaseConfirmation, cleanedOtp, phoneDisplayName);
        return;
      }

      const res = await fetch('/api/auth/phone/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneDigits.replace(/\D/g, ''),
          otp: cleanedOtp,
          displayName: phoneDisplayName.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        token?: string;
        session?: {
          uid: string;
          phoneNumber: string;
          displayName: string;
          email: string;
        };
        error?: string;
      };
      if (!res.ok || !data.verified || !data.token || !data.session) {
        setError(data.error || 'OTP verification failed. Please check the 6-digit code.');
        return;
      }

      const nextSession: PhoneOtpSession = {
        uid: data.session.uid,
        phoneNumber: data.session.phoneNumber,
        displayName: data.session.displayName,
        email: data.session.email,
        token: data.token,
      };
      setPhoneSession(nextSession);
      onSelectPortalRole?.(portalChoice);
      onPhoneSessionReady?.(nextSession, portalChoice);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Invalid or expired OTP code. Please try again.';
      setError(msg);
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-emerald-50/40 to-sky-50/75 flex flex-col">
      <a href="#main-content" className="skip-link">
        {t.skipToMain}
      </a>
      {/* Invisible reCAPTCHA container for Firebase Phone Auth */}
      <div id="dailyjobs-phone-recaptcha" className="sr-only" />

      {/* Vibrant Multicolor India-Inspired Top Accent Ribbon */}
      <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-rose-500 via-amber-400 to-emerald-500" />

      {/* Clean 3-Zone Header */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200 h-16 sticky top-0 z-30">
        <div className="max-w-7xl h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <a href="#main-content" className="inline-flex items-center shrink-0">
            <DailyJobsLogo brandName={t.brandName} tagline="Connecting Careers" size="md" />
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingAllIndia}
            </a>
            <a
              href="#employee-benefits"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingForEmployees}
            </a>
            <a
              href="#employer-benefits"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingForEmployers}
            </a>
            <a
              href="#explainer-videos"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Videos
            </a>
            <a
              href="#workforce-gallery"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingGallery}
            </a>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleChoosePortal('worker');
                setAuthMethod('phone');
                document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                portalChoice === 'worker'
                  ? 'bg-[#0F7B58] text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <Bike className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Employee</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleChoosePortal('employer');
                document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                portalChoice === 'employer'
                  ? 'bg-[#1E2A4A] text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-900 border border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Employer</span>
            </button>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleAdminConsoleSignIn}
              disabled={signingIn}
              aria-label="Admin Console"
              title="Admin Console"
              className="inline-flex items-center justify-center w-9 h-9 text-amber-400 bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors shrink-0 disabled:opacity-60 cursor-pointer shadow-xs"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8 space-y-6 focus:outline-none"
      >
        {/* Prominent Top Banners (Employee & Employer Quick Launch) */}
        <section
          aria-label="DailyJobs highlights"
          className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          <button
            type="button"
            onClick={() => {
              handleChoosePortal('worker');
              setAuthMethod('phone');
              document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-left rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-[#0F7B58] to-teal-600 text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer flex items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                Employee Portal · Zero Fees
              </div>
              <div className="text-base sm:text-lg font-extrabold leading-tight">
                Find 5 km Daily Shifts &amp; Same-Day UPI Pay
              </div>
              <div className="text-xs text-emerald-50/90">
                Tap for passwordless +91 OTP login &amp; Voice Saathi
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Bike className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              handleChoosePortal('employer');
              document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-left rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-[#1E2A4A] to-indigo-700 text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer flex items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                Employer Portal · ₹0 Listing Fee
              </div>
              <div className="text-base sm:text-lg font-extrabold leading-tight">
                Hire Verified Workers in 15 Mins with Geofence
              </div>
              <div className="text-xs text-indigo-100/90">
                Shop OTP or Google SSO · AI Shift Copilot &amp; PA Escrow
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6 text-amber-300" aria-hidden="true" />
            </div>
          </button>
        </section>

        {/* AI Features Highlight Strip on Top */}
        <section
          aria-label="Built-in AI features"
          className="bg-gradient-to-r from-slate-900 via-indigo-950 to-emerald-950 text-white rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
            </span>
            <div>
              <div className="text-xs font-extrabold tracking-wide uppercase text-amber-300">
                AI Built-In · Live on Top
              </div>
              <div className="text-[11px] text-white/80">
                Voice, Camera OCR &amp; Safety Audit powered into every portal
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs flex-1 lg:max-w-3xl">
            <button
              type="button"
              onClick={() => {
                handleChoosePortal('worker');
                setAuthMethod('phone');
                document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="font-bold text-white">Voice Saathi &amp; AI Chat</div>
              <div className="text-[11px] text-emerald-200/90">Hindi / Telugu / English shift search</div>
            </button>
            <button
              type="button"
              onClick={() => {
                handleChoosePortal('employer');
                document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="font-bold text-white">AI Photo OCR Scanner</div>
              <div className="text-[11px] text-indigo-200/90">Auto-reads DC, POD, Weighment &amp; KYC</div>
            </button>
            <button
              type="button"
              onClick={() => {
                handleChoosePortal('employer');
                document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="font-bold text-white">AI Copilot &amp; Safety Audit</div>
              <div className="text-[11px] text-amber-200/90">60s shift creator &amp; IT Rules guard</div>
            </button>
          </div>
        </section>

        {/* Accessible Indian Language & Readability Strip (before sign-in for Employees & Employers) */}
        <div className="bg-white/95 border border-slate-200 rounded-2xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.chooseLanguageLabel}>
            {SUPPORTED_LANGUAGES.map((opt) => {
              const active = opt.code === lang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  lang={opt.code}
                  aria-pressed={active}
                  onClick={() => setLang(opt.code)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
                    active
                      ? 'bg-[#0F7B58] text-white border-[#0F7B58]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.nativeName}
                </button>
              );
            })}
          </div>
          <LanguageAccessibilityControl readAloudContext="landing" />
        </div>

        {/* Unambiguous Two-Portal Visual Gateway Splash (Worker App vs Employer Portal) */}
        <section
          aria-label="Choose your DailyJobs Portal"
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <DailyJobsLogo showText={false} size="lg" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F7B58]">
                  DailyJobs · Hyperlocal 5 km Jobs &amp; Micro-Shifts
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                  Choose Your Dedicated Portal to Continue
                </h1>
              </div>
            </div>
            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#0F7B58]" aria-hidden="true" />
              <span>Strictly Partitioned Worker &amp; Business Accounts</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <button
              type="button"
              onClick={() => handleChoosePortal('worker')}
              className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                portalChoice === 'worker'
                  ? 'bg-emerald-50/90 border-[#0F7B58] shadow-md ring-2 ring-emerald-200'
                  : 'bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#0F7B58] text-white flex items-center justify-center shrink-0">
                  <Bike className="w-6 h-6" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  DailyJobs Partner · Worker App
                </span>
              </div>
              <div>
                <div className="text-lg font-extrabold text-slate-900">
                  I WANT TO WORK / EARN TODAY
                </div>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                  Find nearby 5 km daily shifts, promoter gigs &amp; 2-hour delivery slots with
                  same-day UPI payouts. Passwordless SMS / WhatsApp OTP login.
                </p>
              </div>
              <div className="text-xs font-bold text-[#0F7B58] flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/70">
                <span>5-Step Fast KYC</span>
                <span aria-hidden="true">·</span>
                <span>Zero Passwords</span>
                <span aria-hidden="true">·</span>
                <span>₹0 Worker Fee</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleChoosePortal('employer')}
              className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                portalChoice === 'employer'
                  ? 'bg-indigo-50/90 border-[#1E2A4A] shadow-md ring-2 ring-indigo-200'
                  : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#1E2A4A] text-white flex items-center justify-center shrink-0">
                  <Store className="w-6 h-6" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
                  DailyJobs Business · Employer Console
                </span>
              </div>
              <div>
                <div className="text-lg font-extrabold text-slate-900">
                  I WANT TO HIRE WORKERS
                </div>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                  Post urgent shifts in 60 seconds, hire verified helpers within 15 minutes, set
                  50 m–150 m site geofencing &amp; release UPI escrow upon OTP attendance.
                </p>
              </div>
              <div className="text-xs font-bold text-[#1E2A4A] flex flex-wrap items-center gap-2 pt-2 border-t border-indigo-200/70">
                <span>₹0 Listing Fee</span>
                <span aria-hidden="true">·</span>
                <span>12% Performance Take-Rate</span>
                <span aria-hidden="true">·</span>
                <span>GST / Kirana Ready</span>
              </div>
            </button>
          </div>
        </section>

        {/* 16-Second Official English & Hindi Worker Explainer Videos (Prominent Top Placement) */}
        <WorkerExplainerVideos
          onCtaClick={() => {
            setPortalChoice('worker');
            setAuthMethod('phone');
            document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
          }}
          ctaLabel="Join with Mobile OTP"
        />

        <div id="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-bold text-orange-600 tracking-wide">
              {portalChoice === 'worker'
                ? 'PORTAL 1 · DAILYJOBS PARTNER (LOW-TEXT, VOICE-FIRST, ZERO PASSWORDS)'
                : 'PORTAL 2 · DAILYJOBS BUSINESS (60s SHIFT CREATOR, GEOFENCE & UPI ESCROW)'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
              {portalChoice === 'worker'
                ? 'Start Earning Today Within 5 km — No Passwords Needed'
                : 'Verify Your Shop, Set a 50 m–150 m Geofence & Hire in 15 Mins'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              {portalChoice === 'worker'
                ? 'Choose your regional language above, verify your Indian mobile number via 1-tap OTP, add your UPI ID, and lock nearby 2-hr, 4-hr, or full-day shifts.'
                : 'Sign in with supervisor Mobile OTP or Corporate Google SSO. Validate GSTIN, Shop Act, Udyam MSME, or No-GST Kirana details and pre-fund wages into UPI Escrow.'}
            </p>
          </div>

          <div
            className={`bg-white border-2 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm ${
              portalChoice === 'worker' ? 'border-emerald-200' : 'border-indigo-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {portalChoice === 'worker'
                    ? 'Worker 1-Tap Mobile / WhatsApp OTP Login'
                    : 'Employer Dual Login (Supervisor OTP or Corporate Google SSO)'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {portalChoice === 'worker'
                    ? 'Zero passwords or email required — verify your +91 mobile number in seconds.'
                    : 'Use mobile OTP on the shop floor or Google SSO for HR & GST billing access.'}
                </p>
              </div>
              <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('phone');
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[34px] ${
                    authMethod === 'phone'
                      ? portalChoice === 'worker'
                        ? 'bg-[#0F7B58] text-white shadow-xs'
                        : 'bg-[#1E2A4A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{portalChoice === 'worker' ? 'SMS / WA OTP' : 'Work OTP'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('google');
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[34px] ${
                    authMethod === 'google'
                      ? 'bg-[#1E2A4A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <GoogleGIcon className="w-3.5 h-3.5" />
                  <span>{portalChoice === 'employer' ? 'Corporate SSO' : 'Google'}</span>
                </button>
              </div>
            </div>

            {authMethod === 'phone' ? (
              <form onSubmit={(e) => void handleVerifyPhoneOtp(e)} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {portalChoice === 'worker'
                        ? 'Your Name (Optional)'
                        : 'Business / Shop Name'}
                    </label>
                    <input
                      type="text"
                      value={phoneDisplayName}
                      onChange={(e) => setPhoneDisplayName(e.target.value)}
                      placeholder={
                        portalChoice === 'worker'
                          ? 'e.g. Suresh Yadav'
                          : 'e.g. Sharma Kirana / Sri Sai Mart'
                      }
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      10-Digit Indian Mobile Number *
                    </label>
                    <div className="flex items-stretch">
                      <span className="inline-flex items-center px-3 text-sm font-mono font-bold text-slate-700 bg-slate-100 border border-r-0 border-slate-300 rounded-l-xl">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phoneDigits}
                        onChange={(e) => {
                          setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10));
                          if (otpSent) {
                            setOtpSent(false);
                            setOtpInput('');
                            setServerPreviewOtp(null);
                          }
                        }}
                        placeholder="98200 12345"
                        className="w-full px-3 py-2.5 text-sm font-mono tracking-wider border border-slate-300 rounded-r-xl min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {!otpSent ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={sendingOtp || phoneDigits.length < 10}
                      onClick={() => void handleSendPhoneOtp()}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl transition-colors disabled:opacity-50 cursor-pointer min-h-[44px]"
                    >
                      <Smartphone className="w-4 h-4" aria-hidden="true" />
                      <span>{sendingOtp ? 'Sending 6-Digit OTP…' : 'Send Verification OTP'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={signingIn}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer min-h-[40px]"
                    >
                      <GoogleGIcon className="w-3.5 h-3.5" />
                      <span>Or Sign in with Google</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    {otpStatusNote && (
                      <div className="text-xs text-emerald-900 font-medium leading-relaxed">
                        {otpStatusNote}
                      </div>
                    )}
                    {serverPreviewOtp && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-300 text-xs">
                        <span className="text-slate-700">
                          Your 6-digit Verification OTP:{' '}
                          <strong className="font-mono text-base text-emerald-800 tracking-widest">
                            {serverPreviewOtp}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setOtpInput(serverPreviewOtp)}
                          className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Auto-fill OTP
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-6">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Enter 6-Digit OTP *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="••••••"
                          className="w-full px-3.5 py-2.5 text-base font-mono tracking-[0.3em] text-center bg-white border border-emerald-300 rounded-xl min-h-[44px]"
                        />
                      </div>
                      <div className="sm:col-span-6 flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={verifyingOtp || otpInput.length !== 6}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl disabled:opacity-50 cursor-pointer min-h-[44px]"
                        >
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                          <span>{verifyingOtp ? 'Verifying…' : 'Verify & Login'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={resendCooldown > 0 || sendingOtp}
                          onClick={() => void handleSendPhoneOtp()}
                          className="px-3 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer min-h-[44px] whitespace-nowrap"
                        >
                          {resendCooldown > 0 ? `${resendCooldown}s` : 'Resend'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-1">
                <p className="text-xs text-slate-600 max-w-sm">
                  {t.landingOneAccountDesc} Recommended for Admin Console access and Google Workspace sync.
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-[#3C4043] bg-white hover:bg-[#F8FAFD] border border-[#DADCE0] rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <GoogleGIcon className="w-[18px] h-[18px] shrink-0" />
                  <span>{signingIn ? t.signingIn : t.signInGoogle}</span>
                </button>
              </div>
            )}

            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
              <div
                id="employee-benefits"
                className="p-4 rounded-xl bg-emerald-50/75 border border-emerald-200 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.landingForEmployees}</span>
                </div>
                <ul className="space-y-2 text-xs text-emerald-950">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t.landingEmpBullet1}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t.landingEmpBullet2}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t.landingEmpBullet3}</span>
                  </li>
                </ul>
              </div>

              <div
                id="employer-benefits"
                className="p-4 rounded-xl bg-indigo-50/75 border border-indigo-200 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 uppercase tracking-wider">
                  <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>5 Core Employer Value Pillars</span>
                </div>
                <ul className="space-y-2 text-xs text-indigo-950">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>15-Min Instant Fulfillment</strong> within 5 km +{' '}
                      <strong>Hot Standby Backup Pool</strong> (1 backup per 5 workers, 25-min auto-reassign)
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>150 m + 50 m Dual Geofenced Attendance</strong> with live selfie &amp;
                      4-digit manager OTP
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Pre-Funded UPI Escrow</strong> (2-hr auto-release + 24-hr dispute lock +
                      GST receipts) &amp; <strong>10-Sec 1-Tap Re-Hire</strong>
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Colorful Indian Workforce Photo Gallery */}
        <div className="lg:col-span-6 flex flex-col gap-3.5">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm h-64 sm:h-72">
            <ValidatedImage
              src={HERO_IMAGES.panIndiaWorkforce}
              alt="Smiling Indian delivery, retail, warehouse, and technician workers"
              className="w-full h-full object-cover"
              fallbackLabel="Verified Indian Workforce"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-300">
                  Mumbai · Delhi · Bengaluru · Hyderabad · Pune · Chennai
                </div>
                <div className="text-base sm:text-lg font-bold mt-0.5">
                  Real Local Jobs Across Every City in India
                </div>
              </div>
              <div className="font-mono tabular-nums text-xs font-bold bg-emerald-500/90 text-white px-3 py-1 rounded-lg">
                ₹0 Job Seeker Fee
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              {
                img: HERO_IMAGES.chef,
                title: 'Kitchen & Catering',
                sub: 'Chefs & Events',
                scrim: 'from-rose-950/90 via-rose-800/35 to-transparent',
              },
              {
                img: HERO_IMAGES.solar,
                title: 'Solar & Electrical',
                sub: '₹1,000–₹1,600/day',
                scrim: 'from-orange-950/90 via-orange-700/35 to-transparent',
              },
              {
                img: HERO_IMAGES.healthcare,
                title: 'Clinic & Pharmacy',
                sub: 'Verified Care Staff',
                scrim: 'from-teal-950/90 via-teal-800/35 to-transparent',
              },
              {
                img: HERO_IMAGES.painter,
                title: 'Interior Painting',
                sub: 'Same-Day UPI',
                scrim: 'from-cyan-950/90 via-cyan-800/35 to-transparent',
              },
              {
                img: HERO_IMAGES.carpenter,
                title: 'Master Carpentry',
                sub: 'Skilled Woodwork',
                scrim: 'from-amber-950/90 via-amber-800/35 to-transparent',
              },
              {
                img: HERO_IMAGES.security,
                title: 'Security & Facility',
                sub: '8-Hr OSH Shifts',
                scrim: 'from-indigo-950/90 via-blue-800/35 to-transparent',
              },
            ].map((tile) => (
              <div
                key={tile.title}
                className="group relative h-28 sm:h-32 rounded-2xl overflow-hidden border border-white/80 shadow-sm"
              >
                <ValidatedImage
                  src={tile.img}
                  alt={tile.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  fallbackLabel={tile.title}
                />
                <div className={`absolute inset-0 bg-gradient-to-t ${tile.scrim}`} />
                <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                  <div className="text-xs font-bold leading-tight">{tile.title}</div>
                  <div className="text-[10px] text-amber-200 mt-0.5">{tile.sub}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-gradient-to-r from-emerald-50 via-white to-amber-50 border border-emerald-200/80 rounded-2xl p-4 grid grid-cols-3 gap-4 shadow-sm">
            <div>
              <div className="font-mono tabular-nums text-base font-bold text-slate-900 flex items-center gap-1">
                <MapPin className="w-4 h-4 text-orange-500" />
                <span>28+</span>
              </div>
              <div className="text-[11px] text-slate-600">States &amp; UTs</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-base font-bold text-emerald-700 flex items-center gap-1">
                <Wallet className="w-4 h-4" />
                <span>Same-Day</span>
              </div>
              <div className="text-[11px] text-slate-600">UPI Shift Payout</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-base font-bold text-indigo-700 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" />
                <span>UPI Escrow</span>
              </div>
              <div className="text-[11px] text-slate-600">50 m GPS + OTP</div>
            </div>
          </div>
        </div>
        </div>

        {/* 4 Clear Self-Explanatory Pictures — Understand DailyJobs Without Reading */}
        <HowItWorksPictureStrip />

        {/* Embedded 30-Second Localized Onboarding Video Reels Preview (Worker Portal) */}
        {portalChoice === 'worker' && (
          <OnboardingVideoReels
            onAcceptFirstShift={() => {
              setAuthMethod('phone');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* 5 Core Employer Value Pillars Showcase */}
        <section
          aria-label="5 Core Employer Value Pillars"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                Built for Kirana Stores, Salons, Restaurants, Warehouses &amp; Event Agencies
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                5 Employer Guarantees — Zero Listing Fees, Zero No-Show Chaos
              </h2>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-[#0F7B58]">
              ₹0 Upfront · 12% Only On Verified Work
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              {
                num: '01',
                title: '15-Min Instant Fulfillment',
                desc: '5 km algorithmic radar matches Aadhaar-KYC workers in minutes — zero multi-day HR calls.',
                accent: 'text-emerald-700',
              },
              {
                num: '02',
                title: 'Zero No-Show Shield',
                desc: 'Automated Hot Standby Pool (1 backup per 5 workers @ ₹75) auto-reassigns at 25-min ETA miss.',
                accent: 'text-orange-700',
              },
              {
                num: '03',
                title: 'Dual Geofence Attendance',
                desc: '150 m outer arrival wake + 50 m inner punch-in lock paired with live selfie & 4-digit OTP.',
                accent: 'text-indigo-700',
              },
              {
                num: '04',
                title: 'UPI Escrow & Dispute Lock',
                desc: 'Pre-funded wages with 2-hr auto-release grace, 24-hr in-app dispute hold & GST receipts.',
                accent: 'text-teal-700',
              },
              {
                num: '05',
                title: '10-Sec 1-Tap Re-Hire',
                desc: 'Tap "Re-hire Yesterday’s Team" or duplicate any shift to summon your trusted crew instantly.',
                accent: 'text-slate-900',
              },
            ].map((pillar) => (
              <div
                key={pillar.num}
                className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/60 space-y-1.5"
              >
                <div className={`font-mono text-xs font-extrabold ${pillar.accent}`}>
                  {pillar.num}
                </div>
                <div className="text-xs font-bold text-slate-900 leading-snug">{pillar.title}</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{pillar.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Side-by-Side Architecture Comparison Matrix & Privacy Safeguards */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#1E2A4A]" aria-hidden="true" />
                <span>Dedicated Two-Portal Architecture &amp; Privacy Safeguards</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Purpose-built workflows for DailyJobs Partner (Workers) and DailyJobs Business
                (Employers) with strictly partitioned schemas and shift-only GPS isolation.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-bold uppercase tracking-wider">Dimension</th>
                  <th className="py-2.5 pr-4 font-bold uppercase tracking-wider text-[#0F7B58]">
                    Worker Portal (DailyJobs Partner)
                  </th>
                  <th className="py-2.5 font-bold uppercase tracking-wider text-[#1E2A4A]">
                    Employer Portal (DailyJobs Business)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {[
                  [
                    'Login Credentials',
                    'Phone Number + SMS / WhatsApp OTP (Zero passwords)',
                    'Supervisor Mobile OTP or Corporate Google SSO',
                  ],
                  [
                    'Languages & Literacy',
                    '8+ Regional Languages, Voice Mic FAB & 30s Video Reels',
                    'English + Regional Voice-to-Shift 60s Creator',
                  ],
                  [
                    'KYC & Vetting',
                    'Aadhaar/Voter ID, Live Selfie, DL/RC (Drivers), 15s Clip (Promoters)',
                    'GSTIN, Shop & Est. Act, Udyam MSME or No-GST Kirana Proof',
                  ],
                  [
                    'Financial Setup',
                    'Personal UPI VPA (Instant credit at shift sign-off)',
                    '₹0 Listing · Dynamic UPI Escrow QR · 12% Performance Take-Rate',
                  ],
                  [
                    'Attendance & Privacy',
                    '50 m–150 m GPS Fence → Selfie / 4-Digit OTP (GPS stops on sign-off)',
                    'Live Radar Map, Masked Contacts & 1-Tap OTP Escrow Release',
                  ],
                ].map(([dim, workerText, empText]) => (
                  <tr key={dim}>
                    <td className="py-2.5 pr-4 font-bold text-slate-900 whitespace-nowrap">{dim}</td>
                    <td className="py-2.5 pr-4">{workerText}</td>
                    <td className="py-2.5">{empText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* The Digital Chowk & 16-Service India Catalogue Showcase */}
        <section
          id="digital-chowk-catalogue"
          className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                The Digital Chowk · 16-Service India Staffing Catalogue (S-01–S-16)
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                From Urban Home ICU &amp; Silent Delivery to Rural Paddy Crews — One Risk-Tiered Platform
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1.5">
                Every daily micro-service across India is mapped into 4 operational domains, 3 proportional verification
                tiers, zero-app feature-phone/kiosk dispatch, e-Shram ₹2 Lakh accidental insurance, and PM SVANidhi
                credit readiness.
              </p>
            </div>
            <a
              href="/assets/aistudio/The_Digital_Chowk_45a33c37.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold text-[#1E2A4A] bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl shrink-0 transition-colors"
            >
              <FileText className="w-4 h-4 text-emerald-700" />
              <span>The Digital Chowk Strategy Deck (PDF)</span>
            </a>
          </div>

          {/* 4 Macro Service Domains */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {CATALOGUE_DOMAINS.filter((d) => d.id !== 'all').map((domain, idx) => {
              const Icon =
                idx === 0 ? HeartPulse : idx === 1 ? Store : idx === 2 ? Bike : Sprout;
              const items = INDIA_MICRO_SERVICES_CATALOGUE.filter((s) => s.domain === domain.id);
              const firstCode = items[0]?.id ?? '';
              const lastCode = items[items.length - 1]?.id ?? '';
              const minRate = Math.min(...items.map((s) => s.baseRateMin));
              const maxRate = Math.max(...items.map((s) => s.baseRateMax));
              return (
                <div
                  key={domain.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-emerald-700">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        {firstCode}–{lastCode} · {domain.count} Services
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900">{domain.label}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {items
                        .slice(0, 3)
                        .map((s) => s.title.split('(')[0].trim())
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700 pt-2 border-t border-slate-200">
                    ₹{minRate.toLocaleString('en-IN')} – ₹{maxRate.toLocaleString('en-IN')} / shift or visit
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3-Tier Onboarding Matrix */}
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
              Risk-Proportional 3-Tier Onboarding &amp; Compliance Matrix
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {ONBOARDING_TIER_MATRIX.map((tier) => (
                <div
                  key={tier.tier}
                  className={`rounded-xl border ${tier.accentBorder} ${tier.accentBg} p-4 flex flex-col gap-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-extrabold ${tier.accentText}`}>{tier.title}</span>
                    <span className="px-2 py-0.5 text-[10px] font-extrabold rounded bg-white/80 text-slate-800 border border-slate-200 shrink-0">
                      {tier.barrierLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 font-semibold">{tier.examples}</p>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    <span className="font-bold text-slate-900">Gate:</span> {tier.requirements}
                  </p>
                  <p className="text-[11px] text-emerald-900 font-semibold mt-auto pt-2 border-t border-black/10">
                    {tier.channels}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Formalisation & Inclusion Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {[
              {
                icon: Smartphone,
                title: 'Feature-Phone & Offline Kiosk',
                text: 'Voice IVR, missed-call SMS & village Digital Chowk kiosks let zero-smartphone workers accept shifts.',
              },
              {
                icon: Users,
                title: 'PwD Silent Delivery Stations',
                text: 'Visual-alert dark-store & e-commerce hubs with sign-language onboarding for speech & hearing-impaired riders.',
              },
              {
                icon: ShieldCheck,
                title: 'e-Shram UAN · ₹2L PMSBY',
                text: 'Aadhaar-seeded UAN registration linking daily shift payouts to national social-security & ₹2 Lakh accident cover.',
              },
              {
                icon: Landmark,
                title: 'PM SVANidhi & IT Rules 2021',
                text: 'UPI earnings trail unlocks collateral-free street-vendor credit; DPDPA 2023 keeps GPS strictly shift-only.',
              },
            ].map((pillar) => {
              const PillarIcon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <PillarIcon className="w-4 h-4 text-[#0F7B58] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">{pillar.title}</div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{pillar.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Responsive Masonry Image Gallery */}
        <div id="workforce-gallery">
          <MasonryImageGallery
            images={galleryImages}
            captions={WORKFORCE_GALLERY_CAPTIONS}
            title="Verified Worksites & Workforce Across India"
            subtitle="Hover any card for details or click to inspect full-screen. You can also append a live image URL directly to the gallery."
            allowCustomUrl
            customUrls={customGalleryUrls}
            onAddImageUrl={(url) => setCustomGalleryUrls((prev) => [url, ...prev])}
            onRemoveImageUrl={(url) =>
              setCustomGalleryUrls((prev) => prev.filter((item) => item !== url))
            }
          />
        </div>
      </main>

      {/* Clean Legal & Compliance Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Daily Jobs · Domestic India Job-Matching Platform (DPDPA 2023 Aligned)</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
            {onOpenPoliceHelpline ? (
              <button
                type="button"
                onClick={onOpenPoliceHelpline}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Police Helpline 112
              </button>
            ) : (
              <a
                href="tel:112"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Police Helpline 112
              </a>
            )}
            <button
              type="button"
              onClick={() => openLegal('core')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline cursor-pointer"
            >
              Terms &amp; Privacy
            </button>
            <button
              type="button"
              onClick={() => openLegal('employee')}
              className="hover:text-emerald-700 underline-offset-2 hover:underline cursor-pointer"
            >
              Employee Terms
            </button>
            <button
              type="button"
              onClick={() => openLegal('employer')}
              className="hover:text-indigo-700 underline-offset-2 hover:underline cursor-pointer"
            >
              Employer Terms
            </button>
            <button
              type="button"
              onClick={() => openLegal('compliance')}
              className="hover:text-orange-700 underline-offset-2 hover:underline cursor-pointer"
            >
              India Compliance Guide
            </button>
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-emerald-700 underline-offset-2 hover:underline"
            >
              Privacy Policy
            </a>
            <a
              href="/account-deletion"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-red-700 underline-offset-2 hover:underline"
            >
              Account Deletion
            </a>
          </div>
        </div>
      </footer>

      {!onOpenLegalTab && (
        <LegalComplianceModal
          open={localLegalTab !== null}
          initialTab={localLegalTab ?? 'core'}
          onClose={() => setLocalLegalTab(null)}
          onOpenPoliceHelpline={onOpenPoliceHelpline}
        />
      )}
    </div>
  );
};
