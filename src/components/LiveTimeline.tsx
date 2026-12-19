import { useState, useEffect } from "react";
import { Clock, Moon, Zap, Dumbbell, Brain, Coffee } from "lucide-react";

interface TimeBlock {
  startHour: number;
  endHour: number;
  label: string;
  tag: string;
  color: string;
  icon: React.ReactNode;
}

const BLOCKS: TimeBlock[] = [
  { startHour: 6,  endHour: 9,  label: "Morning Priming & Focus Setup",       tag: "🌅 Priming",       color: "#f59e0b", icon: <Coffee size={12} /> },
  { startHour: 9,  endHour: 13, label: "Peak Cognitive Deep Work Window",      tag: "⚡ Deep Work",     color: "#38bdf8", icon: <Brain size={12} /> },
  { startHour: 13, endHour: 17, label: "Tactical Execution & Sprint Phase",    tag: "🔨 Execution",     color: "#a78bfa", icon: <Zap size={12} /> },
  { startHour: 17, endHour: 21, label: "Physical Activation & Knowledge Sync", tag: "🏃 Activation",    color: "#34d399", icon: <Dumbbell size={12} /> },
  { startHour: 21, endHour: 24, label: "Wind-Down & Tomorrow Planning",        tag: "✨ Consolidation", color: "#fb923c", icon: <Moon size={12} /> },
  { startHour: 0,  endHour: 6,  label: "Deep Recovery & Neural Reset",         tag: "🌙 Recovery",      color: "#64748b", icon: <Moon size={12} /> },
];

export default function LiveTimeline() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const hrs = now.getHours();
  const mins = now.getMinutes();
  const totalMins = hrs * 60 + mins;

  // Find current block
  const current =
    BLOCKS.find((b) =>
      b.startHour < b.endHour
        ? hrs >= b.startHour && hrs < b.endHour
        : hrs >= b.startHour || hrs < b.endHour
    ) ?? BLOCKS[5];

  // Minutes remaining in current block
  let blockEndMins = current.endHour * 60;
  let curMins = totalMins;
  if (current.endHour <= current.startHour) {
    blockEndMins += 24 * 60;
    if (curMins < current.startHour * 60) curMins += 24 * 60;
  }
  const remaining = blockEndMins - curMins;
  const remH = Math.floor(remaining / 60);
  const remM = remaining % 60;

  // Now marker position (0-100% across 24 hours starting at 06:00)
  const dayLen = 24 * 60;
  const nowPct = (((totalMins - 360 + dayLen) % dayLen) / dayLen) * 100;

  return (
    <div className="live-timeline">
      {/* Header row */}
      <div className="timeline-header">
        <div className="timeline-title">
          <Clock size={15} />
          <span>Circadian Intelligence Timeline</span>
        </div>
        <div
          className="timeline-now-badge"
          style={{ borderColor: current.color }}
        >
          <span
            className="now-pulse"
            style={{ background: current.color }}
          />
          NOW —{" "}
          {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>

      {/* Current phase banner */}
      <div className="timeline-current-phase">
        <div className="current-phase-info">
          <span
            className="phase-icon"
            style={{
              background: `${current.color}22`,
              color: current.color,
              borderColor: `${current.color}55`,
            }}
          >
            {current.icon}
          </span>
          <div>
            <strong style={{ color: current.color }}>{current.tag}</strong>
            <span>{current.label}</span>
          </div>
        </div>
        <div className="phase-countdown">
          {remH}h {remM}m remaining
        </div>
      </div>

      {/* Horizontal bar */}
      <div className="timeline-bar">
        {BLOCKS.map((b, i) => {
          const dur = ((b.endHour - b.startHour + 24) % 24) || 24;
          const wPct = (dur / 24) * 100;
          const active = b === current;
          return (
            <div
              key={i}
              className={`timeline-segment ${active ? "active" : ""}`}
              style={{
                width: `${wPct}%`,
                background: active ? `${b.color}30` : `${b.color}10`,
                borderBottom: `3px solid ${active ? b.color : `${b.color}40`}`,
              }}
              title={`${b.tag} — ${b.startHour}:00 to ${b.endHour}:00`}
            >
              <span
                className="segment-label"
                style={{ color: active ? b.color : `${b.color}80` }}
              >
                {b.startHour}:00
              </span>
            </div>
          );
        })}

        {/* NOW marker */}
        <div className="timeline-now-marker" style={{ left: `${nowPct}%` }}>
          <div className="now-line" style={{ background: current.color }} />
          <div
            className="now-dot"
            style={{
              background: current.color,
              boxShadow: `0 0 10px ${current.color}`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
