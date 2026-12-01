"use client";

import { FolderOpen, MapPin, MapPinPlus } from "lucide-react";
import { useState } from "react";
import { signInWithGoogle, useAuth } from "@/lib/auth";
import type { LngLat, Place } from "@/lib/types";
import HomePicker from "./HomePicker";

const STEP_KEY = "grandtodo:onboard-step";

function savedStep(): number {
  try {
    return Number(sessionStorage.getItem(STEP_KEY)) || 0;
  } catch {
    return 0;
  }
}
function saveStep(n: number) {
  try {
    sessionStorage.setItem(STEP_KEY, String(n));
  } catch {
    /* ignore */
  }
}

export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** First-run walkthrough: account, then home. */
export default function Onboarding({
  googleEnabled,
  onLocated,
  onDone,
}: {
  googleEnabled: boolean;
  onLocated: (loc: LngLat) => void;
  onDone: (home: Place | null) => void;
}) {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const [step, setStepState] = useState(savedStep);
  const [home, setHome] = useState<Place | null>(null);
  const setStep = (n: number) => {
    saveStep(n);
    setStepState(n);
  };
  const firstName = user?.name?.split(" ")[0];

  const finish = () => {
    saveStep(0);
    onDone(home);
  };

  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-labelledby="onboard-title">
      <div className="onboard-card">
        <div className="onboard-steps" aria-hidden>
          {[0, 1].map((n) => (
            <span key={n} className={n <= step ? "is-on" : ""} />
          ))}
        </div>

        {step === 0 && (
          <>
            <p className="onboard-kicker">Welcome to</p>
            <h1 id="onboard-title" className="onboard-brand">
              Grand<span>Todo</span>App
            </h1>
            <p className="onboard-lead">Your to-dos, pinned on a map of the city you live in.</p>
            <ul className="onboard-feats">
              <li>
                <span className="onboard-feat-icon">
                  <MapPin size={16} strokeWidth={2.4} />
                </span>
                Pin tasks to real places and set a waypoint
              </li>
              <li>
                <span className="onboard-feat-icon">
                  <FolderOpen size={16} strokeWidth={2.4} />
                </span>
                Categories with lists inside them
              </li>
              <li>
                <span className="onboard-feat-icon">
                  <MapPinPlus size={16} strokeWidth={2.4} />
                </span>
                Find places to play, explore, shop and eat nearby
              </li>
            </ul>
            <div className="onboard-actions">
              {user ? (
                <>
                  <p className="onboard-signed">
                    {user.image && <img src={user.image} alt="" width={22} height={22} referrerPolicy="no-referrer" />}
                    Signed in as <b>{user.name ?? user.email}</b>
                  </p>
                  <button className="btn btn--primary btn--block" onClick={() => setStep(1)}>
                    Continue
                  </button>
                </>
              ) : (
                <>
                  {googleEnabled && (
                    <button
                      className="btn btn--google btn--block"
                      disabled={!ready}
                      onClick={() => {
                        saveStep(1);
                        signInWithGoogle();
                      }}
                    >
                      <GoogleMark /> Continue with Google
                    </button>
                  )}
                  <button
                    className={`btn btn--block ${googleEnabled ? "btn--ghost" : "btn--primary"}`}
                    onClick={() => setStep(1)}
                  >
                    {googleEnabled ? "Continue without an account" : "Get started"}
                  </button>
                  <p className="onboard-fine">
                    {googleEnabled ? "Sign in to sync tasks across devices." : "Your tasks are stored on this device."}
                  </p>
                </>
              )}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <p className="onboard-kicker">{firstName ? `Hi ${firstName}` : "Step 2"}</p>
            <h1 id="onboard-title" className="onboard-title">
              Where&apos;s home?
            </h1>
            <p className="onboard-lead">
              Your map starts here, and nearby places are found around it. Change it any time from your account.
            </p>
            <div className="onboard-home">
              <HomePicker value={home} onChange={setHome} onCurrent={onLocated} />
            </div>
            <div className="onboard-actions">
              {home && (
                <button className="btn btn--primary btn--block" onClick={finish}>
                  Open the map
                </button>
              )}
              {!home && (
                <button className="link onboard-back" onClick={finish}>
                  Skip for now
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
