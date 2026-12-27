import { Link, useLocation } from "react-router-dom";
import { useState, useRef, useEffect } from "react";

import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  CalendarDays,
  Check,
  CheckCircle,
  CheckSquare,
  Clock,
  Copy,
  DollarSign,
  Dumbbell,
  Flame,
  Goal,
  HeartPulse,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Volume2,
  VolumeX,
  Wallet,
  Zap,
} from "lucide-react";

import type { User } from "../App";
import DashboardShell from "../components/DashboardShell";
import VoiceInput from "../components/VoiceInput";
import FormattedMessage from "../components/FormattedMessage";
import ActivityCalendar from "../components/ActivityCalendar";
import { useTwin } from "../context/TwinContext";
import { chatWithAI, checkBackendHealth, type BackendHealth, type ChatMessage } from "../lib/api";
import { supabase, supabaseConfigured } from "../lib/supabase";

type Props = {
  user: User;
  onLogout: () => void;
};

const data: Record<
  string,
  {
    title: string;
    desc: string;
    icon: React.ReactNode;
  }
> = {
  goals: {
    title: "Goals",
    desc: "Create clear goals and keep your long-term direction visible.",
    icon: <Goal />,
  },

  tasks: {
    title: "Tasks",
    desc: "Organize your daily actions and keep your important work moving.",
    icon: <CheckSquare />,
  },

  study: {
    title: "Study & Skills",
    desc: "Master skills, manage spaced repetition, and accelerate learning.",
    icon: <BookOpen />,
  },

  fitness: {
    title: "Fitness & Bio-Energy",
    desc: "Track physical readiness, workouts, and energy alignment.",
    icon: <Dumbbell />,
  },

  finances: {
    title: "Smart Finances",
    desc: "Protect your runway, track daily cash flow, and avoid impulse waste.",
    icon: <Wallet />,
  },

  habits: {
    title: "Habits",
    desc: "Build small routines that become meaningful progress over time.",
    icon: <Flame />,
  },

  calendar: {
    title: "Activity Calendar",
    desc: "Real-life monthly calendar tracking your daily consistency from real actions.",
    icon: <CalendarDays />,
  },

  analytics: {
    title: "Analytics",
    desc: "Understand your consistency and see how your progress changes.",
    icon: <BarChart3 />,
  },

  simulator: {
    title: "Future Simulator",
    desc: "Explore how your daily choices can shape your future progress.",
    icon: <Activity />,
  },

  ai: {
    title: "AI Companion",
    desc: "Get practical suggestions to plan, practice and improve.",
    icon: <Brain />,
  },

  account: {
    title: "Account & Security",
    desc: "Manage your profile, password, and server-side session security.",
    icon: <ShieldCheck />,
  },
};

export default function FeaturePage({ user, onLogout }: Props) {
  const location = useLocation();
  const key = location.pathname.slice(1);

  return (
    <DashboardShell user={user} onLogout={onLogout}>
      <div className="feature-page">
        {key === "goals" && <GoalsPage />}
        {key === "tasks" && <TasksPage />}
        {key === "study" && <StudyPage />}
        {key === "fitness" && <FitnessPage />}
        {key === "finances" && <FinancesPage />}
        {key === "habits" && <HabitsPage />}
        {key === "calendar" && <ActivityCalendar />}
        {key === "analytics" && <AnalyticsPage />}
        {key === "simulator" && <SimulatorPage />}
        {key === "ai" && <AIPage />}
        {key === "account" && <AccountPage user={user} onLogout={onLogout} />}

        {!data[key] && <GoalsPage />}
      </div>
    </DashboardShell>
  );
}

/* =====================================================
   GOALS
===================================================== */

