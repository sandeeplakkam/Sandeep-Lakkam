import React, { useCallback, useEffect, useState } from 'react';
import { deleteUser, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  FolderKanban,
  IndianRupee,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  PhoneCall,
  PlusCircle,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  clearPhoneSession,
  getPhoneSession,
  subscribePhoneSession,
  type PhoneOtpSession,
} from './lib/firebase.ts';
import {
  deleteAllMyWorkspaceRecords,
  saveMyLaborComplianceConsent,
} from './lib/firestoreWorkspace.ts';
import { apiFetch } from './lib/apiClient.ts';
import type { UserRole, WorkspaceBootstrap } from './types/kaamnear.ts';
import { AccountDeletionModal } from './components/AccountDeletionModal.tsx';
import { AdminConsole, type AdminSection } from './components/AdminConsole.tsx';
import { AiOperationsHub, type HubTab } from './components/AiOperationsHub.tsx';
import { AiEndToEndGuide, type GuideTargetAction } from './components/AiEndToEndGuide.tsx';
import { AiVoiceConcierge } from './components/AiVoiceConcierge.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { DailyJobsLogo } from './components/DailyJobsLogo.tsx';
import { EkycVerificationModal } from './components/EkycVerificationModal.tsx';
import { EmployerWorkspace, type EmployerTab } from './components/EmployerWorkspace.tsx';
import { WorkerWorkspace, type EmployeeTab } from './components/WorkerWorkspace.tsx';
import { LegalComplianceModal, type LegalTab } from './components/LegalComplianceModal.tsx';
import { PoliceHelplineModal } from './components/PoliceHelplineModal.tsx';
import { PortalOnboardingWizard } from './components/PortalOnboardingWizard.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import {
  TermsConsentGate,
  getStoredTermsAcceptance,
  type TermsAcceptanceRecord,
} from './components/TermsConsentGate.tsx';
import { I18nProvider, useI18n } from './lib/i18n.tsx';
import { LanguageAccessibilityControl } from './components/LanguageAccessibilityControl.tsx';

