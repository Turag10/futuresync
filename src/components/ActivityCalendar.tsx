import { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckSquare,
  Dumbbell,
  Flame,
  Plus,
  RotateCcw,
  BookOpen,
  TrendingUp,
  TrendingDown,
  Minus,
  Goal,
  Wallet,
  Sparkles,
} from "lucide-react";
import {
  getActivityLevel,
  getLocalDateKey,
  useTwin,
  type ActivityLevel,
  type DailyActivityRecord,
} from "../context/TwinContext";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const LEVEL_META: Record<
  ActivityLevel,
  { label: string; short: string; color: string }
> = {
  high: { label: "Very Active", short: "High", color: "#2de6b5" },
  moderate: { label: "Moderate", short: "Mod", color: "#4d9fff" },
  inactive: { label: "Not Active", short: "Low", color: "#4a5d7c" },
};

function makeEmptyDay(dateKey: string): DailyActivityRecord {
  return {
    date: dateKey,
    actions: 0,
    xpEarned: 0,
    tasksCompleted: 0,
    habitsChecked: 0,
    studyMinutes: 0,
    workouts: 0,
    goalsUpdated: 0,
    expensesLogged: 0,
    score: 0,
    lastUpdated: "",
  };
}

export default function ActivityCalendar() {
  const { data, adjustDailyActivity, resetDailyActivity } = useTwin();

  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const todayDay = now.getDate();
  const todayKey = getLocalDateKey(now);

  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
      }).format(new Date(year, monthIndex, 1)),
    [year, monthIndex]
  );

  const {
    leadingBlanks,
    days,
    highCount,
    moderateCount,
    inactiveCount,
    monthXp,
    activeStreak,
    improvementDelta,
  } = useMemo(() => {
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    const dayEntries: {
      day: number;
      dateKey: string;
      isToday: boolean;
      isFuture: boolean;
      record: DailyActivityRecord;
      level: ActivityLevel;
    }[] = [];

    let high = 0;
    let mod = 0;
    let inact = 0;
    let totalXp = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = getLocalDateKey(new Date(year, monthIndex, d));
      const isFuture = d > todayDay;
      const isToday = d === todayDay;
      const record = data.dailyActivity[dateKey] ?? makeEmptyDay(dateKey);
      const level = getActivityLevel(record.score);

      if (!isFuture) {
        if (level === "high") high += 1;
        else if (level === "moderate") mod += 1;
        else inact += 1;
        totalXp += record.xpEarned;
      }

      dayEntries.push({ day: d, dateKey, isToday, isFuture, record, level });
    }

    // Current streak of moderate or very active days ending at today (or yesterday if today is empty)
    let streak = 0;
    const elapsed = dayEntries.filter((x) => !x.isFuture);
    for (let i = elapsed.length - 1; i >= 0; i--) {
      const lvl = elapsed[i].level;
      if (lvl === "high" || lvl === "moderate") {
        streak += 1;
      } else if (i === elapsed.length - 1 && elapsed[i].isToday) {
        continue;
      } else {
        break;
      }
    }

    // Improvement delta inside ongoing month: recent 7 elapsed days vs previous 7 elapsed days
    const recentSlice = elapsed.slice(-7);
    const prevSlice = elapsed.slice(Math.max(0, elapsed.length - 14), Math.max(0, elapsed.length - 7));
    const recentAvg = recentSlice.length
      ? recentSlice.reduce((s, d) => s + d.record.score, 0) / recentSlice.length
      : 0;
    const prevAvg = prevSlice.length
      ? prevSlice.reduce((s, d) => s + d.record.score, 0) / prevSlice.length
      : recentAvg;
    const delta = Math.round(recentAvg - prevAvg);

    return {
      leadingBlanks: firstWeekday,
      days: dayEntries,
      highCount: high,
      moderateCount: mod,
      inactiveCount: inact,
      monthXp: totalXp,
      activeStreak: streak,
      improvementDelta: delta,
    };
  }, [data.dailyActivity, year, monthIndex, todayDay]);

  // Keep selection safely inside the ongoing month
  const selectedEntry =
    days.find((d) => d.dateKey === selectedKey) ??
    days.find((d) => d.isToday) ??
    days[0];

  const selectedDateFormatted = useMemo(() => {
    const [y, m, d] = selectedEntry.dateKey.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "long",
      day: "numeric",
    }).format(new Date(y, m - 1, d));
  }, [selectedEntry.dateKey]);

  const selLevel = selectedEntry.level;
  const selMeta = LEVEL_META[selLevel];
  const selScore = selectedEntry.record.score;
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - selScore / 100);

  const canEditSelected = !selectedEntry.isFuture;

  return (
    <section className="panel activity-calendar-panel">
      {/* Header */}
      <div className="cal-header">
        <div className="cal-title-block">
          <div className="cal-title-row">
            <h2>
              <CalendarDays size={20} /> Monthly Activity Pulse
            </h2>
            <span className="cal-month-pill">{monthLabel}</span>
          </div>
          <p className="cal-subtitle">
            Ongoing month only · Updates live as you complete tasks, habits, study, workouts &amp; goals
          </p>
        </div>

        <div className="cal-header-badges">
          <span
            className={`cal-trend-pill ${
              improvementDelta > 0
                ? "up"
                : improvementDelta < 0
                ? "down"
                : "flat"
            }`}
          >
            {improvementDelta > 0 ? (
              <TrendingUp size={13} />
            ) : improvementDelta < 0 ? (
              <TrendingDown size={13} />
            ) : (
              <Minus size={13} />
            )}
            {improvementDelta > 0
              ? `+${improvementDelta}% improving`
              : improvementDelta < 0
              ? `${improvementDelta}% vs prior 7d`
              : "Steady pace"}
          </span>

          <div className="cal-legend">
            <span className="legend-item">
              <i className="swatch high" /> Very Active
            </span>
            <span className="legend-item">
              <i className="swatch moderate" /> Moderate
            </span>
            <span className="legend-item">
              <i className="swatch inactive" /> Not Active
            </span>
          </div>
        </div>
      </div>

      {/* Main Split: Calendar Grid + Day Inspector */}
      <div className="cal-layout">
        <div className="cal-grid-wrap">
          <div className="cal-weekdays">
            {WEEKDAYS.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          <div className="cal-grid">
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} className="cal-cell blank" aria-hidden="true" />
            ))}

            {days.map((entry) => {
              const isSelected = entry.dateKey === selectedEntry.dateKey;
              const levelCls = entry.isFuture ? "future" : entry.level;
              const tooltip = entry.isFuture
                ? `${entry.dateKey} · Upcoming`
                : `${entry.dateKey} · ${LEVEL_META[entry.level].label} (${entry.record.score}/100, +${entry.record.xpEarned} XP)`;

              return (
                <button
                  key={entry.dateKey}
                  type="button"
                  title={tooltip}
                  onClick={() => setSelectedKey(entry.dateKey)}
                  className={`cal-cell ${levelCls} ${entry.isToday ? "today" : ""} ${
                    isSelected ? "selected" : ""
                  }`}
                >
                  <span className="cal-day-num">{entry.day}</span>
                  {!entry.isFuture && (
                    <>
                      <span className="cal-day-score">
                        {entry.record.score > 0 ? entry.record.score : "·"}
                      </span>
                      <span
                        className="cal-intensity-bar"
                        style={{
                          width: `${Math.max(entry.record.score > 0 ? 18 : 0, entry.record.score)}%`,
                        }}
                      />
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Inspector & Retroactive Adjuster */}
        <aside className="cal-inspector">
          <div className="cal-inspector-top">
            <div>
              <div className="cal-inspector-date">{selectedDateFormatted}</div>
              <span className={`cal-status-chip ${selectedEntry.isFuture ? "future" : selLevel}`}>
                {selectedEntry.isFuture ? "Upcoming Day" : selMeta.label}
              </span>
            </div>

            <div className="cal-score-ring">
              <svg viewBox="0 0 80 80" width="74" height="74">
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="#182b49"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke={selectedEntry.isFuture ? "#284066" : selMeta.color}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={selectedEntry.isFuture ? ringCircumference : ringOffset}
                  transform="rotate(-90 40 40)"
                />
              </svg>
              <div className="cal-ring-label">
                <strong>{selectedEntry.isFuture ? "—" : selScore}</strong>
                <span>score</span>
              </div>
            </div>
          </div>

          <div className="cal-breakdown-grid">
            <div className="cal-mini-stat">
              <CheckSquare size={13} />
              <span>Tasks</span>
              <strong>{selectedEntry.record.tasksCompleted}</strong>
            </div>
            <div className="cal-mini-stat">
              <Flame size={13} />
              <span>Habits</span>
              <strong>{selectedEntry.record.habitsChecked}</strong>
            </div>
            <div className="cal-mini-stat">
              <BookOpen size={13} />
              <span>Study</span>
              <strong>{selectedEntry.record.studyMinutes}m</strong>
            </div>
            <div className="cal-mini-stat">
              <Dumbbell size={13} />
              <span>Workouts</span>
              <strong>{selectedEntry.record.workouts}</strong>
            </div>
            <div className="cal-mini-stat">
              <Goal size={13} />
              <span>Goals</span>
              <strong>{selectedEntry.record.goalsUpdated}</strong>
            </div>
            <div className="cal-mini-stat">
              <Wallet size={13} />
              <span>Logs</span>
              <strong>{selectedEntry.record.expensesLogged}</strong>
            </div>
          </div>

          <div className="cal-xp-line">
            <Sparkles size={13} />
            <span>
              Day XP: <strong>+{selectedEntry.record.xpEarned} XP</strong>
            </span>
          </div>

          {canEditSelected ? (
            <div className="cal-adjust-box">
              <div className="cal-adjust-head">
                <span>Adjust this day&apos;s activity</span>
                <button
                  type="button"
                  className="cal-reset-btn"
                  onClick={() => resetDailyActivity(selectedEntry.dateKey)}
                  title="Clear this day's activity"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              </div>
              <div className="cal-adjust-btns">
                <button
                  type="button"
                  onClick={() =>
                    adjustDailyActivity(selectedEntry.dateKey, {
                      actions: 1,
                      tasksCompleted: 1,
                      xpEarned: 15,
                    })
                  }
                >
                  <Plus size={12} /> Task
                </button>
                <button
                  type="button"
                  onClick={() =>
                    adjustDailyActivity(selectedEntry.dateKey, {
                      actions: 1,
                      habitsChecked: 1,
                      xpEarned: 10,
                    })
                  }
                >
                  <Plus size={12} /> Habit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    adjustDailyActivity(selectedEntry.dateKey, {
                      actions: 1,
                      studyMinutes: 25,
                      xpEarned: 20,
                    })
                  }
                >
                  <Plus size={12} /> 25m Study
                </button>
                <button
                  type="button"
                  onClick={() =>
                    adjustDailyActivity(selectedEntry.dateKey, {
                      actions: 1,
                      workouts: 1,
                      xpEarned: 25,
                    })
                  }
                >
                  <Plus size={12} /> Workout
                </button>
              </div>
            </div>
          ) : (
            <div className="cal-future-note">
              Upcoming date in {monthLabel}. Activity unlocks automatically once this day begins.
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Summary Strip */}
      <div className="cal-summary-strip">
        <div className="cal-sum-card">
          <span>Active Streak</span>
          <strong>{activeStreak} day{activeStreak === 1 ? "" : "s"}</strong>
        </div>
        <div className="cal-sum-card high">
          <span>Very Active</span>
          <strong>{highCount} day{highCount === 1 ? "" : "s"}</strong>
        </div>
        <div className="cal-sum-card moderate">
          <span>Moderate</span>
          <strong>{moderateCount} day{moderateCount === 1 ? "" : "s"}</strong>
        </div>
        <div className="cal-sum-card inactive">
          <span>Not Active</span>
          <strong>{inactiveCount} day{inactiveCount === 1 ? "" : "s"}</strong>
        </div>
        <div className="cal-sum-card xp">
          <span>Month XP</span>
          <strong>+{monthXp}</strong>
        </div>
      </div>
    </section>
  );
}
