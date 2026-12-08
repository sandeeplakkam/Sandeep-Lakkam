import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  FileText,
  HardHat,
  Phone,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

export type LegalTab = 'core' | 'employee' | 'employer' | 'compliance';
type OperatingModel = 'marketplace' | 'direct_staffing';

interface ComplianceChecklistItem {
  id: string;
  group: 'registration' | 'documents';
  title: string;
  detail: string;
  scope: 'all' | 'direct_staffing' | 'overseas';
}

const COMPLIANCE_ITEMS: ComplianceChecklistItem[] = [
  {
    id: 'mca_entity',
    group: 'registration',
    title: 'Business Entity Registration (MCA / Proprietorship)',
    detail:
      'Private Limited Company or LLP via MCA for limited liability & B2B employer trust, or Proprietorship/Partnership to start lean.',
    scope: 'all',
  },
  {
    id: 'gst_reg',
    group: 'registration',
    title: 'GST Registration Certificate (10%–18% Commission & B2B)',
    detail:
      'Essential for B2B GST invoicing, charging platform commissions (10%–18%), and collecting employer subscription fees.',
    scope: 'all',
  },
  {
    id: 'shop_est',
    group: 'registration',
    title: 'State Shop & Establishment Act License',
    detail:
      'Obtained from the relevant state labour department for operating your physical office or headquarters.',
    scope: 'all',
  },
  {
    id: 'epf_esi',
    group: 'registration',
    title: 'EPF & ESI Registrations',
    detail:
      'Required when directly hiring staff or engaging shift workers above applicable statutory headcount thresholds.',
    scope: 'direct_staffing',
  },
  {
    id: 'osh_contract',
    group: 'registration',
    title: 'Contract Labour / OSH Code Contractor License',
    detail:
      'Mandatory before directly supplying or contracting 50 or more frontline workers rather than acting strictly as a pure technology intermediary.',
    scope: 'direct_staffing',
  },
  {
    id: 'mea_ra',
    group: 'registration',
    title: 'MEA Recruiting Agent (RA) License via eMigrate',
    detail:
      'Required ONLY if recruiting Indian workers for overseas jobs under the Emigration Act, 1983 (includes eligibility, fee & bank guarantee).',
    scope: 'overseas',
  },
  {
    id: 'doc_promoters',
    group: 'documents',
    title: 'Promoters / Directors / Partners KYC',
    detail:
      'PAN card, identity proof (Aadhaar, Passport, Voter ID, or Driving Licence), recent address proof (utility bill or bank statement), and passport-size photos.',
    scope: 'all',
  },
  {
    id: 'doc_entity',
    group: 'documents',
    title: 'Entity Formation Documents',
    detail:
      'Certificate of Incorporation, MOA & AOA (for Private Limited), or LLP Agreement / Partnership Deed.',
    scope: 'all',
  },
  {
    id: 'doc_office',
    group: 'documents',
    title: 'Registered Office Address Proof & Owner NOC',
    detail:
      'Registered rent/lease agreement or ownership deed, recent utility bill, and No Objection Certificate (NOC) from property owner.',
    scope: 'all',
  },
  {
    id: 'doc_bank_tax',
    group: 'documents',
    title: 'Current Bank Account, Escrow Partner, Company PAN & TAN',
    detail:
      'Corporate bank account paired with an escrow/virtual account partner for automated pre-funded shift payouts, plus Company PAN & TAN.',
    scope: 'all',
  },
  {
    id: 'doc_policies',
    group: 'documents',
    title: 'DPDPA 2023 Terms, 50 m–150 m Geofence Consent & Persona KYC',
    detail:
      'Explicit GPS/geofence clock-in consent (50 m–150 m), zero candidate fees, Employer GST/Udyam/Shop Act proof, and persona KYC (Drivers: Commercial DL/RC/Insurance/PUC; Riders: 2W DL/RC/Insurance; Promoters: Portfolio & Video; Daily Labour: Aadhaar OTP/WhatsApp).',
    scope: 'all',
  },
];

const COMPLIANCE_STORAGE_KEY = 'dailyjobs_india_compliance_state_v1';

interface LegalComplianceModalProps {
  open: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  acceptedAt?: string | null;
  onOpenPoliceHelpline?: () => void;
}