const RAW_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const HAS_VALID_MAPS_KEY = RAW_MAPS_KEY.length > 15 && !RAW_MAPS_KEY.startsWith('MY_');

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while rendering the page.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Daily Jobs hit a snag</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DailyJobsApp() {
  const { lang, t } = useI18n();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [phoneSession, setPhoneSessionState] = useState<PhoneOtpSession | null>(() =>
    getPhoneSession()
  );
  const [authReady, setAuthReady] = useState(false);

  const [workspace, setWorkspace] = useState<WorkspaceBootstrap | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activeRole, setActiveRole] = useState<UserRole>('worker');
  const [intendedPortalRole, setIntendedPortalRole] = useState<UserRole | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = new URLSearchParams(window.location.search).get('portal');
    return p === 'employer' ? 'employer' : p === 'worker' ? 'worker' : null;
  });
  const [onboardingWizardOpen, setOnboardingWizardOpen] = useState(false);
  const [adminMode, setAdminMode] = useState(false);
  const [adminSection, setAdminSection] = useState<AdminSection>('overview');
  const [employeeTab, setEmployeeTab] = useState<EmployeeTab>('find');
  const [employerTab, setEmployerTab] = useState<EmployerTab>('home');
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [policeHelplineOpen, setPoliceHelplineOpen] = useState(false);
  const [ekycModalOpen, setEkycModalOpen] = useState(false);
  const [ekycReason, setEkycReason] = useState<string | null>(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [aiHubOpen, setAiHubOpen] = useState(false);
  const [aiHubTab, setAiHubTab] = useState<HubTab>('chat');
  const [aiModalMode, setAiModalMode] = useState<'guide' | 'studio'>('guide');
  const [termsAcceptance, setTermsAcceptance] = useState<TermsAcceptanceRecord | null>(() =>
    getStoredTermsAcceptance()
  );

  const openEkycModal = useCallback((reason?: string) => {
    setEkycReason(reason || null);
    setEkycModalOpen(true);
  }, []);

  const handleGuideNavigate = useCallback(
    (action: GuideTargetAction) => {
      setAiHubOpen(false);
      setAdminMode(false);
      const isWorkerView = activeRole === 'worker';
      switch (action) {
        case 'find_job':
          if (isWorkerView) setEmployeeTab('find');
          else setEmployerTab('post');
          break;
        case 'upload_doc':
        case 'received_pod':
          if (isWorkerView) setEmployeeTab('shifts');
          else setEmployerTab('home');
          showToast(
            'Open Delivery Documents to upload Transit DC, Received Copy (POD), or Weighment Slip with AI OCR.'
          );
          break;
        case 'location_map':
          if (isWorkerView) setEmployeeTab('find');
          else setEmployerTab('applicants');
          showToast('Map & live 50m–150m GPS geofence directions are active on this screen.');
          break;
        case 'kyc':
          openEkycModal('Complete Aadhaar OTP, PAN Card, and Face Match verification.');
          break;
        case 'bank_details':
          openEkycModal('Add & verify your Aadhaar-matched Bank Account for settlements.');
          break;
        case 'upi_payment':
          openEkycModal('Add & penny-drop verify your UPI ID for same-day wage payouts.');
          break;
        case 'job_confirm':
        case 'job_complete':
        case 'rate_review':
          if (isWorkerView) setEmployeeTab('shifts');
          else setEmployerTab('applicants');
          break;
      }
    },
    [activeRole, openEkycModal]
  );

  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!HAS_VALID_MAPS_KEY) return;
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      const activeUid = user?.uid || getPhoneSession()?.uid;
      setTermsAcceptance(getStoredTermsAcceptance(activeUid));
      if (!user && !getPhoneSession()) {
        setWorkspace(null);
      }
    });
    const unsubPhone = subscribePhoneSession((session) => {
      setPhoneSessionState(session);
      if (session) {
        setTermsAcceptance(getStoredTermsAcceptance(session.uid));
      } else if (!auth.currentUser) {
        setWorkspace(null);
      }
    });
    return () => {
      unsubscribe();
      unsubPhone();
    };
  }, []);

  const activeUid = firebaseUser?.uid ?? phoneSession?.uid ?? null;
  const activeDisplayName =
    firebaseUser?.displayName ||
    firebaseUser?.phoneNumber ||
    firebaseUser?.email ||
    phoneSession?.displayName ||
    phoneSession?.phoneNumber ||
    '';

  const loadWorkspace = useCallback(async () => {
    if (!auth.currentUser && !getPhoneSession()) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const data = await apiFetch<WorkspaceBootstrap>('/api/workspace/bootstrap');
        setWorkspace(data);
        const wantsAdmin =
          typeof window !== 'undefined' &&
          (new URLSearchParams(window.location.search).get('portal') === 'admin' ||
            window.sessionStorage.getItem('dj_open_admin') === '1');
        if (wantsAdmin) {
          try {
            window.sessionStorage.removeItem('dj_open_admin');
          } catch {
            // ignore storage errors
          }
          if (data.isAdmin || data.accessRole === 'viewer') {
            setAdminMode(true);
            setAdminSection('overview');
          } else {
            showToast(
              'Access restricted. Only the Primary Admin, up to 2 Co-Admins/Owners, and registered phone-number Viewers (max 3–4) can open this console.',
              'error'
            );
          }
        }
        const serverRole: UserRole = data.user.activeRole === 'employer' ? 'employer' : 'worker';
        const resolvedRole: UserRole = intendedPortalRole ?? serverRole;
        setActiveRole(resolvedRole);
        if (intendedPortalRole && intendedPortalRole !== serverRole) {
          void apiFetch('/api/user/role', {
            method: 'PATCH',
            body: { activeRole: intendedPortalRole },
          }).catch(() => {
            // Non-blocking sync
          });
        }
        setWorkspaceError(null);
        setLoadingWorkspace(false);
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to load Daily Jobs right now.';
        const isAuthError = /unauthorized|sign in|invalid token/i.test(msg);
        if (attempt < maxAttempts && !isAuthError) {
          await new Promise((resolve) => window.setTimeout(resolve, attempt * 2000));
          continue;
        }
        setWorkspaceError(msg);
        setLoadingWorkspace(false);
        return;
      }
    }
  }, [intendedPortalRole, showToast]);

  useEffect(() => {
    if (firebaseUser || phoneSession) {
      void loadWorkspace();
    }
  }, [firebaseUser, phoneSession, loadWorkspace]);

  const handleSwitchRole = async (nextRole: UserRole) => {
    setAdminMode(false);
    setActiveRole(nextRole);
    if (nextRole === 'worker') {
      setEmployeeTab('find');
    } else {
      setEmployerTab('home');
    }
    try {
      await apiFetch('/api/user/role', {
        method: 'PATCH',
        body: { activeRole: nextRole },
      });
      showToast(
        nextRole === 'worker'
          ? 'Switched to Employee mode — search jobs across India.'
          : 'Switched to Employer mode — manage postings and applicants.'
      );
    } catch {
      // Keep local UI responsive even if background role sync retries later
    }
  };

  const handleSignOut = async () => {
    clearPhoneSession();
    setPhoneSessionState(null);
    setWorkspace(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const handleDeleteAccount = async () => {
    await apiFetch('/api/user/account', { method: 'DELETE' });
    if (auth.currentUser) {
      try {
        await deleteAllMyWorkspaceRecords();
      } catch {
        // Non-blocking cleanup if no cloud workspace docs exist
      }
      try {
        await deleteUser(auth.currentUser);
      } catch {
        // If Firebase requires recent sign-in for Auth user deletion, still sign out cleanly
        await signOut(auth);
      }
    }
    clearPhoneSession();
    setPhoneSessionState(null);
    setWorkspace(null);
    showToast('Your Daily Jobs account and personal data have been permanently deleted.');
  };

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50/60 via-white to-amber-50/40 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span>Loading Daily Jobs…</span>
        </div>
      </div>
    );
  }

  const globalSafetyAndLegalOverlays = (
    <>
      {!termsAcceptance && (
        <TermsConsentGate
          uid={activeUid ?? undefined}
          onAccepted={(record) => {
            setTermsAcceptance(record);
            if (firebaseUser) {
              void saveMyLaborComplianceConsent(record.version, activeRole).catch(() => {
                // Local acceptance still stands; Firestore sync retries when verified
              });
            }
            showToast('App Terms, Indian Labor Laws & DPDPA 2023 consent recorded.');
          }}
          onOpenLegalTab={(tab) => setLegalTab(tab)}
          onOpenPoliceHelpline={() => setPoliceHelplineOpen(true)}
        />
      )}

      <OfflineIndicator />

      <LegalComplianceModal
        open={legalTab !== null}
        initialTab={legalTab ?? 'core'}
        onClose={() => setLegalTab(null)}
        acceptedAt={termsAcceptance?.acceptedAt ?? null}
        onOpenPoliceHelpline={() => setPoliceHelplineOpen(true)}
      />

      <PoliceHelplineModal
        open={policeHelplineOpen}
        onClose={() => setPoliceHelplineOpen(false)}
      />
    </>
  );

  if (!firebaseUser && !phoneSession) {
    return (
      <>
        {quotaBanner}
        <AuthGate
          selectedPortalRole={intendedPortalRole ?? 'worker'}
          onSelectPortalRole={(role) => setIntendedPortalRole(role)}
          onOpenPoliceHelpline={() => setPoliceHelplineOpen(true)}
          onOpenLegalTab={(tab) => setLegalTab(tab)}
          onRequestAdminLogin={() => {
            try {
              window.sessionStorage.setItem('dj_open_admin', '1');
            } catch {
              // ignore storage errors
            }
          }}
          onPhoneSessionReady={(session, role) => {
            setIntendedPortalRole(role);
            setActiveRole(role);
            setPhoneSessionState(session);
            setOnboardingWizardOpen(true);
            showToast(
              `Mobile ${session.phoneNumber} verified! Welcome to ${
                role === 'worker' ? 'DailyJobs Partner (Worker)' : 'DailyJobs Business (Employer)'
              }.`
            );
          }}
        />
        <AiVoiceConcierge
          mode="guest"
          role={intendedPortalRole ?? 'worker'}
          onSelectGuestRole={(role) => setIntendedPortalRole(role)}
        />
        {globalSafetyAndLegalOverlays}
      </>
    );
  }

  const isAdmin = Boolean(workspace?.isAdmin);
  const isViewerOnly = !isAdmin && workspace?.accessRole === 'viewer';
  const hasConsoleAccess = isAdmin || isViewerOnly;
  const inAdminConsole = hasConsoleAccess && adminMode;
  const isEmployee = activeRole === 'worker';
  const isFullEkycVerified = Boolean(
    workspace?.ekyc &&
      workspace.ekyc.overallStatus === 'verified' &&
      workspace.ekyc.aadhaarVerified &&
      workspace.ekyc.panVerified &&
      workspace.ekyc.faceVerified &&
      workspace.ekyc.bankVerified &&
      workspace.ekyc.upiVerified &&
      workspace.ekyc.aadhaarBankLinked
  );

  const adminNavItems: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'insights', label: 'Insights', icon: MapPin },
    { id: 'access', label: 'Access', icon: KeyRound },
    { id: 'bank_gst', label: 'Bank & GST', icon: Landmark },
    { id: 'ekyc', label: 'eKYC', icon: ShieldCheck },
    { id: 'escrow', label: 'Escrow', icon: IndianRupee },
  ];

  const employeeNavItems: {
    id: EmployeeTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'find', label: t.navFindJobs, icon: Search },
    { id: 'shifts', label: t.navMyShifts, icon: Clock },
    { id: 'applications', label: t.navApplications, icon: ClipboardList },
    { id: 'profile', label: t.navProfile, icon: UserIcon },
    { id: 'workspace', label: t.navWorkspace, icon: FolderKanban },
  ];

  const employerNavItems: {
    id: EmployerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: t.navMyJobs, icon: Briefcase },
    { id: 'post', label: t.navPostJob, icon: PlusCircle },
    { id: 'applicants', label: t.navApplicants, icon: Users },
    { id: 'plans', label: t.navPlansEscrow, icon: CreditCard },
    { id: 'workspace', label: t.navWorkspace, icon: FolderKanban },
  ];

  const appShell = (
    <div
      className={`min-h-screen flex flex-col ${
        inAdminConsole
          ? 'bg-slate-50'
          : isEmployee
            ? 'bg-gradient-to-br from-emerald-50/70 via-amber-50/35 to-sky-50/60'
            : 'bg-gradient-to-br from-indigo-50/75 via-rose-50/25 to-emerald-50/55'
      }`}
    >
      <a href="#main-content" className="skip-link">
        {t.skipToMain}
      </a>
      {/* Vibrant Colorful Top Accent Strip */}
      <div
        className={`h-1.5 w-full ${
          isEmployee
            ? 'bg-gradient-to-r from-orange-500 via-amber-400 via-emerald-500 to-teal-500'
            : 'bg-gradient-to-r from-indigo-600 via-fuchsia-500 via-rose-500 to-amber-400'
        }`}
      />
      {quotaBanner}

      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              if (inAdminConsole) setAdminSection('overview');
              else if (isEmployee) setEmployeeTab('find');
              else setEmployerTab('home');
            }}
            className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer"
          >
            <DailyJobsLogo brandName="Daily Jobs" size="md" />
          </button>

          {/* Zone 2: Simple Single-Line Nav Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
            {inAdminConsole
              ? adminNavItems.map((item) => {
                  const active = adminSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAdminSection(item.id)}
                      className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                        active
                          ? 'text-slate-900 border-slate-900 font-semibold'
                          : 'text-slate-600 border-transparent hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })
              : isEmployee
                ? employeeNavItems.map((item) => {
                    const active = employeeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setEmployeeTab(item.id)}
                        className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                          active
                            ? 'text-emerald-700 border-emerald-600 font-semibold'
                            : 'text-slate-600 border-transparent hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })
                : employerNavItems.map((item) => {
                    const active = employerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setEmployerTab(item.id)}
                        className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                          active
                            ? 'text-indigo-700 border-indigo-600 font-semibold'
                            : 'text-slate-600 border-transparent hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
          </nav>

          {/* Zone 3: AI Hub Shortcut, Employee/Employer Switch & Symbol-Only Admin Shortcut */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAiModalMode('guide');
                setAiHubTab('chat');
                setAiHubOpen(true);
              }}
              aria-label="Open AI Tools"
              title="Open 10-Step AI Guide, Chat, Voice, OCR & Video"
              className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 hover:opacity-95 rounded-lg transition-opacity shrink-0 cursor-pointer shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI</span>
            </button>
            {hasConsoleAccess && !inAdminConsole && (
              <button
                type="button"
                onClick={() => {
                  setAdminMode(true);
                  setAdminSection('overview');
                }}
                aria-label={isViewerOnly ? 'View Reports Console' : 'Admin Console'}
                title={isViewerOnly ? 'View Reports Console' : 'Admin Console'}
                className="inline-flex items-center justify-center w-9 h-9 text-amber-400 bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors shrink-0 cursor-pointer shadow-sm"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (inAdminConsole) setAdminMode(false);
                else void handleSwitchRole(isEmployee ? 'employer' : 'worker');
              }}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                inAdminConsole
                  ? 'bg-slate-900 hover:bg-slate-800'
                  : isEmployee
                    ? 'bg-gradient-to-r from-indigo-700 to-[#1E2A4A] hover:from-indigo-800 hover:to-[#162039]'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700'
              }`}
            >
              {inAdminConsole
                ? 'Exit Admin'
                : isEmployee
                  ? t.switchToEmployer
                  : t.switchToEmployee}
            </button>
          </div>
        </div>
      </header>

      {/* Main Spacious Canvas */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-10 space-y-5 focus:outline-none"
      >
        {/* Mode Switcher, Language/Accessibility & Account Strip (non-sticky) */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl shadow-xs">
              <button
                type="button"
                aria-pressed={!inAdminConsole && isEmployee}
                onClick={() => void handleSwitchRole('worker')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
                  !inAdminConsole && isEmployee
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                DailyJobs Partner · {t.employeeModeLabel}
              </button>
              <button
                type="button"
                aria-pressed={!inAdminConsole && !isEmployee}
                onClick={() => void handleSwitchRole('employer')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
                  !inAdminConsole && !isEmployee
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                DailyJobs Business · {t.employerModeLabel}
              </button>
              {hasConsoleAccess && (
                <button
                  type="button"
                  aria-pressed={inAdminConsole}
                  aria-label={isViewerOnly ? 'Console (Viewer)' : 'Admin Console'}
                  title={isViewerOnly ? 'Console (Viewer)' : 'Admin Console'}
                  onClick={() => {
                    setAdminMode(true);
                    setAdminSection('overview');
                  }}
                  className={`inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer min-h-[36px] ${
                    inAdminConsole
                      ? 'bg-slate-900 text-amber-400 shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <span className="text-xs text-slate-600">
              {inAdminConsole
                ? 'Platform governance, job moderation, eKYC compliance, and escrow settlement'
                : isEmployee
                  ? 'Partitioned Worker Portal · GPS active only during 5 km shifts · Masked employer contacts'
                  : 'Partitioned Business Portal · 50m–150m site geofence · Pre-funded UPI escrow'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
            <PWAInstallButton compact />
            <LanguageAccessibilityControl readAloudContext={isEmployee ? 'employee' : 'employer'} />
            {workspace && !inAdminConsole && (
              <button
                type="button"
                onClick={() => setOnboardingWizardOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                  isEmployee
                    ? 'text-emerald-900 bg-white hover:bg-emerald-50 border-emerald-300'
                    : 'text-indigo-900 bg-white hover:bg-indigo-50 border-indigo-300'
                }`}
              >
                <span>{isEmployee ? '5-Step Partner Setup' : '4-Step Business Setup'}</span>
              </button>
            )}
            {workspace && (
              <button
                type="button"
                onClick={() => openEkycModal()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                  isFullEkycVerified
                    ? 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                    : 'text-amber-900 bg-amber-50 hover:bg-amber-100 border-amber-300'
                }`}
              >
                {isFullEkycVerified ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>eKYC + Bank/UPI Verified</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Complete eKYC &amp; Bank</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPoliceHelplineOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
            >
              <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.policeHelpline}</span>
            </button>
            <span className="text-xs font-medium text-slate-700 truncate max-w-[160px]">
              {workspace?.user.displayName || activeDisplayName}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer min-h-[36px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>

        {workspaceError && (
          <div
            role="alert"
            className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4 text-sm text-red-800"
          >
            <span>{workspaceError}</span>
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="px-3.5 py-1.5 text-xs font-semibold bg-white border border-red-300 rounded-lg hover:bg-red-50 cursor-pointer shrink-0 min-h-[36px]"
            >
              {t.tryAgain}
            </button>
          </div>
        )}

        {loadingWorkspace && !workspace ? (
          <div className="space-y-4">
            <div className="h-36 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
              <div className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            </div>
          </div>
        ) : workspace ? (
          inAdminConsole ? (
            <AdminConsole
              activeSection={adminSection}
              onChangeSection={setAdminSection}
              onWorkspaceRefresh={loadWorkspace}
              onNotify={showToast}
            />
          ) : isEmployee ? (
            <WorkerWorkspace
              workspace={workspace}
              activeTab={employeeTab}
              onChangeTab={setEmployeeTab}
              onRefresh={loadWorkspace}
              onOpenEkyc={openEkycModal}
            />
          ) : (
            <EmployerWorkspace
              workspace={workspace}
              activeTab={employerTab}
              onChangeTab={setEmployerTab}
              onRefresh={loadWorkspace}
              onOpenEkyc={openEkycModal}
            />
          )
        ) : null}
      </main>

      {/* Quiet Legal & India Compliance Footer (Desktop / Scrollable Bottom) */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 sm:px-6 lg:px-8 mb-16 lg:mb-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Scale className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{t.footerTagline}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
            <button
              type="button"
              onClick={() => setPoliceHelplineOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
              {t.policeHelplineLong}
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('core')}
              className="hover:text-emerald-700 hover:underline cursor-pointer"
            >
              {t.termsPrivacy}
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('employee')}
              className="hover:text-emerald-700 hover:underline cursor-pointer"
            >
              {t.employeeTerms}
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('employer')}
              className="hover:text-indigo-700 hover:underline cursor-pointer"
            >
              {t.employerTerms}
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('compliance')}
              className="hover:text-orange-700 hover:underline cursor-pointer"
            >
              {t.indiaCompliance}
            </button>
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-emerald-700 hover:underline"
            >
              Privacy Policy
            </a>
            <button
              type="button"
              onClick={() => setDeleteAccountOpen(true)}
              className="inline-flex items-center gap-1 text-red-700 hover:text-red-800 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete Account</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (5 simple tabs) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200 z-30"
      >
        <div
          className={`grid ${
            inAdminConsole ? 'grid-cols-6' : 'grid-cols-5'
          } min-h-[58px] pb-[env(safe-area-inset-bottom)]`}
        >
          {inAdminConsole
            ? adminNavItems.map((item) => {
                const Icon = item.icon;
                const active = adminSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAdminSection(item.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2 min-h-[48px] text-[11px] font-medium cursor-pointer ${
                      active ? 'text-slate-900 font-bold' : 'text-slate-500'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })
            : isEmployee
              ? employeeNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = employeeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEmployeeTab(item.id)}
                      className={`flex flex-col items-center justify-center gap-1 py-2 min-h-[48px] text-[11px] font-medium cursor-pointer ${
                        active ? 'text-emerald-700 font-bold' : 'text-slate-500'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })
              : employerNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = employerTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEmployerTab(item.id)}
                      className={`flex flex-col items-center justify-center gap-1 py-2 min-h-[48px] text-[11px] font-medium cursor-pointer ${
                        active ? 'text-indigo-700 font-bold' : 'text-slate-500'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
        </div>
      </nav>

      {globalSafetyAndLegalOverlays}

      <AccountDeletionModal
        open={deleteAccountOpen}
        userLabel={workspace?.user.displayName || activeDisplayName || 'Daily Jobs Account'}
        onClose={() => setDeleteAccountOpen(false)}
        onConfirmDelete={handleDeleteAccount}
      />

      {workspace && (
        <PortalOnboardingWizard
          open={onboardingWizardOpen}
          role={activeRole}
          workspace={workspace}
          onClose={() => setOnboardingWizardOpen(false)}
          onOpenFullEkyc={openEkycModal}
          onComplete={async (msg) => {
            await loadWorkspace();
            showToast(msg);
          }}
        />
      )}

      {workspace && (
        <EkycVerificationModal
          open={ekycModalOpen}
          onClose={() => setEkycModalOpen(false)}
          defaultFullName={workspace.user.displayName || activeDisplayName || ''}
          existingEkyc={workspace.ekyc}
          reasonMessage={ekycReason}
          onVerified={async () => {
            await loadWorkspace();
            setEkycModalOpen(false);
            showToast(
              '4-Step eKYC Verified! Aadhaar OTP, PAN Card, Aadhaar-Matched Bank & UPI, and Face Match completed.'
            );
          }}
        />
      )}

      {/* Top AI Hub Modal */}
      {aiHubOpen && workspace && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daily Jobs AI Hub"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-indigo-50 via-white to-emerald-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-indigo-600 to-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    Daily Jobs AI — End-to-End Guide &amp; Studio
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    Job search, OCR docs, map route, KYC, bank/UPI, shift completion &amp; verified reviews
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <div
                  role="tablist"
                  aria-label="AI mode switcher"
                  className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={aiModalMode === 'guide'}
                    onClick={() => setAiModalMode('guide')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      aiModalMode === 'guide'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    10-Step AI Guide
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={aiModalMode === 'studio'}
                    onClick={() => setAiModalMode('studio')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      aiModalMode === 'studio'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Chat, Voice &amp; Video
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAiHubOpen(false);
                    setAdminMode(false);
                    if (isEmployee) {
                      setEmployeeTab('applications');
                    } else {
                      setEmployerTab('home');
                    }
                    showToast('Open Delivery Docs or Compliance Vault to auto-scan photos with AI OCR.');
                  }}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
                >
                  <span>AI Photo OCR</span>
                </button>
                {hasConsoleAccess && (
                  <button
                    type="button"
                    onClick={() => {
                      setAiHubOpen(false);
                      setAdminMode(true);
                      setAdminSection('compliance');
                    }}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                  >
                    <span>AI Safety Audit</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAiHubOpen(false)}
                  aria-label="Close AI Hub"
                  className="inline-flex items-center justify-center w-8 h-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50">
              {aiModalMode === 'guide' ? (
                <AiEndToEndGuide
                  role={activeRole}
                  workspace={workspace}
                  onNavigateAction={handleGuideNavigate}
                />
              ) : (
                <AiOperationsHub
                  activeRole={activeRole}
                  initialTab={aiHubTab}
                  chatMessages={workspace.chatMessages ?? []}
                  briefingVideos={workspace.briefingVideos ?? []}
                  onRefresh={loadWorkspace}
                  onToast={showToast}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {!inAdminConsole && workspace && (
        <AiVoiceConcierge
          key={activeRole}
          mode="workspace"
          role={activeRole}
          userName={workspace.user.displayName || activeDisplayName}
          workspace={workspace}
          onNavigateAction={handleGuideNavigate}
          onOpenFullGuide={() => {
            setAiModalMode('guide');
            setAiHubOpen(true);
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 sm:right-5 z-50 max-w-sm bg-white border border-slate-200 shadow-lg rounded-xl px-4 py-3 flex items-start gap-3">
          <CheckCircle2
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              toast.tone === 'error' ? 'text-red-600' : 'text-emerald-600'
            }`}
          />
          <span className="text-xs text-slate-900 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  if (HAS_VALID_MAPS_KEY) {
    return (
      <APIProvider
        apiKey={RAW_MAPS_KEY}
        language={lang}
        region="IN"
        libraries={['places', 'routes', 'marker']}
        onError={() => setMapsQuotaExceeded(true)}
      >
        {appShell}
      </APIProvider>
    );
  }

  return appShell;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <I18nProvider>
        <DailyJobsApp />
      </I18nProvider>
    </AppErrorBoundary>
  );
}
