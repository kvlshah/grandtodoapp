import type { Category } from "./types";

export const BUILTIN_CATEGORIES: Category[] = [
  { id: "personal", name: "Personal", icon: "user", color: "#ff6fae", builtin: true },
  { id: "loved", name: "Loved Ones", icon: "heart", color: "#ff5a6e", builtin: true },
  { id: "errands", name: "Errands", icon: "errands", color: "#f5c542", builtin: true },
  { id: "fitness", name: "Activities", icon: "dumbbell", color: "#b48cff", builtin: true },
  { id: "explore", name: "Explore", icon: "compass", color: "#4fd1c5", builtin: true },
  { id: "stores", name: "Stores", icon: "bag", color: "#ffa24c", builtin: true },
  { id: "food", name: "Food", icon: "food", color: "#7ee081", builtin: true },
];

