import { Link, useLocation } from "react-router-dom";
import { useState, useRef, useEffect } from "react";

import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  Check,
  CheckCircle,
  CheckSquare,
  Clock,
  Copy,
  DollarSign,
  Dumbbell,
  ExternalLink,
  Flame,
  Goal,
  HeartPulse,
  Key,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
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
import { useTwin } from "../context/TwinContext";
import { chatWithAI, getGeminiApiKey, setGeminiApiKey, ChatMessage } from "../lib/api";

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
        {key === "analytics" && <AnalyticsPage />}
        {key === "simulator" && <SimulatorPage />}
        {key === "ai" && <AIPage />}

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
            {goals.map((goal) => (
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
                  <span>{goal.progress}% completed</span>

                  <button
                    className="small-action"
                    onClick={() => increaseGoalProgress(goal.id)}
                  >
                    +10%
                  </button>
                </div>
              </div>
            ))}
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
  const { data: twin, addTask: addTwinTask, toggleTask, deleteTask } = useTwin();
  const tasks = twin.tasks;
  const [newTask, setNewTask] = useState("");

  const addTask = () => {
    if (!newTask.trim()) return;
    addTwinTask(newTask);
    setNewTask("");
  };

  return (
    <>
      <FeatureHeader
        icon={<CheckSquare />}
        title="Tasks"
        desc="Manage today's actions and keep moving forward."
      />

      <section className="panel large-feature">
        <h2>Today's Tasks</h2>

        <div className="feature-input-row">
          <input
            type="text"
            placeholder="Add a new task..."
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
          />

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
  const { data: twin, addHabit: addTwinHabit, toggleHabit, deleteHabit } = useTwin();
  const habits = twin.habits;
  const [newHabit, setNewHabit] = useState("");

  const addHabit = () => {
    if (!newHabit.trim()) return;
    addTwinHabit(newHabit);
    setNewHabit("");
  };

  return (
    <>
      <FeatureHeader
        icon={<Flame />}
        title="Habits"
        desc="Small actions repeated consistently create big changes."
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
          <button className="gradient-btn" onClick={addHabit}>
            <Plus size={17} />
            Add Habit
          </button>
        </div>

        <div className="habit-list">
          {habits.map((habit) => (
            <div className="habit-item" key={habit.id}>
              <button
                className={`habit-check ${
                  habit.checked ? "checked" : ""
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
  const { metrics } = useTwin();
  const [period, setPeriod] = useState("week");

  const values =
    period === "week"
      ? [45, 65, 40, 80, 60, 90, metrics.todayProductivity]
      : [55, 70, 62, 88, 76, 92, metrics.todayProductivity];

  const average = Math.round(
    values.reduce((a, b) => a + b, 0) / values.length
  );

  return (
    <>
      <FeatureHeader
        icon={<BarChart3 />}
        title="Analytics"
        desc="See how consistently you are moving toward your future."
      />

    <div className="stats-grid">
  <StatCard
    title="Average Productivity"
    value={`${average}%`}
    to="/analytics"
  />

  <StatCard
    title="Today Live Output"
    value={`${metrics.todayProductivity}%`}
    to="/analytics"
  />

  <StatCard
    title="Consistency"
    value={`${metrics.habitConsistencyPct}%`}
    to="/analytics"
  />
</div>
      <section className="panel analytics-panel">
        <div className="panel-head">
          <h2>Productivity Analytics</h2>

          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="week">This Week</option>
            <option value="month">This Month</option>
          </select>
        </div>

        <div className="analytics-chart">
          {values.map((value, index) => (
            <div className="bar-column" key={index}>
              <div
                className="analytics-bar"
                style={{ height: `${value}%` }}
              />
              <span>
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}
              </span>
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
      content:
        "Hello! I am your FutureSync AI Companion, powered by Gemini. I can answer ANY question — from deep architecture and coding drills to personalized study roadmaps, workout programs, budget audits, or general curiosity.\n\nAsk me anything or pick a quick prompt below!",
      timestamp: "Just now",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState(() => getGeminiApiKey());
  const [tempKey, setTempKey] = useState("");
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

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
            "⚠️ Request failed. If you configured an API key, please verify it is active in Google AI Studio.",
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

  const handleSaveKey = () => {
    setGeminiApiKey(tempKey);
    setApiKey(tempKey);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      setShowKeyModal(false);
    }, 1000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSend();
    }
  };

  const quickPrompts = [
    "How can I master TypeScript in 30 days?",
    "Explain React 19 Server Components with an example",
    "Design a 4-day workout plan for lean muscle & energy",
    "How do I build a 6-month financial emergency runway?",
    "What is quantum computing explained simply?",
  ];

  return (
    <>
      <FeatureHeader
        icon={<Brain />}
        title="AI Companion & Oracle"
        desc="Powered by Gemini — Ask any question across coding, productivity, science, or life planning."
      />

      {/* API Key Status Bar */}
      <div className="ai-status-banner">
        <div className="ai-status-left">
          <span className={`status-dot ${apiKey ? "connected" : "demo"}`} />
          <span>
            {apiKey ? (
              <strong>Gemini Live AI Active • Unlimited Intelligence</strong>
            ) : (
              <span>Demo Mode • Add Free Gemini Key for Live Intelligence</span>
            )}
          </span>
        </div>

        <button
          className="api-key-btn"
          onClick={() => {
            setTempKey(apiKey);
            setShowKeyModal(!showKeyModal);
          }}
        >
          <Key size={14} />
          {apiKey ? "Edit Gemini Key" : "⚡ Connect Free API Key"}
        </button>
      </div>

      {/* API Key Modal / Drawer */}
      {showKeyModal && (
        <div className="api-key-drawer">
          <div className="drawer-header">
            <h4>Google Gemini API Key Setup</h4>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="key-link"
            >
              Get Free Key from Google AI Studio <ExternalLink size={12} />
            </a>
          </div>
          <p className="drawer-desc">
            Your key is saved 100% locally in your browser. With a free Gemini key, you can ask literally ANY question and receive instantaneous real-time AI responses.
          </p>
          <div className="key-input-row">
            <input
              type="password"
              placeholder="Paste your Google AI Studio key (AIzaSy...)"
              value={tempKey}
              onChange={(e) => setTempKey(e.target.value)}
            />
            <button className="gradient-btn" onClick={handleSaveKey}>
              {savedSuccess ? "Saved! ✓" : "Save Key"}
            </button>
            {apiKey && (
              <button
                className="icon-btn"
                title="Remove API Key"
                onClick={() => {
                  setGeminiApiKey("");
                  setApiKey("");
                  setTempKey("");
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Futuristic Cyber Deck Chat Thread */}
      <section className="panel ai-feature-panel cyber-deck">
        <div className="cyber-deck-header">
          <div className="deck-title-group">
            <div className="terminal-dots">
              <span className="dot red" />
              <span className="dot yellow" />
              <span className="dot green" />
            </div>
            <div className="deck-badge">
              <Terminal size={13} />
              <span>FUTURESYNC NEURAL INTERFACE // V3.5</span>
            </div>
          </div>
          <div className="deck-controls">
            <span className="model-chip">⚡ GEMINI-3.5-FLASH</span>
            <button
              className="deck-tool-btn"
              onClick={handleClearChat}
              title="Clear conversation"
            >
              <RotateCcw size={12} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="chat-thread-container">
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-message-row ${msg.role}`}>
              <div className="message-avatar">
                {msg.role === "ai" ? (
                  <div className="ai-avatar-glow">
                    <Bot size={18} />
                    <span className="ai-online-ping" />
                  </div>
                ) : (
                  <div className="user-avatar-glow">
                    <UserRound size={17} />
                  </div>
                )}
              </div>

              <div className="message-bubble">
                <div className="message-header-bar">
                  <span className="message-sender">
                    {msg.role === "ai" ? "FutureSync AI Oracle" : "You"}
                  </span>
                  <span className="message-time">{msg.timestamp}</span>
                </div>

                <div className="message-body">
                  {msg.role === "ai" ? (
                    <FormattedMessage content={msg.content} />
                  ) : (
                    <span>{msg.content}</span>
                  )}
                </div>

                {msg.role === "ai" && (
                  <div className="message-actions-toolbar">
                    <button
                      className="msg-action-btn"
                      onClick={() => handleCopyMessage(msg.id, msg.content)}
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check size={12} color="#10b981" />
                          <span style={{ color: "#10b981" }}>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      className={`msg-action-btn ${speakingId === msg.id ? "speaking" : ""}`}
                      onClick={() => handleSpeak(msg.id, msg.content)}
                      title={speakingId === msg.id ? "Stop voice" : "Read aloud"}
                    >
                      {speakingId === msg.id ? (
                        <>
                          <VolumeX size={12} color="#ef4444" />
                          <span style={{ color: "#ef4444" }}>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 size={12} />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-message-row ai">
              <div className="message-avatar">
                <div className="ai-avatar-glow">
                  <Bot size={18} />
                  <span className="ai-online-ping" />
                </div>
              </div>
              <div className="message-bubble ai thinking">
                <div className="neural-wave">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <span>Synthesizing response with Gemini 3.5...</span>
              </div>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Input Bar with Voice Input */}
        <div className="ai-input-dock">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything... (coding, system design, study, fitness, finance, science)"
            disabled={loading}
          />

          <VoiceInput
            onTranscript={(transcript) => {
              setInput(transcript);
              handleSend(transcript);
            }}
          />

          <button
            className="gradient-btn send-action-btn"
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
          >
            <Send size={15} />
            <span>Send</span>
          </button>
        </div>

        {/* Quick Suggestion Pills */}
        <div className="ai-quick-actions">
          {quickPrompts.map((prompt, i) => (
            <button
              key={i}
              className="quick-hologram-pill"
              onClick={() => {
                setInput(prompt);
                handleSend(prompt);
              }}
              disabled={loading}
            >
              <Sparkles size={12} className="pill-sparkle" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
/* =====================================================
   SHARED COMPONENTS
===================================================== */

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