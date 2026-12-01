"use client";

import { FlameIcon } from "@phosphor-icons/react";
import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { addDays, dueLabel, toDateKey, todayKey } from "@/lib/dates";
import type { Category, Item } from "@/lib/types";
import { Blip } from "./Views";

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** Consecutive days (ending today, or yesterday if nothing yet today) with a completion. */
function streakOf(days: Map<string, number>): number {
  let offset = days.has(todayKey()) ? 0 : -1;
  let n = 0;
  while (days.has(addDays(offset))) {
    n++;
    offset--;
  }
  return n;
}

/** Remembered choice, else compact on phones where the map needs the room. */
function readCompact() {
  try {
    const saved = localStorage.getItem("grandtodo:hud");
    if (saved) return saved === "compact";
  } catch {
    /* ignore */
  }
  return !window.matchMedia("(min-width: 820px)").matches;
}

/** Top-right HUD: date, today's progress, what's next, the last 7 days and overall progress. */
export default function Stats({
  items,
  catOf,
  onOpenItem,
}: {
  items: Item[];
  catOf: (id: string) => Category;
  onOpenItem: (id: string) => void;
}) {
  const [compact, setCompact] = useState(readCompact);

  const s = useMemo(() => {
    const today = todayKey();
    const perDay = new Map<string, number>();
    for (const i of items) {
      if (!i.done || !i.completedAt) continue;
      const k = toDateKey(new Date(i.completedAt));
      perDay.set(k, (perDay.get(k) ?? 0) + 1);
    }
    const doneToday = perDay.get(today) ?? 0;
    const pending = items
      .filter((i) => !i.done && i.due && i.due <= today)
      .sort((a, b) => ((a.due ?? "") + (a.time ?? "99") < (b.due ?? "") + (b.time ?? "99") ? -1 : 1));
    const week = Array.from({ length: 7 }, (_, n) => {
      const key = addDays(n - 6);
      const d = new Date(key + "T12:00:00");
      return { key, letter: DAY_LETTERS[d.getDay()], count: perDay.get(key) ?? 0, today: key === today };
    });
    const total = items.length;
    const done = items.filter((i) => i.done).length;
    return {
      doneToday,
      todayTotal: doneToday + pending.length,
      next: pending[0],
      week,
      weekMax: Math.max(1, ...week.map((w) => w.count)),
      done,
      total,
      streak: streakOf(perDay),
    };
  }, [items]);

  const toggle = () => {
    const next = !compact;
    setCompact(next);
    try {
      localStorage.setItem("grandtodo:hud", next ? "compact" : "full");
    } catch {
      /* ignore */
    }
  };

  const now = new Date();
  const dateLabel = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const pct = s.todayTotal ? Math.round((s.doneToday / s.todayTotal) * 100) : 0;
  const allPct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  const segments = s.todayTotal > 0 && s.todayTotal <= 12;

  return (
    <section className={`stats${compact ? " is-compact" : ""}`} aria-label="Progress">
      <button className="stats-head" onClick={toggle} aria-expanded={!compact} aria-label="Toggle progress details">
        <span className="stats-date">{dateLabel}</span>
        <span className={`stats-streak${s.streak ? " is-on" : ""}`} title="Days in a row with something done">
          <FlameIcon size={13} weight="fill" />
          {s.streak}
        </span>
        <ChevronDown size={14} className={`stats-caret${compact ? "" : " rot-180"}`} />
      </button>

      <div className="stats-today">
        <span className="stats-label">Today</span>
        <span className="stats-val">
          {s.doneToday}
          <small>/{s.todayTotal}</small>
        </span>
        <span className="stats-pct">{s.todayTotal ? `${pct}%` : "Free"}</span>
      </div>
      {segments ? (
        <div className="stats-segs" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          {Array.from({ length: s.todayTotal }, (_, n) => (
            <span key={n} className={n < s.doneToday ? "is-on" : ""} />
          ))}
        </div>
      ) : (
        <div className="stats-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
        </div>
      )}

      {!compact && (
        <>
          {s.next ? (
            <button className="stats-next" onClick={() => onOpenItem(s.next!.id)}>
              <span className="stats-kicker">Next</span>
              <Blip category={catOf(s.next.categoryId)} size={18} />
              <span className="stats-next-title">{s.next.title}</span>
              <span className={`stats-next-due${s.next.due! < todayKey() ? " is-late" : ""}`}>
                {s.next.due! < todayKey() ? "Late" : s.next.time ? dueLabel(s.next.due!, s.next.time).replace(/^Today\s*·\s*/, "") : "Today"}
              </span>
            </button>
          ) : (
            <p className="stats-next stats-next--clear">
              <span className="stats-kicker">Next</span>
              <span className="stats-next-title">All clear for today</span>
            </p>
          )}

          <div className="stats-week" aria-label="Completed in the last 7 days">
            {s.week.map((d) => (
              <span key={d.key} className={`stats-day${d.today ? " is-today" : ""}`} title={`${d.count} done`}>
                <span className="stats-day-col">
                  <span style={{ height: d.count ? `${Math.max(18, (d.count / s.weekMax) * 100)}%` : 0 }} />
                </span>
                <small>{d.letter}</small>
              </span>
            ))}
          </div>

          <div className="stats-all">
            <span className="stats-kicker">All</span>
            <span className="stats-all-bar">
              <span style={{ width: `${allPct}%` }} />
            </span>
            <span className="stats-all-val">
              <b>{s.done}</b>/{s.total}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
