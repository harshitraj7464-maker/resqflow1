import { Link } from "react-router-dom";
import { Logo } from "../components/ui";
import { useAuth, homeFor } from "../auth/AuthContext";
const F = [["Live SOS triage", "Reports ranked Critical to Low so teams see what matters first."], ["Real-time map", "Every request with a location appears on the map the moment it is sent."], ["Status you can follow", "People who ask for help see when a responder is assigned and when it is resolved."]];
export default function Landing() {
  const { session } = useAuth();
  const cta = session
    ? <Link className="btn" to={homeFor(session.role)}>{session.role === "admin" ? "Open dashboard" : "My portal"}</Link>
    : <><Link className="btn2" to="/login">Log in</Link><Link className="btn" to="/signup">Sign up</Link></>;
  return (
    <div className="min-h-screen">
      <nav className="mx-auto flex max-w-6xl items-center justify-between p-4"><Logo />
        <div className="flex gap-2">{cta}</div></nav>
      <section className="up mx-auto max-w-4xl px-4 pb-10 pt-16 text-center">
        <span className="rounded-full border border-blue-500/40 bg-blue-500/10 px-3 py-1 text-xs text-blue-300">SW-01 · Disaster Tech / Cloud</span>
        <h1 className="mt-5 text-4xl font-bold text-white sm:text-6xl">Coordinating disaster relief.<br /><span className="text-blue-400">Optimizing response.</span></h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-slate-400">Saving time when every second matters.</p>
        <div className="mt-8 flex justify-center gap-3">{cta}</div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-16 sm:grid-cols-3">
        {F.map(([t, d]) => <div key={t} className="card p-5"><h3 className="font-semibold text-white">{t}</h3><p className="mt-1 text-sm text-slate-400">{d}</p></div>)}
      </section>
      <footer className="pb-8 text-center text-xs text-slate-500">In a life-threatening emergency call 112. RESQFLOW does not replace emergency services.</footer>
    </div>
  );
}
