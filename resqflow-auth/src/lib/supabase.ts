import { createClient } from "@supabase/supabase-js";

// Trim stray spaces/newlines that often sneak in when pasting keys into .env or Vercel.
const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const url = clean(import.meta.env.VITE_SUPABASE_URL);
const key = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

function parseUrl(v: string): URL | null {
  try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:" ? u : null; } catch { return null; }
}
const parsed = parseUrl(url);

// A malformed URL would make createClient throw and blank the page; treat it as "not configured" instead.
export const configured = Boolean(parsed && key);
// Shown in login errors so you can confirm the app is talking to the same project you ran schema.sql in.
export const supabaseHost = parsed ? parsed.host : "";
// Placeholder values keep the app loadable so we can show a setup screen instead of crashing.
export const supabase = createClient(parsed ? url : "http://localhost", key || "missing-key");
