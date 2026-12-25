import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Dumbbell,
  Flame,
  Goal,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  getActivityLevel,
  getLocalDateKey,
  useTwin,
  type ActivityLevel,
  type DailyActivityRecord,
} from "../context/TwinContext";

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const LEVEL_META: Record<
  ActivityLevel,
  { label: string; color: string }
> = {
  high: { label: "Very Active", color: "#2de6b5" },
  moderate: { label: "Moderate", color: "#4d9fff" },
  inactive: { label: "Not Active", color: "#5d7396" },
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

function fmtMoney(val: number): string {
  return `$${Math.round(val).toLocaleString()}`;
}

export default function ActivityCalendar() {
  const { data, metrics, adjustDailyActivity, resetDailyActivity, setDesiredScore } =
    useTwin();

  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const todayDay = now.getDate();
  const todayKey = getLocalDateKey(now);
  const currentMonthPrefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;

  const [selectedKey, setSelectedKey] = useState<string>(todayKey);
  const [flipSeq, setFlipSeq] = useState<number>(0);

  // Trigger a realistic paper page-turn when navigating to this page
  useEffect(() => {
    setFlipSeq(1);
  }, []);

  const monthName = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, { month: "long" }).format(
        new Date(year, monthIndex, 1)
      ),
    [year, monthIndex]
  );

  const nextMonthDate = useMemo(
    () => new Date(year, monthIndex + 1, 1),
    [year, monthIndex]
  );
  const nextMonthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
      }).format(nextMonthDate),
    [nextMonthDate]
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
    basePredictedScore,
  } = useMemo(() => {
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    // Calculate real-data momentum baseline for predicting upcoming days
    const elapsedRecords: DailyActivityRecord[] = [];
    for (let d = 1; d <= todayDay; d++) {
      const k = getLocalDateKey(new Date(year, monthIndex, d));
      const rec = data.dailyActivity[k];
      if (rec && rec.score > 0) elapsedRecords.push(rec);
    }
    const recentActive = elapsedRecords.slice(-7);
    const activeAvg = recentActive.length
      ? recentActive.reduce((s, r) => s + r.score, 0) / recentActive.length
      : 0;

    // Blend real logged activity with live cross-pillar readiness
    const pillarBaseline = Math.round(
      metrics.habitConsistencyPct * 0.35 +
        metrics.avgGoalProgress * 0.25 +
        metrics.avgStudyMastery * 0.2 +
        data.energy * 0.2
    );
    const predictedBase = recentActive.length
      ? Math.min(100, Math.round(activeAvg * 0.65 + pillarBaseline * 0.35))
      : Math.min(100, Math.round(pillarBaseline * 0.75));

    const dayEntries: {
      day: number;
      dateKey: string;
      isToday: boolean;
      isFuture: boolean;
      record: DailyActivityRecord;
      level: ActivityLevel;
      predictedScore: number;
      desiredScore: number | null;
    }[] = [];

    let high = 0;
    let mod = 0;
    let inact = 0;
    let totalXp = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, monthIndex, d);
      const dateKey = getLocalDateKey(dateObj);
      const isFuture = d > todayDay;
      const isToday = d === todayDay;
      const record = data.dailyActivity[dateKey] ?? makeEmptyDay(dateKey);
      const level = getActivityLevel(record.score);

      // Gentle upward trajectory across upcoming days if habit consistency is strong
      const daysAhead = Math.max(0, d - todayDay);
      const growthNudge =
        metrics.habitConsistencyPct >= 50 ? Math.min(10, daysAhead * 1) : 0;
      const predictedScore = isFuture
        ? Math.min(100, Math.max(10, predictedBase + growthNudge))
        : record.score;

      const desiredScore =
        typeof data.desiredScores[dateKey] === "number"
          ? data.desiredScores[dateKey]
          : null;

      if (!isFuture) {
        if (level === "high") high += 1;
        else if (level === "moderate") mod += 1;
        else inact += 1;
        totalXp += record.xpEarned;
      }

      dayEntries.push({
        day: d,
        dateKey,
        isToday,
        isFuture,
        record,
        level,
        predictedScore,
        desiredScore,
      });
    }

    // Active streak ending today (or yesterday if today is empty)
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

    const recentSlice = elapsed.slice(-7);
    const prevSlice = elapsed.slice(
      Math.max(0, elapsed.length - 14),
      Math.max(0, elapsed.length - 7)
    );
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
      basePredictedScore: predictedBase,
    };
  }, [
    data.dailyActivity,
    data.desiredScores,
    data.energy,
    metrics.avgGoalProgress,
    metrics.avgStudyMastery,
    metrics.habitConsistencyPct,
    year,
    monthIndex,
    todayDay,
  ]);

  // Ongoing month finance totals & upcoming month prediction
  const financeStats = useMemo(() => {
    const ongoingMonthExpenses = data.expenses.filter(
      (e) => !e.date || e.date.startsWith(currentMonthPrefix)
    );
    const monthCost = ongoingMonthExpenses.reduce(
      (sum, e) => sum + Number(e.amount || 0),
      0
    );
    const monthBudget = data.monthlyBurn;
    const remainingBudget = monthBudget - monthCost;
    const budgetUsedPct = Math.min(
      100,
      monthBudget > 0 ? Math.round((monthCost / monthBudget) * 100) : 0
    );

    const daysInNextMonth = new Date(year, monthIndex + 2, 0).getDate();
    const dailyPace = todayDay > 0 ? monthCost / todayDay : 0;
    const paceProjection = dailyPace * daysInNextMonth;

    // Blend real daily pace with configured monthly budget for a grounded forecast
    const predictedNextCost =
      monthCost > 0
        ? Math.round(paceProjection * 0.45 + monthBudget * 0.55)
        : monthBudget;
    const predictedNextDelta = monthBudget - predictedNextCost;
    const projectedRunway =
      predictedNextCost > 0
        ? (data.savings / predictedNextCost).toFixed(1)
        : "∞";

    return {
      monthBudget,
      monthCost,
      remainingBudget,
      budgetUsedPct,
      expenseCount: ongoingMonthExpenses.length,
      predictedNextCost,
      predictedNextDelta,
      projectedRunway,
    };
  }, [
    data.expenses,
    data.monthlyBurn,
    data.savings,
    currentMonthPrefix,
    todayDay,
    year,
    monthIndex,
  ]);

  const selectedEntry =
    days.find((d) => d.dateKey === selectedKey) ??
    days.find((d) => d.isToday) ??
    days[0];

  const selectedDateFormatted = useMemo(() => {
    const [y, m, d] = selectedEntry.dateKey.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(new Date(y, m - 1, d));
  }, [selectedEntry.dateKey]);

  const selLevel = selectedEntry.level;
  const selMeta = LEVEL_META[selLevel];
  const displayedScore = selectedEntry.isFuture
    ? selectedEntry.desiredScore ?? selectedEntry.predictedScore
    : selectedEntry.record.score;
  const ringColor = selectedEntry.isFuture
    ? selectedEntry.desiredScore !== null
      ? "#a78bfa"
      : "#38bdf8"
    : selMeta.color;
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - displayedScore / 100);
  const canEditSelected = !selectedEntry.isFuture;

  return (
    <div className="real-cal-page">
      {/* Page Title Bar */}
      <div className="feature-title">
        <div className="feature-title-icon">
          <CalendarDays />
        </div>
        <div>
          <div className="eyebrow">FUTURESYNC · CONNECTED LIFE CALENDAR</div>
          <h1>Activity Calendar</h1>
          <p>
            Synced live with Goals, Tasks, Study, Habits, Fitness &amp; Finances. Includes predicted &amp; desired scores for upcoming days.
          </p>
        </div>
      </div>

      {/* Live Connected Pillars Strip */}
      <div className="cal-connected-strip">
        <div className="conn-pill">
          <Goal size={13} /> Goals <strong>{metrics.avgGoalProgress}%</strong>
        </div>
        <div className="conn-pill">
          <CheckSquare size={13} /> Tasks{" "}
          <strong>
            {metrics.completedTasks}/{data.tasks.length}
          </strong>
        </div>
        <div className="conn-pill">
          <BookOpen size={13} /> Study <strong>{metrics.avgStudyMastery}%</strong>
        </div>
        <div className="conn-pill">
          <Flame size={13} /> Habits{" "}
          <strong>
            {metrics.checkedHabits}/{data.habits.length}
          </strong>
        </div>
        <div className="conn-pill">
          <Dumbbell size={13} /> Energy <strong>{data.energy}%</strong>
        </div>
        <div className="conn-pill xp">
          <Sparkles size={13} /> Total XP <strong>{data.xp}</strong>
        </div>
      </div>

      {/* 3D Desk Calendar Stage */}
      <div className="desk-cal-stage">
        <div className="desk-cal-layout">
          {/* Realistic Spiral-Bound Wall/Desk Calendar */}
          <div className="desk-cal-wrapper">
            <div className="desk-cal-backplate" aria-hidden="true" />
            <div className="desk-cal-backplate second" aria-hidden="true" />

            {/* Top Spiral Binding Bar */}
            <div className="cal-binding-bar" aria-hidden="true">
              {Array.from({ length: 11 }).map((_, idx) => (
                <div key={idx} className="spiral-ring-group">
                  <span className="spiral-loop" />
                  <span className="spiral-hole" />
                </div>
              ))}
            </div>

            {/* Animated Real-Life Turning Calendar Page */}
            <div key={flipSeq} className="desk-cal-sheet page-turn-realistic">
              <div className="paper-shadow-sweep" aria-hidden="true" />

              <div className="desk-cal-banner">
                <div className="desk-cal-month-group">
                  <span className="desk-cal-year">{year}</span>
                  <h2 className="desk-cal-month">{monthName}</h2>
                </div>

                <div className="desk-cal-banner-right">
                  <span className="real-data-badge">● Real Input + Forecast</span>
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
                      <TrendingUp size={12} />
                    ) : improvementDelta < 0 ? (
                      <TrendingDown size={12} />
                    ) : (
                      <Minus size={12} />
                    )}
                    {improvementDelta > 0
                      ? `+${improvementDelta}%`
                      : improvementDelta < 0
                      ? `${improvementDelta}%`
                      : "0%"}
                  </span>
                </div>
              </div>

              <div className="desk-cal-weekdays">
                {WEEKDAYS.map((wd, idx) => (
                  <span
                    key={wd}
                    className={idx === 0 || idx === 6 ? "weekend" : ""}
                  >
                    {wd}
                  </span>
                ))}
              </div>

              <div className="desk-cal-grid">
                {Array.from({ length: leadingBlanks }).map((_, i) => (
                  <div
                    key={`blank-${i}`}
                    className="desk-cal-cell empty"
                    aria-hidden="true"
                  />
                ))}

                {days.map((entry) => {
                  const isSelected = entry.dateKey === selectedEntry.dateKey;
                  const levelCls = entry.isFuture ? "future" : entry.level;
                  const hasActivity = entry.record.score > 0;
                  const tooltip = entry.isFuture
                    ? `${entry.dateKey} · Predicted: ${entry.predictedScore}${
                        entry.desiredScore !== null
                          ? ` · Target: ${entry.desiredScore}`
                          : ""
                      }`
                    : `${entry.dateKey} · ${LEVEL_META[entry.level].label} (${entry.record.score}/100, +${entry.record.xpEarned} XP)`;

                  return (
                    <button
                      key={entry.dateKey}
                      type="button"
                      title={tooltip}
                      onClick={() => setSelectedKey(entry.dateKey)}
                      className={`desk-cal-cell ${levelCls} ${
                        entry.isToday ? "today" : ""
                      } ${isSelected ? "selected" : ""}`}
                    >
                      <div className="desk-cell-top">
                        <span className="desk-day-num">{entry.day}</span>
                        {entry.isToday && (
                          <span className="desk-today-tag">TODAY</span>
                        )}
                      </div>

                      {!entry.isFuture ? (
                        <div className="desk-cell-bottom">
                          {hasActivity ? (
                            <>
                              <span
                                className={`desk-stamp-dot ${entry.level}`}
                              />
                              <span className="desk-cell-score">
                                {entry.record.score}
                              </span>
                            </>
                          ) : (
                            <span className="desk-cell-empty-dot">—</span>
                          )}
                        </div>
                      ) : (
                        <div className="desk-future-badges">
                          <span className="pred-tag">
                            P:{entry.predictedScore}
                          </span>
                          {entry.desiredScore !== null && (
                            <span className="target-tag">
                              T:{entry.desiredScore}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="desk-cal-footer">
                <div className="cal-legend">
                  <span className="legend-item">
                    <i className="swatch high" /> Very Active (65+)
                  </span>
                  <span className="legend-item">
                    <i className="swatch moderate" /> Moderate (25–64)
                  </span>
                  <span className="legend-item">
                    <i className="swatch inactive" /> Not Active (&lt;25)
                  </span>
                  <span className="legend-item">
                    <i className="swatch predicted" /> P = Predicted · T = Target
                  </span>
                </div>

                <button
                  type="button"
                  className="desk-flip-btn"
                  onClick={() => setFlipSeq((s) => s + 1)}
                  title="Replay real-life calendar page turn"
                >
                  <RotateCcw size={12} /> Flip Page
                </button>
              </div>
            </div>
          </div>

          {/* Real-Life Desk Note Inspector */}
          <aside className="desk-note-card">
            <div className="desk-note-pin" aria-hidden="true" />
            <div className="cal-inspector-top">
              <div>
                <div className="cal-inspector-date">{selectedDateFormatted}</div>
                <span
                  className={`cal-status-chip ${
                    selectedEntry.isFuture ? "future" : selLevel
                  }`}
                >
                  {selectedEntry.isFuture
                    ? selectedEntry.desiredScore !== null
                      ? "Desired Target Set"
                      : "Predicted Forecast"
                    : selMeta.label}
                </span>
              </div>

              <div className="cal-score-ring">
                <svg viewBox="0 0 80 80" width="74" height="74">
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke="#1b2d4a"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 40 40)"
                  />
                </svg>
                <div className="cal-ring-label">
                  <strong>{displayedScore}</strong>
                  <span>{selectedEntry.isFuture ? "goal" : "score"}</span>
                </div>
              </div>
            </div>

            {!selectedEntry.isFuture ? (
              <>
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
                    Day XP Earned:{" "}
                    <strong>+{selectedEntry.record.xpEarned} XP</strong>
                  </span>
                </div>

                <div className="cal-adjust-box">
                  <div className="cal-adjust-head">
                    <span>Log or adjust real activity</span>
                    <button
                      type="button"
                      className="cal-reset-btn"
                      onClick={() => resetDailyActivity(selectedEntry.dateKey)}
                    >
                      <RotateCcw size={12} /> Clear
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
              </>
            ) : (
              <div className="cal-forecast-box">
                <div className="forecast-row">
                  <span>Predicted Score</span>
                  <strong className="pred-val">
                    {selectedEntry.predictedScore}/100
                  </strong>
                </div>
                <p className="forecast-why">
                  Calculated from your real momentum (baseline{" "}
                  <strong>{basePredictedScore}</strong>), habit consistency (
                  <strong>{metrics.habitConsistencyPct}%</strong>), and energy (
                  <strong>{data.energy}%</strong>).
                </p>

                <div className="desired-slider-block">
                  <div className="desired-head">
                    <label htmlFor="desired-score-range">
                      <Target size={13} /> Desired Score Target
                    </label>
                    <strong>
                      {selectedEntry.desiredScore ?? selectedEntry.predictedScore}
                      /100
                    </strong>
                  </div>
                  <input
                    id="desired-score-range"
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={
                      selectedEntry.desiredScore ?? selectedEntry.predictedScore
                    }
                    onChange={(e) =>
                      setDesiredScore(
                        selectedEntry.dateKey,
                        Number(e.target.value)
                      )
                    }
                  />
                  <div className="desired-actions">
                    <span className="desired-hint">
                      Slide to set your personal target for this day.
                    </span>
                    {selectedEntry.desiredScore !== null && (
                      <button
                        type="button"
                        className="cal-reset-btn"
                        onClick={() =>
                          setDesiredScore(selectedEntry.dateKey, null)
                        }
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Ongoing Month Finance & Upcoming Month Prediction */}
      <section className="cal-finance-grid">
        <div className="panel cal-fin-card">
          <div className="cal-fin-head">
            <span className="fin-icon-badge">
              <Wallet size={16} />
            </span>
            <div>
              <h3>
                {monthName} {year} · Budget &amp; Cost
              </h3>
              <p>
                Ongoing month total from your Finances section (
                {financeStats.expenseCount} expense
                {financeStats.expenseCount === 1 ? "" : "s"})
              </p>
            </div>
          </div>

          <div className="cal-fin-numbers">
            <div>
              <span>Total Budget</span>
              <strong>{fmtMoney(financeStats.monthBudget)}</strong>
            </div>
            <div>
              <span>Total Cost</span>
              <strong className="cost">{fmtMoney(financeStats.monthCost)}</strong>
            </div>
            <div>
              <span>Remaining</span>
              <strong
                className={
                  financeStats.remainingBudget >= 0 ? "good" : "warn"
                }
              >
                {financeStats.remainingBudget >= 0 ? "" : "-"}
                {fmtMoney(Math.abs(financeStats.remainingBudget))}
              </strong>
            </div>
          </div>

          <div className="cal-fin-bar-wrap">
            <div className="cal-fin-bar-track">
              <div
                className={`cal-fin-bar-fill ${
                  financeStats.budgetUsedPct >= 85 ? "warn" : ""
                }`}
                style={{ width: `${financeStats.budgetUsedPct}%` }}
              />
            </div>
            <span>{financeStats.budgetUsedPct}% of monthly budget used</span>
          </div>
        </div>

        <div className="panel cal-fin-card forecast">
          <div className="cal-fin-head">
            <span className="fin-icon-badge forecast">
              <TrendingUp size={16} />
            </span>
            <div>
              <h3>{nextMonthLabel} · Predicted Outlook</h3>
              <p>
                Forecast blended from this month&apos;s real daily spending pace &amp; budget
              </p>
            </div>
          </div>

          <div className="cal-fin-numbers">
            <div>
              <span>Predicted Cost</span>
              <strong className="forecast-cost">
                {fmtMoney(financeStats.predictedNextCost)}
              </strong>
            </div>
            <div>
              <span>vs Budget</span>
              <strong
                className={
                  financeStats.predictedNextDelta >= 0 ? "good" : "warn"
                }
              >
                {financeStats.predictedNextDelta >= 0 ? "+" : "-"}
                {fmtMoney(Math.abs(financeStats.predictedNextDelta))}
              </strong>
            </div>
            <div>
              <span>Est. Runway</span>
              <strong>{financeStats.projectedRunway} mo</strong>
            </div>
          </div>

          <div className="cal-fin-forecast-note">
            Savings cushion: <strong>{fmtMoney(data.savings)}</strong> · Every
            new expense logged in <strong>Finances</strong> updates this
            forecast immediately.
          </div>
        </div>
      </section>

      {/* Month Totals Strip */}
      <div className="cal-summary-strip">
        <div className="cal-sum-card">
          <span>Active Streak</span>
          <strong>
            {activeStreak} day{activeStreak === 1 ? "" : "s"}
          </strong>
        </div>
        <div className="cal-sum-card high">
          <span>Very Active</span>
          <strong>
            {highCount} day{highCount === 1 ? "" : "s"}
          </strong>
        </div>
        <div className="cal-sum-card moderate">
          <span>Moderate</span>
          <strong>
            {moderateCount} day{moderateCount === 1 ? "" : "s"}
          </strong>
        </div>
        <div className="cal-sum-card inactive">
          <span>Not Active</span>
          <strong>
            {inactiveCount} day{inactiveCount === 1 ? "" : "s"}
          </strong>
        </div>
        <div className="cal-sum-card xp">
          <span>Month XP</span>
          <strong>+{monthXp}</strong>
        </div>
      </div>

      {/* Unused guard: keep canEditSelected referenced for clarity */}
      {canEditSelected ? null : null}
    </div>
  );
}
