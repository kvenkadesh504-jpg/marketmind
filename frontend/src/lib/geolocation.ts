export interface ReverseGeocodeParts {
  city?: string | null;
  state?: string | null;
  country?: string | null;
}

export interface DetectedLocationResult {
  location: string;
  latitude: number;
  longitude: number;
}

const GEOCODE_TIMEOUT_MS = 8000;

/**
 * Formats City, State, and Country into a clean, deduplicated string.
 */
export function formatReverseGeocodedLocation(parts: ReverseGeocodeParts): string {
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const raw of [parts.city, parts.state, parts.country]) {
    const cleaned = typeof raw === 'string' ? raw.trim() : '';
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    ordered.push(cleaned);
  }

  return ordered.join(', ');
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = GEOCODE_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Reverse geocoding failed with status ${response.status}.`);
    }
    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

interface BigDataCloudResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

interface NominatimResponse {
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state_district?: string;
    state?: string;
    country?: string;
  };
}

/**
 * Converts latitude/longitude coordinates into "City, State, Country".
 * Uses BigDataCloud client endpoint first and falls back to OpenStreetMap Nominatim.
 */
export async function reverseGeocodeCoordinates(
  latitude: number,
  longitude: number,
): Promise<string> {
  const lat = encodeURIComponent(latitude.toFixed(6));
  const lon = encodeURIComponent(longitude.toFixed(6));

  try {
    const data = await fetchJsonWithTimeout<BigDataCloudResponse>(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    const formatted = formatReverseGeocodedLocation({
      city: data.city || data.locality,
      state: data.principalSubdivision,
      country: data.countryName,
    });
    if (formatted) {
      return formatted;
    }
  } catch {
    // Fall through to secondary reverse-geocoding provider.
  }

  try {
    const data = await fetchJsonWithTimeout<NominatimResponse>(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=en`,
    );
    const addr = data.address;
    if (addr) {
      const formatted = formatReverseGeocodedLocation({
        city:
          addr.city ||
          addr.town ||
          addr.village ||
          addr.municipality ||
          addr.county ||
          addr.state_district,
        state: addr.state,
        country: addr.country,
      });
      if (formatted) {
        return formatted;
      }
    }
  } catch {
    // Handled by the unified error below.
  }

  throw new Error(
    'Could not resolve your coordinates to a city, state, and country. Please enter your location manually.',
  );
}

function mapGeolocationError(error: GeolocationPositionError): string {
  switch (error.code) {
    case 1: // PERMISSION_DENIED
      return 'Location permission was denied. Please allow location access in your browser or enter your location manually.';
    case 2: // POSITION_UNAVAILABLE
      return 'Your current location is unavailable. Please enter your location manually.';
    case 3: // TIMEOUT
      return 'Location detection timed out. Please try again or enter your location manually.';
    default:
      return 'Unable to detect your current location. Please enter it manually.';
  }
}

/**
 * Detects the user's current browser coordinates and resolves them to City, State, Country.
 */
export async function detectCurrentLocation(
  options?: PositionOptions,
): Promise<DetectedLocationResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error(
      'Geolocation is not supported by your browser. Please enter your location manually.',
    );
  }

  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (err) => reject(new Error(mapGeolocationError(err))),
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
        ...options,
      },
    );
  });

  const { latitude, longitude } = position.coords;
  const location = await reverseGeocodeCoordinates(latitude, longitude);
  return { location, latitude, longitude };
}