export const LegalComplianceModal: React.FC<LegalComplianceModalProps> = ({
  open,
  initialTab = 'core',
  onClose,
  acceptedAt,
  onOpenPoliceHelpline,
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const [operatingModel, setOperatingModel] = useState<OperatingModel>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COMPLIANCE_STORAGE_KEY) || '{}');
      return saved.operatingModel === 'direct_staffing' ? 'direct_staffing' : 'marketplace';
    } catch {
      return 'marketplace';
    }
  });
  const [includeOverseas, setIncludeOverseas] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COMPLIANCE_STORAGE_KEY) || '{}');
      return Boolean(saved.includeOverseas);
    } catch {
      return false;
    }
  });
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COMPLIANCE_STORAGE_KEY) || '{}');
      return Array.isArray(saved.checkedIds) ? saved.checkedIds : ['doc_policies'];
    } catch {
      return ['doc_policies'];
    }
  });

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    try {
      localStorage.setItem(
        COMPLIANCE_STORAGE_KEY,
        JSON.stringify({ operatingModel, includeOverseas, checkedIds })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [operatingModel, includeOverseas, checkedIds]);

  const toggleComplianceItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applicableItems = COMPLIANCE_ITEMS.filter((item) => {
    if (item.scope === 'all') return true;
    if (item.scope === 'direct_staffing') return operatingModel === 'direct_staffing';
    if (item.scope === 'overseas') return includeOverseas;
    return false;
  });

  const completedCount = applicableItems.filter((item) => checkedIds.includes(item.id)).length;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Jobs Terms, Privacy & India Compliance"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Colorful Top Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#0F7B58] via-[#0D9488] to-[#1E2A4A] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Terms &amp; Conditions, Privacy (DPDPA 2023) &amp; India Compliance
              </h2>
              <p className="text-xs text-white/85">
                Clear two-sided rules for Job Seekers, Employers &amp; Domestic India Operations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal modal"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Clean Tabs */}
        <div className="px-4 sm:px-6 pt-2.5 border-b border-slate-200 flex items-center gap-2 overflow-x-auto bg-slate-50">
          {[
            { id: 'core' as const, label: 'Platform & Privacy', icon: FileText },
            { id: 'employee' as const, label: 'For Employees / Workers', icon: HardHat },
            { id: 'employer' as const, label: 'For Employers / Businesses', icon: Briefcase },
            { id: 'compliance' as const, label: 'India Registrations', icon: Building2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'border-[#0F7B58] text-[#0F7B58]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4 text-xs text-slate-700 leading-relaxed">
          {activeTab === 'core' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-sm text-emerald-950">
                    100% Free for Job Seekers · Domestic Indian Marketplace
                  </div>
                  <p className="text-emerald-900">
                    Daily Jobs operates as a domestic Indian job-matching intermediary. Charging
                    employees illegal fees, registration charges, or deposits is strictly prohibited.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    1. Role Clarification (Marketplace vs. Employer)
                  </h3>
                  <p>
                    Daily Jobs functions as a technology and hyperlocal job-matching intermediary
                    connecting verified businesses with local workers and job seekers. Unless
                    explicitly contracted under a separate direct staffing agreement, Daily Jobs is
                    not the employer of record and does not assume agency or payroll liabilities of
                    third-party employers.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    2. Eligibility &amp; Account Integrity
                  </h3>
                  <p>
                    Users must meet India&apos;s minimum legal working age (18+ years for adult
                    shifts, driving, warehouse, and night roles), provide accurate identity or
                    business information, and safeguard their Google login and OTP credentials.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    3. Data Privacy &amp; Location Consent (DPDPA 2023 Alignment)
                  </h3>
                  <p>
                    In alignment with India&apos;s Digital Personal Data Protection Act, 2023, Daily
                    Jobs collects only purpose-limited data: masked Aadhaar last-4 KYC, phone
                    number, optional Driving Licence/vehicle details, UPI ID for shift payouts, and
                    foreground GPS location when you tap &ldquo;Use My Location&rdquo; or perform a
                    worksite geofence check-in. You may update your profile or request data deletion
                    at any time. Interactive maps, place search, and route estimates are powered by
                    Google Maps Platform and are subject to the{' '}
                    <a
                      href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      Google Maps Additional Terms of Service
                    </a>{' '}
                    and{' '}
                    <a
                      href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      Google Privacy Policy
                    </a>
                    .
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    4. Zero-Tolerance Against Fraud, Misuse &amp; Disputes
                  </h3>
                  <p>
                    Fake job postings, impersonation, candidate data scraping, harassment, or
                    extorting off-platform fees lead to immediate permanent suspension. Shift,
                    payment, or listing disputes are reviewed under Indian governing law and
                    applicable Indian jurisdiction.
                  </p>
                </section>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-950">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Legal Advisory Notice:</strong> Terms &amp; Conditions form a binding
                  agreement rather than a government license. Before large-scale commercial rollout,
                  have a qualified Indian advocate review your final operating agreement for DPDPA
                  2023 and state labour alignment.
                </span>
              </div>
            </div>
          )}

          {activeTab === 'employee' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                <strong className="text-sm">Terms &amp; Conditions for Job Seekers, Workers &amp; Employees</strong>
                <p className="mt-0.5">
                  Designed to protect your pay, safety, and privacy while ensuring fair reliability
                  for local businesses.
                </p>
              </div>

              {[
                {
                  title: '1. Accurate Profile & KYC Disclosures',
                  body: 'Declare truthful details for your name, age (18+), mobile number, city, skills, masked Aadhaar KYC, and valid Driving Licence/vehicle RC when applying for driver or delivery roles. Employers may verify original IDs on-site before shift start.',
                },
                {
                  title: '2. Shift Acceptance & Honest Attendance Check-In',
                  body: 'Confirm only jobs or 2-hour micro-slots you can genuinely attend. Arrive on time, follow workplace safety instructions, and complete geofence check-in, 4-digit OTP handshake, or selfie verification honestly without proxy attendance.',
                },
                {
                  title: '3. Cancellation & No-Show Policy',
                  body: 'If an emergency prevents attendance, notify the employer or cancel ahead of the shift grace window. Repeated late cancellations or unannounced no-shows lower your reliability score and may temporarily pause instant-slot access.',
                },
                {
                  title: '4. Pay, Deductions & UPI Payout Terms',
                  body: 'Full-time salaries are paid directly by the hiring employer per stated terms. For Daily Jobs escrow shifts and micro-slots, payouts are calculated on verified shift completion and disbursed to your saved UPI ID, subject to any disclosed statutory taxes or approved dispute reviews.',
                },
                {
                  title: '5. Workplace Conduct & Safety Rights',
                  body: 'Maintain respectful, lawful conduct at worksites, warehouses, stores, and kitchens. Never pay any money to get a job—report unsafe worksites, harassment, or illegal fee demands immediately.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1"
                >
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'employer' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950">
                <strong className="text-sm">Terms &amp; Conditions for Employers, Businesses &amp; Contractors</strong>
                <p className="mt-0.5">
                  Clear standards for verified hiring, candidate privacy, billing, and safe worksites
                  across India.
                </p>
              </div>

              {[
                {
                  title: '1. Genuine Hiring & Lawful Domestic Listings',
                  body: 'Post only real job openings within India with accurate company names, transparent wages/commission, shift timings, and exact worksite locations. Charging job seekers any upfront placement, registration, or interview fee is strictly forbidden. Overseas jobs require an MEA eMigrate Recruiting Agent (RA) License and are not permitted on domestic accounts.',
                },
                {
                  title: '2. Business Verification & Statutory Labour Compliance',
                  body: 'Submit accurate business entity, GSTIN, or Shop & Establishment details when prompted. Employers are solely responsible for compliance with applicable Indian minimum wage, workplace safety, anti-discrimination, EPF/ESI, and OSH Code labour laws.',
                },
                {
                  title: '3. Strict Candidate Data Restrictions (DPDPA 2023)',
                  body: 'Applicant phone numbers, WhatsApp contacts, and profile data unlocked on Daily Jobs may be used strictly for genuine hiring or shift coordination. Reselling, scraping, bulk spamming, or sharing worker contacts with third-party brokers is prohibited.',
                },
                {
                  title: '4. Billing, Credits, GST & Wage Settlements',
                  body: 'Job posting packs, contact/boost credits, and subscription plans follow displayed pricing and validity periods with applicable GST invoicing. Daily-wage shift commitments must be settled promptly upon verified OTP attendance sign-off.',
                },
                {
                  title: '5. Shift Changes, Cancellations & Safe Site Supervision',
                  body: 'Provide reasonable advance notice if cancelling or shortening a confirmed worker shift; last-minute employer cancellations after worker arrival may incur cancellation payout obligations. Employers must maintain a safe, lawful worksite and sign off completed hours accurately.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1"
                >
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'compliance' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50 to-indigo-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Select Your India Operating Model
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      No special central &ldquo;placement agency license&rdquo; is needed for
                      domestic job matching — required registrations depend on your model:
                    </p>
                  </div>
                  <div className="text-xs font-mono tabular-nums font-bold text-emerald-800 bg-white border border-emerald-200 px-3 py-1.5 rounded-lg">
                    {completedCount} / {applicableItems.length} Ready
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setOperatingModel('marketplace')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      operatingModel === 'marketplace'
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    <div className="text-xs font-bold">Job Listing &amp; Matching Marketplace</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        operatingModel === 'marketplace' ? 'text-emerald-100' : 'text-slate-500'
                      }`}
                    >
                      Hyperlocal job board connecting employers &amp; workers directly
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOperatingModel('direct_staffing')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      operatingModel === 'direct_staffing'
                        ? 'bg-indigo-700 text-white border-indigo-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-xs font-bold">Direct Staffing &amp; Shift Payroll</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        operatingModel === 'direct_staffing' ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      Directly staffing &amp; paying gig/contract workers on shifts
                    </div>
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={includeOverseas}
                    onChange={(e) => setIncludeOverseas(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-orange-600"
                  />
                  <span>Also planning overseas recruitment (adds MEA eMigrate RA License)</span>
                </label>
              </div>

              {/* Indian Labor Laws Core Statutory Safeguards */}
              <div className="p-4 rounded-xl bg-amber-50/75 border border-amber-200 space-y-2">
                <div className="text-xs font-bold text-amber-950">
                  Mandatory Indian Labor Laws &amp; Four Labour Codes
                </div>
                <ul className="space-y-1.5 text-xs text-amber-950/90 leading-relaxed">
                  <li>
                    <strong>Code on Wages, 2019:</strong> Guarantee applicable state minimum wages,
                    equal remuneration without gender discrimination, timely daily/weekly/monthly
                    wage disbursement, and at least <strong>2× ordinary wage rate</strong> for
                    overtime work.
                  </li>
                  <li>
                    <strong>OSH Code, 2020 (Working Hours &amp; Safety):</strong> Standard 8-hour
                    daily / 48-hour weekly cap, minimum 30-minute rest interval after 5 continuous
                    hours, mandatory weekly rest day, safe drinking water/first-aid, and explicit
                    consent + safe transport for night shifts (7 PM – 6 AM).
                  </li>
                  <li>
                    <strong>Code on Social Security, 2020:</strong> Recognizes gig &amp; platform
                    workers, supports e-Shram registration, and mandates EPF/ESI coverage once
                    applicable employer headcount thresholds are met.
                  </li>
                  <li>
                    <strong>Child &amp; Adolescent Labour (Prohibition &amp; Regulation) Act, 1986 &amp; POSH Act, 2013:</strong>{' '}
                    Strict <strong>18+ minimum age</strong> for all adult, driving, warehouse, and
                    night shifts, plus zero-tolerance anti-harassment compliance and 24×7 Police
                    Helpline 112 access.
                  </li>
                </ul>
              </div>

              {/* Section 1: Core Registrations & Licenses */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900">
                  1. Core Registrations &amp; Licenses Checklist
                </div>
                <div className="space-y-2">
                  {applicableItems
                    .filter((item) => item.group === 'registration')
                    .map((item) => {
                      const checked = checkedIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleComplianceItem(item.id)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                            checked
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              checked ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                          />
                          <div>
                            <div
                              className={`text-xs font-bold ${
                                checked ? 'text-emerald-950' : 'text-slate-900'
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">{item.detail}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Section 2: Required Documents Checklist */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900">
                  2. Required Entity, Tax &amp; Platform Documents Checklist
                </div>
                <div className="space-y-2">
                  {applicableItems
                    .filter((item) => item.group === 'documents')
                    .map((item) => {
                      const checked = checkedIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleComplianceItem(item.id)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                            checked
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              checked ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                          />
                          <div>
                            <div
                              className={`text-xs font-bold ${
                                checked ? 'text-emerald-950' : 'text-slate-900'
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">{item.detail}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
            <span>Daily Jobs · Domestic India Job-Matching Platform</span>
            {acceptedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-emerald-700">
                  Terms &amp; Laws Accepted ({new Date(acceptedAt).toLocaleDateString('en-IN')})
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onOpenPoliceHelpline && (
              <button
                type="button"
                onClick={onOpenPoliceHelpline}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" />
                Police Helpline 112
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F7B58] hover:bg-[#0B6145] rounded-lg cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
