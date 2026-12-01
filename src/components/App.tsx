"use client";

import { Check, Compass, FolderPlus, LocateFixed, MapPin, Minus, Moon, Plus, Sun, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authEnabled, signInWithGoogle, signOutUser, useAuth } from "@/lib/auth";
import { addDays, isDueNow } from "@/lib/dates";
import {
  distance,
  fetchRoute,
  formatDistance,
  formatDuration,
  geolocationGranted,
  getCurrentPosition,
  reverseGeocode,
} from "@/lib/geo";
import type { Theme } from "@/lib/mapStyle";
import { hasNearby, searchNearby, type NearbyPlace } from "@/lib/nearby";
import { useStore } from "@/lib/store";
import { startSync, useSync } from "@/lib/sync";
import type { Category, Item, LngLat, Route, Scope } from "@/lib/types";
import Editor, { type Draft } from "./Editor";
import MapView, { type CameraView, type MapApi, type Pin } from "./MapView";
import { AccountModal, CategoryModal, ConfirmModal, HomeModal, ListModal } from "./Modals";
import Onboarding from "./Onboarding";
import Panel from "./Panel";
import Stats from "./Stats";
import {
  DetailCard,
  NearbyCard,
  categoryList,
  listList,
  overviewList,
  type Counter,
  type NearbyState,
} from "./Views";

const FALLBACK_CATEGORY: Category = { id: "?", name: "Other", icon: "star", color: "#9aa7b8" };

type Toast = { id: number; msg: string; undo?: () => void };
type Confirm = { title: string; body: string; confirm: string; run: () => void };
type Nearby = { categoryId: string; status: "loading" | "ready"; places: NearbyPlace[] };

/**
 * With no location, home or tasks yet, the map opens on Miami: downtown, the bay and
 * Miami Beach, tilted and turned a little so the skyline and water read like a game map.
 */
const MIAMI: CameraView = { center: { lng: -80.168, lat: 25.784 }, zoom: 12.6, pitch: 48, bearing: -18 };
const MIAMI_OPENING = { zoom: 11.4, pitch: 30, bearing: -10 };
const START_CENTER = MIAMI.center;

const ONBOARDED_KEY = "grandtodo:onboarded";
function needsOnboarding() {
  try {
    return localStorage.getItem(ONBOARDED_KEY) !== "1";
  } catch {
    return false;
  }
}

/** Only a theme the user picked is remembered; everyone else gets the light map. */
const THEME_KEY = "grandtodo:theme-choice";

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "day" || saved === "night") return saved;
  } catch {
    /* ignore */
  }
  return "day";
}

