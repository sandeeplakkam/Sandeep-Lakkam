import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Bus,
  Car,
  Crosshair,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Volume2,
  X,
} from 'lucide-react';
import type { JobListingRecord, OpeningLocationItem } from '../types/kaamnear.ts';
import { useI18n } from '../lib/i18n.tsx';
import { PlaceSearchInput } from './HyperlocalMapPanel.tsx';

type NavTravelMode = 'DRIVING' | 'TWO_WHEELER' | 'WALKING' | 'TRANSIT';

interface TurnByTurnStep {
  instruction: string;
  maneuver: string;
  distanceText: string;
  durationText: string;
}

interface ComputedRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  steps: TurnByTurnStep[];
  originLabel: string;
  destinationLabel: string;
  travelMode: NavTravelMode;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('Quota')
  );
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDurationMillis(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '1 min';
  const totalMins = Math.max(1, Math.round(ms / 60000));
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const rem = totalMins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

function formatManeuverLabel(maneuver: string): string {
  if (!maneuver) return 'Continue';
  return maneuver
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatSalaryShort(job: JobListingRecord): string {
  const unit =
    job.salaryPeriod === 'month'
      ? '/mo'
      : job.salaryPeriod === 'day'
        ? '/day'
        : job.salaryPeriod === 'slot'
          ? '/slot'
          : '/hr';
  return `₹${job.salaryMinInr.toLocaleString('en-IN')}–₹${job.salaryMaxInr.toLocaleString('en-IN')}${unit}`;
}

function buildExternalMapsUrl(
  destLat: number,
  destLng: number,
  travelMode: NavTravelMode,
  origin?: { lat: number; lng: number } | null
): string {
  const gmMode =
    travelMode === 'WALKING'
      ? 'walking'
      : travelMode === 'TRANSIT'
        ? 'transit'
        : 'driving';
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLng}`,
    travelmode: gmMode,
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

const MapFocusController: React.FC<{
  center: { lat: number; lng: number };
  zoom: number;
  disabled: boolean;
}> = ({ center, zoom, disabled }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || disabled) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom, disabled]);
  return null;
};

// ---------------------------------------------------------------------------
// Modern Google Maps Routes API Overlay (Route.computeRoutes + createPolylines)
// ---------------------------------------------------------------------------
const JobRouteNavigationOverlay: React.FC<{
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  originLabel: string;
  destinationLabel: string;
  travelMode: NavTravelMode;
  onRouteLoading: (loading: boolean) => void;
  onRouteComputed: (summary: ComputedRouteSummary | null) => void;
  onRouteError: (message: string | null) => void;
}> = ({
  origin,
  destination,
  originLabel,
  destinationLabel,
  travelMode,
  onRouteLoading,
  onRouteComputed,
  onRouteError,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);

  const onLoadingRef = useRef(onRouteLoading);
  const onComputedRef = useRef(onRouteComputed);
  const onErrorRef = useRef(onRouteError);
  const labelsRef = useRef({ originLabel, destinationLabel });

  useEffect(() => {
    onLoadingRef.current = onRouteLoading;
    onComputedRef.current = onRouteComputed;
    onErrorRef.current = onRouteError;
    labelsRef.current = { originLabel, destinationLabel };
  });

  const originKey = `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}`;
  const destKey = `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`;
  const requestKey = `${originKey}->${destKey}|${travelMode}`;

  useEffect(() => {
    if (!map || !routesLib) return;

    const clearPolylines = () => {
      polylinesRef.current.forEach((line) => line.setMap(null));
      polylinesRef.current = [];
    };

    if (
      lastFetchedKeyRef.current === requestKey ||
      inFlightKeyRef.current === requestKey
    ) {
      return;
    }

    let cancelled = false;
    inFlightKeyRef.current = requestKey;
    onLoadingRef.current(true);
    onErrorRef.current(null);

    const routeCtor = (routesLib as unknown as {
      Route?: {
        computeRoutes: (req: Record<string, unknown>) => Promise<{ routes?: any[] }>;
      };
    }).Route;

    if (!routeCtor || typeof routeCtor.computeRoutes !== 'function') {
      inFlightKeyRef.current = null;
      lastFetchedKeyRef.current = requestKey;
      onLoadingRef.current(false);
      onErrorRef.current(
        'Routes library is initializing. Tap "Open in Google Maps" for instant navigation.'
      );
      return;
    }

    const requestBody: Record<string, unknown> = {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    routeCtor
      .computeRoutes(requestBody)
      .then((response) => {
        if (cancelled) return;
        inFlightKeyRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        clearPolylines();

        const primaryRoute = response?.routes?.[0];
        if (!primaryRoute) {
          onComputedRef.current(null);
          onErrorRef.current(
            travelMode === 'TRANSIT'
              ? 'No transit route available for this stretch. Switch to Car or Bike mode.'
              : 'Could not find a road route between these points. Try another travel mode.'
          );
          return;
        }

        if (typeof primaryRoute.createPolylines === 'function') {
          const lines: google.maps.Polyline[] = primaryRoute.createPolylines({
            polylineOptions: {
              strokeColor:
                travelMode === 'WALKING'
                  ? '#0F7B58'
                  : travelMode === 'TRANSIT'
                    ? '#7C3AED'
                    : '#1D4ED8',
              strokeOpacity: 0.92,
              strokeWeight: 6,
            },
          });
          lines.forEach((line) => line.setMap(map));
          polylinesRef.current = lines;
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        const rawSteps: any[] = primaryRoute.legs?.[0]?.steps ?? [];
        const steps: TurnByTurnStep[] = rawSteps
          .map((step: any) => {
            const rawInstruction =
              step?.instructions ||
              step?.navigationInstruction?.instructions ||
              step?.maneuver ||
              'Continue along the route';
            const instruction = stripHtmlTags(String(rawInstruction));
            const maneuver = String(
              step?.maneuver || step?.navigationInstruction?.maneuver || ''
            );
            const distMeters = Number(step?.distanceMeters ?? 0);
            const durMs = Number(step?.durationMillis ?? 0);
            const distanceText =
              step?.localizedValues?.distance?.text ||
              (distMeters > 0 ? formatDistanceMeters(distMeters) : '');
            const durationText =
              step?.localizedValues?.staticDuration?.text ||
              (durMs > 0 ? formatDurationMillis(durMs) : '');
            return {
              instruction,
              maneuver,
              distanceText,
              durationText,
            };
          })
          .filter((s) => s.instruction.length > 0);

        onComputedRef.current({
          distanceMeters: Number(primaryRoute.distanceMeters ?? 0),
          durationMillis: Number(primaryRoute.durationMillis ?? 0),
          steps,
          originLabel: labelsRef.current.originLabel,
          destinationLabel: labelsRef.current.destinationLabel,
          travelMode,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        inFlightKeyRef.current = null;
        // Latch lastFetchedKeyRef on error so quota/network failures never loop
        lastFetchedKeyRef.current = requestKey;
        clearPolylines();
        onComputedRef.current(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          onErrorRef.current(
            'Demo Maps route quota reached. Use "Open in Google Maps" below for free turn-by-turn navigation.'
          );
        } else {
          onErrorRef.current(
            travelMode === 'TWO_WHEELER' || travelMode === 'TRANSIT'
              ? 'This travel mode is unavailable here. Try Car/Auto or Walking, or open Google Maps.'
              : 'Live route preview unavailable right now. Tap "Open in Google Maps" for full navigation.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) onLoadingRef.current(false);
      });

    return () => {
      cancelled = true;
      inFlightKeyRef.current = null;
      clearPolylines();
    };
  }, [map, routesLib, requestKey, origin.lat, origin.lng, destination.lat, destination.lng, travelMode]);

  return null;
};

const JobPinMarker: React.FC<{
  job: JobListingRecord;
  isSelected: boolean;
  isNavigating: boolean;
  onSelect: () => void;
  onOpenDetail: () => void;
  onStartNavigation: () => void;
}> = ({ job, isSelected, isNavigating, onSelect, onOpenDetail, onStartNavigation }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pinColor = isNavigating ? '#1D4ED8' : job.isBoosted ? '#0F7B58' : '#1E2A4A';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: job.lat, lng: job.lng }}
        onClick={onSelect}
        title={`${job.title} — ${job.city}`}
      >
        <Pin
          background={isNavigating ? '#1D4ED8' : isSelected ? '#D97706' : pinColor}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isSelected || isNavigating ? 1.24 : 0.96}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect}>
          <div className="p-1.5 min-w-[225px] max-w-[265px] text-xs text-[#0F172A] space-y-1.5">
            <div className="font-semibold text-sm leading-snug">{job.title}</div>
            <div className="text-[#475569]">
              {job.companyName} · {job.locality}, {job.city}
            </div>
            <div className="font-mono tabular-nums font-semibold text-[#0F7B58]">
              {formatSalaryShort(job)}
            </div>
            {Array.isArray(job.openingLocations) && job.openingLocations.length > 0 && (
              <div className="text-[11px] text-[#0369A1]">
                {job.openingLocations.length} individual opening site
                {job.openingLocations.length > 1 ? 's' : ''}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={onStartNavigation}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] cursor-pointer"
              >
                <Navigation className="w-3 h-3" aria-hidden="true" />
                Navigate
              </button>
              <button
                type="button"
                onClick={onOpenDetail}
                className="py-1.5 px-2 bg-[#1E2A4A] text-white text-xs font-semibold rounded hover:bg-[#16203A] cursor-pointer"
              >
                View &amp; Apply
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

// Interactive India Geographic Projection Fallback (when Google Maps API key is unavailable or quota-limited)
const IndiaPinboardFallback: React.FC<{
  jobs: JobListingRecord[];
  selectedJobId: number | null;
  onSelectJob: (job: JobListingRecord) => void;
  onOpenDetail: (job: JobListingRecord) => void;
  heightClass: string;
}> = ({ jobs, selectedJobId, onSelectJob, onOpenDetail, heightClass }) => {
  const project = (lat: number, lng: number) => {
    const x = ((lng - 68) / (97 - 68)) * 84 + 8;
    const y = ((35.5 - lat) / (35.5 - 7.5)) * 84 + 8;
    return {
      x: Math.min(94, Math.max(6, x)),
      y: Math.min(94, Math.max(6, y)),
    };
  };

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? jobs[0] ?? null;

  return (
    <div
      className={`relative w-full ${heightClass} bg-[#F1F5F9] overflow-hidden select-none`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {[20, 40, 60, 80].map((v) => (
          <React.Fragment key={v}>
            <line x1={v} y1={0} x2={v} y2={100} stroke="#E2E8F0" strokeWidth="0.3" />
            <line x1={0} y1={v} x2={100} y2={v} stroke="#E2E8F0" strokeWidth="0.3" />
          </React.Fragment>
        ))}
        <path
          d="M 33 10 L 42 12 L 49 20 L 58 28 L 72 32 L 88 29 L 92 37 L 84 46 L 76 47 L 69 52 L 58 63 L 49 78 L 39 92 L 34 83 L 28 69 L 21 56 L 14 47 L 19 39 L 13 33 L 22 24 L 28 16 Z"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="0.7"
        />
      </svg>

      {jobs.slice(0, 40).map((job) => {
        const pos = project(job.lat, job.lng);
        const isSelected = selectedJob?.id === job.id;
        return (
          <button
            key={job.id}
            type="button"
            onClick={() => onSelectJob(job)}
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            title={`${job.title} — ${job.city}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full transition-transform cursor-pointer ${
              isSelected
                ? 'z-20 scale-110 bg-[#D97706] text-white px-2.5 py-1 shadow-md border-2 border-white'
                : 'z-10 bg-[#1E2A4A] text-white p-1.5 hover:scale-110 border border-white shadow-sm'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            {isSelected && (
              <span className="text-[11px] font-semibold whitespace-nowrap">{job.city}</span>
            )}
          </button>
        );
      })}

      {selectedJob && (
        <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:w-80 bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-3 z-30">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#0F172A] truncate">
                {selectedJob.title}
              </div>
              <div className="text-[11px] text-[#475569] truncate">
                {selectedJob.companyName} · {selectedJob.locality}, {selectedJob.city}
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-[#0F7B58] shrink-0">
              {formatSalaryShort(selectedJob)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <a
              href={buildExternalMapsUrl(selectedJob.lat, selectedJob.lng, 'DRIVING')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#1D4ED8] text-white rounded hover:bg-[#1E40AF]"
            >
              <Navigation className="w-3 h-3" aria-hidden="true" />
              Navigate
            </a>
            <button
              type="button"
              onClick={() => onOpenDetail(selectedJob)}
              className="px-2.5 py-1 text-xs font-medium bg-[#1E2A4A] text-white rounded hover:bg-[#16203A] cursor-pointer shrink-0"
            >
              View &amp; Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface PanIndiaJobMapProps {
  jobs: JobListingRecord[];
  selectedJobId: number | null;
  onSelectJob: (job: JobListingRecord) => void;
  onOpenDetail: (job: JobListingRecord) => void;
  userCoords: { lat: number; lng: number } | null;
  onRequestGps?: () => void;
  navigateJobId?: number | null;
  onClearNavigation?: () => void;
  cityFocusLabel?: string;
  heightClass?: string;
}

export const PanIndiaJobMap: React.FC<PanIndiaJobMapProps> = ({
  jobs,
  selectedJobId,
  onSelectJob,
  onOpenDetail,
  userCoords,
  onRequestGps,
  navigateJobId = null,
  onClearNavigation,
  cityFocusLabel = 'All India',
  heightClass = 'h-[420px]',
}) => {
  const { speakText } = useI18n();
  const apiLoaded = useApiIsLoaded();
  const rawMapsKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';
  const hasLikelyValidKey =
    rawMapsKey.trim().length > 15 && !rawMapsKey.trim().startsWith('MY_');
  const [mapsFailed, setMapsFailed] = useState(!hasLikelyValidKey);

  const [internalNavJobId, setInternalNavJobId] = useState<number | null>(null);
  const [selectedOpeningIndex, setSelectedOpeningIndex] = useState<number>(-1);
  const [travelMode, setTravelMode] = useState<NavTravelMode>('DRIVING');
  const [customOrigin, setCustomOrigin] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [showOriginSearch, setShowOriginSearch] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeSummary, setRouteSummary] = useState<ComputedRouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    if (navigateJobId !== null && navigateJobId !== undefined) {
      setInternalNavJobId(navigateJobId);
      setSelectedOpeningIndex(-1);
    }
  }, [navigateJobId]);

  useEffect(() => {
    const onQuota = () => setMapsFailed(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuota);
    };
  }, []);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) ?? null,
    [jobs, selectedJobId]
  );

  const activeNavJob = useMemo(
    () => (internalNavJobId !== null ? jobs.find((j) => j.id === internalNavJobId) ?? null : null),
    [jobs, internalNavJobId]
  );

  const openingLocations: OpeningLocationItem[] = useMemo(
    () =>
      activeNavJob && Array.isArray(activeNavJob.openingLocations)
        ? activeNavJob.openingLocations
        : [],
    [activeNavJob]
  );

  const activeDestination = useMemo(() => {
    if (!activeNavJob) return null;
    if (selectedOpeningIndex >= 0 && openingLocations[selectedOpeningIndex]) {
      const loc = openingLocations[selectedOpeningIndex];
      const lat = typeof loc.lat === 'number' && Number.isFinite(loc.lat) ? loc.lat : activeNavJob.lat;
      const lng = typeof loc.lng === 'number' && Number.isFinite(loc.lng) ? loc.lng : activeNavJob.lng;
      return {
        lat,
        lng,
        label: `Opening #${loc.openingNo}: ${loc.label} (${loc.locality}, ${loc.city})`,
      };
    }
    return {
      lat: activeNavJob.lat,
      lng: activeNavJob.lng,
      label: `${activeNavJob.companyName} — ${activeNavJob.locality}, ${activeNavJob.city}`,
    };
  }, [activeNavJob, openingLocations, selectedOpeningIndex]);

  const activeOrigin = useMemo(() => {
    if (!activeDestination || !activeNavJob) return null;
    if (customOrigin) {
      return {
        lat: customOrigin.lat,
        lng: customOrigin.lng,
        label: customOrigin.label,
        isEstimated: false,
      };
    }
    if (userCoords) {
      return {
        lat: userCoords.lat,
        lng: userCoords.lng,
        label: 'Your Live GPS Location',
        isEstimated: false,
      };
    }
    // Smart city-hub preview (~2.8 km away) until user taps "Use My GPS" or searches a starting point
    return {
      lat: Number((activeDestination.lat - 0.022).toFixed(5)),
      lng: Number((activeDestination.lng - 0.018).toFixed(5)),
      label: `${activeNavJob.city} Center (tap "Use My GPS" for live origin)`,
      isEstimated: true,
    };
  }, [activeDestination, activeNavJob, customOrigin, userCoords]);

  const startNavigationForJob = (job: JobListingRecord) => {
    onSelectJob(job);
    setInternalNavJobId(job.id);
    setSelectedOpeningIndex(-1);
    setRouteError(null);
  };

  const stopNavigation = () => {
    setInternalNavJobId(null);
    setSelectedOpeningIndex(-1);
    setRouteSummary(null);
    setRouteError(null);
    setShowOriginSearch(false);
    onClearNavigation?.();
  };

  const { center, zoom } = useMemo(() => {
    if (selectedJob) {
      return { center: { lat: selectedJob.lat, lng: selectedJob.lng }, zoom: 12 };
    }
    if (userCoords) {
      return { center: userCoords, zoom: 11 };
    }
    if (jobs.length === 1) {
      return { center: { lat: jobs[0].lat, lng: jobs[0].lng }, zoom: 11 };
    }
    if (jobs.length > 0 && cityFocusLabel !== 'All India') {
      return { center: { lat: jobs[0].lat, lng: jobs[0].lng }, zoom: 10 };
    }
    return { center: { lat: 21.1458, lng: 79.0882 }, zoom: 5 };
  }, [selectedJob, userCoords, jobs, cityFocusLabel]);

  const speakRouteOverview = () => {
    if (!routeSummary || !activeNavJob) return;
    const dist = formatDistanceMeters(routeSummary.distanceMeters);
    const dur = formatDurationMillis(routeSummary.durationMillis);
    const firstSteps = routeSummary.steps
      .slice(0, 3)
      .map((s, idx) => `Step ${idx + 1}: ${s.instruction}`)
      .join('. ');
    speakText(
      `Navigation to ${activeNavJob.title} at ${activeNavJob.companyName}. Distance ${dist}, estimated time ${dur}. ${firstSteps}`
    );
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <Navigation className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-[#0F172A] truncate">
            Google Maps Jobs &amp; Navigation — {cityFocusLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onRequestGps && (
            <button
              type="button"
              onClick={() => {
                setCustomOrigin(null);
                onRequestGps();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-sky-50 border border-sky-200 text-sky-900 rounded-md hover:bg-sky-100 cursor-pointer"
            >
              <Crosshair className="w-3 h-3 text-sky-700" aria-hidden="true" />
              <span>{userCoords ? 'GPS Active' : 'Use My GPS'}</span>
            </button>
          )}
          <span className="text-xs text-[#475569] font-mono tabular-nums">
            {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'}
          </span>
        </div>
      </div>

      {/* Quick Navigate Strip when a Job is Selected but Navigation not yet opened */}
      {selectedJob && !activeNavJob && (
        <div className="px-4 py-2 bg-blue-50/80 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0 truncate text-slate-800">
            <span className="font-bold text-slate-900">{selectedJob.title}</span>
            <span className="text-slate-600"> · {selectedJob.locality}, {selectedJob.city}</span>
          </div>
          <button
            type="button"
            onClick={() => startNavigationForJob(selectedJob)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] cursor-pointer shrink-0"
          >
            <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Start Turn-by-Turn Route</span>
          </button>
        </div>
      )}

      {/* Interactive Map Canvas */}
      {mapsFailed ? (
        <IndiaPinboardFallback
          jobs={jobs}
          selectedJobId={selectedJobId}
          onSelectJob={onSelectJob}
          onOpenDetail={onOpenDetail}
          heightClass={heightClass}
        />
      ) : !apiLoaded ? (
        <div
          className={`w-full ${heightClass} bg-[#F1F5F9] flex flex-col items-center justify-center gap-2 text-xs text-[#475569]`}
        >
          <Navigation className="w-5 h-5 text-[#1E2A4A]" />
          <span>Loading Google Maps &amp; live routes…</span>
        </div>
      ) : (
        <div className={`relative w-full ${heightClass} bg-[#F1F5F9]`}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={zoom}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <MapFocusController
              center={center}
              zoom={zoom}
              disabled={Boolean(activeNavJob && activeOrigin && activeDestination)}
            />

            {/* Live Origin Marker (GPS or Custom Starting Point) */}
            {(customOrigin || userCoords) && (
              <AdvancedMarker
                position={
                  customOrigin
                    ? { lat: customOrigin.lat, lng: customOrigin.lng }
                    : (userCoords as { lat: number; lng: number })
                }
                title={customOrigin ? customOrigin.label : 'Your Live Location'}
              >
                <Pin
                  background="#0284C7"
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                  scale={1.12}
                />
              </AdvancedMarker>
            )}

            {/* Estimated city-center origin marker when navigating without GPS */}
            {activeNavJob && activeOrigin && activeOrigin.isEstimated && (
              <AdvancedMarker
                position={{ lat: activeOrigin.lat, lng: activeOrigin.lng }}
                title={activeOrigin.label}
              >
                <Pin
                  background="#0284C7"
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                  scale={1.0}
                />
              </AdvancedMarker>
            )}

            {/* All Filtered Job Pins */}
            {jobs.map((job) => (
              <JobPinMarker
                key={job.id}
                job={job}
                isSelected={selectedJob?.id === job.id}
                isNavigating={activeNavJob?.id === job.id}
                onSelect={() => onSelectJob(job)}
                onOpenDetail={() => onOpenDetail(job)}
                onStartNavigation={() => startNavigationForJob(job)}
              />
            ))}

            {/* Individual Opening Location Pins for Active Navigating Job */}
            {activeNavJob &&
              openingLocations.map((loc, idx) => {
                if (typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return null;
                return (
                  <AdvancedMarker
                    key={`${activeNavJob.id}-op-${loc.openingNo}`}
                    position={{ lat: loc.lat, lng: loc.lng }}
                    onClick={() => setSelectedOpeningIndex(idx)}
                    title={`Opening #${loc.openingNo}: ${loc.label}`}
                  >
                    <Pin
                      background={selectedOpeningIndex === idx ? '#DC2626' : '#0F7B58'}
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      glyphText={String(loc.openingNo)}
                      scale={selectedOpeningIndex === idx ? 1.15 : 0.9}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Live Routes API Turn-by-Turn Polyline Engine */}
            {activeNavJob && activeOrigin && activeDestination && (
              <JobRouteNavigationOverlay
                origin={{ lat: activeOrigin.lat, lng: activeOrigin.lng }}
                destination={{ lat: activeDestination.lat, lng: activeDestination.lng }}
                originLabel={activeOrigin.label}
                destinationLabel={activeDestination.label}
                travelMode={travelMode}
                onRouteLoading={setRouteLoading}
                onRouteComputed={setRouteSummary}
                onRouteError={setRouteError}
              />
            )}
          </GoogleMap>
        </div>
      )}

      {/* Turn-by-Turn Navigation Drawer */}
      {activeNavJob && activeDestination && (
        <div className="border-t border-[#CBD5E1] bg-slate-50/90 p-3.5 space-y-3">
          {/* Destination & Close Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#1D4ED8] flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Live Navigation to Worksite</span>
              </div>
              <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                {activeNavJob.title}
              </div>
              <div className="text-xs text-slate-600 truncate">
                To: {activeDestination.label}
              </div>
              {activeOrigin && (
                <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                  <span>From: {activeOrigin.label}</span>
                  <button
                    type="button"
                    onClick={() => setShowOriginSearch((prev) => !prev)}
                    className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                  >
                    {showOriginSearch ? 'Hide origin search' : 'Change starting point'}
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={stopNavigation}
              aria-label="Close navigation panel"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Optional Custom Starting Location Search via Places API (New) */}
          {showOriginSearch && apiLoaded && !mapsFailed && (
            <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700">
                Search starting address or landmark (India)
              </div>
              <PlaceSearchInput
                placeholder="Type your home area, bus stand, or metro station…"
                onSelectPlace={(place) => {
                  setCustomOrigin({
                    lat: place.lat,
                    lng: place.lng,
                    label: place.name || place.address,
                  });
                  setShowOriginSearch(false);
                }}
              />
            </div>
          )}

          {/* Individual Opening Location Selector if the Job has Multiple Sites */}
          {openingLocations.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600">Opening Site:</span>
              <button
                type="button"
                onClick={() => setSelectedOpeningIndex(-1)}
                className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                  selectedOpeningIndex === -1
                    ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Main Hub
              </button>
              {openingLocations.map((loc, idx) => (
                <button
                  key={loc.openingNo}
                  type="button"
                  onClick={() => setSelectedOpeningIndex(idx)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                    selectedOpeningIndex === idx
                      ? 'bg-[#0F7B58] text-white border-[#0F7B58]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  #{loc.openingNo} {loc.label}
                </button>
              ))}
            </div>
          )}

          {/* Travel Mode Switcher */}
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'DRIVING', label: 'Car / Auto', icon: Car },
                { id: 'TWO_WHEELER', label: 'Bike', icon: Bike },
                { id: 'WALKING', label: 'Walk', icon: Footprints },
                { id: 'TRANSIT', label: 'Bus / Metro', icon: Bus },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = travelMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTravelMode(id)}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Route Summary Strip + Actions */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
            {routeLoading ? (
              <div className="text-xs font-medium text-slate-600">
                Calculating fastest route on Google Maps…
              </div>
            ) : routeSummary ? (
              <div className="flex items-center gap-3">
                <div>
                  <div className="text-base font-bold font-mono tabular-nums text-[#0F7B58]">
                    {formatDurationMillis(routeSummary.durationMillis)}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {formatDistanceMeters(routeSummary.distanceMeters)} · {routeSummary.steps.length} steps
                  </div>
                </div>
                <button
                  type="button"
                  onClick={speakRouteOverview}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-md hover:bg-indigo-100 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Listen</span>
                </button>
              </div>
            ) : (
              <div className="text-xs text-amber-800">
                {routeError || 'Select a mode or open Google Maps for voice turn-by-turn navigation.'}
              </div>
            )}

            <a
              href={buildExternalMapsUrl(
                activeDestination.lat,
                activeDestination.lng,
                travelMode,
                activeOrigin && !activeOrigin.isEstimated
                  ? { lat: activeOrigin.lat, lng: activeOrigin.lng }
                  : null
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F7B58] text-white rounded-md hover:bg-[#0B6346] shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open in Google Maps</span>
            </a>
          </div>

          {/* Numbered Turn-by-Turn Directions List */}
          {routeSummary && routeSummary.steps.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {routeSummary.steps.map((step, idx) => (
                <div key={`${idx}-${step.instruction.slice(0, 16)}`} className="px-3 py-2 flex items-start gap-2.5 text-xs">
                  <span className="w-5 h-5 rounded-full bg-blue-50 text-[#1D4ED8] border border-blue-200 font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-slate-900 font-medium leading-snug">
                      {step.instruction}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                      {step.maneuver && (
                        <span className="text-[#1D4ED8] font-medium">
                          {formatManeuverLabel(step.maneuver)}
                        </span>
                      )}
                      {step.distanceText && (
                        <span className="font-mono tabular-nums">{step.distanceText}</span>
                      )}
                      {step.durationText && (
                        <span className="font-mono tabular-nums">{step.durationText}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer Caption */}
      <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
        <span>Tap any pin or click &ldquo;Navigate&rdquo; for turn-by-turn directions</span>
        <span>Verified Employers · Free for Job Seekers</span>
      </div>
    </div>
  );
};
