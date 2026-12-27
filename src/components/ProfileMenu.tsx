import { useState } from "react";
import { Bell, ChevronDown, LogOut, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { User } from "../App";

type Props = { user: User; onLogout: () => void };

export default function ProfileMenu({ user, onLogout }: Props) {
  const [open, setOpen] = useState(false);
  const displayLabel = user.username || user.name;
  const initial = displayLabel.trim().charAt(0).toUpperCase() || "U";

  return (
    <div className="profile-wrap">
      <button className="icon-btn" aria-label="Notifications"><Bell size={18} /></button>
      <button className="profile-trigger" onClick={() => setOpen(!open)}>
        <span className="avatar">{initial}</span>
        <span className="profile-name">{displayLabel}</span>
        <ChevronDown size={15} className={open ? "rotate" : ""} />
      </button>

      {open && (
        <div className="profile-menu">
          <div className="profile-menu-head">
            <span className="avatar large">{initial}</span>
            <div>
              <strong>{displayLabel}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <Link
            to="/account"
            className="profile-line"
            onClick={() => setOpen(false)}
          >
            <ShieldCheck size={16} /> <span>Account &amp; Security</span>
          </Link>
          <button className="logout-item" onClick={onLogout}><LogOut size={16} /> Logout</button>
        </div>
      )}
    </div>
  );
}