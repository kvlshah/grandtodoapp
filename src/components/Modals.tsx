"use client";

import { House } from "lucide-react";
import { useState } from "react";
import { COLORS, ICON_KEYS, ICONS, type IconKey } from "@/lib/icons";
import type { LngLat, Place } from "@/lib/types";
import HomePicker from "./HomePicker";
import { GoogleMark } from "./Onboarding";

function Shell({
  title,
  canSave,
  onCancel,
  onSave,
  children,
}: {
  title: string;
  canSave: boolean;
  onCancel: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="overlay overlay--center" onClick={onCancel}>
      <form
        className="dialog dialog--small"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) onSave();
        }}
      >
        <header className="dialog-head">
          <button type="button" className="link" onClick={onCancel}>
            Cancel
          </button>
          <h2>{title}</h2>
          <button type="submit" className="link link--strong" disabled={!canSave}>
            Save
          </button>
        </header>
        <div className="dialog-body">{children}</div>
      </form>
    </div>
  );
}

export function ListModal({ onCancel, onSave }: { onCancel: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <Shell title="New list" canSave={!!name.trim()} onCancel={onCancel} onSave={() => onSave(name.trim())}>
      <input
        autoFocus
        className="input input--title"
        placeholder="e.g. Costco run"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </Shell>
  );
}

export function CategoryModal({
  onCancel,
  onSave,
}: {
  onCancel: () => void;
  onSave: (c: { name: string; icon: IconKey; color: string }) => void;
}) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<IconKey>("star");
  const [color, setColor] = useState(COLORS[5]);
  const Preview = ICONS[icon];
  return (
    <Shell
      title="New category"
      canSave={!!name.trim()}
      onCancel={onCancel}
      onSave={() => onSave({ name: name.trim(), icon, color })}
    >
      <div className="cat-preview">
        <span className="blip" style={{ "--c": color, width: 44, height: 44 } as React.CSSProperties}>
          <Preview size={22} weight="fill" />
        </span>
        <input
          autoFocus
          className="input input--title"
          placeholder="Category name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <label className="field-label">Color</label>
      <div className="swatches">
        {COLORS.map((c) => (
          <button
            type="button"
            key={c}
            className={`swatch${c === color ? " is-on" : ""}`}
            style={{ background: c }}
            onClick={() => setColor(c)}
            aria-label={`Color ${c}`}
          />
        ))}
      </div>
      <label className="field-label">Icon</label>
      <div className="icon-grid">
        {ICON_KEYS.map((k) => {
          const I = ICONS[k];
          return (
            <button
              type="button"
              key={k}
              className={`icon-cell${k === icon ? " is-on" : ""}`}
              style={{ "--c": color } as React.CSSProperties}
              onClick={() => setIcon(k)}
              aria-label={k}
            >
              <I size={20} weight="fill" />
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

export function ConfirmModal({
  title,
  body,
  confirm,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="overlay overlay--center" onClick={onCancel}>
      <div className="dialog dialog--small dialog--confirm" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="confirm-btns">
          <button className="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn--danger-solid" onClick={onConfirm} autoFocus>
            {confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AccountModal({
  user,
  googleEnabled,
  syncStatus,
  onSignIn,
  onSignOut,
  home,
  onChangeHome,
  onReplay,
  onClose,
}: {
  user: { name?: string | null; email?: string | null; image?: string | null } | null;
  googleEnabled: boolean;
  syncStatus: "off" | "syncing" | "synced" | "error";
  onSignIn: () => void;
  onSignOut: () => void;
  home: Place | null;
  onChangeHome: () => void;
  onReplay: () => void;
  onClose: () => void;
}) {
  return (
    <div className="overlay overlay--center" onClick={onClose}>
      <div className="dialog dialog--small dialog--account" onClick={(e) => e.stopPropagation()}>
        <div className="account-head">
          <span className="account-avatar account-avatar--lg">
            {user?.image ? (
              <img src={user.image} alt="" referrerPolicy="no-referrer" />
            ) : (
              (user?.name?.[0] ?? "?").toUpperCase()
            )}
          </span>
          <div>
            <h2>{user ? user.name ?? "Signed in" : "Not signed in"}</h2>
            <p>{user ? user.email : "Tasks are stored on this device."}</p>
            {user && (
              <p className={`account-sync account-sync--${syncStatus}`}>
                {syncStatus === "synced"
                  ? "Tasks synced"
                  : syncStatus === "syncing"
                    ? "Syncing…"
                    : syncStatus === "error"
                      ? "Sync failed. Changes are kept on this device."
                      : ""}
              </p>
            )}
          </div>
        </div>
        <button className="account-home" onClick={onChangeHome}>
          <span className="ed-place-icon">
            <House size={16} strokeWidth={2.4} />
          </span>
          <span className="ed-place-text">
            <b>{home ? home.name : "Set your home"}</b>
            <small>{home ? home.address ?? "Home" : "Your map's starting point"}</small>
          </span>
          <span className="account-home-act">{home ? "Change" : "Set"}</span>
        </button>
        <div className="account-btns">
          {user ? (
            <button className="btn btn--ghost btn--block" onClick={onSignOut}>
              Sign out
            </button>
          ) : googleEnabled ? (
            <button className="btn btn--google btn--block" onClick={onSignIn}>
              <GoogleMark /> Sign in with Google to sync
            </button>
          ) : (
            <p className="account-fine">Sign-in isn&apos;t set up on this deployment.</p>
          )}
          <button className="btn btn--ghost btn--block" onClick={onReplay}>
            Replay intro
          </button>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function HomeModal({
  home,
  onCancel,
  onSave,
  onLocated,
}: {
  home: Place | null;
  onCancel: () => void;
  onSave: (home: Place | null) => void;
  onLocated: (at: LngLat) => void;
}) {
  const [picked, setPicked] = useState<Place | null>(home);
  return (
    <Shell title="Home" canSave={picked !== home} onCancel={onCancel} onSave={() => onSave(picked)}>
      <p className="home-hint">Your map starts here, and nearby places are found around it.</p>
      <HomePicker value={picked} onChange={setPicked} onCurrent={onLocated} />
    </Shell>
  );
}
