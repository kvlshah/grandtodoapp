"use client";

import { create } from "zustand";
import { useAuth } from "./auth";
import { useStore } from "./store";
import { supabase } from "./supabase";
import type { Category, Item, Place, TodoList } from "./types";

type Data = { categories: Category[]; lists: TodoList[]; items: Item[]; home?: Place | null };

export type SyncStatus = "off" | "syncing" | "synced" | "error";
export const useSync = create<{ status: SyncStatus; at: number | null }>(() => ({ status: "off", at: null }));

const pick = (s: Data): Data => ({ categories: s.categories, lists: s.lists, items: s.items, home: s.home ?? null });

/** Union by id; the first array wins on conflicts. */
function mergeById<T extends { id: string }>(first: T[], second: T[]): T[] {
  const m = new Map(first.map((x) => [x.id, x]));
  for (const x of second) if (!m.has(x.id)) m.set(x.id, x);
  return [...m.values()];
}

async function push(userId: string) {
  if (!supabase) return;
  useSync.setState({ status: "syncing" });
  const { error } = await supabase
    .from("user_data")
    .upsert({ user_id: userId, data: pick(useStore.getState()), updated_at: new Date().toISOString() });
  useSync.setState(error ? { status: "error" } : { status: "synced", at: Date.now() });
  if (error) console.warn("[sync] push failed", error.message);
}

/** Pull the account's data, merge it with this device's, then keep pushing changes. */
async function connect(userId: string): Promise<() => void> {
  if (!supabase) return () => {};
  useSync.setState({ status: "syncing" });
  const { data: row, error } = await supabase.from("user_data").select("data").eq("user_id", userId).maybeSingle();
  if (error) {
    console.warn("[sync] pull failed", error.message);
    useSync.setState({ status: "error" });
  } else if (row?.data) {
    const remote = row.data as Partial<Data>;
    const local = pick(useStore.getState());
    useStore.setState({
      categories: mergeById(remote.categories ?? [], local.categories),
      lists: mergeById(remote.lists ?? [], local.lists),
      items: mergeById(remote.items ?? [], local.items),
      home: remote.home ?? local.home ?? null,
    });
  }
  await push(userId);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsub = useStore.subscribe((s, prev) => {
    if (s.items === prev.items && s.lists === prev.lists && s.categories === prev.categories && s.home === prev.home)
      return;
    clearTimeout(timer);
    timer = setTimeout(() => push(userId), 1200);
  });
  return () => {
    clearTimeout(timer);
    unsub();
  };
}

let started = false;

/** Call once on the client. Syncs while someone is signed in; does nothing without Supabase. */
export function startSync() {
  if (started || !supabase) return;
  started = true;
  let userId: string | null = null;
  let stop: (() => void) | null = null;
  const onUser = (id: string | null) => {
    if (id === userId) return;
    userId = id;
    stop?.();
    stop = null;
    if (!id) {
      useSync.setState({ status: "off", at: null });
      return;
    }
    connect(id).then((s) => {
      if (userId === id) stop = s;
      else s();
    });
  };
  onUser(useAuth.getState().user?.id ?? null);
  useAuth.subscribe((s) => onUser(s.user?.id ?? null));
}
