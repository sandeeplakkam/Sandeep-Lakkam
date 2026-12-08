/**
 * Shared contact, WhatsApp deep-link, phone, directions, and voice helper utilities
 * for Daily Jobs (Pan-India Employee & Employer flows).
 */

export function buildTelHref(phone: string): string {
  const cleaned = (phone || '').replace(/[^\d+]/g, '');
  if (!cleaned) return 'tel:+919820011223';
  return `tel:${cleaned}`;
}

export function formatIndianWhatsAppNumber(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length >= 11) {
    return digits;
  }
  return '919820011223';
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const number = formatIndianWhatsAppNumber(phone);
  if (message && message.trim()) {
    return `https://wa.me/${number}?text=${encodeURIComponent(message.trim())}`;
  }
  return `https://wa.me/${number}`;
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message.trim())}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/**
 * Browser SpeechRecognition fallback for instant voice input when needed.
 */
export function getSpeechRecognitionCtor(): (new () => any) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => any;
    webkitSpeechRecognition?: new () => any;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Extracts a matching Indian city name from a spoken voice search query if present.
 * E.g. "delivery jobs in Hyderabad" -> { city: "Hyderabad", query: "delivery jobs" }
 */
export function parseVoiceSearchQuery(
  transcript: string,
  knownCities: string[]
): { city: string | null; query: string } {
  const trimmed = transcript.trim();
  if (!trimmed) return { city: null, query: '' };

  const lower = trimmed.toLowerCase();
  let matchedCity: string | null = null;

  for (const city of knownCities) {
    const cityLower = city.toLowerCase();
    const pattern = new RegExp(`\\b${cityLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (pattern.test(lower)) {
      matchedCity = city;
      break;
    }
  }

  let cleanedQuery = trimmed;
  if (matchedCity) {
    const cityRegex = new RegExp(
      `\\b(?:in|at|near|around)?\\s*${matchedCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
      'ig'
    );
    cleanedQuery = cleanedQuery.replace(cityRegex, ' ').replace(/\s+/g, ' ').trim();
  }

  // Strip generic filler words like "find me", "jobs", "search for" if a core role remains
  const stripped = cleanedQuery
    .replace(/^(find|search|show|looking for|need|want|chahiye)\s+(me\s+)?/i, '')
    .replace(/\b(jobs?|openings?|vacancies|work|kaam|naukri)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    city: matchedCity,
    query: stripped || cleanedQuery,
  };
}
