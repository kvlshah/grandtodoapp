"use client";

import { CalendarDays, Crosshair, House, LocateFixed, MapPin, Plus, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addDays, dueLabel } from "@/lib/dates";
import { searchPlaces } from "@/lib/geo";
import { TASK_ICONS } from "@/lib/icons";
import type { Category, LngLat, Place, TodoList } from "@/lib/types";

export type Draft = {
  id?: string;
  title: string;
  categoryId: string;
  listId?: string;
  place?: Place;
  due?: string;
  time?: string;
  notes?: string;
};

type Props = {
  draft: Draft;
  setDraft: (d: Draft) => void;
  categories: Category[];
  lists: TodoList[];
  near: LngLat;
  home: Place | null;
  hidden: boolean;
  onPickOnMap: () => void;
  onUseMyLocation: () => void;
  onNewList: (categoryId: string) => void;
  onCancel: () => void;
  onSave: () => void;
};

/** Quick due-date picks: today, tomorrow and the coming Saturday. */
function quickDates() {
  const toSat = (6 - new Date().getDay() + 7) % 7;
  return [
    { label: "Today", key: addDays(0) },
    { label: "Tomorrow", key: addDays(1) },
    { label: "Weekend", key: addDays(toSat) },
    // On Fri/Sat the weekend is already tomorrow/today; drop the duplicate.
  ].filter((q, i, all) => all.findIndex((o) => o.key === q.key) === i);
}

