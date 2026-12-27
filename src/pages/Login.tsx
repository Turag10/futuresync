import { FormEvent, useState } from "react";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import type { User } from "../App";
import { supabase, supabaseConfigured } from "../lib/supabase";
import { authenticateLocalAccount } from "../lib/authStore";

type Props = { onLogin: (user: User, remember?: boolean) => void };

export default function Login({ onLogin }: Props) {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const handleForgotPassword = async (e: React.MouseEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!identifier.trim() || !identifier.includes("@")) {
      return setError("Enter your email address first to receive a password reset link.");
    }
    if (!supabaseConfigured || !supabase) {
      return setNotice("Password reset emails require Supabase Auth configuration.");
    }
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(identifier.trim(), {
      redirectTo: window.location.origin,
    });
    if (resetErr) return setError(resetErr.message);
    setNotice("Password reset link sent! Check your email inbox.");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!identifier.trim() || !password) {
      return setError("Please enter your username (or email) and password.");
    }

    if (supabaseConfigured && supabase) {
      setLoading(true);
      let loginEmail = identifier.trim();
      if (!loginEmail.includes("@")) {
        // Resolve username to email via profiles? Fall back to error if email not used
        setLoading(false);
        return setError("Please enter your account email address to sign in with Supabase.");
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });
      setLoading(false);

      if (authError) {
        return setError(authError.message);
      }

      const u = data.user;
      if (u?.email) {
        const username =
          (u.user_metadata?.username as string | undefined) ||
          (u.user_metadata?.name as string | undefined) ||
          u.email.split("@")[0] ||
          "User";
        onLogin(
          {
            id: u.id,
            username,
            name: (u.user_metadata?.name as string | undefined) || username,
            email: u.email,
          },
          remember
        );
        navigate("/dashboard");
      }
      return;
    }

    // Verified local profile database (requires matching registered username/email + password hash)
    try {
      setLoading(true);
      const account = await authenticateLocalAccount(identifier, password);
      onLogin(account, remember);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-visual">
        <Logo />
        <div className="auth-visual-content">
          <div className="eyebrow">FUTURESYNC</div>
          <h1>Sync Your Future</h1>
          <p>Discover your career path, build your skills, and connect with opportunities that shape your future.</p>
        </div>
      </div>
      <div className="auth-panel">
        <Link className="back-home" to="/">← Back to home</Link>
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-title">
            <span className="mini-star">✦</span>
            <div><h2>Welcome Back!</h2><p>Login with your username and password</p></div>
          </div>
          <label>Username or Email</label>
          <div className="input-wrap">
            <UserRound size={17} />
            <input
              type="text"
              placeholder="Enter your username or email"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
            />
          </div>
          <label>Password</label>
          <div className="input-wrap"><LockKeyhole size={17} /><input type={show ? "text" : "password"} placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} /><button type="button" className="input-icon-btn" onClick={() => setShow(!show)}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>
          <div className="auth-row">
            <label className="remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{" "}
              Remember me
            </label>
            <a href="#forgot" onClick={handleForgotPassword}>Forgot Password?</a>
          </div>
          {error && <div className="form-error">{error}</div>}
          {notice && <div className="form-success" style={{ color: "#34d399", fontSize: "0.9rem", marginBottom: "0.75rem" }}>{notice}</div>}
          <button className="gradient-btn full" type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
          <div className="or"><span>Or</span></div>
          <p className="switch-auth">Don't have an account? <Link to="/signup">Sign Up</Link></p>
        </form>
      </div>
    </div>
  );
}
