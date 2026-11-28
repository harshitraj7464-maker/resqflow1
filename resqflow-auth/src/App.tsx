import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import UserPortal from "./pages/UserPortal";
import Dashboard from "./pages/Dashboard";
import { RequireRole } from "./auth/AuthContext";
import { configured } from "./lib/supabase";
export default function App() {
  if (!configured) return (
    <div className="grid min-h-screen place-items-center p-6"><div className="card max-w-lg p-6 text-sm text-slate-300">
      <h1 className="text-xl font-bold text-white">Setup needed</h1>
      <p className="mt-2">Supabase is not connected yet. Copy <b>.env.example</b> to <b>.env</b>, fill in <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b>, then restart <b>npm run dev</b>. Full steps are in README.md.</p>
    </div></div>
  );
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/portal" element={<RequireRole role="user"><UserPortal /></RequireRole>} />
      <Route path="/dashboard" element={<RequireRole role="admin"><Dashboard /></RequireRole>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
