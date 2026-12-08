import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  FilePlus2,
  Layers,
  Loader2,
  Plus,
  Presentation,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  appendSlideToPresentation,
  createGooglePresentation,
  getGooglePresentation,
  listGooglePresentations,
  type GooglePresentationDetail,
  type GooglePresentationSummary,
} from '../lib/googleWorkspace.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { DocsTasksConfirmationRequest } from './WorkspaceDocsTasksPanels.tsx';

interface WorkspaceSlidesPanelProps {
  accessToken: string;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: DocsTasksConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onWorkspaceError: (err: unknown, fallback: string) => void;
}

type DeckTemplateKey = 'employer_ops' | 'worker_guide' | 'escrow_summary';

function buildDeckTemplate(
  key: DeckTemplateKey,
  workspace: WorkspaceBootstrap
): {
  title: string;
  slides: { heading: string; bullets: string[] }[];
} {
  const today = new Date().toLocaleDateString('en-IN');
  const activeJobsCount = workspace.myEmployerJobs.filter((j) => j.status === 'active').length;
  const releasedInr = workspace.escrowEntries
    .filter((e) => e.status === 'released')
    .reduce((sum, e) => sum + e.amountInr, 0);
  const lockedInr = workspace.escrowEntries
    .filter((e) => e.status === 'locked')
    .reduce((sum, e) => sum + e.amountInr, 0);

  if (key === 'worker_guide') {
    return {
      title: `Daily Jobs Worker 5 km Safety & UPI Guide (${today})`,
      slides: [
        {
          heading: '1. Passwordless Onboarding & 5 km Radar',
          bullets: [
            'Sign in with +91 Mobile SMS/WhatsApp OTP — zero passwords needed.',
            'Filter shifts strictly within 1–5 km or activate Heading Home destination corridor.',
            '100% free for workers (₹0 registration or placement fee).',
          ],
        },
        {
          heading: '2. Dual Geofence Attendance (150 m + 50 m)',
          bullets: [
            'Outer 150 m perimeter triggers arrival alert without background battery drain.',
            'Inner 50 m–100 m perimeter unlocks Live Selfie + 4-Digit Manager OTP.',
            'GPS stops automatically the moment your shift signs off.',
          ],
        },
        {
          heading: '3. Instant UPI Escrow & Top Pro Tier',
          bullets: [
            `Worker UPI Wallet: ${workspace.myWorkerProfile?.upiId || 'Linked UPI VPA'}.`,
            'Top Pro Tier (>95% attendance) unlocks 0% instant withdrawal fees & ₹1,000+ gigs.',
            'Emergency Helpline 112 and 24-hour in-app escrow dispute protection.',
          ],
        },
      ],
    };
  }

  if (key === 'escrow_summary') {
    return {
      title: `Daily Jobs Escrow & Payout Audit Deck (${today})`,
      slides: [
        {
          heading: '1. Live Escrow Settlement Snapshot',
          bullets: [
            `Account: ${workspace.user.displayName} (${workspace.user.email})`,
            `Currently Locked in Pre-Funded UPI Escrow: ₹${lockedInr.toLocaleString('en-IN')}`,
            `Verified & Released to Worker UPI Wallets: ₹${releasedInr.toLocaleString('en-IN')}`,
          ],
        },
        {
          heading: '2. Transparent 12% Performance Take-Rate',
          bullets: [
            '₹0 upfront shift listing fee — zero monthly SaaS subscriptions.',
            '12% platform fee deducted only after GPS + 4-digit OTP verified work.',
            'Optional ₹50–₹75 urgent 2 km surge alert + ₹75 hot standby backup shield.',
          ],
        },
        {
          heading: '3. Automated Telemetry Release & Dispute Shield',
          bullets: [
            'Completed shifts auto-release after 2-hour grace timer if undisputed.',
            'In-app 24-hour escrow dispute lock protects both shop owners and workers.',
            'Downloadable GST-compliant expense receipts for every shift.',
          ],
        },
      ],
    };
  }

  return {
    title: `Daily Jobs Employer 5-Pillar Shift Operations (${today})`,
    slides: [
      {
        heading: '1. 15-Minute Hyperlocal Fulfillment (5 km)',
        bullets: [
          `Active Employer Openings: ${activeJobsCount} | Live Shifts: ${workspace.shifts.length}`,
          'Post a 2-hr, 4-hr, or 8-hr shift in 60 seconds with voice or quick templates.',
          'Instant 1-tap worker lock-in replaces multi-day HR phone tag.',
        ],
      },
      {
        heading: '2. Zero No-Show Shield & Multi-Channel Dispatch',
        bullets: [
          'Hot Standby Pool: 1 paid backup worker (@ ₹75) per 5 workers booked.',
          'Auto-reassigns if primary worker misses the 25-minute ETA check-in.',
          'Hinglish WhatsApp/SMS/IVR dispatch lets workers reply YES to lock shifts.',
        ],
      },
      {
        heading: '3. Dual Geofence Attendance & 10-Sec Re-Hire',
        bullets: [
          '150 m outer arrival alert + 50 m inner punch-in with live selfie & 4-digit OTP.',
          'Pre-funded UPI Escrow prevents wage disputes and off-platform leakage.',
          'Re-hire yesterday’s verified team in 1 tap from the Employer Console.',
        ],
      },
    ],
  };
}

