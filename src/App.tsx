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
  username?: string;
  name: string;
  email: string;
};

const USER_STORAGE_KEY = "futuresync_user";

function readStoredUser(): User | null {
  try {
    // Prefer sessionStorage (non-remembered session) over localStorage
    const raw =
      sessionStorage.getItem(USER_STORAGE_KEY) ||
      localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    // Only trust stored user immediately when Supabase isn't configured;
    // when Supabase IS configured, wait for a verified session check below
    // so stale localStorage entries never auto-log users in.
    if (supabaseConfigured) return null;
    return sessionStorage.getItem(USER_STORAGE_KEY) ? readStoredUser() : null;
  });
  const [authReady, setAuthReady] = useState(!supabaseConfigured);

  const handleLogin = (nextUser: User, remember = false) => {
    setUser(nextUser);
    try {
      sessionStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      if (remember) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
      } else {
        sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
      }
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (!supabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        const u = data.session?.user;
        if (u?.email) {
          setUser({
            id: u.id,
            username:
              (u.user_metadata?.username as string | undefined) ||
              (u.user_metadata?.name as string | undefined) ||
              u.email.split("@")[0] ||
              "User",
            name:
              (u.user_metadata?.name as string | undefined) ||
              u.email.split("@")[0] ||
              "User",
            email: u.email,
          });
        } else {
          // Clear any stale cached login if no real Supabase session exists
          localStorage.removeItem(USER_STORAGE_KEY);
          sessionStorage.removeItem(USER_STORAGE_KEY);
          setUser(null);
        }
      })
      .finally(() => setAuthReady(true));

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user;
      if (u?.email) {
        setUser({
          id: u.id,
          username:
            (u.user_metadata?.username as string | undefined) ||
            (u.user_metadata?.name as string | undefined) ||
            u.email.split("@")[0] ||
            "User",
          name:
            (u.user_metadata?.name as string | undefined) ||
            u.email.split("@")[0] ||
            "User",
          email: u.email,
        });
      } else if (event === "SIGNED_OUT") {
        localStorage.removeItem(USER_STORAGE_KEY);
        sessionStorage.removeItem(USER_STORAGE_KEY);
        setUser(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const logout = () => {
    if (supabaseConfigured && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  };

  if (!authReady) {
    return null;
  }

  return (
    <TwinProvider userId={user?.id} userEmail={user?.email}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login onLogin={handleLogin} />}
        />
        <Route
          path="/signup"
          element={user ? <Navigate to="/dashboard" replace /> : <Signup onSignup={handleLogin} />}
        />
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
