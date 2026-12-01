"use client";

import { MapTrifoldIcon } from "@phosphor-icons/react";
import { Trash2 } from "lucide-react";
import type { Category } from "@/lib/types";
import Rail from "./Rail";

type Props = {
  title: string;
  /** One level in: the list name shown under the title with a back control. */
  sub?: { name: string; onBack: () => void; onDelete?: () => void };
  onDeleteCategory?: () => void;
  /** Icon buttons in the header, e.g. New item / New list. */
  actions?: { label: string; icon: React.ReactNode; onClick: () => void }[];
  categories: Category[];
  activeId: string;
  badges: Set<string>;
  upcoming: Set<string>;
  onSelect: (id: string) => void;
  onAddCategory: () => void;
  account: { name?: string | null; image?: string | null } | null;
  onAccount: () => void;
  /** Phones: false shows only the rail so the map is visible. */
  open: boolean;
  onCollapse: () => void;
  children: React.ReactNode;
  hidden: boolean;
};

/** Full-height legend panel: title, category rail and a list column, like a game pause map. */
export default function Panel({
  title,
  sub,
  onDeleteCategory,
  actions = [],
  categories,
  activeId,
  badges,
  upcoming,
  onSelect,
  onAddCategory,
  account,
  onAccount,
  open,
  onCollapse,
  children,
  hidden,
}: Props) {
  const expanded = open;
  return (
    <aside
      className={`panel${expanded ? " is-open" : " is-collapsed"}${hidden ? " is-hidden" : ""}`}
      aria-label="Legend"
    >
      <header className="panel-head">
        <h1 className="panel-title">{title}</h1>
        {expanded &&
          actions.map((a) => (
            <button key={a.label} className="panel-act" onClick={a.onClick} aria-label={a.label} title={a.label}>
              {a.icon}
            </button>
          ))}
        {expanded && onDeleteCategory && (
          <button className="icon-btn icon-btn--flat" onClick={onDeleteCategory} aria-label="Delete category">
            <Trash2 size={16} />
          </button>
        )}
        {expanded && (
          <button className="icon-btn icon-btn--flat" onClick={onCollapse} aria-label="Show map" title="Show map">
            <MapTrifoldIcon size={20} weight="fill" />
          </button>
        )}
      </header>

      <div className="panel-main">
        <Rail
          categories={categories}
          activeId={activeId}
          badges={badges}
          upcoming={upcoming}
          onSelect={onSelect}
          onAdd={onAddCategory}
          account={account}
          onAccount={onAccount}
        />

        {expanded && (
          <div className="panel-col">
            {sub && (
              <div className="panel-sub">
                <button className="panel-sub-back" onClick={sub.onBack} aria-label={`Back from ${sub.name}`}>
                  <span className="dpad" aria-hidden />
                  <span>{sub.name}</span>
                </button>
                {sub.onDelete && (
                  <button className="icon-btn icon-btn--flat" onClick={sub.onDelete} aria-label="Delete list">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            )}
            <div className="panel-scroll">{children}</div>
          </div>
        )}
      </div>
    </aside>
  );
}