/** Create / edit a task. Full screen on phones, a centred panel on desktop. */
export default function Editor({
  draft,
  setDraft,
  categories,
  lists,
  near,
  home,
  hidden,
  onPickOnMap,
  onUseMyLocation,
  onNewList,
  onCancel,
  onSave,
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const catLists = lists.filter((l) => l.categoryId === draft.categoryId);
  const quick = quickDates();
  const customDue = draft.due && !quick.some((q) => q.key === draft.due);

  useEffect(() => {
    if (!draft.id) titleRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchPlaces(q, near, ctrl.signal));
      } catch {
        /* aborted or offline */
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, near]);

  const canSave = draft.title.trim().length > 0;
  const shown = query.trim().length >= 3 ? results : [];
  const setDue = (due?: string) => set({ due, time: due ? draft.time : undefined });

  return (
    <div className={`ed-overlay${hidden ? " is-hidden" : ""}`} onClick={onCancel}>
      <form
        className="ed"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) onSave();
        }}
      >
        <header className="ed-head">
          <h2 className="ed-title">{draft.id ? "Edit item" : "New item"}</h2>
          <button type="button" className="ed-close" onClick={onCancel} aria-label="Close">
            <X size={20} />
          </button>
        </header>

        <div className="ed-body">
          <input
            ref={titleRef}
            className="ed-name"
            placeholder="What needs doing?"
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            enterKeyHint="done"
          />

          <section className="ed-sec">
            <h3 className="ed-label">Category</h3>
            <div className="ed-cats">
              {categories.map((c) => {
                const Icon = TASK_ICONS[c.icon] ?? TASK_ICONS.star;
                const on = c.id === draft.categoryId;
                return (
                  <button
                    type="button"
                    key={c.id}
                    className={`ed-cat${on ? " is-on" : ""}`}
                    style={{ "--c": c.color } as React.CSSProperties}
                    onClick={() => set({ categoryId: c.id, listId: undefined })}
                    aria-pressed={on}
                  >
                    <span className="ed-cat-icon">
                      <Icon size={17} strokeWidth={2.4} />
                    </span>
                    <span className="ed-cat-name">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="ed-sec">
            <h3 className="ed-label">List</h3>
            <div className="ed-chips">
              <button
                type="button"
                className={`ed-chip${!draft.listId ? " is-on" : ""}`}
                onClick={() => set({ listId: undefined })}
              >
                None
              </button>
              {catLists.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  className={`ed-chip${draft.listId === l.id ? " is-on" : ""}`}
                  onClick={() => set({ listId: l.id })}
                >
                  {l.name}
                </button>
              ))}
              <button type="button" className="ed-chip ed-chip--dashed" onClick={() => onNewList(draft.categoryId)}>
                <Plus size={13} strokeWidth={2.6} /> New list
              </button>
            </div>
          </section>

          <section className="ed-sec">
            <h3 className="ed-label">Due</h3>
            <div className="ed-chips">
              <button type="button" className={`ed-chip${!draft.due ? " is-on" : ""}`} onClick={() => setDue(undefined)}>
                No date
              </button>
              {quick.map((q) => (
                <button
                  type="button"
                  key={q.key}
                  className={`ed-chip${draft.due === q.key ? " is-on" : ""}`}
                  onClick={() => setDue(q.key)}
                >
                  {q.label}
                </button>
              ))}
              <label className={`ed-chip ed-chip--date${customDue ? " is-on" : ""}`}>
                <CalendarDays size={14} />
                {customDue ? dueLabel(draft.due!) : "Pick date"}
                <input
                  type="date"
                  value={draft.due ?? ""}
                  onChange={(e) => setDue(e.target.value || undefined)}
                  onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                  aria-label="Pick a date"
                />
              </label>
            </div>
            {draft.due && (
              <div className="ed-time">
                <span>Time</span>
                <input
                  type="time"
                  className="ed-input"
                  value={draft.time ?? ""}
                  onChange={(e) => set({ time: e.target.value || undefined })}
                />
                {draft.time && (
                  <button type="button" className="ed-link" onClick={() => set({ time: undefined })}>
                    Any time
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="ed-sec">
            <h3 className="ed-label">Place</h3>
            {draft.place ? (
              <div className="ed-place">
                <span className="ed-place-icon">
                  <MapPin size={16} strokeWidth={2.4} />
                </span>
                <span className="ed-place-text">
                  <b>{draft.place.name}</b>
                  {draft.place.address && <small>{draft.place.address}</small>}
                </span>
                <button type="button" className="ed-close" onClick={() => set({ place: undefined })} aria-label="Remove place">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <div className="ed-search">
                  <Search size={16} />
                  <input
                    placeholder="Search a place or address"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    enterKeyHint="search"
                  />
                  {searching && <span className="spinner" />}
                  {home && (
                    <button
                      type="button"
                      className="ed-search-btn"
                      onClick={() => set({ place: { ...home, name: "Home" } })}
                      aria-label="Use home"
                      title="Home"
                    >
                      <House size={17} />
                    </button>
                  )}
                  <button type="button" className="ed-search-btn" onClick={onPickOnMap} aria-label="Pick on map" title="Pick on map">
                    <Crosshair size={17} />
                  </button>
                  <button
                    type="button"
                    className="ed-search-btn"
                    onClick={onUseMyLocation}
                    aria-label="Use my location"
                    title="My location"
                  >
                    <LocateFixed size={17} />
                  </button>
                </div>
                {shown.length > 0 && (
                  <ul className="ed-results">
                    {shown.map((r, i) => (
                      <li key={`${r.lng},${r.lat},${i}`}>
                        <button
                          type="button"
                          onClick={() => {
                            set({ place: r });
                            setQuery("");
                            setResults([]);
                          }}
                        >
                          <MapPin size={15} />
                          <span>
                            <b>{r.name}</b>
                            {r.address && <small>{r.address}</small>}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <section className="ed-sec">
            <h3 className="ed-label">Notes</h3>
            <textarea
              className="ed-input ed-notes"
              rows={3}
              placeholder="Anything to remember"
              value={draft.notes ?? ""}
              onChange={(e) => set({ notes: e.target.value || undefined })}
            />
          </section>
        </div>

        <footer className="ed-foot">
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary ed-save" disabled={!canSave}>
            {draft.id ? "Save changes" : "Add item"}
          </button>
        </footer>
      </form>
    </div>
  );
}
