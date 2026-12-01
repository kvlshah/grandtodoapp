import type { LngLat, Place } from "./types";

/** Great-circle distance in meters. */
export function distance(a: LngLat, b: LngLat): number {
  const R = 6371e3;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const usesMiles = () =>
  typeof navigator !== "undefined" && /^en-(US|GB|LR|MM)$/i.test(navigator.language);

export function formatDistance(meters: number): string {
  if (usesMiles()) {
    const mi = meters / 1609.344;
    if (mi < 0.1) return `${Math.round(meters * 3.28084)} ft`;
    return `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`;
  }
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

export function formatDuration(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${Math.max(1, m)} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    district?: string;
    state?: string;
    country?: string;
  };
};

function photonToPlace(f: PhotonFeature): Place {
  const p = f.properties;
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  const name = p.name || street || p.city || "Dropped pin";
  const address = [p.name ? street : undefined, p.district ?? p.city, p.state, p.country]
    .filter(Boolean)
    .join(", ");
  return {
    name,
    address: address || undefined,
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
  };
}

/** Free OSM place search (Photon by Komoot), biased to the given point. */
export async function searchPlaces(
  query: string,
  near: LngLat | undefined,
  signal?: AbortSignal,
): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: "6" });
  if (near) {
    params.set("lat", near.lat.toFixed(4));
    params.set("lon", near.lng.toFixed(4));
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { signal });
  if (!res.ok) throw new Error("Search failed");
  const data = (await res.json()) as { features: PhotonFeature[] };
  return data.features.map(photonToPlace);
}

export async function reverseGeocode(at: LngLat): Promise<Place> {
  try {
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${at.lat.toFixed(6)}&lon=${at.lng.toFixed(6)}`,
    );
    const data = (await res.json()) as { features: PhotonFeature[] };
    if (data.features[0]) return { ...photonToPlace(data.features[0]), ...at };
  } catch {
    /* fall through */
  }
  return { name: "Dropped pin", ...at };
}

/** Driving route via the public OSRM demo server. */
export async function fetchRoute(from: LngLat, to: LngLat) {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Routing failed");
  const data = (await res.json()) as {
    code: string;
    routes: { geometry: GeoJSON.LineString; distance: number; duration: number }[];
  };
  if (data.code !== "Ok" || !data.routes[0]) throw new Error("No route found");
  return data.routes[0];
}

export function getCurrentPosition(): Promise<LngLat> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Geolocation unavailable"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lng: p.coords.longitude, lat: p.coords.latitude }),
      reject,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

export async function geolocationGranted(): Promise<boolean> {
  try {
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status.state === "granted";
  } catch {
    return false;
  }
}

/** Big cities by time zone, for a sensible first view before we know where the user is. */
const ZONE_CITIES: Record<string, LngLat> = {
  "Asia/Kolkata": { lng: 77.209, lat: 28.6139 },
  "Asia/Calcutta": { lng: 77.209, lat: 28.6139 },
  "Asia/Dubai": { lng: 55.2708, lat: 25.2048 },
  "Asia/Singapore": { lng: 103.8198, lat: 1.3521 },
  "Asia/Tokyo": { lng: 139.6917, lat: 35.6895 },
  "Asia/Shanghai": { lng: 121.4737, lat: 31.2304 },
  "Asia/Hong_Kong": { lng: 114.1694, lat: 22.3193 },
  "Asia/Seoul": { lng: 126.978, lat: 37.5665 },
  "Asia/Jakarta": { lng: 106.8456, lat: -6.2088 },
  "Asia/Bangkok": { lng: 100.5018, lat: 13.7563 },
  "Asia/Karachi": { lng: 67.0011, lat: 24.8607 },
  "Asia/Dhaka": { lng: 90.4125, lat: 23.8103 },
  "Europe/London": { lng: -0.1276, lat: 51.5072 },
  "Europe/Paris": { lng: 2.3522, lat: 48.8566 },
  "Europe/Berlin": { lng: 13.405, lat: 52.52 },
  "Europe/Madrid": { lng: -3.7038, lat: 40.4168 },
  "Europe/Rome": { lng: 12.4964, lat: 41.9028 },
  "Europe/Amsterdam": { lng: 4.9041, lat: 52.3676 },
  "Europe/Istanbul": { lng: 28.9784, lat: 41.0082 },
  "Europe/Moscow": { lng: 37.6173, lat: 55.7558 },
  "America/New_York": { lng: -74.006, lat: 40.7128 },
  "America/Toronto": { lng: -79.3832, lat: 43.6532 },
  "America/Chicago": { lng: -87.6298, lat: 41.8781 },
  "America/Denver": { lng: -104.9903, lat: 39.7392 },
  "America/Phoenix": { lng: -112.074, lat: 33.4484 },
  "America/Los_Angeles": { lng: -118.2437, lat: 34.0522 },
  "America/Vancouver": { lng: -123.1207, lat: 49.2827 },
  "America/Mexico_City": { lng: -99.1332, lat: 19.4326 },
  "America/Sao_Paulo": { lng: -46.6333, lat: -23.5505 },
  "America/Argentina/Buenos_Aires": { lng: -58.3816, lat: -34.6037 },
  "America/Bogota": { lng: -74.0721, lat: 4.711 },
  "Africa/Lagos": { lng: 3.3792, lat: 6.5244 },
  "Africa/Cairo": { lng: 31.2357, lat: 30.0444 },
  "Africa/Johannesburg": { lng: 28.0473, lat: -26.2041 },
  "Africa/Nairobi": { lng: 36.8219, lat: -1.2921 },
  "Australia/Sydney": { lng: 151.2093, lat: -33.8688 },
  "Australia/Melbourne": { lng: 144.9631, lat: -37.8136 },
  "Pacific/Auckland": { lng: 174.7633, lat: -36.8485 },
};

/** Fallbacks by region when the exact zone isn't listed. */
const REGION_CITIES: Record<string, LngLat> = {
  Asia: ZONE_CITIES["Asia/Singapore"],
  Europe: ZONE_CITIES["Europe/London"],
  America: ZONE_CITIES["America/New_York"],
  Africa: ZONE_CITIES["Africa/Lagos"],
  Australia: ZONE_CITIES["Australia/Sydney"],
  Pacific: ZONE_CITIES["Pacific/Auckland"],
};

/** A big city near the user, guessed from their time zone. No network, no permission. */
export function guessCenter(): LngLat {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return ZONE_CITIES[zone] ?? REGION_CITIES[zone.split("/")[0]] ?? ZONE_CITIES["Europe/London"];
  } catch {
    return ZONE_CITIES["Europe/London"];
  }
}
