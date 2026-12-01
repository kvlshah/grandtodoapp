"use client";

import {
  AttributionControl,
  LngLat as MLLngLat,
  LngLatBounds,
  Map as MLMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
  type PaddingOptions,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TASK_ICONS } from "@/lib/icons";
import { buildStyle, type Theme } from "@/lib/mapStyle";
import type { NearbyPlace } from "@/lib/nearby";
import type { Category, Item, LngLat, Route } from "@/lib/types";

setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

export type CameraView = { center: LngLat; zoom: number; pitch?: number; bearing?: number };

export type Pin = { item: Item & { place: NonNullable<Item["place"]> }; category: Category };

export type MapApi = {
  fit: (points: LngLat[], padding: PaddingOptions, opts?: { maxZoom?: number; duration?: number }) => void;
  flyTo: (to: LngLat, padding: PaddingOptions, zoom?: number) => void;
  /** A cinematic camera move: centre, zoom, tilt and rotation together. */
  scenic: (view: CameraView, duration?: number) => void;
  getCenter: () => LngLat;
  zoomBy: (delta: number) => void;
  resetNorth: () => void;
  /** URL template of the base vector tiles, e.g. ".../{z}/{x}/{y}.pbf". */
  tileUrl: () => string | null;
  /** Resolves once the camera has stopped and tiles have loaded. */
  idle: () => Promise<void>;
};


type Props = {
  theme: Theme;
  pins: Pin[];
  selectedId: string | null;
  route: Route | null;
  userLoc: LngLat | null;
  /** The user's home, drawn as a house marker. */
  home?: LngLat | null;
  initialCenter: LngLat;
  /** Optional opening camera (zoom, tilt, rotation) for the initial centre. */
  initialView?: { zoom: number; pitch?: number; bearing?: number };
  onPinClick: (id: string) => void;
  /** Unpinned suggestions from OpenStreetMap, drawn as small hollow markers. */
  nearby?: { place: NearbyPlace; category: Category }[];
  selectedNearbyId?: string | null;
  onNearbyClick?: (id: string) => void;
  /** A tap on empty map (not a drag, not a marker). */
  onMapClick?: () => void;
  onReady: (api: MapApi) => void;
  onBearing?: (bearing: number) => void;
};

/** Pixel offset that centers a point in the area left uncovered by the UI. */
function offsetFor(p: PaddingOptions): [number, number] {
  return [((p.left ?? 0) - (p.right ?? 0)) / 2, ((p.top ?? 0) - (p.bottom ?? 0)) / 2];
}

/**
 * Fan out pins that overlap on screen: each group of pins within ~30px of each other is
 * spread around a small circle at its centre. Pure display: places don't move.
 */
