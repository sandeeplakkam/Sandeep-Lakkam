import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  IndianRupee,
  Loader2,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { INDIA_CITIES, JOB_CATEGORIES } from '../db/panIndiaJobsSeed.ts';
import type { GroundingCitation } from '../types/kaamnear.ts';

export interface WebJobCandidate {
  title: string;
  companyName: string;
  category: string;
  jobType: 'full_time' | 'part_time' | 'daily_wage' | 'micro_slot' | 'overtime';
  salaryMinInr: number;
  salaryMaxInr: number;
  salaryPeriod: 'month' | 'day' | 'slot' | 'hour';
  incentives: string | null;
  positions: number;
  gender: string;
  education: string;
  experience: string;
  shiftTiming: string;
  workingDays: string;
  workMode: string;
  resumeRequired: boolean;
  requiredLanguages: string[];
  benefits: string[];
  address: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  hrName: string;
  hrPhone: string;
  sourceUrl: string | null;
  sourceTitle: string | null;
  summary: string;
}

interface WebJobSearchPostModalProps {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
  initialCity?: string;
  initialCategory?: string;
  onJobsPosted: (summaryText: string) => Promise<void> | void;
}

const QUICK_WEB_PROMPTS = [
  { label: 'Delivery Rider · Hyderabad', query: 'Delivery Boy Rider', city: 'Hyderabad' },
  { label: 'Warehouse Packer · Pune', query: 'Warehouse Packer Loader', city: 'Pune' },
  { label: 'Electrician · Mumbai', query: 'Electrician Technician', city: 'Mumbai' },
  { label: 'Retail Cashier · Bengaluru', query: 'Retail Store Cashier Sales', city: 'Bengaluru' },
  { label: 'Office Assistant · Delhi', query: 'Office Assistant Data Entry', city: 'Delhi' },
];

