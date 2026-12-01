"use client";

import { NavigationArrowIcon } from "@phosphor-icons/react";
import { Plus, UserRound } from "lucide-react";
import { ICONS } from "@/lib/icons";
import type { Category } from "@/lib/types";

type Props = {
  categories: Category[];
  activeId: string; // "all" or a category id
  /** Yellow diamond: something due today or overdue. */
  badges: Set<string>;
  /** Lavender edge bar: something coming up in the next 7 days. */
  upcoming: Set<string>;
  onSelect: (id: string) => void;
  onAdd: () => void;
  account: { name?: string | null; image?: string | null } | null;
  onAccount: () => void;
};

export default function Rail({ categories, activeId, badges, upcoming, onSelect, onAdd, account, onAccount }: Props) {
  return (
    <nav className="rail" aria-label="Categories">
      <div className="rail-scroll">
        <RailButton
          label="All tasks"
          active={activeId === "all"}
          badge={badges.has("all")}
          soon={false}
          onClick={() => onSelect("all")}
        >
          <NavigationArrowIcon size={24} weight="fill" style={{ transform: "scaleX(-1)" }} />
        </RailButton>
        {categories.map((c) => {
          const Icon = ICONS[c.icon] ?? ICONS.star;
          return (
            <RailButton
              key={c.id}
              label={c.name}
              active={c.id === activeId}
              badge={badges.has(c.id)}
              soon={upcoming.has(c.id)}
              onClick={() => onSelect(c.id)}
            >
              <Icon size={24} weight="fill" />
            </RailButton>
          );
        })}
        <button className="rail-btn rail-add" onClick={onAdd} aria-label="New category" title="New category">
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </div>
      <button className="rail-btn rail-account" onClick={onAccount} aria-label="Account" title={account?.name ?? "Account"}>
        <span className="account-avatar">
          {account?.image ? (
            <img src={account.image} alt="" referrerPolicy="no-referrer" />
          ) : account?.name ? (
            account.name[0].toUpperCase()
          ) : (
            <UserRound size={18} strokeWidth={2.4} />
          )}
        </span>
      </button>
    </nav>
  );
}

function RailButton({
  label,
  active,
  badge,
  soon,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  badge: boolean;
  soon: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className={`rail-btn${active ? " is-active" : ""}${soon && !active ? " is-soon" : ""}`}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
    >
      {children}
      {badge && <span className="rail-badge" aria-hidden />}
    </button>
  );
}
