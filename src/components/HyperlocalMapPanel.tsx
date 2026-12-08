import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { Navigation, Search } from 'lucide-react';
import type { ShiftAssignmentWithWorker, Worksite } from '../types/kaamnear.ts';

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('Quota')
  );
}

// ---------------------------------------------------------------------------
// Modern Places API (New) Autocomplete Input using AutocompleteSuggestion + SessionToken
// ---------------------------------------------------------------------------
interface PlaceSearchInputProps {
  placeholder?: string;
  initialValue?: string;
  onSelectPlace: (place: {
    address: string;
    name: string;
    lat: number;
    lng: number;
  }) => void;
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  placeholder = 'Search Indian worksite address via Places API (New)…',
  initialValue = '',
  onSelectPlace,
}) => {
  const placesLib = useMapsLibrary('places');
  const [inputValue, setInputValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    setInputValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    if (!placesLib || !inputValue.trim() || inputValue.trim().length < 3 || !open) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        setLoading(true);
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: inputValue,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['in'],
        });
        setSuggestions(res.suggestions ?? []);
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placesLib, inputValue, open]);

  const handleSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          const address =
            place.formattedAddress || suggestion.placePrediction.text.text;
          const name = place.displayName || address;
          setInputValue(address);
          setOpen(false);
          setSuggestions([]);
          sessionTokenRef.current = null;
          onSelectPlace({ address, name, lat, lng });
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      }
    },
    [placesLib, onSelectPlace]
  );

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E2A4A]/20 focus:border-[#1E2A4A]"
        />
      </div>

      {open && (loading || suggestions.length > 0) && (
        <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-[#E2E8F0] rounded-md shadow-md max-h-56 overflow-y-auto">
          {loading && suggestions.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#64748B]">Searching places…</div>
          ) : (
            suggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void handleSelect(s)}
                className="w-full text-left px-3 py-2 text-xs text-[#0F172A] hover:bg-[#F8FAFC] border-b border-[#F1F5F9] last:border-b-0 cursor-pointer"
              >
                {s.placePrediction?.text.text}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Concentric 1km / 3km / 5km Radius Rings & 120m Geofence Overlay
// ---------------------------------------------------------------------------
const RadiusOverlays: React.FC<{
  center: google.maps.LatLngLiteral;
  geofenceMeters: number;
  show5kmRings: boolean;
}> = ({ center, geofenceMeters, show5kmRings }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !window.google?.maps?.Circle) return;
    const circles: google.maps.Circle[] = [];

    if (show5kmRings) {
      const rings = [
        { radius: 5000, strokeColor: '#1E2A4A', fillOpacity: 0.03, strokeWeight: 1.5 },
        { radius: 3000, strokeColor: '#0F7B58', fillOpacity: 0.02, strokeWeight: 1 },
        { radius: 1000, strokeColor: '#0F7B58', fillOpacity: 0.04, strokeWeight: 1 },
      ];
      for (const ring of rings) {
        circles.push(
          new google.maps.Circle({
            map,
            center,
            radius: ring.radius,
            strokeColor: ring.strokeColor,
            strokeOpacity: 0.55,
            strokeWeight: ring.strokeWeight,
            fillColor: ring.strokeColor,
            fillOpacity: ring.fillOpacity,
            clickable: false,
          })
        );
      }
    }

    // 100m-150m Attendance Geofence Perimeter
    circles.push(
      new google.maps.Circle({
        map,
        center,
        radius: geofenceMeters,
        strokeColor: '#0F7B58',
        strokeOpacity: 0.9,
        strokeWeight: 2,
        fillColor: '#0F7B58',
        fillOpacity: 0.16,
        clickable: false,
      })
    );

    return () => {
      circles.forEach((c) => c.setMap(null));
    };
  }, [map, center.lat, center.lng, geofenceMeters, show5kmRings]);

  return null;
};

// ---------------------------------------------------------------------------
// Modern Routes API Polyline Renderer (Route.computeRoutes via useMapsLibrary('routes'))
// ---------------------------------------------------------------------------
const ModernRouteOverlay: React.FC<{
  origin: google.maps.LatLngLiteral | null;
  destination: google.maps.LatLngLiteral;
  onRouteComputed?: (summary: { distanceKm: number; durationMins: number } | null) => void;
}> = ({ origin, destination, onRouteComputed }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib || !origin) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      onRouteComputed?.(null);
      return;
    }

    let cancelled = false;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const request = {
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const RouteCtor = (routesLib as unknown as {
      Route?: { computeRoutes?: (req: unknown) => Promise<{ routes?: any[] }> };
    }).Route;

    if (!RouteCtor?.computeRoutes) {
      return;
    }

    RouteCtor.computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        const primaryRoute = res?.routes?.[0];
        if (!primaryRoute) {
          onRouteComputed?.(null);
          return;
        }
        if (typeof primaryRoute.createPolylines === 'function') {
          const lines = primaryRoute.createPolylines() as google.maps.Polyline[];
          lines.forEach((line) => {
            line.setOptions({
              strokeColor: '#0F7B58',
              strokeOpacity: 0.9,
              strokeWeight: 5,
            });
            line.setMap(map);
          });
          polylinesRef.current = lines;
        }
        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }
        onRouteComputed?.({
          distanceKm: Number(((primaryRoute.distanceMeters ?? 0) / 1000).toFixed(2)),
          durationMins: Math.max(1, Math.round((primaryRoute.durationMillis ?? 0) / 60000)),
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteComputed?.(null);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin?.lat, origin?.lng, destination.lat, destination.lng, onRouteComputed]);

  return null;
};

