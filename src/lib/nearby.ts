import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { distance } from "./geo";
import type { LngLat } from "./types";

/** A real place from OpenStreetMap that isn't pinned yet. */
export type NearbyPlace = {
  id: string;
  name: string;
  kind: string;
  address?: string;
  lng: number;
  lat: number;
  dist: number;
};

/** A point of interest read from the map's vector tiles (OpenMapTiles `poi` layer). */
export type TilePoi = { id: string; name: string; cls: string; sub: string; lng: number; lat: number };

const set = (...xs: string[]) => new Set(xs);

/** Which tile classes/subclasses count for each category. Only these categories suggest places. */
const TILE_RULES: Record<string, { cls: Set<string>; sub?: Set<string> }> = {
  // Activities: anything physical. Gyms, playgrounds, sports grounds, pools, parks, studios.
  fitness: {
    cls: set(
      "fitness_centre", "fitness", "sports_centre", "stadium", "pitch", "playground", "swimming_pool",
      "swimming", "golf", "running", "ice_rink", "water_park", "dojo", "park", "garden", "sports_hall",
    ),
    sub: set("fitness_centre", "fitness_station", "dance", "trampoline_park", "bowling_alley", "miniature_golf", "track"),
  },
  explore: {
    cls: set("attraction", "museum", "art_gallery", "zoo", "castle", "monument", "aquarium"),
    sub: set("viewpoint", "memorial", "ruins", "theme_park", "archaeological_site", "fort", "palace"),
  },
  // Clothes shopping.
  stores: {
    cls: set("clothing_store", "department_store"),
    sub: set("clothes", "shoes", "fashion", "boutique", "tailor", "mall", "department_store", "bag", "jewelry", "fabric"),
  },
  // Eating out.
  food: {
    cls: set("restaurant", "fast_food", "cafe", "ice_cream", "bar", "beer"),
    sub: set("food_court", "pub", "biergarten"),
  },
};

export const hasNearby = (categoryId: string) => categoryId in TILE_RULES;

/** Overpass selectors per category, used to fill in places the tiles leave out. */
const QUERIES: Record<string, string[]> = {
  fitness: [
    'nwr["leisure"~"^(fitness_centre|sports_centre|sports_hall|swimming_pool|stadium|track|pitch|playground|park|dance|ice_rink|golf_course|water_park|fitness_station|trampoline_park|bowling_alley|miniature_golf)$"]["name"]',
    'nwr["amenity"="dojo"]["name"]',
  ],
  explore: [
    'nwr["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium)$"]["name"]',
    'nwr["historic"~"^(monument|memorial|castle|fort|palace|ruins|archaeological_site)$"]["name"]',
  ],
  stores: ['nwr["shop"~"^(clothes|shoes|fashion|boutique|tailor|mall|department_store|bag|jewelry|fabric)$"]["name"]'],
  food: ['nwr["amenity"~"^(restaurant|cafe|fast_food|ice_cream|food_court|bar|pub)$"]["name"]'],
};

const KIND: Record<string, string> = {
  fitness_centre: "Gym",
  fitness: "Gym",
  fitness_station: "Outdoor gym",
  sports_centre: "Sports centre",
  sports_hall: "Sports hall",
  swimming_pool: "Pool",
  swimming: "Pool",
  stadium: "Stadium",
  track: "Track",
  running: "Running track",
  pitch: "Sports ground",
  playground: "Playground",
  park: "Park",
  garden: "Garden",
  golf: "Golf",
  golf_course: "Golf",
  dance: "Dance studio",
  ice_rink: "Ice rink",
  water_park: "Water park",
  trampoline_park: "Trampoline park",
  bowling_alley: "Bowling",
  miniature_golf: "Mini golf",
  dojo: "Martial arts",
  attraction: "Attraction",
  museum: "Museum",
  gallery: "Gallery",
  art_gallery: "Gallery",
  artwork: "Artwork",
  viewpoint: "Viewpoint",
  zoo: "Zoo",
  aquarium: "Aquarium",
  theme_park: "Theme park",
  monument: "Monument",
  memorial: "Memorial",
  castle: "Palace",
  fort: "Fort",
  palace: "Palace",
  ruins: "Ruins",
  archaeological_site: "Heritage site",
  clothes: "Clothes",
  clothing_store: "Clothes",
  shoes: "Shoes",
  fashion: "Fashion",
  boutique: "Boutique",
  tailor: "Tailor",
  mall: "Mall",
  department_store: "Department store",
  bag: "Bags",
  jewelry: "Jewellery",
  fabric: "Fabric",
  restaurant: "Restaurant",
  cafe: "Café",
  fast_food: "Fast food",
  ice_cream: "Ice cream",
  food_court: "Food court",
  bar: "Bar",
  beer: "Bar",
  pub: "Pub",
  biergarten: "Beer garden",
};

const titleCase = (s: string) => s.split(";")[0].replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function tileKind(cls: string, sub: string): string {
  // Pitches carry the sport as subclass, e.g. "cricket".
  if (cls === "pitch" && sub && sub !== "undefined" && !KIND[sub]) return titleCase(sub);
  return KIND[sub] ?? KIND[cls] ?? titleCase(sub || cls);
}

/** Places of the category's kind in the tiles that are loaded, closest to `center` first. */
export function placesFromTiles(categoryId: string, pois: TilePoi[], center: LngLat, limit = 60): NearbyPlace[] {
  const rule = TILE_RULES[categoryId];
  if (!rule) return [];
  const seen = new Set<string>();
  const out: NearbyPlace[] = [];
  for (const p of pois) {
    if (!rule.cls.has(p.cls) && !rule.sub?.has(p.sub)) continue;
    // Tiles repeat features along their edges; keep one per name.
    const key = p.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: p.id, name: p.name, kind: tileKind(p.cls, p.sub), lng: p.lng, lat: p.lat, dist: distance(center, p) });
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, limit);
}