function declutter(map: MLMap, root: HTMLElement | null) {
  if (!root) return;
  const hosts = [...root.querySelectorAll<HTMLElement>(".pin-host")];
  const pts = hosts.map((h) => map.project([Number(h.dataset.lng), Number(h.dataset.lat)]));
  const NEAR = 30;
  const seen = new Array(hosts.length).fill(false);
  for (let i = 0; i < hosts.length; i++) {
    if (seen[i]) continue;
    // Chain together everything within NEAR of any member.
    const group = [i];
    seen[i] = true;
    for (let k = 0; k < group.length; k++) {
      const a = pts[group[k]];
      for (let j = 0; j < hosts.length; j++) {
        if (seen[j]) continue;
        if (Math.hypot(a.x - pts[j].x, a.y - pts[j].y) < NEAR) {
          seen[j] = true;
          group.push(j);
        }
      }
    }
    if (group.length === 1) {
      hosts[i].style.setProperty("--dx", "0px");
      hosts[i].style.setProperty("--dy", "0px");
      continue;
    }
    const cx = group.reduce((t, g) => t + pts[g].x, 0) / group.length;
    const cy = group.reduce((t, g) => t + pts[g].y, 0) / group.length;
    const place = (g: number, x: number, y: number) => {
      hosts[g].style.setProperty("--dx", `${x - pts[g].x}px`);
      hosts[g].style.setProperty("--dy", `${y - pts[g].y}px`);
    };
    // Ties broken by id so pins don't swap places while panning.
    const byId = (a: number, b: number) => (hosts[a].dataset.id! < hosts[b].dataset.id! ? -1 : 1);
    if (group.length <= 6) {
      // Small groups: a ring, each pin keeping its side of the centre.
      const angleOf = (g: number) => Math.atan2(pts[g].y - cy, pts[g].x - cx);
      group.sort((a, b) => angleOf(a) - angleOf(b) || byId(a, b));
      const r = group.length === 2 ? 18 : 22 + group.length * 2;
      const start = group.length === 2 ? Math.PI : angleOf(group[0]);
      group.forEach((g, n) => {
        const a = start + (n / group.length) * Math.PI * 2;
        place(g, cx + r * Math.cos(a), cy + r * Math.sin(a));
      });
    } else {
      // Big piles (zoomed out): a sunflower spiral, nearest pins in the middle.
      const d = (g: number) => Math.hypot(pts[g].x - cx, pts[g].y - cy);
      group.sort((a, b) => d(a) - d(b) || byId(a, b));
      const golden = Math.PI * (3 - Math.sqrt(5));
      group.forEach((g, n) => {
        const r = 21 * Math.sqrt(n + 0.5);
        place(g, cx + r * Math.cos(n * golden), cy + r * Math.sin(n * golden));
      });
    }
  }
}

const EMPTY_LINE: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

function addRouteLayers(map: MLMap, route: Route | null) {
  if (!map.getSource("route")) {
    map.addSource("route", {
      type: "geojson",
      data: route ? { type: "Feature", geometry: route.geometry, properties: {} } : EMPTY_LINE,
    });
    map.addLayer({
      id: "route-glow",
      type: "line",
      source: "route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#b26bff", "line-width": 14, "line-blur": 8, "line-opacity": 0.55 },
    });
    map.addLayer({
      id: "route-line",
      type: "line",
      source: "route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#a855f7", "line-width": 5.5 },
    });
    map.addLayer({
      id: "route-core",
      type: "line",
      source: "route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#e9d5ff", "line-width": 1.5, "line-opacity": 0.9 },
    });
  }
}

