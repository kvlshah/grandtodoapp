"use client";

import { House, LocateFixed, MapPin, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { getCurrentPosition, guessCenter, reverseGeocode, searchPlaces } from "@/lib/geo";
import type { LngLat, Place } from "@/lib/types";

/**
 * Choose a home: from the device's location, or by searching an address, area or city.
 * `onCurrent` also reports the live position when that route was used.
 */
export default function HomePicker({
  value,
  onChange,
  onCurrent,
}: {
  value: Place | null;
  onChange: (home: Place | null) => void;
  onCurrent?: (at: LngLat) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchPlaces(q, guessCenter(), ctrl.signal));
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
  }, [query]);

  const useCurrent = async () => {
    setLocating(true);
    setError(null);
    try {
      const at = await getCurrentPosition();
      onCurrent?.(at);
      const place = await reverseGeocode(at);
      onChange({ ...place, name: place.name === "Dropped pin" ? "Home" : place.name });
    } catch {
      setError("Couldn't get your location. Search for it instead.");
    } finally {
      setLocating(false);
    }
  };

  if (value)
    return (
      <div className="ed-place home-picked">
        <span className="ed-place-icon">
          <House size={16} strokeWidth={2.4} />
        </span>
        <span className="ed-place-text">
          <b>{value.name}</b>
          {value.address && <small>{value.address}</small>}
        </span>
        <button type="button" className="ed-close" onClick={() => onChange(null)} aria-label="Change home">
          <X size={16} />
        </button>
      </div>
    );

  const shown = query.trim().length >= 3 ? results : [];
  return (
    <div className="home-picker">
      <button type="button" className="btn btn--primary btn--block" onClick={useCurrent} disabled={locating}>
        <LocateFixed size={16} /> {locating ? "Finding you…" : "Use my current location"}
      </button>
      <div className="home-or">or search</div>
      <div className="ed-search">
        <Search size={16} />
        <input
          placeholder="Address, area or city"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          enterKeyHint="search"
          aria-label="Search for your home"
        />
        {searching && <span className="spinner" />}
      </div>
      {error && <p className="onboard-error">{error}</p>}
      {shown.length > 0 && (
        <ul className="ed-results">
          {shown.map((r, i) => (
            <li key={`${r.lng},${r.lat},${i}`}>
              <button
                type="button"
                onClick={() => {
                  onChange(r);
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
    </div>
  );
}
