import { FormEvent, useState } from "react";
import { Logo } from "../components/ui";
import { PickerMap, Pin } from "../components/maps";
import { useAuth } from "../auth/AuthContext";
import { createRequest, PRI_COLOR, TYPES, useRequests } from "../lib/sos";

export default function UserPortal() {
  const { session, logout } = useAuth();
  const { list, loading, error: listError, reload } = useRequests();
  const [f, setF] = useState({ loc: "", type: TYPES[0], ppl: 1, note: "" });
  const [pin, setPin] = useState<Pin | null>(null);
  const [fly, setFly] = useState(0);
  const [geoMsg, setGeoMsg] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) return setGeoMsg("Location is not supported in this browser. Tap the map instead.");
    setGeoMsg("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      p => { setPin({ lat: p.coords.latitude, lng: p.coords.longitude }); setFly(n => n + 1); setGeoMsg("Location pinned. Tap the map to adjust it."); },
      () => setGeoMsg("Could not get your location. Allow location access, or tap the map to drop a pin."),
      { enableHighAccuracy: true, timeout: 10000 });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null);
    if (!pin && !f.loc.trim()) return setMsg({ ok: false, text: "Add a place name or drop a pin on the map." });
    setBusy(true);
    try {
      const r = await createRequest({
        location_text: f.loc.trim() || "Pinned location", type: f.type,
        people: Math.max(1, Math.floor(f.ppl) || 1), note: f.note.trim(),
        lat: pin?.lat ?? null, lng: pin?.lng ?? null,
      });
      setMsg({ ok: true, text: `Request ${r.ref} sent to the operations center.` });
      setF({ loc: "", type: TYPES[0], ppl: 1, note: "" }); setPin(null); setGeoMsg("");
      reload();
    } catch (x) { setMsg({ ok: false, text: x instanceof Error ? x.message : "Could not send the request." }); }
    finally { setBusy(false); }
  };

  const input = "mt-1 w-full rounded-lg border border-[#1f2c44] bg-[#0c1423] px-3 py-2.5 outline-none focus:border-blue-500";
  return (
    <div className="min-h-screen">
      <nav className="mx-auto flex max-w-5xl items-center justify-between p-4"><Logo />
        <div className="flex items-center gap-3 text-sm"><span className="hidden text-slate-400 sm:inline">{session?.name}</span><button className="btn2" onClick={logout}>Log out</button></div></nav>
      <main className="mx-auto grid max-w-5xl gap-4 px-4 pb-16 md:grid-cols-2">
        <form onSubmit={submit} className="card space-y-4 p-5">
          <h2 className="text-xl font-bold text-white">Request help</h2>
          <div>
            <div className="flex items-center justify-between text-sm"><span>Where are you?</span>
              <button type="button" className="text-blue-400 hover:underline" onClick={locate}>Use my current location</button></div>
            <div className="mt-2"><PickerMap pin={pin} onPick={setPin} fly={fly} /></div>
            <p className="mt-1 text-xs text-slate-400">{geoMsg || "Tap the map to drop a pin, or use your current location."}</p>
          </div>
          <label className="block text-sm">Place name or landmark<input className={input} maxLength={300} placeholder="Area, landmark or road" value={f.loc} onChange={e => setF({ ...f, loc: e.target.value })} /></label>
          <label className="block text-sm">Type of emergency<select className={input} value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
          <label className="block text-sm">People affected<input className={input} type="number" min={1} max={100000} required value={f.ppl} onChange={e => setF({ ...f, ppl: Number(e.target.value) })} /></label>
          <label className="block text-sm">Details<textarea className={input} rows={3} maxLength={1000} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></label>
          {msg && <p role="alert" className={"rounded-lg border px-3 py-2 text-sm " + (msg.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-red-500/40 bg-red-500/10 text-red-300")}>{msg.text}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Send SOS request"}</button>
          <p className="text-xs text-slate-500">In a life-threatening emergency call 112 first. This app does not replace emergency services.</p>
        </form>
        <section className="card p-5">
          <h2 className="text-xl font-bold text-white">My requests</h2>
          {listError && <p className="mt-3 text-sm text-red-300">{listError}</p>}
          {!listError && loading && <p className="mt-3 text-sm text-slate-400">Loading…</p>}
          {!loading && !listError && list.length === 0 && <p className="mt-3 text-sm text-slate-400">No requests yet.</p>}
          <ul className="mt-3 space-y-2">{list.map(r => (
            <li key={r.id} className="rounded-lg border border-[#1f2c44] bg-[#0c1423] p-3 text-sm">
              <div className="flex items-center justify-between gap-2"><b className="text-white">{r.ref} · {r.type}</b>
                <span className="rounded border px-2 py-0.5 text-[10px] font-semibold" style={{ color: PRI_COLOR[r.priority], borderColor: PRI_COLOR[r.priority] }}>{r.priority}</span></div>
              <div className="mt-1 text-slate-400">{r.location_text} · {r.people} people · {new Date(r.created_at).toLocaleString()}</div>
              <div className="mt-1 text-xs text-slate-300">Status: <b className={r.status === "Resolved" ? "text-emerald-300" : r.status === "Assigned" ? "text-blue-300" : "text-amber-300"}>{r.status}</b>{r.team ? ` · Responder: ${r.team}` : ""}</div>
            </li>))}</ul>
        </section>
      </main>
    </div>
  );
}
