"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BUILTIN_CATEGORIES } from "./seed";
import type { Category, Item, Place, TodoList } from "./types";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

type NewItem = Omit<Item, "id" | "done" | "createdAt">;

type Store = {
  categories: Category[];
  lists: TodoList[];
  items: Item[];
  /** Where the user lives: the map's home base and the centre for nearby places. */
  home: Place | null;
  setHome: (home: Place | null) => void;
  addItem: (item: NewItem) => string;
  updateItem: (id: string, patch: Partial<Item>) => void;
  toggleDone: (id: string) => void;
  deleteItem: (id: string) => void;
  addList: (categoryId: string, name: string) => string;
  renameList: (id: string, name: string) => void;
  deleteList: (id: string) => void;
  addCategory: (c: Omit<Category, "id" | "builtin">) => string;
  deleteCategory: (id: string) => void;
};

// One-time move from the old "Blip" storage key.
try {
  if (typeof localStorage !== "undefined" && !localStorage.getItem("grandtodo:v1")) {
    const old = localStorage.getItem("blip:v1");
    if (old) localStorage.setItem("grandtodo:v1", old);
    const theme = localStorage.getItem("blip:theme");
    if (theme) localStorage.setItem("grandtodo:theme", theme);
  }
} catch {
  /* ignore */
}

export const useStore = create<Store>()(
  persist(
    (set) => ({
      categories: BUILTIN_CATEGORIES,
      lists: [],
      items: [],
      home: null,
      setHome: (home) => set({ home }),

      addItem: (item) => {
        const id = uid();
        set((s) => ({ items: [{ ...item, id, done: false, createdAt: Date.now() }, ...s.items] }));
        return id;
      },
      updateItem: (id, patch) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      toggleDone: (id) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.id === id
              ? { ...i, done: !i.done, completedAt: !i.done ? Date.now() : undefined }
              : i,
          ),
        })),
      deleteItem: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),

      addList: (categoryId, name) => {
        const id = uid();
        set((s) => ({ lists: [...s.lists, { id, categoryId, name, createdAt: Date.now() }] }));
        return id;
      },
      renameList: (id, name) =>
        set((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, name } : l)) })),
      // Deleting a list keeps its items: they move up to the category.
      deleteList: (id) =>
        set((s) => ({
          lists: s.lists.filter((l) => l.id !== id),
          items: s.items.map((i) => (i.listId === id ? { ...i, listId: undefined } : i)),
        })),

      addCategory: (c) => {
        const id = uid();
        set((s) => ({ categories: [...s.categories, { ...c, id }] }));
        return id;
      },
      deleteCategory: (id) =>
        set((s) => ({
          categories: s.categories.filter((c) => c.id !== id || c.builtin),
          lists: s.lists.filter((l) => l.categoryId !== id),
          items: s.items.filter((i) => i.categoryId !== id),
        })),
    }),
    {
      name: "grandtodo:v1",
      version: 6,
      migrate: (persisted, version) => {
        const s = persisted as Pick<Store, "categories" | "lists" | "items">;
        // v3 dropped Vehicle as a built-in: move the user's own items to Personal.
        if (version < 3) {
          s.categories = s.categories.filter((c) => !(c.id === "vehicle" && c.builtin));
          s.items = s.items.map((i) => (i.categoryId === "vehicle" ? { ...i, categoryId: "personal" } : i));
          s.lists = s.lists.map((l) => (l.categoryId === "vehicle" ? { ...l, categoryId: "personal" } : l));
        }
        // v4 renamed Fitness to Activities (any physical activity, not just gyms).
        if (version < 4) {
          s.categories = s.categories.map((c) =>
            c.id === "fitness" && c.builtin && c.name === "Fitness" ? { ...c, name: "Activities" } : c,
          );
        }
        // v6 removed the sample data; keep only what the user made.
        if (version < 6) {
          s.items = s.items.filter((i) => !i.demo);
          s.lists = s.lists.filter((l) => !l.demo);
        }
        return s as Store;
      },
    },
  ),
);