// ---------------------------------------------------------------------------
// Interactive Worker Pin with InfoWindow anchored via useAdvancedMarkerRef
// ---------------------------------------------------------------------------
const WorkerMapMarker: React.FC<{
  assignment: ShiftAssignmentWithWorker;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ assignment, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const statusColor =
    assignment.status === 'checked_in' || assignment.status === 'verified_completed'
      ? '#16A34A'
      : assignment.status === 'arrived_geofence'
        ? '#D97706'
        : '#0F7B58';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: assignment.currentLat, lng: assignment.currentLng }}
        onClick={onSelect}
        title={`${assignment.worker.fullName} · ${assignment.distanceKm} km`}
      >
        <Pin
          background={isSelected ? '#1E2A4A' : statusColor}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.18 : 0.98}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect}>
          <div className="p-1 min-w-[170px] text-xs text-[#0F172A] space-y-1">
            <div className="font-semibold">{assignment.worker.fullName}</div>
            <div className="text-[#475569] font-mono tabular-nums">
              {assignment.distanceKm} km · ETA {assignment.etaMins} min · Match {assignment.matchScore}%
            </div>
            <div className="text-[#0F7B58] font-medium">
              Attendance {assignment.worker.attendancePct}% · {assignment.worker.rating}★
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

// ---------------------------------------------------------------------------
// Main Hyperlocal 5km Map Surface
// ---------------------------------------------------------------------------
interface HyperlocalMapPanelProps {
  worksite: Worksite;
  assignments: ShiftAssignmentWithWorker[];
  selectedAssignmentId: number | null;
  onSelectAssignment: (assignmentId: number) => void;
  heightClass?: string;
}

export const HyperlocalMapPanel: React.FC<HyperlocalMapPanelProps> = ({
  worksite,
  assignments,
  selectedAssignmentId,
  onSelectAssignment,
  heightClass = 'h-[400px]',
}) => {
  const apiLoaded = useApiIsLoaded();
  const [routeSummary, setRouteSummary] = useState<{
    distanceKm: number;
    durationMins: number;
  } | null>(null);
  const [showRings, setShowRings] = useState(true);

  const selectedAssignment =
    assignments.find((a) => a.id === selectedAssignmentId) ?? assignments[0] ?? null;

  const siteCenter = { lat: worksite.lat, lng: worksite.lng };
  const routeOrigin = selectedAssignment
    ? { lat: selectedAssignment.currentLat, lng: selectedAssignment.currentLng }
    : null;

  const handleRouteComputed = useCallback(
    (summary: { distanceKm: number; durationMins: number } | null) => {
      setRouteSummary(summary);
    },
    []
  );

  const [mapsFailed, setMapsFailed] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapsFailed(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#0F172A]">
            Live 5km Dispatch &amp; Geofence Map
          </div>
          <div className="text-xs text-[#475569] flex flex-wrap items-center gap-1.5 mt-0.5">
            <span>{worksite.businessName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Geofence {worksite.geofenceRadiusMeters}m
            </span>
            {routeSummary && selectedAssignment && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0F7B58] font-mono tabular-nums font-medium">
                  Route ({selectedAssignment.worker.fullName}): {routeSummary.distanceKm} km /{' '}
                  {routeSummary.durationMins} mins
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRings((prev) => !prev)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showRings
                ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {showRings ? '1 / 3 / 5km Rings On' : 'Show 5km Rings'}
          </button>
        </div>
      </div>

      <div className={`relative w-full ${heightClass} bg-[#F1F5F9]`}>
        {mapsFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#475569]">
            <Navigation className="w-5 h-5 text-[#1E2A4A]" />
            <div className="font-semibold text-[#0F172A]">{worksite.businessName}</div>
            <div>{worksite.address}</div>
            <div className="font-mono tabular-nums">
              {Number(worksite.lat).toFixed(4)}°N, {Number(worksite.lng).toFixed(4)}°E ·{' '}
              {assignments.length} workers within 5km · {worksite.geofenceRadiusMeters}m geofence
            </div>
          </div>
        ) : !apiLoaded ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs text-[#475569]">
            <Navigation className="w-5 h-5 text-[#1E2A4A]" />
            <span>Initializing Google Maps Platform…</span>
          </div>
        ) : (
          <GoogleMap
            key={worksite.id}
            mapId="DEMO_MAP_ID"
            defaultCenter={siteCenter}
            defaultZoom={13}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <RadiusOverlays
              center={siteCenter}
              geofenceMeters={worksite.geofenceRadiusMeters}
              show5kmRings={showRings}
            />

            <ModernRouteOverlay
              origin={routeOrigin}
              destination={siteCenter}
              onRouteComputed={handleRouteComputed}
            />

            {/* Worksite Anchor Marker */}
            <AdvancedMarker position={siteCenter} title={worksite.businessName}>
              <Pin
                background="#1E2A4A"
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
                scale={1.25}
              />
            </AdvancedMarker>

            {/* Matched Workers inside 5km Radius */}
            {assignments.map((assignment) => (
              <WorkerMapMarker
                key={assignment.id}
                assignment={assignment}
                isSelected={selectedAssignment?.id === assignment.id}
                onSelect={() => onSelectAssignment(assignment.id)}
              />
            ))}
          </GoogleMap>
        )}
      </div>

      <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
        <div className="flex flex-wrap items-center gap-3">
          <span>Navy Pin: Worksite &amp; {worksite.geofenceRadiusMeters}m Geofence</span>
          <span aria-hidden="true">·</span>
          <span>Emerald Pin: En Route / Matched Worker</span>
          <span aria-hidden="true">·</span>
          <span>Amber Pin: Inside Geofence (OTP Ready)</span>
        </div>
        <span className="font-mono tabular-nums">
          {worksite.lat.toFixed(4)}°N, {worksite.lng.toFixed(4)}°E
        </span>
      </div>
    </div>
  );
};
