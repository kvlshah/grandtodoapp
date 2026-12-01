"use client";

import {
  Check,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FolderOpen,
  MapPin,
  Navigation,
  MapPinPlus,
  Pencil,
  RefreshCw,
  Route as RouteIcon,
  Plus,
  SquareArrowOutUpRight,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { addDays, dueLabel, dueState, isDueNow } from "@/lib/dates";
import { distance, formatDistance } from "@/lib/geo";
import { TASK_ICONS } from "@/lib/icons";
import type { NearbyPlace } from "@/lib/nearby";
import type { Category, Item, LngLat, Route, TodoList } from "@/lib/types";

/* ---------- shared bits ---------- */

export function Blip({ category, size = 34 }: { category: Category; size?: number }) {
  const Icon = TASK_ICONS[category.icon] ?? TASK_ICONS.star;
  return (
    <span
      className="blip"
      style={{ "--c": category.color, width: size, height: size } as React.CSSProperties}
    >
      <Icon size={Math.round(size * 0.58)} strokeWidth={2.4} />
    </span>
  );
}

const byDue = (a: Item, b: Item) =>
  (a.due ?? "9999") + (a.time ?? "") < (b.due ?? "9999") + (b.time ?? "") ? -1 : 1;

type RowCtx = {
  catOf: (id: string) => Category;
  selectedId: string | null;
  onOpenItem: (id: string) => void;
  onToggle: (id: string) => void;
};

/** One menu row, styled like the game's legend list. */
/** Length of the tick animation before the item actually moves to Completed. */
const COMPLETE_MS = 720;

function ItemRow({ item, ctx, showDue = true }: { item: Item; ctx: RowCtx; showDue?: boolean }) {
  const category = ctx.catOf(item.categoryId);
  const selected = ctx.selectedId === item.id;
  const [completing, setCompleting] = useState(false);
  const check = () => {
    if (item.done || completing) return ctx.onToggle(item.id);
    // Play the tick (pop, sweep, strike, slide out), then mark it done.
    setCompleting(true);
    setTimeout(() => ctx.onToggle(item.id), COMPLETE_MS);
  };
  const checked = item.done || completing;
  return (
    <li
      className={`mrow${selected ? " is-selected" : ""}${item.done ? " is-done" : ""}${completing ? " is-completing" : ""}`}
    >
      <button className="mrow-main" onClick={() => ctx.onOpenItem(item.id)}>
        <Blip category={category} size={24} />
        <span className="mrow-title">{item.title}</span>
        {item.place && <MapPin size={13} className="mrow-pin" aria-label="Pinned on map" />}
        {showDue && item.due && (
          <span className={`mrow-due due--${item.done ? "later" : dueState(item.due)}`}>
            {dueLabel(item.due)}
          </span>
        )}
      </button>
      <button
        className={`mcheck${checked ? " is-checked" : ""}`}
        onClick={check}
        aria-label={item.done ? "Mark as not done" : "Mark as done"}
      >
        <Check size={14} strokeWidth={3.2} />
      </button>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <li className="msection">{title}</li>
      {children}
    </>
  );
}

function Completed({ items, ctx }: { items: Item[]; ctx: RowCtx }) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  return (
    <>
      <li className="msection">
        <button onClick={() => setOpen(!open)}>
          <ChevronRight size={13} className={open ? "rot-90" : ""} /> Completed · {items.length}
        </button>
      </li>
      {open && items.map((i) => <ItemRow key={i.id} item={i} ctx={ctx} />)}
    </>
  );
}

/** Position counter for the footer, e.g. "3 / 12". */
export type Counter = { index: number; total: number };

const counterFor = (rows: Item[], selectedId: string | null): Counter => ({
  index: rows.findIndex((r) => r.id === selectedId) + 1,
  total: rows.length,
});

/* ---------- overview ("all") ---------- */