function GoalsPage() {
  const { data: twin, addGoal: addTwinGoal, deleteGoal, increaseGoalProgress } = useTwin();
  const goals = twin.goals;
  const [newGoal, setNewGoal] = useState("");

  const addGoal = () => {
    if (!newGoal.trim()) return;
    addTwinGoal(newGoal);
    setNewGoal("");
  };

  return (
    <>
      <FeatureHeader
        icon={<Goal />}
        title="Goals"
        desc="Turn your ideas into measurable progress."
      />

      <div className="feature-content-grid">
        <section className="panel large-feature">
          <h2>Your Goals</h2>

          <div className="feature-input-row">
            <input
              type="text"
              placeholder="Enter a new goal..."
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
            />

            <button className="gradient-btn" onClick={addGoal}>
              <Plus size={17} />
              Add Goal
            </button>
          </div>

          <div className="goal-list">
            {goals.map((goal) => {
              const linkedTasks = twin.tasks.filter((t) => t.goalId === goal.id);
              const doneLinkedTasks = linkedTasks.filter((t) => t.completed).length;
              const linkedHabits = twin.habits.filter((h) => h.goalId === goal.id);
              return (
                <div className="goal-item" key={goal.id}>
                  <div className="goal-item-top">
                    <strong>{goal.title}</strong>

                    <button
                      className="icon-btn"
                      onClick={() => deleteGoal(goal.id)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <div className="progress-bar">
                    <span style={{ width: `${goal.progress}%` }} />
                  </div>

                  <div className="progress-label">
                    <span>
                      {goal.progress}% completed · {doneLinkedTasks}/{linkedTasks.length} tasks · {linkedHabits.length} habit{linkedHabits.length === 1 ? "" : "s"}
                    </span>

                    <button
                      className="small-action"
                      onClick={() => increaseGoalProgress(goal.id)}
                    >
                      +10%
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <h2>Goal Overview</h2>

          <div className="insight-row">
            <span>Total goals</span>
            <strong>{goals.length}</strong>
          </div>

          <div className="insight-row">
            <span>Completed goals</span>
            <strong>
              {goals.filter((goal) => goal.progress === 100).length}
            </strong>
          </div>

          <div className="insight-row">
            <span>Average progress</span>
            <strong>
              {goals.length
                ? Math.round(
                  goals.reduce((sum, goal) => sum + goal.progress, 0) /
                  goals.length
                )
                : 0}
              %
            </strong>
          </div>
        </section>
      </div>
    </>
  );
}

/* =====================================================
   TASKS
===================================================== */

function TasksPage() {
  const {
    data: twin,
    addTask: addTwinTask,
    toggleTask,
    deleteTask,
    linkTaskToGoal,
  } = useTwin();
  const tasks = twin.tasks;
  const goals = twin.goals;
  const [newTask, setNewTask] = useState("");
  const [selectedGoalId, setSelectedGoalId] = useState<string>("");

  const addTask = () => {
    if (!newTask.trim()) return;
    addTwinTask(newTask, selectedGoalId || null);
    setNewTask("");
  };

  return (
    <>
      <FeatureHeader
        icon={<CheckSquare />}
        title="Tasks"
        desc="Link daily tasks to your Goals—completing a linked task automatically boosts its goal by +10%."
      />

      <section className="panel large-feature">
        <h2>Today's Tasks</h2>

        <div className="feature-input-row">
          <input
            type="text"
            placeholder="Add a new task..."
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTask()}
          />

          <select
            value={selectedGoalId}
            onChange={(e) => setSelectedGoalId(e.target.value)}
            title="Link to goal"
          >
            <option value="">No linked goal</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                Goal: {g.title}
              </option>
            ))}
          </select>

          <button className="gradient-btn" onClick={addTask}>
            <Plus size={17} />
            Add Task
          </button>
        </div>

        <div className="task-list">
          {tasks.map((task) => (
            <div
              className={`task-item ${task.completed ? "completed" : ""}`}
              key={task.id}
            >
              <button
                className="task-check"
                onClick={() => toggleTask(task.id)}
              >
                {task.completed && <Check size={15} />}
              </button>

              <span>{task.title}</span>

              <select
                value={task.goalId || ""}
                onChange={(e) => linkTaskToGoal(task.id, e.target.value || null)}
                style={{ maxWidth: 160, fontSize: 11, padding: "4px 6px" }}
                title="Linked goal"
              >
                <option value="">Unlinked</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    🎯 {g.title}
                  </option>
                ))}
              </select>

              <button
                className="icon-btn"
                onClick={() => deleteTask(task.id)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>

        <div className="task-summary">
          <strong>
            {tasks.filter((task) => task.completed).length}
          </strong>{" "}
          of {tasks.length} tasks completed
        </div>
      </section>
    </>
  );
}

/* =====================================================
   STUDY & SKILLS MATRIX
===================================================== */

function StudyPage() {
  const { data: twin, metrics, addTopic: addTwinTopic, deleteTopic, practiceTopic } = useTwin();
  const topics = twin.studyTopics;

  const [newTitle, setNewTitle] = useState("");
  const [category, setCategory] = useState("Frontend");

  const addTopic = () => {
    if (!newTitle.trim()) return;
    addTwinTopic(newTitle, category);
    setNewTitle("");
  };

  const avgProgress = metrics.avgStudyMastery;

  return (
    <>
      <FeatureHeader
        icon={<BookOpen />}
        title="Study & Skills Matrix"
        desc="Master technologies, maintain spaced repetition, and accelerate learning velocity."
      />

      <div className="stats-grid">
        <StatCard title="Active Topics" value={`${topics.length}`} to="/study" />
        <StatCard title="Avg Skill Level" value={`${avgProgress}%`} to="/study" />
        <StatCard
          title="Reviews Due"
          value={`${topics.filter((t) => t.reviewDue === "Today").length}`}
          to="/study"
        />
      </div>

      <div className="feature-content-grid">
        <section className="panel large-feature">
          <h2>Skill Trees & Topics</h2>

          <div className="feature-input-row">
            <input
              type="text"
              placeholder="Add skill or topic (e.g. Next.js App Router)..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="styled-select"
            >
              <option value="Frontend">Frontend</option>
              <option value="Backend">Backend</option>
              <option value="Architecture">Architecture</option>
              <option value="Algorithms">Algorithms</option>
              <option value="AI / ML">AI / ML</option>
            </select>
            <button className="gradient-btn" onClick={addTopic}>
              <Plus size={17} />
              Add Topic
            </button>
          </div>

          <div className="goal-list">
            {topics.map((topic) => (
              <div className="goal-item" key={topic.id}>
                <div className="goal-item-top">
                  <div>
                    <span className="topic-badge">{topic.category}</span>
                    <strong style={{ marginLeft: 8 }}>{topic.title}</strong>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="due-pill">Spaced Repetition: {topic.reviewDue}</span>
                    <button
                      className="icon-btn"
                      onClick={() => deleteTopic(topic.id)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>

                <div className="progress-bar">
                  <span style={{ width: `${topic.progress}%` }} />
                </div>

                <div className="progress-label">
                  <span>{topic.progress}% Mastery</span>
                  <button
                    className="small-action"
                    onClick={() => practiceTopic(topic.id)}
                  >
                    +15% Practice Session
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>Knowledge Retention Protocol</h2>
          <div className="insight-row">
            <span>Cognitive Absorption</span>
            <strong>Optimal (92%)</strong>
          </div>
          <div className="insight-row">
            <span>Retention Multiplier</span>
            <strong>1.8x Spaced Recall</strong>
          </div>
          <div className="insight-row">
            <span>Mastered Topics</span>
            <strong>{topics.filter((t) => t.progress >= 90).length}</strong>
          </div>

          <div className="synergy-box" style={{ marginTop: 20 }}>
            <p>
              💡 <strong>AI Study Tip:</strong> Schedule difficult coding topics
              during your morning 9:00 AM - 12:00 PM cognitive peak for 40%
              faster retention.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

/* =====================================================
   FITNESS & BIO-ENERGY ENGINE
===================================================== */

function FitnessPage() {
  const {
    data: twin,
    setEnergy,
    setSleep,
    addWorkout: addTwinWorkout,
    deleteWorkout,
  } = useTwin();
  const energy = twin.energy;
  const sleep = twin.sleep;
  const workouts = twin.workouts;

  const [newActivity, setNewActivity] = useState("");
  const [duration, setDuration] = useState(30);
  const [intensity, setIntensity] = useState<"Light" | "Moderate" | "High">("Moderate");

  const addWorkout = () => {
    if (!newActivity.trim()) return;
    addTwinWorkout(newActivity, Number(duration), intensity);
    setNewActivity("");
  };

  return (
    <>
      <FeatureHeader
        icon={<Dumbbell />}
        title="Fitness & Bio-Energy Engine"
        desc="Sync physical vitality with cognitive output. A strong body powers a sharp mind."
      />

      <div className="stats-grid">
        <StatCard title="Bio-Energy Readiness" value={`${energy}%`} to="/fitness" />
        <StatCard title="Restorative Sleep" value={`${sleep} hrs`} to="/fitness" />
        <StatCard title="Total Sessions" value={`${workouts.length}`} to="/fitness" />
      </div>

      <div className="feature-content-grid">
        <section className="panel large-feature">
          <h2>Log Physical Activity</h2>

          <div className="feature-input-row">
            <input
              type="text"
              placeholder="Workout name (e.g. Upper Body Hypertrophy)..."
              value={newActivity}
              onChange={(e) => setNewActivity(e.target.value)}
            />
            <input
              type="number"
              placeholder="Minutes"
              style={{ width: 90 }}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            />
            <select
              value={intensity}
              onChange={(e) =>
                setIntensity(e.target.value as "Light" | "Moderate" | "High")
              }
              className="styled-select"
            >
              <option value="Light">Light</option>
              <option value="Moderate">Moderate</option>
              <option value="High">High</option>
            </select>
            <button className="gradient-btn" onClick={addWorkout}>
              <Plus size={17} />
              Log Workout
            </button>
          </div>

          <div className="task-list">
            {workouts.map((w) => (
              <div className="task-item" key={w.id} style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="activity-icon-badge">
                    <HeartPulse size={16} />
                  </div>
                  <div>
                    <strong>{w.activity}</strong>
                    <div style={{ fontSize: 11, color: "#9eacc3" }}>
                      {w.duration} mins • {w.intensity} Intensity • {w.time}
                    </div>
                  </div>
                </div>

                <button
                  className="icon-btn"
                  onClick={() => deleteWorkout(w.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>Bio-Rhythm Controls</h2>

          <div className="simulator-control">
            <label>
              Daily Energy Level
              <strong>{energy}%</strong>
            </label>
            <input
              type="range"
              min="10"
              max="100"
              value={energy}
              onChange={(e) => setEnergy(Number(e.target.value))}
            />
          </div>

          <div className="simulator-control">
            <label>
              Last Night Sleep
              <strong>{sleep} hrs</strong>
            </label>
            <input
              type="range"
              min="4"
              max="12"
              step="0.5"
              value={sleep}
              onChange={(e) => setSleep(Number(e.target.value))}
            />
          </div>

          <div className="synergy-box" style={{ marginTop: 20 }}>
            <p>
              ⚡ <strong>Digital Twin Synergy:</strong> Your {energy}% energy level
              unlocks high-capacity sprint tasks on your Dashboard Next-Action
              Predictor.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

/* =====================================================
   SMART FINANCES & RUNWAY RADAR
===================================================== */

function FinancesPage() {
  const {
    data: twin,
    metrics,
    addExpense: addTwinExpense,
    deleteExpense,
  } = useTwin();
  const savings = twin.savings;
  const monthlyBurn = twin.monthlyBurn;
  const expenses = twin.expenses;

  const [newExpTitle, setNewExpTitle] = useState("");
  const [newExpAmount, setNewExpAmount] = useState("");
  const [impulseCheck, setImpulseCheck] = useState(150);

  const runwayMonths = metrics.runwayMonths;
  const hourlyWage = 30; // $30/hour baseline
  const workHoursToEarn = (impulseCheck / hourlyWage).toFixed(1);
  const goalDelayDays = Math.round(impulseCheck / 25);

  const addExpense = () => {
    if (!newExpTitle.trim() || !newExpAmount) return;
    addTwinExpense(newExpTitle, Number(newExpAmount), "General");
    setNewExpTitle("");
    setNewExpAmount("");
  };

  return (
    <>
      <FeatureHeader
        icon={<Wallet />}
        title="Smart Finances & Runway Radar"
        desc="Turn financial stability into life freedom. Track runway and eliminate impulse spending."
      />

      <div className="stats-grid">
        <StatCard title="Total Liquid Cushion" value={`$${savings.toLocaleString()}`} to="/finances" />
        <StatCard title="Financial Runway" value={`${runwayMonths} Months`} to="/finances" />
        <StatCard title="Est. Monthly Burn" value={`$${monthlyBurn}`} to="/finances" />
      </div>

      <div className="feature-content-grid">
        <section className="panel large-feature">
          <h2>Cash Flow & Investments</h2>

          <div className="feature-input-row">
            <input
              type="text"
              placeholder="Expense or purchase description..."
              value={newExpTitle}
              onChange={(e) => setNewExpTitle(e.target.value)}
            />
            <input
              type="number"
              placeholder="Amount ($)"
              style={{ width: 110 }}
              value={newExpAmount}
              onChange={(e) => setNewExpAmount(e.target.value)}
            />
            <button className="gradient-btn" onClick={addExpense}>
              <Plus size={17} />
              Log Spend
            </button>
          </div>

          <div className="task-list">
            {expenses.map((exp) => (
              <div className="task-item" key={exp.id} style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <strong>{exp.title}</strong>
                  <div style={{ fontSize: 11, color: "#9eacc3" }}>{exp.category}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontWeight: 700, color: "#ff6b8b" }}>-${exp.amount}</span>
                  <button
                    className="icon-btn"
                    onClick={() => deleteExpense(exp.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>Impulse Purchase Simulator</h2>
          <p style={{ fontSize: 12, color: "#9eacc3", margin: "0 0 12px" }}>
            Test a potential purchase before spending to see the true life cost.
          </p>

          <div className="simulator-control">
            <label>
              Potential Purchase Cost:
              <strong>${impulseCheck}</strong>
            </label>
            <input
              type="range"
              min="10"
              max="1500"
              step="10"
              value={impulseCheck}
              onChange={(e) => setImpulseCheck(Number(e.target.value))}
            />
          </div>

          <div className="insight-row">
            <span>Cost in Work Hours</span>
            <strong style={{ color: "#facc15" }}>{workHoursToEarn} Hours</strong>
          </div>
          <div className="insight-row">
            <span>Goal Horizon Delay</span>
            <strong style={{ color: "#ff6b8b" }}>+{goalDelayDays} Days</strong>
          </div>

          <div className="synergy-box" style={{ marginTop: 20 }}>
            <p>
              💰 <strong>Runway Protection:</strong> Skipping impulse buys below
              \$200 compounds your investment runway by up to 2.4 months per year.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

/* =====================================================
   HABITS
===================================================== */

function HabitsPage() {
  const {
    data: twin,
    addHabit: addTwinHabit,
    toggleHabit,
    deleteHabit,
    linkHabitToGoal,
  } = useTwin();
  const habits = twin.habits;
  const goals = twin.goals;
  const [newHabit, setNewHabit] = useState("");
  const [selectedGoalId, setSelectedGoalId] = useState<string>("");

  const addHabit = () => {
    if (!newHabit.trim()) return;
    addTwinHabit(newHabit, selectedGoalId || null);
    setNewHabit("");
  };

  return (
    <>
      <FeatureHeader
        icon={<Flame />}
        title="Habits"
        desc="Connect recurring habits to your Goals—each check-in builds your streak and adds +5% goal progress."
      />

      <section className="panel large-feature">
        <h2>Daily Habits</h2>

        <div className="feature-input-row">
          <input
            type="text"
            placeholder="Add a new daily habit..."
            value={newHabit}
            onChange={(e) => setNewHabit(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addHabit()}
          />
          <select
            value={selectedGoalId}
            onChange={(e) => setSelectedGoalId(e.target.value)}
            title="Link habit to goal"
          >
            <option value="">No linked goal</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                Goal: {g.title}
              </option>
            ))}
          </select>
          <button className="gradient-btn" onClick={addHabit}>
            <Plus size={17} />
            Add Habit
          </button>
        </div>

        <div className="habit-list">
          {habits.map((habit) => (
            <div className="habit-item" key={habit.id}>
              <button
                className={`habit-check ${habit.checked ? "checked" : ""
                  }`}
                onClick={() => toggleHabit(habit.id)}
              >
                {habit.checked && <Check size={17} />}
              </button>

              <div className="habit-info">
                <strong>{habit.title}</strong>
                <span>
                  🔥 {habit.streak} day streak
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <select
                  value={habit.goalId || ""}
                  onChange={(e) => linkHabitToGoal(habit.id, e.target.value || null)}
                  style={{ maxWidth: 150, fontSize: 11, padding: "4px 6px" }}
                  title="Linked goal"
                >
                  <option value="">Unlinked</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      🎯 {g.title}
                    </option>
                  ))}
                </select>
                <span>
                  {habit.checked ? "Done" : "Check in"}
                </span>
                <button
                  className="icon-btn"
                  onClick={() => deleteHabit(habit.id)}
                  title="Delete habit"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/* =====================================================
   ANALYTICS
===================================================== */

function AnalyticsPage() {
  const { data: twin, metrics } = useTwin();
  const [period, setPeriod] = useState("week");

  const dayCount = period === "week" ? 7 : 14;
  const series = Array.from({ length: dayCount }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (dayCount - 1 - idx));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const key = `${y}-${m}-${day}`;
    const rec = twin.dailyActivity[key];
    const isToday = idx === dayCount - 1;
    const score = rec ? rec.score : isToday ? metrics.todayProductivity : 0;
    const label = isToday
      ? "Today"
      : d.toLocaleDateString(undefined, { weekday: "short" });
    return { key, label, score, xp: rec?.xpEarned ?? 0, actions: rec?.actions ?? 0 };
  });

  const activeDays = series.filter((s) => s.score > 0).length;
  const totalPeriodXp = series.reduce((sum, s) => sum + s.xp, 0);
  const totalActions = series.reduce((sum, s) => sum + s.actions, 0);
  const average = Math.round(
    series.reduce((a, b) => a + b.score, 0) / series.length
  );

  return (
    <>
      <FeatureHeader
        icon={<BarChart3 />}
        title="Analytics"
        desc="Real activity summarized over time from your saved daily progress records."
      />

      <div className="stats-grid">
        <StatCard
          title={`Avg Score (${dayCount}d)`}
          value={`${average}%`}
          to="/analytics"
        />

        <StatCard
          title="Active Days"
          value={`${activeDays}/${dayCount}`}
          to="/calendar"
        />

        <StatCard
          title="Logged Actions"
          value={String(totalActions)}
          to="/analytics"
        />

        <StatCard
          title={`Period XP (${dayCount}d)`}
          value={`+${totalPeriodXp}`}
          to="/analytics"
        />
      </div>
      <section className="panel analytics-panel">
        <div className="panel-head">
          <h2>Progress Records Over Time</h2>

          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="week">Last 7 Days</option>
            <option value="month">Last 14 Days</option>
          </select>
        </div>

        <div className="analytics-chart">
          {series.map((item) => (
            <div
              className="bar-column"
              key={item.key}
              title={`${item.key}: ${item.score}% (${item.actions} actions, +${item.xp} XP)`}
            >
              <div
                className="analytics-bar"
                style={{ height: `${Math.max(4, item.score)}%` }}
              />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/* =====================================================
   SIMULATOR
===================================================== */

function SimulatorPage() {
  const { data: twin, metrics, resetTwinData } = useTwin();
  const [hours, setHours] = useState(() =>
    Math.min(8, Math.max(1, Math.round(twin.studyMinutesToday / 60)))
  );
  const [consistency, setConsistency] = useState(() => metrics.habitConsistencyPct);

  const score = Math.min(
    100,
    Math.round(hours * 8 + consistency * 0.8)
  );

  return (
    <>
      <FeatureHeader
        icon={<Activity />}
        title="Future Simulator"
        desc="Change your habits and see how your future score responds (seeded from your live Digital Twin)."
      />

      <section className="panel simulator-panel">
        <div className="panel-head">
          <h2>What If?</h2>
          <button
            className="small-action"
            onClick={resetTwinData}
            title="Reset Digital Twin back to default demo values"
          >
            Reset Twin Defaults
          </button>
        </div>

        <div className="simulator-control">
          <label>
            Daily productive hours
            <strong>{hours} hours</strong>
          </label>

          <input
            type="range"
            min="0"
            max="8"
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          />
        </div>

        <div className="simulator-control">
          <label>
            Consistency
            <strong>{consistency}%</strong>
          </label>

          <input
            type="range"
            min="0"
            max="100"
            value={consistency}
            onChange={(e) => setConsistency(Number(e.target.value))}
          />
        </div>

        <div className="future-score">
          <span>Projected Future Score</span>
          <strong>{score}%</strong>
        </div>

        <p className="simulator-message">
          {score >= 80
            ? "🚀 Excellent! Your current habits are creating strong future momentum."
            : score >= 60
              ? "📈 You're on the right path. Increase consistency to improve your score."
              : "🌱 Small daily improvements can significantly change your future."}
        </p>
      </section>
    </>
  );
}

/* =====================================================
   AI COMPANION & ORACLE (POWERED BY GEMINI)
===================================================== */

interface ExtendedChatMessage {
  id: string;
  role: "user" | "ai";
  content: string;
  timestamp: string;
}

function AIPage() {
  const { apiContext } = useTwin();
  const [messages, setMessages] = useState<ExtendedChatMessage[]>([
    {
      id: "init-1",
      role: "ai",
      content: "Hi — I'm your FutureSync AI Companion. Ask me anything, or let's plan your day.",
      timestamp: "Now",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    online: false,
    aiConnected: false,
  });
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const refreshHealth = async () => {
    setCheckingHealth(true);
    const status = await checkBackendHealth();
    setBackendHealth(status);
    setCheckingHealth(false);
  };

  useEffect(() => {
    refreshHealth();
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    const timeNow = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMessage: ExtendedChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: timeNow,
    };

    const updatedHistory = [...messages, userMessage];
    setMessages(updatedHistory);
    setInput("");
    setLoading(true);

    try {
      // Map to ChatMessage format for API
      const apiHistory: ChatMessage[] = updatedHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const reply = await chatWithAI(text, apiHistory, apiContext);
      setMessages([
        ...updatedHistory,
        {
          id: `ai-${Date.now()}`,
          role: "ai",
          content: reply,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch {
      setMessages([
        ...updatedHistory,
        {
          id: `ai-err-${Date.now()}`,
          role: "ai",
          content:
            "⚠️ Request failed. Please verify the FutureSync backend server is running and GEMINI_API_KEY is configured in server/.env.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeak = (id: string, text: string) => {
    if (!("speechSynthesis" in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/```[\s\S]*?```/g, "Code snippet omitted.")
      .replace(/[*_#`◆]/g, "");
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleClearChat = () => {
    if (speakingId) {
      window.speechSynthesis?.cancel();
      setSpeakingId(null);
    }
    setMessages([
      {
        id: "cleared-1",
        role: "ai",
        content: "Chat history cleared. What would you like to explore next?",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSend();
    }
  };

  const quickPrompts = [
    "Summarize how I'm doing today",
    "Plan my next focus block",
    "Which goal needs attention?",
    "Review my finances",
  ];

  return (
    <div className="simple-ai-page">
      {/* Clean, Minimal Header */}
      <div className="simple-ai-header">
        <div className="simple-ai-title">
          <div className="simple-ai-icon">
            <Brain size={19} />
          </div>
          <div>
            <h1>AI Companion</h1>
            <span className="simple-ai-status">
              <i className={`status-dot ${backendHealth.aiConnected ? "connected" : "demo"}`} />
              {backendHealth.aiConnected ? "Live" : "Local mode"}
            </span>
          </div>
        </div>

        <div className="simple-ai-header-actions">
          <button
            type="button"
            className="simple-icon-btn"
            onClick={refreshHealth}
            disabled={checkingHealth}
            title="Check live AI connection"
          >
            <Sparkles size={14} />
            <span>{checkingHealth ? "Checking..." : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="simple-icon-btn"
            onClick={handleClearChat}
            title="Start a new chat"
          >
            <RotateCcw size={14} />
            <span>New chat</span>
          </button>
        </div>
      </div>

      {/* Minimal Professional Chat Surface */}
      <section className="simple-ai-shell">
        <div className="simple-chat-scroll">
          {messages.map((msg) => (
            <div key={msg.id} className={`simple-msg-row ${msg.role}`}>
              {msg.role === "ai" && (
                <div className="simple-avatar ai" aria-hidden="true">
                  <Bot size={15} />
                </div>
              )}

              <div className={`simple-msg-bubble ${msg.role}`}>
                <div className="simple-msg-content">
                  {msg.role === "ai" ? (
                    <FormattedMessage content={msg.content} />
                  ) : (
                    <span>{msg.content}</span>
                  )}
                </div>

                {msg.role === "ai" && (
                  <div className="simple-msg-meta">
                    <span className="simple-msg-time">{msg.timestamp}</span>
                    <button
                      type="button"
                      className="simple-meta-btn"
                      onClick={() => handleCopyMessage(msg.id, msg.content)}
                      title="Copy"
                    >
                      {copiedId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedId === msg.id ? "Copied" : "Copy"}</span>
                    </button>
                    <button
                      type="button"
                      className={`simple-meta-btn ${speakingId === msg.id ? "active" : ""}`}
                      onClick={() => handleSpeak(msg.id, msg.content)}
                      title={speakingId === msg.id ? "Stop" : "Listen"}
                    >
                      {speakingId === msg.id ? <VolumeX size={12} /> : <Volume2 size={12} />}
                      <span>{speakingId === msg.id ? "Stop" : "Listen"}</span>
                    </button>
                  </div>
                )}
              </div>

              {msg.role === "user" && (
                <div className="simple-avatar user" aria-hidden="true">
                  <UserRound size={14} />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="simple-msg-row ai">
              <div className="simple-avatar ai" aria-hidden="true">
                <Bot size={15} />
              </div>
              <div className="simple-msg-bubble ai simple-thinking">
                <span className="dot-pulse" />
                <span className="dot-pulse" />
                <span className="dot-pulse" />
              </div>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Clean Composer */}
        <div className="simple-composer-wrap">
          {messages.length <= 1 && (
            <div className="simple-suggestions">
              {quickPrompts.map((prompt, i) => (
                <button
                  key={i}
                  type="button"
                  className="simple-suggestion-chip"
                  onClick={() => handleSend(prompt)}
                  disabled={loading}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <div className="simple-composer">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything..."
              disabled={loading}
            />

            <VoiceInput
              onTranscript={(transcript) => {
                setInput(transcript);
                handleSend(transcript);
              }}
            />

            <button
              type="button"
              className="simple-send-btn"
              onClick={() => handleSend()}
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
/* =====================================================
   SHARED COMPONENTS
===================================================== */

function AccountPage({ user, onLogout }: { user: User; onLogout: () => void }) {
  const { syncStatus } = useTwin();
  const [displayName, setDisplayName] = useState(user.name);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const handleUpdateProfile = async () => {
    setStatusMsg("");
    setErrorMsg("");
    if (!displayName.trim()) return setErrorMsg("Display name cannot be empty.");
    if (!supabaseConfigured || !supabase) {
      return setErrorMsg("Supabase Auth is not configured.");
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({
      data: { name: displayName.trim() },
    });
    if (!error && user.id) {
      await supabase
        .from("profiles")
        .upsert({ id: user.id, name: displayName.trim() }, { onConflict: "id" });
    }
    setSaving(false);
    if (error) return setErrorMsg(error.message);
    setStatusMsg("Profile name updated.");
  };

  const handleUpdatePassword = async () => {
    setStatusMsg("");
    setErrorMsg("");
    if (newPassword.length < 6) {
      return setErrorMsg("New password must be at least 6 characters.");
    }
    if (newPassword !== confirmPassword) {
      return setErrorMsg("Passwords do not match.");
    }
    if (!supabaseConfigured || !supabase) {
      return setErrorMsg("Supabase Auth is not configured.");
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);
    if (error) return setErrorMsg(error.message);
    setNewPassword("");
    setConfirmPassword("");
    setStatusMsg("Password updated securely.");
  };

  return (
    <>
      <FeatureHeader
        icon={<ShieldCheck />}
        title="Account & Security"
        desc="Manage your authenticated profile, password, and server-side authorization status."
      />

      <div className="feature-content-grid">
        <section className="panel large-feature">
          <h2>Profile &amp; Credentials</h2>

          <div className="insight-row">
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>
          <div className="insight-row">
            <span>User ID</span>
            <strong style={{ fontSize: 11 }}>{user.id || "Pending verification"}</strong>
          </div>
          <div className="insight-row">
            <span>Cloud Sync</span>
            <strong>{syncStatus.toUpperCase()}</strong>
          </div>

          <h3 style={{ marginTop: 18 }}>Update Display Name</h3>
          <div className="feature-input-row">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display name"
            />
            <button className="gradient-btn" onClick={handleUpdateProfile} disabled={saving}>
              Save Name
            </button>
          </div>

          <h3 style={{ marginTop: 18 }}>Change Password</h3>
          <div className="feature-input-row">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
            />
            <button className="gradient-btn" onClick={handleUpdatePassword} disabled={saving}>
              Update Password
            </button>
          </div>

          {errorMsg && <div className="form-error" style={{ marginTop: 12 }}>{errorMsg}</div>}
          {statusMsg && (
            <div style={{ marginTop: 12, color: "#34d399", fontSize: 13 }}>{statusMsg}</div>
          )}
        </section>

        <section className="panel">
          <h2>Session Security</h2>
          <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
            API requests send your signed Bearer JWT to the backend, where it is verified against Supabase Auth before accessing AI endpoints.
          </p>
          <button className="ghost-btn" onClick={onLogout} style={{ marginTop: 12 }}>
            Sign Out of Session
          </button>

          <hr style={{ border: 0, borderTop: "1px solid #163052", margin: "18px 0" }} />

          <h2>Project Documentation</h2>
          <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
            Download the complete FutureSync technical architecture, database schema, and API reference as a PDF.
          </p>
          <a
            href={`${import.meta.env.BASE_URL}FutureSync_Project_Documentation.pdf`}
            download="FutureSync_Project_Documentation.pdf"
            className="gradient-btn"
            style={{ marginTop: 10 }}
          >
            Download PDF Guide
          </a>
        </section>
      </div>
    </>
  );
}

function FeatureHeader({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="feature-title">
      <div className="feature-title-icon">{icon}</div>

      <div>
        <div className="eyebrow">FUTURESYNC</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  to,
}: {
  title: string;
  value: string;
  to: string;
}) {
  return (
    <Link to={to} className="stat-card blue">
      <div>
        <p>{title}</p>
        <h3>{value}</h3>
      </div>
    </Link>
  );
}