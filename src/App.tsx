import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import FeaturePage from "./pages/FeaturePage";
import { TwinProvider } from "./context/TwinContext";
import { supabase, supabaseConfigured } from "./lib/supabase";

export type User = {
  id?: string;
  name: string;
  email: string;
};

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved =
      localStorage.getItem("futuresync_user") ||
      sessionStorage.getItem("futuresync_user");
    return saved ? (JSON.parse(saved) as User) : null;
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem("futuresync_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("futuresync_user");
      sessionStorage.removeItem("futuresync_user");
    }
  }, [user]);

  useEffect(() => {
    if (!supabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u?.email) {
        setUser({
          id: u.id,
          name:
            (u.user_metadata?.name as string | undefined) ||
            u.email.split("@")[0] ||
            "User",
          email: u.email,
        });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user;
      if (u?.email) {
        setUser({
          id: u.id,
          name:
            (u.user_metadata?.name as string | undefined) ||
            u.email.split("@")[0] ||
            "User",
          email: u.email,
        });
      } else if (event === "SIGNED_OUT") {
        setUser(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const logout = () => {
    if (supabaseConfigured && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    setUser(null);
  };

  return (
    <TwinProvider userId={user?.id} userEmail={user?.email}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login onLogin={setUser} />} />
        <Route path="/signup" element={user ? <Navigate to="/dashboard" replace /> : <Signup onSignup={setUser} />} />
        <Route
          path="/dashboard"
          element={user ? <Dashboard user={user} onLogout={logout} /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/:feature"
          element={user ? <FeaturePage user={user} onLogout={logout} /> : <Navigate to="/login" replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </TwinProvider>
  );
}
