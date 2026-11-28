import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { supabase, supabaseHost } from "../lib/supabase";
import { fetchProfile } from "./profile";
import type { Role, Session } from "./profile";

export type { Role, Session } from "./profile";
interface Ctx {
  session: Session | null; ready: boolean;
  /** Why the last automatic (page-load) profile lookup failed, if it did. Empty otherwise. */
  authError: string;
  login: (email: string, password: string, role: Role) => Promise<Session>;
  signup: (name: string, email: string, password: string) => Promise<Session>;
  logout: () => Promise<void>;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);
export const homeFor = (r: Role) => (r === "admin" ? "/dashboard" : "/portal");

// Always looks up the profile by the signed-in user's own id, through the authenticated client (RLS applies).
const lookup = (id: string, email: string) => fetchProfile(supabase, id, email, supabaseHost);
const dropSession = () => supabase.auth.signOut().catch(() => undefined);
const messageOf = (x: unknown, fallback: string) => (x instanceof Error ? x.message : fallback);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const busy = useRef(false); // while logging in or signing up, login() sets the session itself

  useEffect(() => {
    let alive = true;
    const sync = async (u: { id: string; email?: string } | null) => {
      if (busy.current) return;
      let s: Session | null = null;
      let err = "";
      if (u) {
        // A failed lookup is reported, not mistaken for "no profile"; the Supabase session is left alone
        // so a temporary network/RLS problem does not silently sign the person out for good.
        try { s = await lookup(u.id, u.email ?? ""); }
        catch (x) { err = messageOf(x, "Could not load your profile."); }
      }
      if (alive) { setSession(s); setAuthError(err); setReady(true); }
    };
    supabase.auth.getSession().then(({ data }) => sync(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => { setTimeout(() => sync(sess?.user ?? null), 0); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const value: Ctx = {
    session, ready, authError,
    login: async (email, password, role) => {
      busy.current = true; setAuthError("");
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
        let s: Session;
        try { s = await lookup(data.user.id, email.trim()); }
        catch (x) { await dropSession(); throw x; } // the real reason (RLS, missing table, network, ...) reaches the form
        if (s.role !== role) {
          await dropSession();
          throw new Error(role === "admin" ? "This account is not an admin account. Use the User tab." : "This is an admin account. Use the Admin tab.");
        }
        setSession(s); return s;
      } finally { busy.current = false; }
    },
    signup: async (name, email, password) => {
      busy.current = true; setAuthError("");
      try {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } });
        if (error) throw new Error(error.message);
        if (!data.session || !data.user) throw new Error("Email confirmation is still ON in Supabase. Turn off \"Confirm email\" (Authentication > Sign In / Providers > Email), then try again.");
        let s: Session;
        try { s = await lookup(data.user.id, email.trim()); }
        catch (x) { await dropSession(); throw x; }
        setSession(s); return s;
      } finally { busy.current = false; }
    },
    logout: async () => { await supabase.auth.signOut(); setSession(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { session, ready } = useAuth();
  if (!ready) return <div className="grid min-h-screen place-items-center text-slate-400">Loading…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (session.role !== role) return <Navigate to={homeFor(session.role)} replace />;
  return <>{children}</>;
}