export default function App() {
  const store = useStore();
  const { categories, lists, items, home } = store;

  const [scope, setScope] = useState<Scope>({ kind: "all" });
  const [detailId, setDetailId] = useState<string | null>(null);
  /** Whether the list column is open; closed shows only the rail over the map. */
  const [panelOpen, setPanelOpen] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [userLoc, setUserLoc] = useState<LngLat | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [routing, setRouting] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editorNear, setEditorNear] = useState<LngLat>(START_CENTER);
  const [picking, setPicking] = useState(false);
  const [modal, setModal] = useState<
    | null
    | { kind: "list"; categoryId: string; fromEditor: boolean }
    | { kind: "category" }
    | { kind: "account" }
    | { kind: "home" }
  >(null);
  const [nearby, setNearby] = useState<Nearby | null>(null);
  const [nearbyId, setNearbyId] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(needsOnboarding);
  const user = useAuth((s) => s.user);
  const syncStatus = useSync((s) => s.status);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [bearing, setBearing] = useState(0);
  const [api, setApi] = useState<MapApi | null>(null);
  const introDone = useRef(false);

  // Breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 820px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const next: Theme = theme === "day" ? "night" : "day";
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
  };

  // Keep tasks synced to the account while signed in (no-op without Supabase).
  useEffect(() => startSync(), []);

  // Toast auto-dismiss.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  const showToast = useCallback((msg: string, undo?: () => void) => setToast({ id: Date.now(), msg, undo }), []);

  const catOf = useCallback(
    (id: string) => categories.find((c) => c.id === id) ?? FALLBACK_CATEGORY,
    [categories],
  );

  const detail = detailId ? items.find((i) => i.id === detailId) ?? null : null;
  const activeCategoryId = scope.kind === "all" ? "all" : scope.categoryId;

  // Items in the current scope.
  const scopeItems = useMemo(() => {
    if (scope.kind === "all") return items;
    if (scope.kind === "category") return items.filter((i) => i.categoryId === scope.categoryId);
    return items.filter((i) => i.listId === scope.listId);
  }, [items, scope]);

  const pins: Pin[] = useMemo(() => {
    const out = scopeItems.filter(
      (i): i is Pin["item"] =>
        !!i.place && !i.done && !(scope.kind === "all" && hidden.has(i.categoryId)),
    );
    if (detail?.place && !out.some((i) => i.id === detail.id)) out.push(detail as Pin["item"]);
    return out.map((item) => ({ item, category: catOf(item.categoryId) }));
  }, [scopeItems, scope.kind, hidden, detail, catOf]);

  const badges = useMemo(() => {
    const s = new Set<string>();
    for (const i of items) {
      if (!i.done && isDueNow(i.due)) {
        s.add(i.categoryId);
        s.add("all");
      }
    }
    return s;
  }, [items]);

  const upcoming = useMemo(() => {
    const s = new Set<string>();
    const limit = addDays(7);
    for (const i of items) if (!i.done && i.due && !isDueNow(i.due) && i.due <= limit) s.add(i.categoryId);
    return s;
  }, [items]);

  // Map padding so fitted pins aren't hidden under the UI.
  const padding = useCallback(() => {
    const card = detailId || nearbyId ? 300 : 0;
    if (desktop) {
      const left = panelOpen ? 460 : 100;
      return { top: 100, bottom: 60 + (card ? 40 : 0), left: left + (card ? 400 : 0), right: 240 };
    }
    return { top: 110, bottom: 40 + card, left: 88, right: 64 };
  }, [desktop, detailId, nearbyId, panelOpen]);

  /**
   * Pins worth fitting into view. Zoom-out is capped at city level, so when pins are in
   * different cities, keep the ones near you, else near home, else near the first.
   */
  const fitPoints = useCallback(
    (list: Pin[]): LngLat[] => {
      const pts = list.map((p) => p.item.place);
      if (pts.length < 2) return pts;
      const anchor = userLoc ?? home ?? pts[0];
      const near = pts.filter((p) => distance(anchor, p) < 80_000);
      return near.length ? near : [pts[0]];
    },
    [userLoc, home],
  );

  const fitScope = useCallback(
    (duration?: number) => {
      if (!api) return;
      const pts = fitPoints(pins);
      if (pts.length) api.fit(pts, padding(), { duration });
      else if (userLoc ?? home) api.flyTo((userLoc ?? home)!, padding(), 14);
    },
    [api, pins, padding, userLoc, home, fitPoints],
  );

  // Intro: fly in from the globe to the user's city (if already allowed) or the pins.
  useEffect(() => {
    if (!api || introDone.current || onboarding) return;
    introDone.current = true;
    (async () => {
      if (userLoc) {
        api.flyTo(userLoc, padding(), 13);
        return;
      }
      if (await geolocationGranted()) {
        try {
          const loc = await getCurrentPosition();
          setUserLoc(loc);
          api.flyTo(loc, padding(), 13);
          return;
        } catch {
          /* fall back to home, then pins */
        }
      }
      if (home) {
        api.flyTo(home, padding(), 13);
        return;
      }
      const pts = fitPoints(pins);
      if (pts.length) api.fit(pts, padding(), { duration: 2000 });
      else api.scenic(MIAMI);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, onboarding]);

  // Refit whenever the scope changes (not on every item edit).
  const scopeKey = scope.kind === "all" ? "all" : scope.kind === "category" ? scope.categoryId : scope.listId;
  const lastScope = useRef(scopeKey);
  useEffect(() => {
    if (lastScope.current === scopeKey) return;
    lastScope.current = scopeKey;
    fitScope();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey]);

  /* ---------- navigation ---------- */

  /** Nearby places for a category: instant from the loaded map tiles, then topped up from Overpass. */
  const loadNearby = (categoryId: string, here = false) => {
    if (!api) return;
    setNearby((n) => ({ categoryId, status: "loading", places: n?.categoryId === categoryId ? n.places : [] }));
    // Let the camera move to the category first, then search around where it lands.
    setTimeout(async () => {
      await api.idle();
      const center = here ? api.getCenter() : userLoc ?? home ?? api.getCenter();
      searchNearby(categoryId, center, api.tileUrl(), (places, done) =>
        setNearby({ categoryId, status: done ? "ready" : "loading", places }),
      );
    }, 80);
  };

  const openCategory = (id: string) => {
    // Tapping the open category again closes the panel.
    if (panelOpen && id === activeCategoryId) return setPanelOpen(false);
    setDetailId(null);
    setNearbyId(null);
    setScope(id === "all" ? { kind: "all" } : { kind: "category", categoryId: id });
    setPanelOpen(true);
    if (hasNearby(id) && nearby?.categoryId !== id) loadNearby(id);
  };
  const openList = (listId: string) => {
    const l = lists.find((x) => x.id === listId);
    if (!l) return;
    setDetailId(null);
    setNearbyId(null);
    setScope({ kind: "list", categoryId: l.categoryId, listId });
  };
  const openItem = (id: string) => {
    setDetailId(id);
    setNearbyId(null);
    if (!desktop) setPanelOpen(false);
    const it = items.find((i) => i.id === id);
    if (!it?.place || !api) return;
    api.flyTo(it.place, cardPadding(), 15);
  };
  /** Padding as it will be once a detail card is open. */
  const cardPadding = () =>
    desktop
      ? { top: 100, bottom: 100, left: (panelOpen ? 460 : 100) + 400, right: 240 }
      : { top: 110, bottom: 340, left: 88, right: 64 };

  const nearbyPlaces = useMemo(() => {
    if (!nearby || scope.kind !== "category" || nearby.categoryId !== scope.categoryId) return [];
    // Hide places that are already pinned.
    const pinned = items.filter((i) => i.place);
    return nearby.places.filter(
      (p) =>
        !pinned.some(
          (i) => i.title.toLowerCase() === p.name.toLowerCase() || distance(i.place!, p) < 25,
        ),
    );
  }, [nearby, scope, items]);
  const nearbySelected = nearbyId ? nearbyPlaces.find((p) => p.id === nearbyId) ?? null : null;

  const openNearby = (id: string) => {
    const p = nearbyPlaces.find((x) => x.id === id);
    if (!p) return;
    setDetailId(null);
    setNearbyId(id);
    if (!desktop) setPanelOpen(false);
    api?.flyTo(p, cardPadding(), 16);
  };
  const pinNearby = (p: NearbyPlace) => {
    if (scope.kind === "all") return;
    const categoryId = scope.categoryId;
    const id = store.addItem({
      title: p.name,
      categoryId,
      place: { name: p.name, address: p.address, lng: p.lng, lat: p.lat },
    });
    // Places from the map tiles have no address; look one up.
    if (!p.address)
      reverseGeocode(p).then((r) => {
        const full = r.address ?? (r.name !== "Dropped pin" && r.name !== p.name ? r.name : undefined);
        const address = full?.split(", ").slice(0, 2).join(", ");
        const it = useStore.getState().items.find((i) => i.id === id);
        if (address && it?.place) store.updateItem(id, { place: { ...it.place, address } });
      });
    setNearbyId(null);
    setDetailId(id);
    if (!desktop) setPanelOpen(false);
    showToast(`Pinned: ${p.name}`, () => {
      store.deleteItem(id);
      setDetailId((d) => (d === id ? null : d));
    });
  };
  const back = () => {
    if (detailId) return setDetailId(null);
    if (nearbyId) return setNearbyId(null);
    if (scope.kind === "list") return setScope({ kind: "category", categoryId: scope.categoryId });
    if (scope.kind === "category") return setScope({ kind: "all" });
  };

  /* ---------- actions ---------- */

  const toggleDone = (id: string) => {
    const it = items.find((i) => i.id === id);
    store.toggleDone(id);
    if (it && !it.done) {
      if (route?.itemId === id) setRoute(null);
      showToast(`Done: ${it.title}`, () => store.toggleDone(id));
    }
  };

  const deleteItem = (it: Item) => {
    store.deleteItem(it.id);
    if (detailId === it.id) setDetailId(null);
    if (route?.itemId === it.id) setRoute(null);
    showToast(`Deleted: ${it.title}`, () => useStore.setState((s) => ({ items: [it, ...s.items] })));
  };

  const locate = async (): Promise<LngLat | null> => {
    try {
      const loc = await getCurrentPosition();
      setUserLoc(loc);
      return loc;
    } catch {
      showToast("Couldn't get your location. Check location permission for this site.");
      return null;
    }
  };

  const setWaypoint = async (it: Item) => {
    if (!it.place || !api) return;
    setRouting(true);
    const from = userLoc ?? (await locate());
    if (!from) return setRouting(false);
    try {
      const r = await fetchRoute(from, it.place);
      setRoute({ itemId: it.id, geometry: r.geometry, distance: r.distance, duration: r.duration });
      const coords = r.geometry.coordinates.map(([lng, lat]) => ({ lng, lat }));
      const pad = padding();
      api.fit(coords, { ...pad, top: pad.top + 60 }, { maxZoom: 16 });
    } catch {
      showToast("No driving route found to this place.");
    } finally {
      setRouting(false);
    }
  };

  const newItem = () => {
    const categoryId = scope.kind === "all" ? "personal" : scope.categoryId;
    const listId = scope.kind === "list" ? scope.listId : undefined;
    setEditorNear(api?.getCenter() ?? START_CENTER);
    setDraft({ title: "", categoryId, listId });
  };
  const editItem = (it: Item) => {
    setEditorNear(api?.getCenter() ?? START_CENTER);
    setDraft({
      id: it.id,
      title: it.title,
      categoryId: it.categoryId,
      listId: it.listId,
      place: it.place,
      due: it.due,
      time: it.time,
      notes: it.notes,
    });
  };
  const saveDraft = () => {
    if (!draft) return;
    const data = {
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      listId: draft.listId,
      place: draft.place,
      due: draft.due,
      time: draft.time,
      notes: draft.notes?.trim() || undefined,
    };
    if (draft.id) {
      store.updateItem(draft.id, data);
      if (draft.place && api) api.flyTo(draft.place, padding());
    } else {
      const id = store.addItem(data);
      // Show it where it lives.
      setScope(data.listId ? { kind: "list", categoryId: data.categoryId, listId: data.listId } : { kind: "category", categoryId: data.categoryId });
      setDetailId(id);
      if (data.place && api) setTimeout(() => api.flyTo(data.place!, padding(), 15), 50);
    }
    setDraft(null);
  };

  const confirmPick = async () => {
    if (!api || !draft) return;
    const c = api.getCenter();
    setPicking(false);
    const place = await reverseGeocode(c);
    setDraft((d) => (d ? { ...d, place } : d));
  };

  const useMyLocationForDraft = async () => {
    const loc = await locate();
    if (!loc) return;
    const place = await reverseGeocode(loc);
    setDraft((d) => (d ? { ...d, place: { ...place, name: place.name === "Dropped pin" ? "My location" : place.name } } : d));
  };

  // Escape closes the top-most layer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirm) setConfirm(null);
      else if (modal) setModal(null);
      else if (picking) setPicking(false);
      else if (draft) setDraft(null);
      else if (detailId) setDetailId(null);
      else if (nearbyId) setNearbyId(null);
      else if (panelOpen) setPanelOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm, modal, picking, draft, detailId, nearbyId, panelOpen]);

  /* ---------- panel content ---------- */

  const ctx = { catOf, selectedId: detailId, onOpenItem: openItem, onToggle: toggleDone };
  let title: string;
  let sub: React.ComponentProps<typeof Panel>["sub"];
  let onDeleteCategory: (() => void) | undefined;
  let view: { body: React.ReactNode; counter: Counter };

  if (scope.kind === "list") {
    const list = lists.find((l) => l.id === scope.listId);
    const cat = catOf(scope.categoryId);
    title = cat.name;
    if (list) {
      sub = {
        name: list.name,
        onBack: back,
        onDelete: () =>
          setConfirm({
            title: `Delete “${list.name}”?`,
            body: "Items in this list are kept and moved to the category.",
            confirm: "Delete list",
            run: () => {
              store.deleteList(list.id);
              setScope({ kind: "category", categoryId: list.categoryId });
            },
          }),
      };
      view = listList({ list, items, ctx });
    } else {
      view = { body: null, counter: { index: 0, total: 0 } };
    }
  } else if (scope.kind === "category") {
    const cat = catOf(scope.categoryId);
    title = cat.name;
    if (!cat.builtin)
      onDeleteCategory = () =>
        setConfirm({
          title: `Delete “${cat.name}”?`,
          body: "This deletes the category with all of its lists and items.",
          confirm: "Delete category",
          run: () => {
            store.deleteCategory(cat.id);
            setScope({ kind: "all" });
          },
        });
    view = categoryList({
      category: cat,
      items,
      lists,
      ctx,
      onOpenList: openList,
      nearby: hasNearby(cat.id)
        ? ({
            status: nearby?.categoryId === cat.id ? nearby.status : "ready",
            places: nearbyPlaces,
            selectedId: nearbyId,
            onOpen: openNearby,
            onPin: pinNearby,
            onRefresh: () => loadNearby(cat.id, true),
          } satisfies NearbyState)
        : undefined,
    });
  } else {
    title = "Today";
    view = overviewList({
      items,
      categories,
      ctx,
      hidden,
      onToggleHidden: (id) =>
        setHidden((h) => {
          const n = new Set(h);
          if (n.has(id)) n.delete(id);
          else n.add(id);
          return n;
        }),
      onShowAll: () => setHidden(new Set()),
      onHideAll: () => setHidden(new Set(categories.map((c) => c.id))),
      onOpenCategory: openCategory,
      onNewItem: newItem,
    });
  }

  // "New item" everywhere, "New list" inside a category: small icons in the panel header.
  const newList = scope.kind === "category" ? scope.categoryId : null;
  const headerActions: React.ComponentProps<typeof Panel>["actions"] = [
    { label: "New item", icon: <Plus size={18} strokeWidth={2.6} />, onClick: newItem },
    ...(newList
      ? [
          {
            label: "New list",
            icon: <FolderPlus size={17} strokeWidth={2.4} />,
            onClick: () => setModal({ kind: "list", categoryId: newList, fromEditor: false }),
          },
        ]
      : []),
  ];

  const routeTarget = route ? items.find((i) => i.id === route.itemId) : null;
  const mapVisible = desktop || !panelOpen;

  return (
    <main className={`app${picking ? " is-picking" : ""}${panelOpen ? "" : " panel-closed"}`}>
      <MapView
        theme={theme}
        pins={picking ? [] : pins}
        selectedId={detailId}
        route={route}
        userLoc={userLoc}
        initialCenter={home ?? (pins.length ? pins[0].item.place : START_CENTER)}
        initialView={!home && !pins.length ? MIAMI_OPENING : undefined}
        // While you're at home, the location dot already marks it.
        home={home && !(userLoc && distance(userLoc, home) < 150) ? home : null}
        onPinClick={openItem}
        nearby={
          picking || scope.kind !== "category"
            ? []
            : nearbyPlaces.map((place) => ({ place, category: catOf(scope.categoryId) }))
        }
        selectedNearbyId={nearbyId}
        onNearbyClick={openNearby}
        onMapClick={() => setPanelOpen(false)}
        onReady={setApi}
        onBearing={setBearing}
      />

      <Panel
        title={title}
        sub={sub}
        onDeleteCategory={onDeleteCategory}
        actions={headerActions}
        categories={categories}
        activeId={activeCategoryId}
        badges={badges}
        upcoming={upcoming}
        onSelect={openCategory}
        onAddCategory={() => setModal({ kind: "category" })}
        account={user}
        onAccount={() => setModal({ kind: "account" })}
        open={panelOpen}
        onCollapse={() => setPanelOpen(false)}
        hidden={picking}
      >
        {view.body}
      </Panel>

      {!picking && mapVisible && (
        <>
          <div className="hud-right">
            <Stats items={items} catOf={catOf} onOpenItem={openItem} />
            {route && routeTarget && (
              <div className="waypoint-hud">
                <span className="waypoint-dot" />
                <span className="waypoint-text">
                  <b>{routeTarget.title}</b>
                  <small>
                    {formatDistance(route.distance)} · {formatDuration(route.duration)}
                  </small>
                </span>
                <button className="icon-btn icon-btn--flat" onClick={() => setRoute(null)} aria-label="Clear waypoint">
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

          <div className={`map-ctrls${detail || nearbySelected ? " has-card" : ""}`}>
            <button
              className="fab"
              onClick={toggleTheme}
              aria-label={theme === "day" ? "Switch to night map" : "Switch to day map"}
              title={theme === "day" ? "Night" : "Day"}
            >
              {theme === "day" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            {Math.abs(bearing) > 1 && (
              <button className="fab" onClick={() => api?.resetNorth()} aria-label="Reset north">
                <Compass size={18} style={{ transform: `rotate(${-bearing - 45}deg)` }} />
              </button>
            )}
            <button
              className="fab"
              onClick={async () => {
                const loc = await locate();
                if (loc) api?.flyTo(loc, padding(), 15);
              }}
              aria-label="My location"
            >
              <LocateFixed size={18} />
            </button>
            {desktop && (
              <div className="fab-stack">
                <button className="fab" onClick={() => api?.zoomBy(1)} aria-label="Zoom in">
                  <Plus size={18} />
                </button>
                <button className="fab" onClick={() => api?.zoomBy(-1)} aria-label="Zoom out">
                  <Minus size={18} />
                </button>
              </div>
            )}
          </div>

          {detail && (
            <DetailCard
              item={detail}
              category={catOf(detail.categoryId)}
              list={lists.find((l) => l.id === detail.listId)}
              from={userLoc}
              route={route}
              routing={routing}
              onClose={() => setDetailId(null)}
              onToggle={() => toggleDone(detail.id)}
              onEdit={() => editItem(detail)}
              onDelete={() => deleteItem(detail)}
              onWaypoint={() => setWaypoint(detail)}
              onClearWaypoint={() => setRoute(null)}
              onFocus={() => detail.place && api?.flyTo(detail.place, padding(), 16)}
            />
          )}
          {!detail && nearbySelected && scope.kind === "category" && (
            <NearbyCard
              place={nearbySelected}
              category={catOf(scope.categoryId)}
              from={userLoc}
              onClose={() => setNearbyId(null)}
              onPin={() => pinNearby(nearbySelected)}
              onFocus={() => api?.flyTo(nearbySelected, padding(), 17)}
            />
          )}
        </>
      )}

      {picking && (
        <>
          <div className="crosshair" aria-hidden>
            <MapPin size={40} strokeWidth={2.2} />
          </div>
          <div className="pick-bar">
            <p>Move the map to place the pin</p>
            <div className="pick-btns">
              <button className="btn btn--ghost" onClick={() => setPicking(false)}>
                Cancel
              </button>
              <button className="btn btn--primary" onClick={confirmPick}>
                <Check size={16} strokeWidth={3} /> Use this spot
              </button>
            </div>
          </div>
        </>
      )}

      {draft && (
        <Editor
          key={draft.id ?? "new"}
          draft={draft}
          setDraft={setDraft}
          categories={categories}
          lists={lists}
          near={editorNear}
          home={home}
          hidden={picking}
          onPickOnMap={() => {
            setPicking(true);
            if (draft.place && api) api.flyTo(draft.place, { top: 0, bottom: 0, left: 0, right: 0 }, 16);
          }}
          onUseMyLocation={useMyLocationForDraft}
          onNewList={(categoryId) => setModal({ kind: "list", categoryId, fromEditor: true })}
          onCancel={() => setDraft(null)}
          onSave={saveDraft}
        />
      )}

      {modal?.kind === "list" && (
        <ListModal
          onCancel={() => setModal(null)}
          onSave={(name) => {
            const id = store.addList(modal.categoryId, name);
            if (modal.fromEditor) setDraft((d) => (d ? { ...d, listId: id } : d));
            else openList(id);
            setModal(null);
          }}
        />
      )}
      {modal?.kind === "category" && (
        <CategoryModal
          onCancel={() => setModal(null)}
          onSave={(c) => {
            const id = store.addCategory(c);
            setModal(null);
            openCategory(id);
          }}
        />
      )}
      {modal?.kind === "account" && (
        <AccountModal
          user={user}
          googleEnabled={authEnabled}
          syncStatus={syncStatus}
          onSignIn={signInWithGoogle}
          onSignOut={() => {
            signOutUser();
            setModal(null);
          }}
          home={home}
          onChangeHome={() => setModal({ kind: "home" })}
          onReplay={() => {
            setModal(null);
            setOnboarding(true);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {onboarding && (
        <Onboarding
          googleEnabled={authEnabled}
          onLocated={setUserLoc}
          onDone={(picked) => {
            if (picked) store.setHome(picked);
            try {
              localStorage.setItem(ONBOARDED_KEY, "1");
            } catch {
              /* ignore */
            }
            setOnboarding(false);
            // First run: the intro effect takes it from here. A replay: fly now.
            if (introDone.current && api) {
              const to = userLoc ?? picked ?? home;
              if (to) api.flyTo(to, padding(), 13);
              else fitScope();
            }
          }}
        />
      )}
      {modal?.kind === "home" && (
        <HomeModal
          home={home}
          onCancel={() => setModal(null)}
          onSave={(picked) => {
            store.setHome(picked);
            setModal(null);
            if (picked && api) api.flyTo(picked, padding(), 13);
            showToast(picked ? `Home set: ${picked.name}` : "Home cleared");
          }}
          onLocated={setUserLoc}
        />
      )}
      {confirm && (
        <ConfirmModal
          title={confirm.title}
          body={confirm.body}
          confirm={confirm.confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            confirm.run();
            setConfirm(null);
          }}
        />
      )}

      {toast && (
        <div key={toast.id} className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              className="link link--strong"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </main>
  );
}
