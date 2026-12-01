import type { IconKey } from "./icons";

export type LngLat = { lng: number; lat: number };

export type Place = LngLat & {
  name: string;
  address?: string;
};

export type Category = {
  id: string;
  name: string;
  icon: IconKey;
  color: string;
  builtin?: boolean;
};

export type TodoList = {
  id: string;
  categoryId: string;
  name: string;
  createdAt: number;
  /** Legacy sample data from early versions; dropped on load. */
  demo?: boolean;
};

export type Item = {
  id: string;
  title: string;
  notes?: string;
  categoryId: string;
  listId?: string;
  place?: Place;
  /** Local date, yyyy-mm-dd */
  due?: string;
  /** Local time, HH:mm */
  time?: string;
  done: boolean;
  createdAt: number;
  completedAt?: number;
  /** Legacy sample data from early versions; dropped on load. */
  demo?: boolean;
};

export type Scope =
  | { kind: "all" }
  | { kind: "category"; categoryId: string }
  | { kind: "list"; categoryId: string; listId: string };

export type Route = {
  itemId: string;
  geometry: GeoJSON.LineString;
  distance: number; // meters
  duration: number; // seconds
};
