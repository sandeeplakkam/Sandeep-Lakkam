const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return Math.round(haversineKm(lat1, lng1, lat2, lng2) * 1000);
}

export function estimateEtaMinutes(distanceKm: number): number {
  if (distanceKm <= 0.15) return 1;
  // Blend of walking (for <1km) and local two-wheeler/auto transit (~14 km/h urban avg)
  return Math.max(3, Math.round((distanceKm / 14) * 60 + 2));
}

export function computeMatchScore(params: {
  distanceKm: number;
  attendancePct: number;
  onTimePct: number;
  rating: number;
  hasSkill: boolean;
}): number {
  const proximityScore = Math.max(0, 1 - params.distanceKm / 5) * 40;
  const reliabilityScore =
    ((params.attendancePct * 0.6 + params.onTimePct * 0.4) / 100) * 30;
  const ratingScore = (Math.min(5, Math.max(0, params.rating)) / 5) * 15;
  const skillScore = params.hasSkill ? 15 : 5;
  return Math.min(100, Math.round(proximityScore + reliabilityScore + ratingScore + skillScore));
}

export function interpolateCoordinates(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  fraction: number
): { lat: number; lng: number } {
  const clamped = Math.min(1, Math.max(0, fraction));
  return {
    lat: Number((fromLat + (toLat - fromLat) * clamped).toFixed(6)),
    lng: Number((fromLng + (toLng - fromLng) * clamped).toFixed(6)),
  };
}

export function generateFourDigitOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}
