"use client";

import type { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { supabase } from "./supabase";

export type Account = { id: string; name: string | null; email: string | null; image: string | null };

const toAccount = (u: User | null | undefined): Account | null =>
  u
    ? {
        id: u.id,
        name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? null,
        email: u.email ?? null,
        image: u.user_metadata?.avatar_url ?? u.user_metadata?.picture ?? null,
      }
    : null;

type AuthState = { user: Account | null; ready: boolean };

export const useAuth = create<AuthState>(() => ({ user: null, ready: !supabase }));

if (supabase && typeof window !== "undefined") {
  supabase.auth.getSession().then(({ data }) => useAuth.setState({ user: toAccount(data.session?.user), ready: true }));
  supabase.auth.onAuthStateChange((_event, session) => useAuth.setState({ user: toAccount(session?.user), ready: true }));
}

export const authEnabled = !!supabase;

export async function signInWithGoogle() {
  if (!supabase) return;
  await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + "/" },
  });
}

export async function signOutUser() {
  await supabase?.auth.signOut();
}