const TILE_Z = 14;
const tileCache = new Map<string, Promise<TilePoi[]>>();

async function poisInTile(template: string, x: number, y: number): Promise<TilePoi[]> {
  const url = template.replace("{z}", String(TILE_Z)).replace("{x}", String(x)).replace("{y}", String(y));
  const res = await fetch(url);
  if (!res.ok) return [];
  const tile = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
  const layer = tile.layers.poi;
  const out: TilePoi[] = [];
  for (let i = 0; layer && i < layer.length; i++) {
    const f = layer.feature(i);
    const p = f.properties;
    const name = (p.name_en || p["name:latin"] || p.name) as string | undefined;
    if (!name) continue;
    const g = f.toGeoJSON(x, y, TILE_Z).geometry;
    if (g.type !== "Point") continue;
    const [lng, lat] = g.coordinates;
    out.push({ id: `poi-${f.id ?? `${x}-${y}-${i}`}`, name, cls: String(p.class ?? ""), sub: String(p.subclass ?? ""), lng, lat });
  }
  return out;
}

/**
 * Points of interest from the zoom-14 base tiles around `center` (a 3×3 block, roughly 7 km across
 * near the equator). Lower zooms drop most POIs, so this doesn't rely on what the map has loaded.
 */
export async function loadTilePois(template: string, center: LngLat): Promise<TilePoi[]> {
  const n = 2 ** TILE_Z;
  const cx = Math.floor(((center.lng + 180) / 360) * n);
  const rad = (center.lat * Math.PI) / 180;
  const cy = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  const jobs: Promise<TilePoi[]>[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const key = `${template}|${cx + dx}|${cy + dy}`;
      let job = tileCache.get(key);
      if (!job) {
        job = poisInTile(template, cx + dx, cy + dy).catch(() => []);
        tileCache.set(key, job);
      }
      jobs.push(job);
    }
  }
  return (await Promise.all(jobs)).flat();
}

function osmKind(tags: Record<string, string>): string {
  for (const k of ["amenity", "shop", "tourism", "historic", "leisure"]) {
    const v = tags[k];
    if (v && KIND[v]) return KIND[v];
  }
  if (tags.sport) return titleCase(tags.sport);
  return "Place";
}

// Public Overpass instances, tried in order; they are often slow or busy.
const ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

const cache = new Map<string, NearbyPlace[]>();

type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** Named places from Overpass within `radius` metres. Slower, but more complete. */
export async function fetchOverpass(
  categoryId: string,
  center: LngLat,
  { radius = 2500, signal }: { radius?: number; signal?: AbortSignal } = {},
): Promise<NearbyPlace[]> {
  const selectors = QUERIES[categoryId];
  if (!selectors) return [];
  const key = `${categoryId}:${center.lat.toFixed(3)}:${center.lng.toFixed(3)}:${radius}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const around = `(around:${radius},${center.lat.toFixed(5)},${center.lng.toFixed(5)})`;
  const query = `[out:json][timeout:25];(${selectors.map((s) => s + around + ";").join("")});out center tags 300;`;

  let elements: OsmElement[] | null = null;
  let lastError: unknown;
  for (const url of ENDPOINTS) {
    try {
      const timeout = AbortSignal.timeout(30000);
      const res = await fetch(url, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      elements = ((await res.json()) as { elements: OsmElement[] }).elements;
      break;
    } catch (e) {
      if (signal?.aborted) throw e;
      lastError = e;
    }
  }
  if (!elements) throw lastError ?? new Error("Nearby search failed");

  const out: NearbyPlace[] = [];
  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const tags = el.tags ?? {};
    const name = tags["name:en"] || tags.name;
    if (lat == null || lng == null || !name) continue;
    const address = [tags["addr:street"], tags["addr:suburb"] || tags["addr:city"]].filter(Boolean).join(", ") || undefined;
    out.push({ id: `osm-${el.type}-${el.id}`, name, kind: osmKind(tags), address, lng, lat, dist: distance(center, { lng, lat }) });
  }
  cache.set(key, out);
  return out;
}

/** Merge two result sets by name, keeping the first's entries and filling in addresses. */
export function mergePlaces(a: NearbyPlace[], b: NearbyPlace[], center: LngLat, limit = 60): NearbyPlace[] {
  const byName = new Map<string, NearbyPlace>();
  for (const p of [...a, ...b]) {
    const key = p.name.toLowerCase();
    const prev = byName.get(key);
    if (!prev) byName.set(key, { ...p, dist: distance(center, p) });
    else if (!prev.address && p.address) prev.address = p.address;
  }
  return [...byName.values()].sort((x, y) => x.dist - y.dist).slice(0, limit);
}

let current: AbortController | null = null;

/**
 * Tile results right away, then Overpass results merged in when (if) they arrive.
 * A newer call cancels the previous one.
 */
export async function searchNearby(
  categoryId: string,
  center: LngLat,
  tileUrl: string | null,
  onUpdate: (places: NearbyPlace[], done: boolean) => void,
): Promise<void> {
  current?.abort();
  const ctrl = new AbortController();
  current = ctrl;
  const pois = tileUrl ? await loadTilePois(tileUrl, center) : [];
  if (ctrl.signal.aborted) return;
  const fromTiles = placesFromTiles(categoryId, pois, center);
  onUpdate(fromTiles, false);
  fetchOverpass(categoryId, center, { signal: ctrl.signal })
    .then((extra) => {
      if (!ctrl.signal.aborted) onUpdate(mergePlaces(fromTiles, extra, center), true);
    })
    .catch(() => {
      if (!ctrl.signal.aborted) onUpdate(fromTiles, true);
    });
}
