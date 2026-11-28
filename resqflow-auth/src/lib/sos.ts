import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

export type Priority = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type Status = "Pending" | "Assigned" | "Resolved";
export interface SosRequest {
  id: string; ref: string; user_id: string; user_name: string; user_email: string;
  location_text: string; type: string; people: number; note: string;
  priority: Priority; status: Status; team: string;
  lat: number | null; lng: number | null; created_at: string; updated_at: string;
}
export const TYPES = ["Flood", "Flash flood", "Landslide", "Road collapse", "Medical emergency", "Food / water needed", "Other"];
export const PRI_COLOR: Record<Priority, string> = { CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#eab308", LOW: "#3b82f6" };
export const PRI_ORDER: Record<Priority, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export async function createRequest(r: { location_text: string; type: string; people: number; note: string; lat: number | null; lng: number | null }) {
  const { data, error } = await supabase.from("sos_requests").insert(r).select().single();
  if (error) throw new Error(error.message);
  return data as SosRequest;
}

export async function updateRequest(id: string, patch: { status?: Status; team?: string }) {
  const { error } = await supabase.from("sos_requests").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

// Row-level security decides what comes back: a user gets their own requests, an admin gets all of them.
export function useRequests() {
  const [list, setList] = useState<SosRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from("sos_requests").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) setError(error.message); else { setError(""); setList((data ?? []) as SosRequest[]); }
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    const ch = supabase.channel("sos-" + Math.random().toString(36).slice(2))
      .on("postgres_changes", { event: "*", schema: "public", table: "sos_requests" }, () => { reload(); })
      .subscribe();
    const poll = setInterval(reload, 20000); // fallback if realtime is unavailable
    return () => { clearInterval(poll); supabase.removeChannel(ch); };
  }, [reload]);

  return { list, loading, error, reload };
}