export const WebJobSearchPostModal: React.FC<WebJobSearchPostModalProps> = ({
  open,
  onClose,
  initialQuery = '',
  initialCity = 'Hyderabad',
  initialCategory = 'All',
  onJobsPosted,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [city, setCity] = useState(initialCity === 'All India' ? 'Hyderabad' : initialCity);
  const [category, setCategory] = useState(initialCategory);

  const [searching, setSearching] = useState(false);
  const [postingIndex, setPostingIndex] = useState<number | 'bulk' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchSummary, setSearchSummary] = useState<string | null>(null);

  const [results, setResults] = useState<WebJobCandidate[]>([]);
  const [citations, setCitations] = useState<GroundingCitation[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [postedIndices, setPostedIndices] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!open) return;
    if (initialQuery) setQuery(initialQuery);
    if (initialCity && initialCity !== 'All India') setCity(initialCity);
    if (initialCategory) setCategory(initialCategory);
    setErrorMsg(null);
  }, [open, initialQuery, initialCity, initialCategory]);

  if (!open) return null;

  const executeWebSearch = async (override?: { query: string; city: string; category?: string }) => {
    const q = (override?.query ?? query).trim();
    const c = (override?.city ?? city).trim() || 'India';
    const cat = override?.category ?? category;

    if (!q && (!c || c.toLowerCase() === 'all india') && cat === 'All') {
      setErrorMsg('Enter a job role or Indian city to search the web.');
      return;
    }

    setSearching(true);
    setErrorMsg(null);
    setSearchSummary(null);
    setResults([]);
    setCitations([]);
    setSelectedIndices(new Set());
    setPostedIndices(new Set());

    try {
      const data = await apiFetch<{
        jobs: WebJobCandidate[];
        citations: GroundingCitation[];
        searchSummary: string;
      }>('/api/jobs/web-search', {
        method: 'POST',
        body: {
          query: q || (cat !== 'All' ? cat : 'Local Jobs'),
          city: c,
          category: cat === 'All' ? '' : cat,
        },
      });
      setResults(data.jobs ?? []);
      setCitations(data.citations ?? []);
      setSearchSummary(data.searchSummary || null);
      setSelectedIndices(new Set((data.jobs ?? []).map((_, idx) => idx)));
      if ((data.jobs ?? []).length === 0) {
        setErrorMsg('No matching web listings were extracted. Try a broader role or major Indian city.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Live web job search failed. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const updateJobField = (
    idx: number,
    patch: Partial<Pick<WebJobCandidate, 'salaryMinInr' | 'salaryMaxInr' | 'positions'>>
  ) => {
    setResults((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const toggleSelect = (idx: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const postJobsToApp = async (indicesToPost: number[]) => {
    const validIndices = indicesToPost.filter((i) => !postedIndices.has(i) && results[i]);
    if (validIndices.length === 0) return;

    setPostingIndex(validIndices.length === 1 ? validIndices[0] : 'bulk');
    setErrorMsg(null);
    try {
      const payloadJobs = validIndices.map((i) => results[i]);
      const res = await apiFetch<{ publishedCount: number }>('/api/jobs/import-web', {
        method: 'POST',
        body: { jobs: payloadJobs },
      });

      setPostedIndices((prev) => {
        const next = new Set(prev);
        validIndices.forEach((i) => next.add(i));
        return next;
      });
      setSelectedIndices((prev) => {
        const next = new Set(prev);
        validIndices.forEach((i) => next.delete(i));
        return next;
      });

      await onJobsPosted(
        res.publishedCount === 1
          ? `Posted "${payloadJobs[0].title}" (${payloadJobs[0].city}) from web search directly into Daily Jobs!`
          : `Posted ${res.publishedCount} live web jobs directly into Daily Jobs!`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not post web jobs into the app.');
    } finally {
      setPostingIndex(null);
    }
  };

  const remainingSelected = Array.from(selectedIndices).filter((i) => !postedIndices.has(i));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="web-job-search-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F7B58] via-[#0284C7] to-[#312E81] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="web-job-search-title" className="text-base sm:text-lg font-bold leading-tight">
                Search Live Web Jobs &amp; Post in Our App
              </h2>
              <p className="text-xs text-white/85">
                Live Google Search across Indian job portals · Review pay &amp; publish in 1 click
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Web Job Search dialog"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Search Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 space-y-3 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeWebSearch();
            }}
            className="grid grid-cols-1 md:grid-cols-12 gap-2.5"
          >
            <div className="md:col-span-5 relative flex items-center">
              <Search
                className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Role or keyword (e.g. Delivery Boy, Electrician, Accountant)"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl min-h-[44px]"
              />
            </div>

            <div className="md:col-span-3 relative flex items-center">
              <MapPin
                className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                list="web-search-india-cities"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Indian City / PIN"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl min-h-[44px]"
              />
              <datalist id="web-search-india-cities">
                {INDIA_CITIES.map((c) => (
                  <option key={c.city} value={c.city} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Job category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-semibold bg-white border border-slate-300 rounded-xl min-h-[44px]"
              >
                <option value="All">All Trades</option>
                {JOB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={searching}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold bg-[#1E2A4A] text-white rounded-xl hover:bg-[#16203A] disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Searching…</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" aria-hidden="true" />
                    <span>Search Web</span>
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick web search:</span>
            {QUICK_WEB_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={searching}
                onClick={() => {
                  setQuery(preset.query);
                  setCity(preset.city);
                  void executeWebSearch({ query: preset.query, city: preset.city });
                }}
                className="px-2.5 py-1 text-[11px] font-semibold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Results Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {searching && (
            <div className="py-12 text-center space-y-2.5">
              <Loader2 className="w-7 h-7 text-sky-600 animate-spin mx-auto" aria-hidden="true" />
              <div className="text-sm font-bold text-slate-900">
                Searching live Indian job listings on the web…
              </div>
              <p className="text-xs text-slate-500">
                Gathering real openings, INR salary ranges, and verified source URLs.
              </p>
            </div>
          )}

          {!searching && results.length === 0 && !errorMsg && (
            <div className="py-10 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-emerald-600 mx-auto" aria-hidden="true" />
              <div className="text-sm font-bold text-slate-900">
                Discover real jobs across the web &amp; post them straight into Daily Jobs
              </div>
              <p className="text-xs text-slate-600 max-w-lg mx-auto">
                Enter any role and Indian city above (or tap a quick search preset) to pull live web
                job openings, verify their pay &amp; source links, and publish them into the app with
                one click.
              </p>
            </div>
          )}

          {!searching && results.length > 0 && (
            <>
              {searchSummary && (
                <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-medium flex flex-wrap items-center justify-between gap-2">
                  <span>{searchSummary}</span>
                  {remainingSelected.length > 0 && (
                    <button
                      type="button"
                      disabled={postingIndex !== null}
                      onClick={() => void postJobsToApp(remainingSelected)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[36px]"
                    >
                      <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {postingIndex === 'bulk'
                          ? 'Posting…'
                          : `Post Selected to App (${remainingSelected.length})`}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {results.map((job, idx) => {
                  const isPosted = postedIndices.has(idx);
                  const isSelected = selectedIndices.has(idx);
                  const isPostingThis = postingIndex === idx || postingIndex === 'bulk';

                  return (
                    <div
                      key={`${job.title}-${job.city}-${idx}`}
                      className={`border rounded-xl p-4 space-y-3 transition-colors ${
                        isPosted
                          ? 'bg-emerald-50/50 border-emerald-300'
                          : isSelected
                            ? 'bg-white border-sky-300 ring-1 ring-sky-200'
                            : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            aria-label={`Select ${job.title}`}
                            disabled={isPosted}
                            checked={isSelected || isPosted}
                            onChange={() => toggleSelect(idx)}
                            className="mt-1 w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="font-semibold text-sky-700">{job.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-slate-900">{job.companyName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-500">
                                {job.locality}, {job.city}, {job.state}
                              </span>
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                              {job.title}
                            </h3>
                            <p className="text-xs text-slate-600">{job.summary}</p>
                            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span>{job.shiftTiming}</span>
                              <span aria-hidden="true">·</span>
                              <span>{job.workingDays}</span>
                              <span aria-hidden="true">·</span>
                              <span>{job.experience}</span>
                              {job.sourceUrl && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={job.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                                  >
                                    <span>{job.sourceTitle || 'Web Source'}</span>
                                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                          <div className="text-right">
                            <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                              ₹{job.salaryMinInr.toLocaleString('en-IN')} – ₹
                              {job.salaryMaxInr.toLocaleString('en-IN')}/{job.salaryPeriod}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {job.positions} openings
                            </div>
                          </div>

                          {isPosted ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 rounded-lg">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Posted in App
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isPostingThis}
                              onClick={() => void postJobsToApp([idx])}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#0F7B58] text-white rounded-lg hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[38px]"
                            >
                              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isPostingThis ? 'Posting…' : 'Post to App'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quick inline pay/openings adjustment before posting */}
                      {!isPosted && (
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs">
                          <label className="inline-flex items-center gap-1.5 text-slate-600">
                            <IndianRupee className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            <span>Min ₹</span>
                            <input
                              type="number"
                              min={100}
                              value={job.salaryMinInr}
                              onChange={(e) => {
                                const v = Math.max(100, Number(e.target.value) || 100);
                                updateJobField(idx, {
                                  salaryMinInr: v,
                                  salaryMaxInr: Math.max(v, job.salaryMaxInr),
                                });
                              }}
                              className="w-24 px-2 py-1 font-mono text-xs border border-slate-300 rounded-md"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-slate-600">
                            <span>Max ₹</span>
                            <input
                              type="number"
                              min={job.salaryMinInr}
                              value={job.salaryMaxInr}
                              onChange={(e) =>
                                updateJobField(idx, {
                                  salaryMaxInr: Math.max(
                                    job.salaryMinInr,
                                    Number(e.target.value) || job.salaryMinInr
                                  ),
                                })
                              }
                              className="w-24 px-2 py-1 font-mono text-xs border border-slate-300 rounded-md"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-slate-600">
                            <span>Openings</span>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              value={job.positions}
                              onChange={(e) =>
                                updateJobField(idx, {
                                  positions: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                                })
                              }
                              className="w-16 px-2 py-1 font-mono text-xs border border-slate-300 rounded-md"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Grounded Web Sources */}
              {citations.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Verified Web Sources Grounded by Google Search
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {citations.slice(0, 8).map((c) => (
                      <a
                        key={c.uri}
                        href={c.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg max-w-[260px] truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0 text-sky-700" aria-hidden="true" />
                        <span className="truncate">{c.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