export function overviewList({
  items,
  categories,
  ctx,
  hidden,
  onToggleHidden,
  onShowAll,
  onHideAll,
  onOpenCategory,
  onNewItem,
}: {
  items: Item[];
  categories: Category[];
  ctx: RowCtx;
  hidden: Set<string>;
  onToggleHidden: (id: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onOpenCategory: (id: string) => void;
  onNewItem: () => void;
}): { body: React.ReactNode; counter: Counter } {
  const active = items.filter((i) => !i.done);
  const due = active.filter((i) => isDueNow(i.due)).sort(byDue);
  const soon = active.filter((i) => i.due && !isDueNow(i.due) && i.due <= addDays(7)).sort(byDue);
  const body = (
    <ul className="mlist">
      {items.length === 0 && (
        <li className="mwelcome">
          <b>Your map is empty.</b>
          <span>Add your first task, or open Activities, Explore, Stores or Food to pin places near you.</span>
          <button className="btn btn--primary" onClick={onNewItem}>
            <Plus size={16} strokeWidth={2.6} /> Add a task
          </button>
        </li>
      )}
      <Section title="Due today">
        {due.length ? (
          due.map((i) => <ItemRow key={i.id} item={i} ctx={ctx} />)
        ) : (
          <li className="mempty">Nothing due today.</li>
        )}
      </Section>
      {soon.length > 0 && (
        <Section title="Next 7 days">
          {soon.map((i) => (
            <ItemRow key={i.id} item={i} ctx={ctx} />
          ))}
        </Section>
      )}
      <li className="msection msection--split">
        <span>Legend</span>
        <span className="mseg">
          <button onClick={onShowAll}>Show all</button>
          <button onClick={onHideAll}>Hide all</button>
        </span>
      </li>
      {categories.map((c) => {
        const count = active.filter((i) => i.categoryId === c.id).length;
        const off = hidden.has(c.id);
        return (
          <li key={c.id} className={`mrow${off ? " is-off" : ""}`}>
            <button className="mrow-main" onClick={() => onOpenCategory(c.id)}>
              <Blip category={c} size={24} />
              <span className="mrow-title">{c.name}</span>
              <span className="mrow-count">{count}</span>
              <ChevronRight size={18} className="mrow-chevron" />
            </button>
            <button
              className="mcheck mcheck--eye"
              onClick={() => onToggleHidden(c.id)}
              aria-label={off ? `Show ${c.name} on map` : `Hide ${c.name} on map`}
            >
              {off ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
  return { body, counter: counterFor([...due, ...soon], ctx.selectedId) };
}

/* ---------- category ---------- */

export type NearbyState = {
  status: "loading" | "ready";
  places: NearbyPlace[];
  selectedId: string | null;
  onOpen: (id: string) => void;
  onPin: (p: NearbyPlace) => void;
  onRefresh: () => void;
};

function NearbySection({ category, nearby }: { category: Category; nearby: NearbyState }) {
  const Icon = TASK_ICONS[category.icon] ?? TASK_ICONS.star;
  return (
    <>
      <li className="msection msection--split">
        <span>Nearby{nearby.status === "ready" ? ` · ${nearby.places.length}` : ""}</span>
        <span className="mseg">
          <button onClick={nearby.onRefresh} disabled={nearby.status === "loading"}>
            <RefreshCw size={11} className={nearby.status === "loading" ? "spin" : ""} /> Search this area
          </button>
        </span>
      </li>
      {nearby.status === "loading" && nearby.places.length === 0 && <li className="mempty">Looking around…</li>}
      {nearby.status === "ready" && nearby.places.length === 0 && <li className="mempty">Nothing found around here.</li>}
      {nearby.places.map((p) => (
        <li key={p.id} className={`mrow mrow--near${nearby.selectedId === p.id ? " is-selected" : ""}`}>
          <button className="mrow-main" onClick={() => nearby.onOpen(p.id)}>
            <span className="near-blip" style={{ "--c": category.color } as React.CSSProperties}>
              <Icon size={13} strokeWidth={2.6} />
            </span>
            <span className="mrow-title">
              {p.name}
              <small>{p.kind}</small>
            </span>
            <span className="mrow-count">{formatDistance(p.dist)}</span>
          </button>
          <button className="mcheck mcheck--pin" onClick={() => nearby.onPin(p)} aria-label={`Pin ${p.name}`} title="Pin to map">
            <MapPinPlus size={15} strokeWidth={2.4} />
          </button>
        </li>
      ))}
    </>
  );
}

export function categoryList({
  category,
  items,
  lists,
  ctx,
  onOpenList,
  nearby,
}: {
  category: Category;
  items: Item[];
  lists: TodoList[];
  ctx: RowCtx;
  onOpenList: (id: string) => void;
  nearby?: NearbyState;
}): { body: React.ReactNode; counter: Counter } {
  const mine = items.filter((i) => i.categoryId === category.id);
  const myLists = lists.filter((l) => l.categoryId === category.id);
  const loose = mine.filter((i) => !i.listId && !i.done).sort(byDue);
  const done = mine.filter((i) => !i.listId && i.done);
  const body = (
    <ul className="mlist">
      {myLists.map((l) => {
        const li = mine.filter((i) => i.listId === l.id);
        const doneCount = li.filter((i) => i.done).length;
        return (
          <li key={l.id} className="mrow mrow--list">
            <button className="mrow-main" onClick={() => onOpenList(l.id)}>
              <span className="mrow-icon mrow-icon--teal">
                <FolderOpen size={15} strokeWidth={2.4} />
              </span>
              <span className="mrow-title">{l.name}</span>
              <span className="mrow-count">
                {doneCount}/{li.length}
              </span>
              <ChevronRight size={20} className="mrow-chevron" />
              <span className="mrow-progress" aria-hidden>
                <span style={{ width: li.length ? `${(doneCount / li.length) * 100}%` : 0 }} />
              </span>
            </button>
          </li>
        );
      })}
      {loose.map((i) => (
        <ItemRow key={i.id} item={i} ctx={ctx} />
      ))}
      {myLists.length === 0 && loose.length === 0 && <li className="mempty">No items yet.</li>}
      <Completed items={done} ctx={ctx} />
      {nearby && <NearbySection category={category} nearby={nearby} />}
    </ul>
  );
  return { body, counter: counterFor(loose, ctx.selectedId) };
}

/* ---------- list (one level in) ---------- */

export function listList({
  list,
  items,
  ctx,
}: {
  list: TodoList;
  items: Item[];
  ctx: RowCtx;
}): { body: React.ReactNode; counter: Counter } {
  const mine = items.filter((i) => i.listId === list.id);
  const open = mine.filter((i) => !i.done).sort(byDue);
  const done = mine.filter((i) => i.done);
  const body = (
    <ul className="mlist">
      {open.map((i) => (
        <ItemRow key={i.id} item={i} ctx={ctx} />
      ))}
      {open.length === 0 && <li className="mempty">All done here.</li>}
      <Completed items={done} ctx={ctx} />
    </ul>
  );
  return { body, counter: counterFor(open, ctx.selectedId) };
}

/* ---------- item detail card ---------- */

export function DetailCard({
  item,
  category,
  list,
  from,
  route,
  routing,
  onClose,
  onToggle,
  onEdit,
  onDelete,
  onWaypoint,
  onClearWaypoint,
  onFocus,
}: {
  item: Item;
  category: Category;
  list?: TodoList;
  from: LngLat | null;
  route: Route | null;
  routing: boolean;
  onClose: () => void;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onWaypoint: () => void;
  onClearWaypoint: () => void;
  onFocus: () => void;
}) {
  const isTarget = route?.itemId === item.id;
  return (
    <section className="card-detail" aria-label="Item details">
      <header className="card-detail-head">
        <Blip category={category} size={30} />
        <div className="card-detail-title">
          <h2>{item.title}</h2>
          <p>
            {category.name}
            {list ? ` · ${list.name}` : ""}
            {item.done ? " · Completed" : ""}
          </p>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </header>

      <div className="card-detail-body">
        {item.due && (
          <p className={`card-detail-line due--${item.done ? "later" : dueState(item.due)}`}>
            <Clock size={14} /> {dueLabel(item.due, item.time)}
          </p>
        )}
        {item.place ? (
          <button className="card-detail-line card-detail-place" onClick={onFocus}>
            <MapPin size={14} />
            <span>
              {item.place.name}
              {item.place.address ? `, ${item.place.address}` : ""}
              {from && <em> · {formatDistance(distance(from, item.place))}</em>}
            </span>
          </button>
        ) : (
          <p className="card-detail-line card-detail-muted">
            <MapPin size={14} /> No place pinned.
            <button className="link" onClick={onEdit}>
              Add one
            </button>
          </p>
        )}
        {item.notes && <p className="notes">{item.notes}</p>}

        <div className="card-detail-actions">
          {item.place &&
            (isTarget ? (
              <button className="btn btn--waypoint is-on" onClick={onClearWaypoint}>
                <RouteIcon size={16} /> Clear waypoint
              </button>
            ) : (
              <button className="btn btn--waypoint" onClick={onWaypoint} disabled={routing}>
                <Navigation size={16} /> {routing ? "Routing…" : "Set waypoint"}
              </button>
            ))}
          <button className={`btn btn--primary${item.done ? " btn--muted" : ""}`} onClick={onToggle}>
            <Check size={16} strokeWidth={3} /> {item.done ? "Undo" : "Done"}
          </button>
        </div>
        <div className="card-detail-minor">
          {item.place && (
            <a
              className="link"
              href={`https://www.google.com/maps/dir/?api=1&destination=${item.place.lat},${item.place.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              <SquareArrowOutUpRight size={13} /> Directions
            </a>
          )}
          <button className="link" onClick={onEdit}>
            <Pencil size={13} /> Edit
          </button>
          <button className="link link--danger" onClick={onDelete}>
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------- nearby place card ---------- */

export function NearbyCard({
  place,
  category,
  from,
  onClose,
  onPin,
  onFocus,
}: {
  place: NearbyPlace;
  category: Category;
  from: LngLat | null;
  onClose: () => void;
  onPin: () => void;
  onFocus: () => void;
}) {
  const Icon = TASK_ICONS[category.icon] ?? TASK_ICONS.star;
  return (
    <section className="card-detail card-detail--near" aria-label="Nearby place">
      <header className="card-detail-head">
        <span className="near-blip near-blip--lg" style={{ "--c": category.color } as React.CSSProperties}>
          <Icon size={17} strokeWidth={2.6} />
        </span>
        <div className="card-detail-title">
          <h2>{place.name}</h2>
          <p>
            Nearby · {place.kind}
          </p>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </header>
      <div className="card-detail-body">
        <button className="card-detail-line card-detail-place" onClick={onFocus}>
          <MapPin size={14} />
          <span>
            {place.address ?? place.kind}
            <em> · {formatDistance(from ? distance(from, place) : place.dist)} away</em>
          </span>
        </button>
        <p className="card-detail-line card-detail-muted">Not on your map yet. Pin it to keep it as a {category.name.toLowerCase()} item.</p>
        <div className="card-detail-actions">
          <button className="btn btn--primary" onClick={onPin}>
            <MapPinPlus size={16} strokeWidth={2.6} /> Pin to map
          </button>
        </div>
        <div className="card-detail-minor">
          <a
            className="link"
            href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            <SquareArrowOutUpRight size={13} /> Open in Maps
          </a>
        </div>
      </div>
    </section>
  );
}
