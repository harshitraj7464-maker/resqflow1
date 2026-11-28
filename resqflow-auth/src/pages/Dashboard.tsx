import { useEffect, useMemo, useState } from "react";
import { Logo } from "../components/ui";
import { AdminMap } from "../components/maps";
import { useAuth } from "../auth/AuthContext";
import { PRI_COLOR, PRI_ORDER, SosRequest, Status, updateRequest, useRequests } from "../lib/sos";

const FILTERS: ("All" | Status)[] = ["All", "Pending", "Assigned", "Resolved"];

export default function Dashboard() {
  const { session, logout } = useAuth();
  const { list, loading, error, reload } = useRequests();
  const [filter, setFilter] = useState<"All" | Status>("All");
  const [selId, setSelId] = useState<string | null>(null);
  const [team, setTeam] = useState("");
  const [busy, setBusy] = useState(false);
  const [actErr, setActErr] = useState("");

  const sel = list.find(r => r.id === selId) ?? null;
  useEffect(() => { setTeam(sel?.team ?? ""); setActErr(""); }, [sel?.id, sel?.team]);

  const open = list.filter(r => r.status !== "Resolved");
  const stats: [string, number, string][] = [
    ["Total", list.length, "#93c5fd"], ["Pending", list.filter(r => r.status === "Pending").length, "#fbbf24"],
    ["Critical (open)", open.filter(r => r.priority === "CRITICAL").length, "#ef4444"],
    ["Assigned", list.filter(r => r.status === "Assigned").length, "#60a5fa"], ["Resolved", list.filter(r => r.status === "Resolved").length, "#34d399"],
  ];
  const shown = useMemo(() => list.filter(r => filter === "All" || r.status === filter).sort((a, b) =>
    (a.status === "Resolved" ? 1 : 0) - (b.status === "Resolved" ? 1 : 0) || PRI_ORDER[a.priority] - PRI_ORDER[b.priority] || b.created_at.localeCompare(a.created_at)), [list, filter]);

  const act = async (patch: { status?: Status; team?: string }) => {
    if (!sel) return; setBusy(true); setActErr("");
    try { await updateRequest(sel.id, patch); await reload(); }
    catch (x) { setActErr(x instanceof Error ? x.message : "Update failed."); }
    finally { setBusy(false); }
  };
  const input = "w-full rounded-lg border border-[#1f2c44] bg-[#0c1423] px-3 py-2 outline-none focus:border-blue-500";
  const row = (r: SosRequest) => (
    <li key={r.id}><button onClick={() => setSelId(r.id)} className={"w-full rounded-lg border p-3 text-left text-sm transition " + (r.id === selId ? "border-blue-500 bg-[#16233a]" : "border-[#1f2c44] bg-[#0c1423] hover:bg-[#122036]")}>
      <div className="flex items-center justify-between gap-2"><b className="text-white">{r.ref} · {r.type}</b>
        <span className="rounded border px-2 py-0.5 text-[10px] font-semibold" style={{ color: PRI_COLOR[r.priority], borderColor: PRI_COLOR[r.priority] }}>{r.priority}</span></div>
      <div className="mt-1 text-slate-400">{r.location_text} · {r.people} people</div>
      <div className="mt-1 text-xs text-slate-500">{r.status}{r.lat == null ? " · no map position" : ""} · {new Date(r.created_at).toLocaleString()}</div>
    </button></li>);

  return (
    <div className="min-h-screen">
      <nav className="mx-auto flex max-w-7xl items-center justify-between p-4"><Logo />
        <div className="flex items-center gap-3 text-sm"><span className="hidden text-slate-400 sm:inline">{session?.name} · Admin</span><button className="btn2" onClick={logout}>Log out</button></div></nav>
      <main className="mx-auto max-w-7xl space-y-4 px-4 pb-16">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{stats.map(([l, n, c]) =>
          <div key={l} className="card p-4"><div className="text-xs text-slate-400">{l}</div><div className="mt-1 text-3xl font-bold" style={{ color: c }}>{n}</div></div>)}</div>
        {error && <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <div className="card overflow-hidden"><AdminMap requests={list} selectedId={selId} onSelect={setSelId} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#1f2c44] px-3 py-2 text-[11px] text-slate-400">
            {(Object.keys(PRI_COLOR) as (keyof typeof PRI_COLOR)[]).map(p => <span key={p}><b style={{ color: PRI_COLOR[p] }}>●</b> {p}</span>)}<span><b className="text-slate-500">●</b> Resolved</span></div></div>
        <div className="grid gap-4 lg:grid-cols-5">
          <section className="card p-4 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold text-white">SOS requests</h2>
              <div className="flex gap-1">{FILTERS.map(x => <button key={x} onClick={() => setFilter(x)} className={"rounded-md px-3 py-1 text-xs font-semibold " + (filter === x ? "bg-blue-600 text-white" : "bg-[#16233a] text-slate-300 hover:bg-[#1d3358]")}>{x}</button>)}</div></div>
            {loading && <p className="mt-3 text-sm text-slate-400">Loading…</p>}
            {!loading && shown.length === 0 && <p className="mt-3 text-sm text-slate-400">{list.length === 0 ? "No SOS requests yet. Requests sent by users appear here instantly." : "No requests match this filter."}</p>}
            <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto pr-1">{shown.map(row)}</ul>
          </section>
          <section className="card p-4 lg:col-span-2">
            <h2 className="text-lg font-bold text-white">Details</h2>
            {!sel ? <p className="mt-3 text-sm text-slate-400">Select a request from the list or the map.</p> : (
              <div className="mt-3 space-y-3 text-sm">
                <div><b className="text-white">{sel.ref} · {sel.type}</b> <span className="ml-1 text-xs font-semibold" style={{ color: PRI_COLOR[sel.priority] }}>{sel.priority}</span></div>
                <dl className="space-y-1 text-slate-300">
                  <div><dt className="inline text-slate-500">Location: </dt><dd className="inline">{sel.location_text}</dd></div>
                  {sel.lat != null && sel.lng != null && <div><dt className="inline text-slate-500">Coordinates: </dt><dd className="inline">{sel.lat.toFixed(5)}, {sel.lng.toFixed(5)} · <a className="text-blue-400 hover:underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${sel.lat}&mlon=${sel.lng}#map=16/${sel.lat}/${sel.lng}`}>open map</a></dd></div>}
                  <div><dt className="inline text-slate-500">People affected: </dt><dd className="inline">{sel.people}</dd></div>
                  <div><dt className="inline text-slate-500">From: </dt><dd className="inline">{sel.user_name || "User"}{sel.user_email ? ` · ${sel.user_email}` : ""}</dd></div>
                  <div><dt className="inline text-slate-500">Sent: </dt><dd className="inline">{new Date(sel.created_at).toLocaleString()}</dd></div>
                  {sel.note && <div><dt className="text-slate-500">Details</dt><dd className="whitespace-pre-wrap">{sel.note}</dd></div>}
                  <div><dt className="inline text-slate-500">Status: </dt><dd className="inline font-semibold">{sel.status}</dd></div>
                </dl>
                {sel.status !== "Resolved" && (<label className="block text-xs text-slate-400">Responder / team
                  <input className={input + " mt-1"} maxLength={120} placeholder="e.g. NDRF Team 3, Rahul (volunteer)" value={team} onChange={e => setTeam(e.target.value)} /></label>)}
                {actErr && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-red-300">{actErr}</p>}
                <div className="flex flex-wrap gap-2">
                  {sel.status !== "Resolved" && <button className="btn" disabled={busy || !team.trim()} onClick={() => act({ status: "Assigned", team: team.trim() })}>{sel.status === "Assigned" ? "Update responder" : "Assign"}</button>}
                  {sel.status !== "Resolved" && <button className="btn2" disabled={busy} onClick={() => act({ status: "Resolved" })}>Mark resolved</button>}
                  {sel.status === "Assigned" && <button className="btn2" disabled={busy} onClick={() => act({ status: "Pending", team: "" })}>Back to pending</button>}
                  {sel.status === "Resolved" && <button className="btn2" disabled={busy} onClick={() => act({ status: sel.team ? "Assigned" : "Pending" })}>Reopen</button>}
                </div>
              </div>)}
          </section>
        </div>
      </main>
    </div>
  );
}