export default function MapView({
  theme,
  pins,
  selectedId,
  route,
  userLoc,
  home,
  initialCenter,
  initialView,
  onPinClick,
  nearby = [],
  selectedNearbyId,
  onNearbyClick,
  onMapClick,
  onReady,
  onBearing,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [map, setMap] = useState<MLMap | null>(null);
  const userMarkerRef = useRef<{ marker: Marker; el: HTMLDivElement } | null>(null);
  const routeRef = useRef(route);
  const themeRef = useRef(theme);
  const callbacks = useRef({ onPinClick, onReady, onBearing, onMapClick, onNearbyClick });
  useEffect(() => {
    callbacks.current = { onPinClick, onReady, onBearing, onMapClick, onNearbyClick };
  });

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MLMap({
      container: containerRef.current,
      style: buildStyle(themeRef.current),
      center: [initialCenter.lng, initialCenter.lat],
      // City level: no zooming out to the whole globe.
      zoom: initialView?.zoom ?? 11,
      pitch: initialView?.pitch ?? 0,
      bearing: initialView?.bearing ?? 0,
      minZoom: 9,
      attributionControl: false,
      maxPitch: 60,
      fadeDuration: 150,
    });
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __map: map });
    map.on("error", (e) => console.warn("[map]", e.error?.message ?? e));

    map.on("style.load", () => addRouteLayers(map, routeRef.current));
    map.on("rotate", () => callbacks.current.onBearing?.(map.getBearing()));
    map.on("click", () => callbacks.current.onMapClick?.());

    // Zoom-out is capped, so a fly between cities would crawl; jump instead.
    const far = (p: LngLat) => map.getCenter().distanceTo(new MLLngLat(p.lng, p.lat)) > 150_000;

    const api: MapApi = {
      fit: (points, padding, opts) => {
        if (points.length === 0) return;
        if (points.length === 1) {
          map.flyTo({
            center: [points[0].lng, points[0].lat],
            zoom: Math.max(map.getZoom(), opts?.maxZoom ?? 15),
            offset: offsetFor(padding),
            duration: far(points[0]) ? 0 : opts?.duration ?? 1200,
            essential: true,
          });
          return;
        }
        const b = new LngLatBounds();
        points.forEach((p) => b.extend([p.lng, p.lat]));
        map.fitBounds(b, {
          padding,
          maxZoom: opts?.maxZoom ?? 15.5,
          duration: far(b.getCenter()) ? 0 : opts?.duration ?? 1200,
          linear: false,
          essential: true,
        });
      },
      flyTo: (to, padding, zoom) =>
        map.flyTo({
          center: [to.lng, to.lat],
          zoom: zoom ?? Math.max(map.getZoom(), 15),
          // An offset, not `padding`: camera padding sticks to the map and
          // would be counted twice by later fitBounds calls.
          offset: offsetFor(padding),
          duration: far(to) ? 0 : 1100,
          essential: true,
        }),
      scenic: (view, duration = 2600) =>
        map.flyTo({
          center: [view.center.lng, view.center.lat],
          zoom: view.zoom,
          pitch: view.pitch ?? map.getPitch(),
          bearing: view.bearing ?? map.getBearing(),
          duration: far(view.center) ? 0 : duration,
          curve: 1.2,
          essential: true,
        }),
      getCenter: () => {
        const c = map.getCenter();
        return { lng: c.lng, lat: c.lat };
      },
      zoomBy: (d) => map.easeTo({ zoom: map.getZoom() + d, duration: 300 }),
      resetNorth: () => map.easeTo({ bearing: 0, pitch: 0, duration: 500 }),
      tileUrl: () => {
        const src = map.getSource("omt") as { tiles?: string[] } | undefined;
        return src?.tiles?.[0] ?? null;
      },
      idle: () =>
        new Promise<void>((resolve) => {
          if (!map.isMoving() && map.areTilesLoaded()) return resolve();
          map.once("idle", () => resolve());
        }),
    };
    map.once("load", () => {
      setMap(map);
      callbacks.current.onReady(api);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Day / night.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || themeRef.current === theme) return;
    themeRef.current = theme;
    map.setStyle(buildStyle(theme), { diff: false });
  }, [theme]);

  // Route line.
  useEffect(() => {
    routeRef.current = route;
    const src = mapRef.current?.getSource("route") as GeoJSONSource | undefined;
    src?.setData(route ? { type: "Feature", geometry: route.geometry, properties: {} } : EMPTY_LINE);
  }, [route]);

  // Spread overlapping pins, after every camera move and whenever pins change.
  useEffect(() => {
    if (!map) return;
    let raf = 0;
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        declutter(map, containerRef.current);
      });
    };
    map.on("move", schedule);
    schedule();
    return () => {
      map.off("move", schedule);
      cancelAnimationFrame(raf);
    };
  }, [map, pins]);

  // Home marker.
  const homeLng = home?.lng;
  const homeLat = home?.lat;
  useEffect(() => {
    if (!map || homeLng == null || homeLat == null) return;
    const el = document.createElement("div");
    el.className = "home-marker";
    el.title = "Home";
    el.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
    const marker = new Marker({ element: el, anchor: "center" }).setLngLat([homeLng, homeLat]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, homeLng, homeLat]);

  // User location marker.
  useEffect(() => {
    if (!map) return;
    if (!userLoc) {
      userMarkerRef.current?.marker.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      const el = document.createElement("div");
      el.className = "you";
      el.innerHTML =
        '<div class="you-ring"></div><div class="you-dot"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 3l7 18-7-4-7 4z" fill="currentColor"/></svg></div>';
      const marker = new Marker({ element: el }).setLngLat([userLoc.lng, userLoc.lat]).addTo(map);
      userMarkerRef.current = { marker, el };
    } else {
      userMarkerRef.current.marker.setLngLat([userLoc.lng, userLoc.lat]);
    }
  }, [map, userLoc]);

  return (
    <>
      <div ref={containerRef} className="map" />
      {map &&
        pins.map(({ item, category }) => (
          <PinMarker
            key={item.id}
            map={map}
            item={item}
            category={category}
            selected={item.id === selectedId}
            target={route?.itemId === item.id}
            onClick={onPinClick}
          />
        ))}
      {map &&
        nearby.map(({ place, category }) => (
          <NearbyMarker
            key={place.id}
            map={map}
            place={place}
            category={category}
            selected={place.id === selectedNearbyId}
            onClick={(id) => callbacks.current.onNearbyClick?.(id)}
          />
        ))}
    </>
  );
}

