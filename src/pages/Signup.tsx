import { FormEvent, useState } from "react";
import { AtSign, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import type { User } from "../App";
import { supabase, supabaseConfigured } from "../lib/supabase";
import { registerLocalAccount } from "../lib/authStore";

type Props = { onSignup: (user: User) => void };

export default function Signup({ onSignup }: Props) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const cleanPass = password.trim();
    const cleanConfirm = confirm.trim();
    if (!name.trim() || !username.trim() || !email.trim() || !cleanPass || !cleanConfirm) {
      return setError("Please complete all fields.");
    }
    if (username.trim().length < 3) {
      return setError("Username must be at least 3 characters.");
    }
    if (cleanPass.length < 6) {
      return setError("Password must be at least 6 characters.");
    }
    if (cleanPass !== cleanConfirm) {
      return setError("Passwords do not match.");
    }

    if (supabaseConfigured && supabase) {
      setLoading(true);
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password: cleanPass,
        options: {
          data: { name: name.trim(), username: username.trim() },
        },
      });
      setLoading(false);

      if (authError) {
        return setError(authError.message);
      }

      if (data.session?.user?.email) {
        onSignup({
          id: data.session.user.id,
          username: username.trim(),
          name: name.trim(),
          email: data.session.user.email,
        });
        navigate("/dashboard");
      } else {
        setNotice("Account created! Please check your email to confirm, then log in.");
      }
      return;
    }

    // Save real hashed account profile to local database
    try {
      setLoading(true);
      const account = await registerLocalAccount({
        name,
        username,
        email,
        password: cleanPass,
      });
      onSignup(account);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-visual">
        <Logo />
        <div className="auth-visual-content">
          <div className="eyebrow">START TODAY</div>
          <h1>Sync Your Future</h1>
          <p>Create your FutureSync account and turn your goals, habits and daily actions into measurable progress.</p>
        </div>
      </div>
      <div className="auth-panel">
        <Link className="back-home" to="/">← Back to home</Link>
        <form className="auth-card signup-card" onSubmit={submit}>
          <div className="auth-title"><span className="mini-star">✦</span><div><h2>Create Your Account</h2><p>Join FutureSync and save your personal profile.</p></div></div>
          <label>Full Name</label>
          <div className="input-wrap"><UserRound size={17}/><input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name"/></div>
          <label>Username</label>
          <div className="input-wrap"><AtSign size={17}/><input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Choose a unique username (e.g. turag10)"/></div>
          <label>Email Address</label>
          <div className="input-wrap"><Mail size={17}/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Enter your email"/></div>
          <label>Password</label>
          <div className="input-wrap"><LockKeyhole size={17}/><input type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Create a password (min 6 chars)"/><button type="button" className="input-icon-btn" onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          <label>Confirm Password</label>
          <div className="input-wrap"><LockKeyhole size={17}/><input type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Confirm your password"/><button type="button" className="input-icon-btn" onClick={()=>setShowConfirmPassword(!showConfirmPassword)}>{showConfirmPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          {error && <div className="form-error">{error}</div>}
          {notice && <div className="form-success" style={{ color: "#34d399", fontSize: "0.9rem", marginBottom: "0.75rem" }}>{notice}</div>}
          <button className="gradient-btn full" type="submit" disabled={loading}>
            {loading ? "Creating Account..." : "Create Account"}
          </button>
          <p className="switch-auth">Already have an account? <Link to="/login">Login</Link></p>
        </form>
      </div>
    </div>
  );
}
