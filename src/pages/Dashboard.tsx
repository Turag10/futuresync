import {
  ArrowUpRight,
  BookOpen,
  Brain,
  CheckSquare,
  Dumbbell,
  Flame,
  Goal,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { User } from "../App";
import DashboardShell from "../components/DashboardShell";
import NextActionPredictor from "../components/NextActionPredictor";
import ProductivityChart from "../components/ProductivityChart";
import LiveTimeline from "../components/LiveTimeline";
import { useTwin } from "../context/TwinContext";

type Props = { user: User; onLogout: () => void };

export default function Dashboard({ user, onLogout }: Props) {
  const { data, metrics, syncStatus } = useTwin();

  const syncLabel =
    syncStatus === "synced"
      ? "● Cloud Synced (Supabase)"
      : syncStatus === "syncing"
      ? "◐ Syncing to Cloud..."
      : syncStatus === "offline"
      ? "● Offline Cache Mode"
      : "● All 6 Life Systems Synced (Local)";

  const savingsDisplay =
    data.savings >= 1000
      ? `$${(data.savings / 1000).toFixed(1)}k`
      : `$${data.savings}`;

  return (
    <DashboardShell user={user} onLogout={onLogout}>

      {/* Hero Banner — background image restored */}
      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <div className="eyebrow">WELCOME TO FUTURESYNC • DIGITAL TWIN OS</div>
          <h2>Welcome back, <span>{user.username || user.name}</span> 👋</h2>
          <p>
            Future Score: <strong>{metrics.futureScore}%</strong> • {data.xp} Twin XP •{" "}
            {metrics.pendingTasks} open task{metrics.pendingTasks === 1 ? "" : "s"} synced in real time.
          </p>
          <button
            className="gradient-btn"
            onClick={() =>
              document.querySelector(".next-action-card")?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          >
            Go to Command Centre <ArrowUpRight size={16} />
          </button>
        </div>
      </section>

      {/* Circadian Intelligence Live Timeline */}
      <LiveTimeline />

      {/* Autonomous Next-Action Predictor & Focus HUD */}
      <NextActionPredictor />

      {/* Digital Twin 6-Pillar Ecosystem Grid */}
      <div className="section-subtitle-row">
        <h3>Digital Twin Synchronization Matrix</h3>
        <span className="live-status-pill">{syncLabel}</span>
      </div>

      <div className="stats-grid digital-twin-grid">
        <Stat
          icon={<Goal />}
          title="Goals"
          value={String(data.goals.length).padStart(2, "0")}
          change={`${metrics.avgGoalProgress}% avg progress`}
          cls="blue"
          to="/goals"
        />

        <Stat
          icon={<CheckSquare />}
          title="Tasks"
          value={`${metrics.completedTasks}/${data.tasks.length}`}
          change={`${metrics.pendingTasks} remaining today`}
          cls="purple"
          to="/tasks"
        />

        <Stat
          icon={<BookOpen />}
          title="Study & Skills"
          value={metrics.studyHoursToday}
          change={`${metrics.avgStudyMastery}% avg mastery`}
          cls="blue"
          to="/study"
        />

        <Stat
          icon={<Dumbbell />}
          title="Bio-Energy"
          value={`${data.energy}%`}
          change={
            data.energy >= 75
              ? "Optimal cognitive readiness"
              : data.energy >= 50
              ? "Balanced stamina"
              : "Recovery recommended"
          }
          cls="green"
          to="/fitness"
        />

        <Stat
          icon={<Wallet />}
          title="Finances"
          value={savingsDisplay}
          change={`${metrics.runwayMonths} mo runway`}
          cls="purple"
          to="/finances"
        />

        <Stat
          icon={<Flame />}
          title="Habits"
          value={`${metrics.topStreak} Days`}
          change={`${metrics.habitConsistencyPct}% consistency`}
          cls="green"
          to="/habits"
        />
      </div>

      <div className="dashboard-grid">
        {/* Interactive Productivity & Future Score Chart */}
        <ProductivityChart />

        <section className="panel ai-panel">
          <h2><Brain size={23}/> AI Synergy Companion</h2>
          <div className="recommendation">
            <p><strong>Synergy Insight:</strong> {metrics.synergyHeadline}</p>
            <p>{metrics.synergyDetail}</p>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/ai" className="ghost-btn">View Suggestions <ArrowUpRight size={16}/></Link>
            <Link to="/calendar" className="ghost-btn">Activity Calendar <ArrowUpRight size={16}/></Link>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}

function Stat({
  icon,
  title,
  value,
  change,
  cls,
  to,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  change: string;
  cls: string;
  to: string;
}) {
  return (
    <Link to={to} className={`stat-card ${cls}`}>
      <div className="stat-icon">{icon}</div>

      <div>
        <p>{title}</p>
        <h3>{value}</h3>
        <span>{change}</span>
      </div>
    </Link>
  );
}
