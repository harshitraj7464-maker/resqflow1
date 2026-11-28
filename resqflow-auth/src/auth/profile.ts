import type { SupabaseClient } from "@supabase/supabase-js";

export type Role = "user" | "admin";
export interface Session { id: string; name: string; email: string; role: Role }

export type ProfileFailure =
  | "network"     // request never reached Supabase
  | "config"      // Supabase rejected the API key
  | "schema"      // public.profiles does not exist in the connected project
  | "permission"  // RLS / JWT refused the read (an error was returned)
  | "recursion"   // an RLS policy on profiles calls itself
  | "missing"     // query succeeded but no row is visible for this user id
  | "bad-role"    // row found, role is not "user" or "admin"
  | "other";

export class ProfileLookupError extends Error {
  kind: ProfileFailure;
  code: string;
  constructor(kind: ProfileFailure, message: string, code = "") {
    super(message);
    this.name = "ProfileLookupError";
    this.kind = kind;
    this.code = code;
  }
}

/** Accepts "admin"/"user" in any letter case, ignoring stray whitespace. Anything else is not a role. */
export function normalizeRole(v: unknown): Role | null {
  if (typeof v !== "string") return null;
  const r = v.trim().toLowerCase();
  return r === "admin" || r === "user" ? r : null;
}

interface RawError { message?: string; code?: string }

/** Turns a PostgREST error into a specific, actionable message instead of a generic "profile not found". */
export function describeLookupError(err: RawError, host = ""): ProfileLookupError {
  const code = err.code ?? "";
  const msg = err.message ?? "Unknown error";
  const where = host ? ` (${host})` : "";

  if (code === "42P01" || code === "PGRST205" || /could not find the table/i.test(msg)) {
    return new ProfileLookupError("schema", `The "profiles" table was not found in the Supabase project this app is connected to${where}. Run supabase/schema.sql in that same project's SQL Editor.`, code);
  }
  if (code === "42P17" || /infinite recursion/i.test(msg)) {
    return new ProfileLookupError("recursion", `A row-level-security policy on public.profiles is calling itself (${code || "recursion"}). Re-run supabase/schema.sql; if it persists, remove custom policies on public.profiles that select from public.profiles directly.`, code);
  }
  if (/invalid api key|no api key/i.test(msg)) {
    return new ProfileLookupError("config", `Supabase rejected the API key${where}. Check VITE_SUPABASE_ANON_KEY (the anon public key) and restart the dev server.`, code);
  }
  if (code === "42501" || /^PGRST30[123]$/.test(code) || /jwt|permission denied/i.test(msg)) {
    return new ProfileLookupError("permission", `Supabase refused to let this account read its own profile (${code || msg}). Re-run supabase/schema.sql so the "read own profile" policy exists on public.profiles.`, code);
  }
  if (code === "" && /failed to fetch|networkerror|network request failed|load failed/i.test(msg)) {
    return new ProfileLookupError("network", `Could not reach Supabase${where}. Check your internet connection and VITE_SUPABASE_URL.`, code);
  }
  return new ProfileLookupError("other", `Could not load your profile: ${msg}${code ? ` (code ${code})` : ""}.`, code);
}

/**
 * Loads the profile row for the authenticated user's own id (the id comes from the Supabase
 * session, never hardcoded). Always goes through the signed-in client, so RLS still applies.
 * Throws ProfileLookupError for every failure so callers can show the real reason.
 */
export async function fetchProfile(
  client: Pick<SupabaseClient, "from">,
  id: string,
  fallbackEmail: string,
  host = "",
): Promise<Session> {
  // select("*") so a profiles table with slightly different optional columns (name/email) still loads.
  const { data, error } = await client.from("profiles").select("*").eq("id", id).maybeSingle();

  if (error) {
    console.error("[RESQFLOW] profile lookup failed", { userId: id, code: error.code, message: error.message, details: error.details, hint: error.hint });
    throw describeLookupError(error, host);
  }
  if (!data) {
    console.error("[RESQFLOW] profile lookup returned no row", { userId: id, host });
    throw new ProfileLookupError(
      "missing",
      `No profile row is visible for this account (user id ${id})${host ? ` on ${host}` : ""}. Either public.profiles has no row with this id, or row-level security is hiding it. Run supabase/diagnose-profile.sql, then re-run supabase/schema.sql.`,
    );
  }

  const row = data as Record<string, unknown>;
  const role = normalizeRole(row.role);
  if (!role) {
    throw new ProfileLookupError("bad-role", `This account's profile has an unrecognised role (${JSON.stringify(row.role)}). Expected "user" or "admin".`);
  }
  const email = typeof row.email === "string" && row.email ? row.email : fallbackEmail;
  const name = typeof row.name === "string" && row.name ? row.name : email;
  return { id, name, email, role };
}