export const WorkspaceSlidesPanel: React.FC<WorkspaceSlidesPanelProps> = ({
  accessToken,
  workspace,
  role,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const [presentations, setPresentations] = useState<GooglePresentationSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeck, setSelectedDeck] = useState<GooglePresentationDetail | null>(null);
  const [loadingDeck, setLoadingDeck] = useState(false);

  const [templateKey, setTemplateKey] = useState<DeckTemplateKey>(
    role === 'employer' ? 'employer_ops' : 'worker_guide'
  );
  const [newDeckTitle, setNewDeckTitle] = useState(
    () => buildDeckTemplate(role === 'employer' ? 'employer_ops' : 'worker_guide', workspace).title
  );

  const [appendHeading, setAppendHeading] = useState('');
  const [appendBulletsText, setAppendBulletsText] = useState('');

  const fetchPresentations = useCallback(
    async (query?: string) => {
      setLoadingList(true);
      try {
        const list = await listGooglePresentations(accessToken, query);
        setPresentations(list);
      } catch (err) {
        onWorkspaceError(err, 'Could not load Google Slides presentations.');
      } finally {
        setLoadingList(false);
      }
    },
    [accessToken, onWorkspaceError]
  );

  useEffect(() => {
    void fetchPresentations();
  }, [fetchPresentations]);

  const handleInspectDeck = async (presentationId: string) => {
    setLoadingDeck(true);
    try {
      const detail = await getGooglePresentation(accessToken, presentationId);
      setSelectedDeck(detail);
    } catch (err) {
      onWorkspaceError(err, 'Could not load slide deck contents.');
    } finally {
      setLoadingDeck(false);
    }
  };

  const handleSelectTemplate = (nextKey: DeckTemplateKey) => {
    setTemplateKey(nextKey);
    const tpl = buildDeckTemplate(nextKey, workspace);
    setNewDeckTitle(tpl.title);
  };

  const requestCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = buildDeckTemplate(templateKey, workspace);
    const finalTitle = newDeckTitle.trim() || tpl.title;
    const totalSlides = tpl.slides.length + 1;

    onRequestConfirm({
      title: 'Create New Google Slides Presentation?',
      description:
        'This will create a new presentation in your Google Drive and populate it with Daily Jobs operational slides.',
      details: [
        { label: 'Presentation Title', value: finalTitle },
        { label: 'Slide Count', value: `${totalSlides} slides (Cover + ${tpl.slides.length} content slides)` },
        {
          label: 'Slide Outline',
          value: tpl.slides.map((s) => s.heading).join(' · '),
        },
      ],
      confirmLabel: 'Create Google Slides Deck',
      tone: 'primary',
      execute: async () => {
        const created = await createGooglePresentation(accessToken, finalTitle, tpl.slides);
        setSelectedDeck(created);
        onNotify(
          'success',
          `Created Google Slides deck "${created.title}" (${created.slides.length} slides).`
        );
        await fetchPresentations(searchQuery);
      },
    });
  };

  const requestAppendSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeck) return;
    const heading = appendHeading.trim();
    const bullets = appendBulletsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (!heading) {
      onNotify('error', 'Enter a slide title before appending a slide.');
      return;
    }

    onRequestConfirm({
      title: 'Append Slide to Google Slides Presentation?',
      description:
        'This will insert a new Title & Body slide at the end of the selected Google Slides deck.',
      details: [
        { label: 'Target Presentation', value: selectedDeck.title },
        { label: 'New Slide Heading', value: heading },
        {
          label: 'Bullet Points',
          value: bullets.length > 0 ? bullets.join(' | ') : '(Title-only slide)',
        },
      ],
      confirmLabel: 'Append Slide',
      tone: 'primary',
      execute: async () => {
        const updated = await appendSlideToPresentation(
          accessToken,
          selectedDeck.presentationId,
          heading,
          bullets
        );
        setSelectedDeck(updated);
        setAppendHeading('');
        setAppendBulletsText('');
        onNotify(
          'success',
          `Added slide "${heading}" to "${updated.title}" (now ${updated.slides.length} slides).`
        );
      },
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: Deck Builder + Drive Presentation List */}
      <div className="lg:col-span-5 space-y-4">
        <form
          onSubmit={requestCreateDeck}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Presentation className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>Generate Daily Jobs Google Slides Deck</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Build ready-to-share operational, worker safety, or UPI escrow audit slide decks
            directly in your Google Slides account.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'employer_ops' as const, label: 'Employer 5-Pillar' },
                { id: 'worker_guide' as const, label: 'Worker Safety' },
                { id: 'escrow_summary' as const, label: 'Escrow Audit' },
              ] as const
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`px-2.5 py-2 text-xs font-semibold rounded-xl border cursor-pointer min-h-[40px] transition-colors ${
                  templateKey === tpl.id
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Presentation Title
            </label>
            <input
              type="text"
              required
              value={newDeckTitle}
              onChange={(e) => setNewDeckTitle(e.target.value)}
              placeholder="e.g. Daily Jobs Shift Operations Deck"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl min-h-[42px]"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl cursor-pointer min-h-[44px]"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            <span>Review &amp; Create Slide Deck</span>
          </button>
        </form>

        {/* Recent Google Slides Presentations */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Your Google Slides Decks</h3>
            <button
              type="button"
              disabled={loadingList}
              onClick={() => void fetchPresentations(searchQuery)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchPresentations(searchQuery);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search slides by title…"
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-xl min-h-[38px]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 cursor-pointer min-h-[38px]"
            >
              Find
            </button>
          </form>

          {loadingList ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
              <span>Loading presentations…</span>
            </div>
          ) : presentations.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No Google Slides presentations found yet. Create your first Daily Jobs deck above.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {presentations.map((deck) => {
                const isSelected = selectedDeck?.presentationId === deck.id;
                return (
                  <div
                    key={deck.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {deck.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {deck.modifiedTime
                          ? `Modified ${new Date(deck.modifiedTime).toLocaleDateString('en-IN')}`
                          : 'Google Slides'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleInspectDeck(deck.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer shrink-0 min-h-[34px] ${
                        isSelected
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {isSelected ? 'Loaded' : 'Inspect'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Live Slide Outline Inspector + Append Slide */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        {loadingDeck ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            <span>Reading presentation slides…</span>
          </div>
        ) : !selectedDeck ? (
          <div className="py-12 text-center space-y-2.5">
            <Layers className="w-8 h-8 text-amber-500 mx-auto" aria-hidden="true" />
            <div className="text-sm font-bold text-slate-900">
              Select or Generate a Google Slides Deck to Inspect Slides
            </div>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Preview every slide outline live inside Daily Jobs, open it in Google Slides, or
              append new shift status slides with confirmation-gated updates.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {selectedDeck.title}
                </h3>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  {selectedDeck.slides.length} slide{selectedDeck.slides.length === 1 ? '' : 's'}
                </div>
              </div>
              <a
                href={selectedDeck.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl shrink-0 min-h-[38px]"
              >
                <span>Open in Google Slides</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
              {selectedDeck.slides.map((slide) => (
                <div
                  key={slide.objectId}
                  className="border border-slate-200 rounded-xl p-3.5 bg-gradient-to-br from-amber-50/40 via-white to-slate-50 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono tabular-nums font-bold text-amber-800">
                      Slide {slide.index}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 leading-snug">
                    {slide.title}
                  </div>
                  {slide.bodyLines.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-slate-600 leading-relaxed pt-1">
                      {slide.bodyLines.slice(0, 4).map((line, i) => (
                        <li key={i} className="truncate">
                          {line}
                        </li>
                      ))}
                      {slide.bodyLines.length > 4 && (
                        <li className="text-[10px] font-semibold text-slate-400">
                          +{slide.bodyLines.length - 4} more lines
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {/* Append Slide Form (Confirmation-Gated) */}
            <form
              onSubmit={requestAppendSlide}
              className="border-t border-slate-200 pt-4 space-y-3"
            >
              <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Append New Slide to &ldquo;{selectedDeck.title}&rdquo;</span>
              </div>
              <input
                type="text"
                required
                value={appendHeading}
                onChange={(e) => setAppendHeading(e.target.value)}
                placeholder="Slide Title (e.g. Weekend Surge Staffing Plan)"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl min-h-[40px]"
              />
              <textarea
                rows={3}
                value={appendBulletsText}
                onChange={(e) => setAppendBulletsText(e.target.value)}
                placeholder={'Enter one bullet point per line:\n12 Delivery Riders locked within 3 km\n₹6,000 pre-funded into UPI Escrow'}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl resize-y"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-xl cursor-pointer min-h-[40px]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Review &amp; Append Slide</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
