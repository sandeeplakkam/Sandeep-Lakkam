import React, { useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Briefcase,
  Building2,
  Download,
  IndianRupee,
  MapPin,
  Printer,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { AdminOverviewData, JobListingRecord, WorkerProfile, Worksite } from '../types/kaamnear.ts';

interface AdminInsightsMapProps {
  data: AdminOverviewData;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
  onJumpSection?: (section: 'jobs' | 'shops' | 'compliance') => void;
}

type PinFilterMode = 'all' | 'jobs' | 'employers' | 'workers';
type DateRangeMode = '7d' | '30d' | 'all';

interface CityPreset {
  label: string;
  lat: number;
  lng: number;
  zoom: number;
}

const CITY_PRESETS: CityPreset[] = [
  { label: 'All India', lat: 20.5937, lng: 78.9629, zoom: 5 },
  { label: 'Hyderabad', lat: 17.385, lng: 78.4867, zoom: 11 },
  { label: 'Bengaluru', lat: 12.9716, lng: 77.5946, zoom: 11 },
  { label: 'Mumbai', lat: 19.076, lng: 72.8777, zoom: 11 },
  { label: 'Delhi NCR', lat: 28.6139, lng: 77.209, zoom: 10 },
  { label: 'Chennai', lat: 13.0827, lng: 80.2707, zoom: 11 },
  { label: 'Pune', lat: 18.5204, lng: 73.8567, zoom: 11 },
  { label: 'Kolkata', lat: 22.5726, lng: 88.3639, zoom: 11 },
];

type MappedEmployer = Worksite & { ownerEmail: string; ownerName: string };

const HAS_VALID_MAPS_KEY =
  ((import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim().length > 15) &&
  !(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim().startsWith('MY_');

function hasValidCoords(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6 &&
    lat <= 37.5 &&
    lng >= 68 &&
    lng <= 98
  );
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function csvEscape(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const JobInsightMarker: React.FC<{
  job: JobListingRecord;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onJump?: () => void;
}> = ({ job, isSelected, onSelect, onClose, onJump }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isActive = job.status === 'active';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: job.lat, lng: job.lng }}
        onClick={onSelect}
        title={`Job: ${job.title} — ${job.city}`}
      >
        <Pin
          background={isActive ? '#0F7B58' : '#64748B'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          glyphText="J"
          scale={isSelected ? 1.2 : 0.92}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="min-w-[220px] max-w-[270px] p-1 space-y-1.5 text-xs text-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
              Job Generated · {job.status}
            </div>
            <div className="font-bold text-slate-900 leading-snug">{job.title}</div>
            <div className="text-slate-600">
              {job.companyName} · {job.locality ? `${job.locality}, ` : ''}
              {job.city}
            </div>
            <div className="font-mono tabular-nums text-slate-900 font-semibold">
              {formatInr(job.salaryMinInr)} – {formatInr(job.salaryMaxInr)} / {job.salaryPeriod}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              <span>{job.category}</span>
              <span className="font-mono tabular-nums">{job.applicantCount ?? 0} applicants</span>
            </div>
            {onJump && (
              <button
                type="button"
                onClick={onJump}
                className="w-full mt-1 py-1.5 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
              >
                Open in Jobs Moderation →
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const EmployerInsightMarker: React.FC<{
  site: MappedEmployer;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onJump?: () => void;
}> = ({ site, isSelected, onSelect, onClose, onJump }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: site.lat, lng: site.lng }}
        onClick={onSelect}
        title={`Employer: ${site.businessName}`}
      >
        <Pin
          background="#1E2A4A"
          borderColor="#FFFFFF"
          glyphColor="#FCD34D"
          glyphText="E"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="min-w-[220px] max-w-[270px] p-1 space-y-1.5 text-xs text-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wide text-indigo-700">
              Employer Enrolled
            </div>
            <div className="font-bold text-slate-900 leading-snug">{site.businessName}</div>
            <div className="text-slate-600">{site.address}</div>
            <div className="font-mono tabular-nums text-[11px] text-slate-700">
              GST/Proof: <strong className="text-slate-900">{site.gstNumber || 'Pending'}</strong>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              <span>{site.siteManagerName}</span>
              <span className="font-mono tabular-nums">{site.geofenceRadiusMeters}m geofence</span>
            </div>
            {onJump && (
              <button
                type="button"
                onClick={onJump}
                className="w-full mt-1 py-1.5 text-[11px] font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded cursor-pointer"
              >
                Open in Shops &amp; Sites →
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const WorkerInsightMarker: React.FC<{
  worker: WorkerProfile;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
}> = ({ worker, isSelected, onSelect, onClose }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: worker.baseLat, lng: worker.baseLng }}
        onClick={onSelect}
        title={`Worker: ${worker.fullName}`}
      >
        <Pin
          background={worker.kycStatus === 'verified' ? '#0284C7' : '#94A3B8'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          glyphText="W"
          scale={isSelected ? 1.15 : 0.85}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="min-w-[200px] p-1 space-y-1 text-xs text-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
              Active Worker · {worker.kycStatus === 'verified' ? 'KYC Verified' : 'Pending KYC'}
            </div>
            <div className="font-bold text-slate-900">{worker.fullName}</div>
            <div className="text-slate-600">{worker.baseArea}</div>
            <div className="text-[11px] font-mono text-slate-600">
              {worker.completedShifts} shifts · {worker.rating.toFixed(1)}★
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const CoverageRingsLayer: React.FC<{
  sites: MappedEmployer[];
  visible: boolean;
}> = ({ sites, visible }) => {
  const map = useMap();

  React.useEffect(() => {
    if (!map || !visible || typeof google === 'undefined') return;
    const circles = sites.slice(0, 40).map(
      (site) =>
        new google.maps.Circle({
          map,
          center: { lat: site.lat, lng: site.lng },
          radius: 5000, // 5 km hyperlocal radar ring
          strokeColor: '#1E2A4A',
          strokeOpacity: 0.35,
          strokeWeight: 1,
          fillColor: '#4F46E5',
          fillOpacity: 0.06,
          clickable: false,
        })
    );
    return () => {
      circles.forEach((c) => c.setMap(null));
    };
  }, [map, sites, visible]);

  return null;
};

export const AdminInsightsMap: React.FC<AdminInsightsMapProps> = ({
  data,
  onNotify,
  onJumpSection,
}) => {
  const apiLoaded = useApiIsLoaded();
  const [pinFilter, setPinFilter] = useState<PinFilterMode>('all');
  const [dateRange, setDateRange] = useState<DateRangeMode>('all');
  const [showCoverageRings, setShowCoverageRings] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityPreset, setCityPreset] = useState<CityPreset>(CITY_PRESETS[0]);
  const [selectedPin, setSelectedPin] = useState<
    { type: 'job'; id: number } | { type: 'employer'; id: number } | { type: 'worker'; id: number } | null
  >(null);

  const rangeCutoffMs = useMemo(() => {
    if (dateRange === 'all') return 0;
    const days = dateRange === '7d' ? 7 : 30;
    return Date.now() - days * 86400 * 1000;
  }, [dateRange]);

  const inRange = (iso?: string) => {
    if (!rangeCutoffMs || !iso) return true;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms >= rangeCutoffMs : true;
  };

  const mappedJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.jobs.filter((job) => {
      if (!inRange(job.createdAt)) return false;
      if (!hasValidCoords(job.lat, job.lng)) return false;
      if (cityPreset.label !== 'All India') {
        const cityMatch =
          job.city.toLowerCase().includes(cityPreset.label.toLowerCase().split(' ')[0]) ||
          (cityPreset.label === 'Delhi NCR' &&
            /delhi|noida|gurgaon|gurugram|faridabad|ghaziabad/i.test(job.city));
        if (!cityMatch) return false;
      }
      if (!q) return true;
      return `${job.title} ${job.companyName} ${job.city} ${job.category} ${job.locality}`
        .toLowerCase()
        .includes(q);
    });
  }, [data.jobs, searchQuery, cityPreset, rangeCutoffMs]);

  const mappedEmployers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.worksites.filter((site) => {
      if (!inRange(site.createdAt)) return false;
      if (!hasValidCoords(site.lat, site.lng)) return false;
      if (cityPreset.label !== 'All India') {
        const token = cityPreset.label.toLowerCase().split(' ')[0];
        const match =
          site.address.toLowerCase().includes(token) ||
          (cityPreset.label === 'Delhi NCR' &&
            /delhi|noida|gurgaon|gurugram/i.test(site.address));
        if (!match) return false;
      }
      if (!q) return true;
      return `${site.businessName} ${site.address} ${site.gstNumber} ${site.siteManagerName} ${site.ownerEmail}`
        .toLowerCase()
        .includes(q);
    });
  }, [data.worksites, searchQuery, cityPreset, rangeCutoffMs]);

  const mappedWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.workers.filter((w) => {
      if (!inRange(w.createdAt)) return false;
      if (!hasValidCoords(w.baseLat, w.baseLng)) return false;
      if (cityPreset.label !== 'All India') {
        const token = cityPreset.label.toLowerCase().split(' ')[0];
        if (!w.baseArea.toLowerCase().includes(token)) return false;
      }
      if (!q) return true;
      return `${w.fullName} ${w.baseArea} ${(w.skills || []).join(' ')}`.toLowerCase().includes(q);
    });
  }, [data.workers, searchQuery, cityPreset, rangeCutoffMs]);

  const growthVelocity = useMemo(() => {
    const days = dateRange === '7d' ? 7 : 6;
    const labels: { label: string; jobs: number; employers: number; apps: number }[] = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now);
      if (dateRange === '7d') {
        d.setDate(now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        labels.push({
          label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          jobs: data.jobs.filter((j) => (j.createdAt || '').startsWith(key)).length,
          employers: data.worksites.filter((s) => (s.createdAt || '').startsWith(key)).length,
          apps: data.applications.filter((a) => (a.appliedAt || '').startsWith(key)).length,
        });
      } else {
        d.setDate(now.getDate() - i * 5);
        const end = new Date(d);
        end.setDate(d.getDate() + 5);
        const lo = d.getTime();
        const hi = end.getTime();
        labels.push({
          label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          jobs: data.jobs.filter((j) => {
            const t = Date.parse(j.createdAt || '');
            return Number.isFinite(t) && t >= lo && t <= hi;
          }).length,
          employers: data.worksites.filter((s) => {
            const t = Date.parse(s.createdAt || '');
            return Number.isFinite(t) && t >= lo && t <= hi;
          }).length,
          apps: data.applications.filter((a) => {
            const t = Date.parse(a.appliedAt || '');
            return Number.isFinite(t) && t >= lo && t <= hi;
          }).length,
        });
      }
    }
    const maxVal = Math.max(
      1,
      ...labels.map((b) => Math.max(b.jobs, b.employers, b.apps))
    );
    return { buckets: labels, maxVal };
  }, [data.jobs, data.worksites, data.applications, dateRange]);

  // City-level insights aggregation
  const cityBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        city: string;
        jobs: number;
        activeJobs: number;
        employers: number;
        applicants: number;
        wageSum: number;
        wageCount: number;
      }
    >();

    for (const job of data.jobs) {
      const key = (job.city || 'Other').trim();
      const cur = map.get(key) ?? {
        city: key,
        jobs: 0,
        activeJobs: 0,
        employers: 0,
        applicants: 0,
        wageSum: 0,
        wageCount: 0,
      };
      cur.jobs += 1;
      if (job.status === 'active') cur.activeJobs += 1;
      cur.applicants += job.applicantCount ?? 0;
      if (job.salaryMinInr > 0) {
        cur.wageSum += job.salaryMinInr;
        cur.wageCount += 1;
      }
      map.set(key, cur);
    }

    for (const site of data.worksites) {
      const matched = Array.from(map.keys()).find((city) =>
        site.address.toLowerCase().includes(city.toLowerCase())
      );
      const key = matched || 'Other Enrolled';
      const cur = map.get(key) ?? {
        city: key,
        jobs: 0,
        activeJobs: 0,
        employers: 0,
        applicants: 0,
        wageSum: 0,
        wageCount: 0,
      };
      cur.employers += 1;
      map.set(key, cur);
    }

    return Array.from(map.values())
      .sort((a, b) => b.jobs + b.employers * 2 - (a.jobs + a.employers * 2))
      .slice(0, 10);
  }, [data.jobs, data.worksites]);

  const maxCityScore = useMemo(
    () => Math.max(1, ...cityBreakdown.map((c) => c.jobs + c.employers)),
    [cityBreakdown]
  );

  const uniqueCitiesCount = useMemo(() => {
    const s = new Set<string>();
    for (const j of data.jobs) {
      if (j.city?.trim()) s.add(j.city.trim().toLowerCase());
    }
    return s.size;
  }, [data.jobs]);

  const hireRatePct = useMemo(() => {
    if (data.metrics.totalApplications <= 0) return 0;
    return Math.round((data.metrics.hiredApplications / data.metrics.totalApplications) * 100);
  }, [data.metrics.totalApplications, data.metrics.hiredApplications]);

  const ekycRatePct = useMemo(() => {
    if (data.metrics.totalEkycRecords <= 0) return 0;
    return Math.round((data.metrics.verifiedEkycCount / data.metrics.totalEkycRecords) * 100);
  }, [data.metrics.verifiedEkycCount, data.metrics.totalEkycRecords]);

  const gstEnrolledCount = useMemo(
    () => data.worksites.filter((s) => s.gstNumber && s.gstNumber.trim().length >= 5).length,
    [data.worksites]
  );

  const totalEscrowVolume =
    data.metrics.escrowLockedInr + data.metrics.escrowReleasedInr + data.metrics.escrowRefundedInr;

  const showJobs = pinFilter === 'all' || pinFilter === 'jobs';
  const showEmployers = pinFilter === 'all' || pinFilter === 'employers';
  const showWorkers = pinFilter === 'all' || pinFilter === 'workers';

  const handleExportInsights = () => {
    const headers = [
      'City',
      'Jobs Generated',
      'Active Jobs',
      'Employers Enrolled',
      'Applications',
      'Avg Min Offer INR',
    ];
    const rows = cityBreakdown.map((c) => [
      c.city,
      c.jobs,
      c.activeJobs,
      c.employers,
      c.applicants,
      c.wageCount > 0 ? Math.round(c.wageSum / c.wageCount) : 0,
    ]);
    const csv = [
      headers.map(csvEscape).join(','),
      ...rows.map((r) => r.map(csvEscape).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'daily-jobs-map-insights.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Downloaded city map insights CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white">
        <div className="p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Briefcase className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Jobs Generated</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {data.metrics.totalJobs}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-emerald-700">
            {data.metrics.activeJobs} active · {uniqueCitiesCount} cities
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Building2 className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
            <span>Employers Enrolled</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-indigo-900">
            {data.metrics.totalWorksites}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-600">
            {gstEnrolledCount} with GST / Udyam proof
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Users className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
            <span>Apps &amp; Conversion</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {data.metrics.totalApplications}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-600">
            {data.metrics.hiredApplications} hired ({hireRatePct}% rate)
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <IndianRupee className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>Escrow &amp; Trust</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatInr(totalEscrowVolume)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-600">
            {ekycRatePct}% eKYC · {(data.metrics.avgPlatformRating ?? 0).toFixed(1)}★ avg
          </div>
        </div>
      </div>

      {/* Interactive Google Maps Section */}
      <section className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3 bg-slate-50/60">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Jobs Generated &amp; Enrolled Employers — Live Google Maps View</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Green <strong className="font-mono">J</strong> = jobs, indigo <strong className="font-mono">E</strong> = enrolled employers, sky <strong className="font-mono">W</strong> = active workers, plus 5 km radar rings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
              <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-[11px]">
                {(['7d', '30d', 'all'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDateRange(r)}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                      dateRange === r ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {r === 'all' ? 'All Time' : r.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowCoverageRings((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  showCoverageRings
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                5 km Rings {showCoverageRings ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print Report</span>
              </button>
              <button
                type="button"
                onClick={handleExportInsights}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs">
                {(
                  [
                    {
                      id: 'all',
                      label: `All (${mappedJobs.length + mappedEmployers.length + mappedWorkers.length})`,
                    },
                    { id: 'jobs', label: `Jobs (${mappedJobs.length})` },
                    { id: 'employers', label: `Employers (${mappedEmployers.length})` },
                    { id: 'workers', label: `Workers (${mappedWorkers.length})` },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setPinFilter(mode.id);
                      setSelectedPin(null);
                    }}
                    className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                      pinFilter === mode.id
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[200px] flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter city, role, or shop…"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CITY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setCityPreset(preset);
                    setSelectedPin(null);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer transition-colors ${
                    cityPreset.label === preset.label
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Explicit Height Map Container */}
        {HAS_VALID_MAPS_KEY && apiLoaded ? (
          <div className="relative w-full h-[460px] bg-slate-100">
            <GoogleMap
              key={`${cityPreset.label}-${cityPreset.zoom}`}
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: cityPreset.lat, lng: cityPreset.lng }}
              defaultZoom={cityPreset.zoom}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <CoverageRingsLayer sites={mappedEmployers} visible={showCoverageRings} />

              {showJobs &&
                mappedJobs.map((job) => (
                  <JobInsightMarker
                    key={`job-${job.id}`}
                    job={job}
                    isSelected={selectedPin?.type === 'job' && selectedPin.id === job.id}
                    onSelect={() => setSelectedPin({ type: 'job', id: job.id })}
                    onClose={() => setSelectedPin(null)}
                    onJump={onJumpSection ? () => onJumpSection('jobs') : undefined}
                  />
                ))}

              {showEmployers &&
                mappedEmployers.map((site) => (
                  <EmployerInsightMarker
                    key={`emp-${site.id}`}
                    site={site}
                    isSelected={selectedPin?.type === 'employer' && selectedPin.id === site.id}
                    onSelect={() => setSelectedPin({ type: 'employer', id: site.id })}
                    onClose={() => setSelectedPin(null)}
                    onJump={onJumpSection ? () => onJumpSection('shops') : undefined}
                  />
                ))}

              {showWorkers &&
                mappedWorkers.map((worker) => (
                  <WorkerInsightMarker
                    key={`wrk-${worker.id}`}
                    worker={worker}
                    isSelected={selectedPin?.type === 'worker' && selectedPin.id === worker.id}
                    onSelect={() => setSelectedPin({ type: 'worker', id: worker.id })}
                    onClose={() => setSelectedPin(null)}
                  />
                ))}
            </GoogleMap>
          </div>
        ) : (
          <div className="p-6 bg-slate-50 border-t border-slate-100 space-y-4">
            <div className="text-xs text-slate-600 flex items-center justify-between flex-wrap gap-2">
              <span className="font-medium text-slate-800">
                {HAS_VALID_MAPS_KEY
                  ? 'Loading Google Maps canvas…'
                  : 'Google Maps key not active in this environment — showing live coordinate directory below.'}
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {mappedJobs.length} jobs · {mappedEmployers.length} employers mapped
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto">
              {showEmployers &&
                mappedEmployers.slice(0, 8).map((site) => (
                  <div
                    key={`fb-emp-${site.id}`}
                    className="p-3 rounded-lg bg-white border border-slate-200 text-xs space-y-1"
                  >
                    <div className="font-semibold text-indigo-800 flex items-center justify-between gap-2">
                      <span className="truncate">{site.businessName}</span>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {site.lat.toFixed(3)}, {site.lng.toFixed(3)}
                      </span>
                    </div>
                    <div className="text-slate-600 truncate">{site.address}</div>
                  </div>
                ))}
              {showJobs &&
                mappedJobs.slice(0, 8).map((job) => (
                  <div
                    key={`fb-job-${job.id}`}
                    className="p-3 rounded-lg bg-white border border-slate-200 text-xs space-y-1"
                  >
                    <div className="font-semibold text-emerald-800 flex items-center justify-between gap-2">
                      <span className="truncate">{job.title}</span>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {job.lat.toFixed(3)}, {job.lng.toFixed(3)}
                      </span>
                    </div>
                    <div className="text-slate-600 truncate">
                      {job.companyName} · {job.city} · {formatInr(job.salaryMinInr)}/{job.salaryPeriod}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>

      {/* Growth Velocity Trend Summary */}
      <section className="border border-slate-200 rounded-xl bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>
              Growth Velocity ({dateRange === '7d' ? 'Last 7 Days' : 'Last 30 Days'}) — Jobs, Employers &amp; Apps
            </span>
          </h3>
          <div className="flex items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-emerald-600" /> Jobs
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-indigo-700" /> Employers
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-sky-500" /> Applications
            </span>
          </div>
        </div>
        <div className="grid grid-cols-6 sm:grid-cols-7 gap-2 items-end h-24 pt-2 border-t border-slate-100">
          {growthVelocity.buckets.map((bucket) => (
            <div key={bucket.label} className="flex flex-col items-center gap-1 h-full justify-end">
              <div className="flex items-end gap-0.5 h-16 w-full justify-center">
                <div
                  title={`Jobs: ${bucket.jobs}`}
                  className="w-2 sm:w-2.5 bg-emerald-600 rounded-t-xs"
                  style={{ height: `${Math.max(bucket.jobs > 0 ? 12 : 4, Math.round((bucket.jobs / growthVelocity.maxVal) * 100))}%` }}
                />
                <div
                  title={`Employers: ${bucket.employers}`}
                  className="w-2 sm:w-2.5 bg-indigo-700 rounded-t-xs"
                  style={{ height: `${Math.max(bucket.employers > 0 ? 12 : 4, Math.round((bucket.employers / growthVelocity.maxVal) * 100))}%` }}
                />
                <div
                  title={`Applications: ${bucket.apps}`}
                  className="w-2 sm:w-2.5 bg-sky-500 rounded-t-xs"
                  style={{ height: `${Math.max(bucket.apps > 0 ? 12 : 4, Math.round((bucket.apps / growthVelocity.maxVal) * 100))}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-slate-500 truncate">{bucket.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* City & Sector Deep Insights */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <section className="xl:col-span-3 border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>City-Level Demand: Jobs Generated vs Employers Enrolled</span>
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              Top {cityBreakdown.length} cities
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50/40">
                  <th className="py-2.5 px-3 font-medium">City</th>
                  <th className="py-2.5 px-3 font-medium">Density</th>
                  <th className="py-2.5 px-3 font-medium text-right">Jobs</th>
                  <th className="py-2.5 px-3 font-medium text-right">Employers</th>
                  <th className="py-2.5 px-3 font-medium text-right">Apps</th>
                  <th className="py-2.5 px-3 font-medium text-right">Avg Min Offer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cityBreakdown.map((row) => (
                  <tr key={row.city} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{row.city}</td>
                    <td className="py-2.5 px-3 w-32">
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{
                            width: `${Math.max(8, Math.round(((row.jobs + row.employers) / maxCityScore) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {row.jobs}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-indigo-800 font-semibold">
                      {row.employers}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.applicants}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                      {row.wageCount > 0 ? formatInr(row.wageSum / row.wageCount) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-2 border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <span>Category Supply &amp; Enrolled Shops</span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {data.categoryBreakdown.slice(0, 7).map((cat) => (
              <div
                key={cat.category}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <span className="font-medium text-slate-800 truncate">{cat.category}</span>
                <span className="font-mono tabular-nums text-slate-600 shrink-0">
                  <strong className="text-slate-900">{cat.active}</strong>/{cat.total} jobs ·{' '}
                  {cat.applications} apps
                </span>
              </div>
            ))}
          </div>
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Boosted Listings</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900">
                {data.metrics.boostedJobs}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Micro-Slots Booked</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900">
                {data.metrics.bookedMicroSlots} / {data.metrics.totalMicroSlots}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
