import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Logo } from "../components/ui";
import { useAuth, homeFor } from "../auth/AuthContext";

export default function Signup() {
  const { session, signup } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={homeFor(session.role)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (f.password.length < 6) return setErr("Password must be at least 6 characters.");
    if (f.password !== f.confirm) return setErr("Passwords do not match.");
    setBusy(true);
    try { await signup(f.name, f.email, f.password); nav("/portal", { replace: true }); }
    catch (x) { setErr(x instanceof Error ? x.message : "Sign up failed."); }
    finally { setBusy(false); }
  };
  const input = "mt-1 w-full rounded-lg border border-[#1f2c44] bg-[#0c1423] px-3 py-2.5 outline-none focus:border-blue-500";
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="min-h-screen">
      <nav className="mx-auto max-w-6xl p-4"><Logo /></nav>
      <form onSubmit={submit} className="card up mx-auto mt-8 w-full max-w-md space-y-4 p-6">
        <h1 className="text-2xl font-bold text-white">Create a user account</h1>
        <label className="block text-sm">Full name<input className={input} required autoComplete="name" value={f.name} onChange={set("name")} /></label>
        <label className="block text-sm">Email<input className={input} type="email" required autoComplete="email" value={f.email} onChange={set("email")} /></label>
        <label className="block text-sm">Password<input className={input} type="password" required autoComplete="new-password" value={f.password} onChange={set("password")} /></label>
        <label className="block text-sm">Confirm password<input className={input} type="password" required autoComplete="new-password" value={f.confirm} onChange={set("confirm")} /></label>
        {err && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Creating…" : "Sign up"}</button>
        <p className="text-center text-sm text-slate-400">Already have an account? <Link className="text-blue-400 hover:underline" to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