function PinMarker({
  map,
  item,
  category,
  selected,
  target,
  onClick,
}: Pin & {
  map: MLMap;
  selected: boolean;
  target: boolean;
  onClick: (id: string) => void;
}) {
  const [el] = useState(() => {
    const d = document.createElement("div");
    d.className = "pin-host";
    return d;
  });
  const markerRef = useRef<Marker | null>(null);
  const clickRef = useRef(onClick);
  useEffect(() => {
    clickRef.current = onClick;
  });
  const { lng, lat } = item.place;
  const id = item.id;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      e.stopPropagation();
      clickRef.current(id);
    };
    el.addEventListener("click", handler);
    const marker = new Marker({ element: el, anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);
    markerRef.current = marker;
    return () => {
      el.removeEventListener("click", handler);
      marker.remove();
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, el, id]);

  useEffect(() => {
    markerRef.current?.setLngLat([lng, lat]);
    const node = markerRef.current?.getElement();
    if (node) Object.assign(node.dataset, { id, lng: String(lng), lat: String(lat) });
  }, [id, lng, lat]);

  useEffect(() => {
    const node = markerRef.current?.getElement();
    if (node) node.style.zIndex = selected ? "10" : "";
  }, [selected]);

  const Icon = TASK_ICONS[category.icon] ?? TASK_ICONS.star;
  return createPortal(
    <div
      className={`pin${selected ? " pin--selected" : ""}${target ? " pin--target" : ""}`}
      style={{ "--c": category.color } as React.CSSProperties}
      title={item.title}
    >
      <div className="pin-bubble">
        <Icon size={16} strokeWidth={2.4} />
      </div>
      <div className="pin-tail" />
    </div>,
    el,
  );
}

function NearbyMarker({
  map,
  place,
  category,
  selected,
  onClick,
}: {
  map: MLMap;
  place: NearbyPlace;
  category: Category;
  selected: boolean;
  onClick: (id: string) => void;
}) {
  const [el] = useState(() => {
    const d = document.createElement("div");
    d.className = "near-host";
    return d;
  });
  const clickRef = useRef(onClick);
  const markerRef = useRef<Marker | null>(null);
  useEffect(() => {
    clickRef.current = onClick;
  });
  const { id, lng, lat } = place;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      e.stopPropagation();
      clickRef.current(id);
    };
    el.addEventListener("click", handler);
    const marker = new Marker({ element: el, anchor: "center" }).setLngLat([lng, lat]).addTo(map);
    markerRef.current = marker;
    return () => {
      el.removeEventListener("click", handler);
      marker.remove();
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, el, id]);

  useEffect(() => {
    const node = markerRef.current?.getElement();
    if (node) node.style.zIndex = selected ? "9" : "";
  }, [selected]);

  const Icon = TASK_ICONS[category.icon] ?? TASK_ICONS.star;
  return createPortal(
    <div
      className={`near${selected ? " near--selected" : ""}`}
      style={{ "--c": category.color } as React.CSSProperties}
      title={place.name}
    >
      <Icon size={selected ? 15 : 12} strokeWidth={2.6} />
      {selected && <span className="near-label">{place.name}</span>}
    </div>,
    el,
  );
}
