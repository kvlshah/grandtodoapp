const pad = (n: number) => String(n).padStart(2, "0");

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export type DueState = "overdue" | "today" | "soon" | "later";

export function dueState(due: string): DueState {
  const today = todayKey();
  if (due < today) return "overdue";
  if (due === today) return "today";
  if (due <= addDays(3)) return "soon";
  return "later";
}

export function dueLabel(due: string, time?: string): string {
  const today = todayKey();
  let label: string;
  if (due === today) label = "Today";
  else if (due === addDays(1)) label = "Tomorrow";
  else if (due === addDays(-1)) label = "Yesterday";
  else {
    const d = parseKey(due);
    const opts: Intl.DateTimeFormatOptions =
      Math.abs(d.getTime() - Date.now()) < 6 * 86400000
        ? { weekday: "short" }
        : { month: "short", day: "numeric" };
    label = d.toLocaleDateString(undefined, opts);
  }
  if (time) {
    const [h, m] = time.split(":").map(Number);
    const t = new Date();
    t.setHours(h, m);
    label += ` · ${t.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  }
  return label;
}

export function isDueNow(due?: string): boolean {
  return !!due && due <= todayKey();
}

export function longToday(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
