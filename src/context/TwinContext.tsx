import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { TwinContext as ApiTwinContext } from "../lib/api";

export type GoalItem = {
  id: number;
  title: string;
  progress: number;
};

export type TaskItem = {
  id: number;
  title: string;
  completed: boolean;
};

export type HabitItem = {
  id: number;
  title: string;
  streak: number;
  checked: boolean;
};

export type SkillTopic = {
  id: number;
  title: string;
  category: string;
  progress: number;
  reviewDue: string;
};

export type WorkoutEntry = {
  id: number;
  activity: string;
  duration: number;
  intensity: "Light" | "Moderate" | "High";
  time: string;
};

export type ExpenseRecord = {
  id: number;
  title: string;
  amount: number;
  category: string;
};

export interface TwinData {
  goals: GoalItem[];
  tasks: TaskItem[];
  habits: HabitItem[];
  studyTopics: SkillTopic[];
  studyMinutesToday: number;
  energy: number;
  sleep: number;
  workouts: WorkoutEntry[];
  savings: number;
  monthlyBurn: number;
  expenses: ExpenseRecord[];
  sprintsCompleted: number;
  xp: number;
}

const DEFAULT_TWIN_DATA: TwinData = {
  goals: [
    { id: 1, title: "Learn TypeScript", progress: 70 },
    { id: 2, title: "Build FutureSync", progress: 45 },
    { id: 3, title: "Improve React Skills", progress: 80 },
  ],
  tasks: [
    { id: 1, title: "Practice TypeScript", completed: false },
    { id: 2, title: "Work on FutureSync UI", completed: true },
    { id: 3, title: "Review React concepts", completed: false },
  ],
  habits: [
    { id: 1, title: "Code for 1 hour", streak: 7, checked: false },
    { id: 2, title: "Read documentation", streak: 4, checked: false },
    { id: 3, title: "Exercise", streak: 10, checked: true },
  ],
  studyTopics: [
    {
      id: 1,
      title: "TypeScript Generics & Utility Types",
      category: "Frontend",
      progress: 75,
      reviewDue: "Today",
    },
    {
      id: 2,
      title: "React 19 & Server Components",
      category: "Frontend",
      progress: 60,
      reviewDue: "In 2 days",
    },
    {
      id: 3,
      title: "System Design: Caching & WebSockets",
      category: "Architecture",
      progress: 40,
      reviewDue: "Today",
    },
    {
      id: 4,
      title: "DSA: Graph Traversal & DFS/BFS",
      category: "Algorithms",
      progress: 50,
      reviewDue: "Tomorrow",
    },
  ],
  studyMinutesToday: 150,
  energy: 85,
  sleep: 7.5,
  workouts: [
    {
      id: 1,
      activity: "Calisthenics & Core Sprint",
      duration: 30,
      intensity: "Moderate",
      time: "Today 08:00 AM",
    },
    {
      id: 2,
      activity: "5km Tempo Run",
      duration: 26,
      intensity: "High",
      time: "Yesterday 06:30 PM",
    },
  ],
  savings: 14500,
  monthlyBurn: 2100,
  expenses: [
    { id: 1, title: "Cloud APIs & Server Hosting", amount: 35, category: "Tech & Work" },
    { id: 2, title: "High-Protein Nutrition", amount: 85, category: "Health" },
    { id: 3, title: "Online Course Subscription", amount: 29, category: "Education" },
  ],
  sprintsCompleted: 1,
  xp: 120,
};

export interface TwinMetrics {
  avgGoalProgress: number;
  completedGoals: number;
  completedTasks: number;
  pendingTasks: number;
  checkedHabits: number;
  habitConsistencyPct: number;
  topStreak: number;
  avgStudyMastery: number;
  dueReviewsCount: number;
  studyHoursToday: string;
  runwayMonths: string;
  energyBand: "high" | "balanced" | "low";
  todayProductivity: number;
  futureScore: number;
  synergyHeadline: string;
  synergyDetail: string;
}

interface TwinContextValue {
  data: TwinData;
  metrics: TwinMetrics;
  apiContext: ApiTwinContext;
  // Goals
  addGoal: (title: string) => void;
  deleteGoal: (id: number) => void;
  increaseGoalProgress: (id: number) => void;
  // Tasks
  addTask: (title: string) => void;
  toggleTask: (id: number) => void;
  deleteTask: (id: number) => void;
  // Habits
  addHabit: (title: string) => void;
  toggleHabit: (id: number) => void;
  deleteHabit: (id: number) => void;
  // Study
  addTopic: (title: string, category: string) => void;
  deleteTopic: (id: number) => void;
  practiceTopic: (id: number) => void;
  // Fitness
  setEnergy: (val: number) => void;
  setSleep: (val: number) => void;
  addWorkout: (activity: string, duration: number, intensity: "Light" | "Moderate" | "High") => void;
  deleteWorkout: (id: number) => void;
  // Finances
  addExpense: (title: string, amount: number, category?: string) => void;
  deleteExpense: (id: number) => void;
  setSavings: (val: number) => void;
  setMonthlyBurn: (val: number) => void;
  // Focus Sprint
  completeFocusSprint: (category: "study" | "fitness" | "finance" | "task", durationMinutes: number) => void;
  // Reset
  resetTwinData: () => void;
}

const TwinContext = createContext<TwinContextValue | null>(null);

function getStorageKey(userEmail?: string | null) {
  const safe = (userEmail || "guest").toLowerCase().trim();
  return `futuresync_twin_v1_${safe}`;
}

function loadTwinData(storageKey: string): TwinData {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_TWIN_DATA;
    const parsed = JSON.parse(raw) as Partial<TwinData>;
    return { ...DEFAULT_TWIN_DATA, ...parsed };
  } catch {
    return DEFAULT_TWIN_DATA;
  }
}

export function TwinProvider({
  userEmail,
  children,
}: {
  userEmail?: string | null;
  children: ReactNode;
}) {
  const storageKey = getStorageKey(userEmail);
  const [data, setData] = useState<TwinData>(() => loadTwinData(storageKey));

  // Reload if the signed-in user changes
  useEffect(() => {
    setData(loadTwinData(storageKey));
  }, [storageKey]);

  // Persist every change automatically
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [storageKey, data]);

  const metrics = useMemo<TwinMetrics>(() => {
    const avgGoalProgress = data.goals.length
      ? Math.round(data.goals.reduce((s, g) => s + g.progress, 0) / data.goals.length)
      : 0;
    const completedGoals = data.goals.filter((g) => g.progress === 100).length;

    const completedTasks = data.tasks.filter((t) => t.completed).length;
    const pendingTasks = data.tasks.length - completedTasks;
    const taskRate = data.tasks.length ? completedTasks / data.tasks.length : 0.5;

    const checkedHabits = data.habits.filter((h) => h.checked).length;
    const habitRate = data.habits.length ? checkedHabits / data.habits.length : 0.5;
    const topStreak = data.habits.length
      ? Math.max(...data.habits.map((h) => h.streak))
      : 0;
    const habitConsistencyPct = Math.min(
      100,
      Math.round(habitRate * 55 + Math.min(topStreak, 14) * 3.2)
    );

    const avgStudyMastery = data.studyTopics.length
      ? Math.round(
          data.studyTopics.reduce((s, t) => s + t.progress, 0) / data.studyTopics.length
        )
      : 0;
    const dueReviewsCount = data.studyTopics.filter((t) => t.reviewDue === "Today").length;
    const studyHoursToday = (data.studyMinutesToday / 60).toFixed(1) + "h";

    const runwayNum = data.savings / (data.monthlyBurn || 1);
    const runwayMonths = runwayNum.toFixed(1);

    const energyBand: "high" | "balanced" | "low" =
      data.energy >= 75 ? "high" : data.energy >= 50 ? "balanced" : "low";

    const todayProductivity = Math.min(
      100,
      Math.round(
        taskRate * 40 +
          habitRate * 25 +
          Math.min(1, data.studyMinutesToday / 180) * 20 +
          Math.min(15, data.sprintsCompleted * 5)
      )
    );

    const runwayScore = Math.min(100, (runwayNum / 6) * 100);
    const futureScore = Math.min(
      100,
      Math.round(
        avgGoalProgress * 0.25 +
          habitConsistencyPct * 0.25 +
          avgStudyMastery * 0.2 +
          data.energy * 0.15 +
          runwayScore * 0.15
      )
    );

    let synergyHeadline = `Bio-energy at ${data.energy}% is fueling ${todayProductivity}% daily output.`;
    let synergyDetail = `You have ${pendingTasks} open task${pendingTasks === 1 ? "" : "s"} and ${dueReviewsCount} study review${dueReviewsCount === 1 ? "" : "s"} due today. Keep momentum steady! 🚀`;

    if (data.energy < 50) {
      synergyHeadline = `Low bio-energy (${data.energy}%) detected — recovery prioritized.`;
      synergyDetail = `With ${data.sleep}h sleep, heavy cognitive tasks are throttled. Focus on a 10m mobility reset or quick light review to protect your ${topStreak}-day streak.`;
    } else if (dueReviewsCount > 0 && data.energy >= 75) {
      synergyHeadline = `Peak ${data.energy}% readiness unlocks high-retention study.`;
      synergyDetail = `${dueReviewsCount} spaced-repetition topic${dueReviewsCount === 1 ? "" : "s"} due today while your energy is high. Knock one out now for maximum retention.`;
    } else if (pendingTasks === 0 && data.tasks.length > 0) {
      synergyHeadline = `All ${data.tasks.length} daily tasks cleared — Future Score at ${futureScore}%!`;
      synergyDetail = `Zero task backlog remaining. Put extra energy into your "${data.goals[0]?.title ?? "top"}" goal or log a workout to expand capacity.`;
    }

    return {
      avgGoalProgress,
      completedGoals,
      completedTasks,
      pendingTasks,
      checkedHabits,
      habitConsistencyPct,
      topStreak,
      avgStudyMastery,
      dueReviewsCount,
      studyHoursToday,
      runwayMonths,
      energyBand,
      todayProductivity,
      futureScore,
      synergyHeadline,
      synergyDetail,
    };
  }, [data]);

  const apiContext = useMemo<ApiTwinContext>(
    () => ({
      goals: data.goals.map((g) => ({ title: g.title, progress: g.progress })),
      tasks: data.tasks.map((t) => ({ title: t.title, completed: t.completed })),
      habits: data.habits.map((h) => ({
        title: h.title,
        streak: h.streak,
        checked: h.checked,
      })),
      energy: data.energy,
      sleep: data.sleep,
      savings: data.savings,
      currentTime: new Date().toLocaleTimeString(),
    }),
    [data]
  );

  const value: TwinContextValue = {
    data,
    metrics,
    apiContext,
    addGoal: (title) => {
      if (!title.trim()) return;
      setData((prev) => ({
        ...prev,
        goals: [...prev.goals, { id: Date.now(), title: title.trim(), progress: 0 }],
      }));
    },
    deleteGoal: (id) =>
      setData((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      })),
    increaseGoalProgress: (id) =>
      setData((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id ? { ...g, progress: Math.min(100, g.progress + 10) } : g
        ),
        xp: prev.xp + 10,
      })),
    addTask: (title) => {
      if (!title.trim()) return;
      setData((prev) => ({
        ...prev,
        tasks: [...prev.tasks, { id: Date.now(), title: title.trim(), completed: false }],
      }));
    },
    toggleTask: (id) =>
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        const becomingDone = target ? !target.completed : false;
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id ? { ...t, completed: !t.completed } : t
          ),
          xp: becomingDone ? prev.xp + 15 : Math.max(0, prev.xp - 15),
        };
      }),
    deleteTask: (id) =>
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      })),
    addHabit: (title) => {
      if (!title.trim()) return;
      setData((prev) => ({
        ...prev,
        habits: [
          ...prev.habits,
          { id: Date.now(), title: title.trim(), streak: 0, checked: false },
        ],
      }));
    },
    toggleHabit: (id) =>
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === id
            ? {
                ...h,
                checked: !h.checked,
                streak: h.checked ? Math.max(0, h.streak - 1) : h.streak + 1,
              }
            : h
        ),
      })),
    deleteHabit: (id) =>
      setData((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
      })),
    addTopic: (title, category) => {
      if (!title.trim()) return;
      setData((prev) => ({
        ...prev,
        studyTopics: [
          ...prev.studyTopics,
          {
            id: Date.now(),
            title: title.trim(),
            category,
            progress: 0,
            reviewDue: "Today",
          },
        ],
      }));
    },
    deleteTopic: (id) =>
      setData((prev) => ({
        ...prev,
        studyTopics: prev.studyTopics.filter((t) => t.id !== id),
      })),
    practiceTopic: (id) =>
      setData((prev) => ({
        ...prev,
        studyTopics: prev.studyTopics.map((t) =>
          t.id === id
            ? {
                ...t,
                progress: Math.min(100, t.progress + 15),
                reviewDue: t.progress + 15 >= 85 ? "Mastered" : "In 3 days",
              }
            : t
        ),
        studyMinutesToday: prev.studyMinutesToday + 25,
        xp: prev.xp + 20,
      })),
    setEnergy: (val) =>
      setData((prev) => ({
        ...prev,
        energy: Math.max(10, Math.min(100, val)),
      })),
    setSleep: (val) =>
      setData((prev) => ({
        ...prev,
        sleep: Math.max(3, Math.min(12, val)),
      })),
    addWorkout: (activity, duration, intensity) => {
      if (!activity.trim()) return;
      setData((prev) => ({
        ...prev,
        workouts: [
          {
            id: Date.now(),
            activity: activity.trim(),
            duration: Number(duration) || 20,
            intensity,
            time: "Just now",
          },
          ...prev.workouts,
        ],
        energy: Math.min(100, prev.energy + 10),
        xp: prev.xp + 25,
      }));
    },
    deleteWorkout: (id) =>
      setData((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== id),
      })),
    addExpense: (title, amount, category = "General") => {
      if (!title.trim() || !amount) return;
      const amt = Math.max(0, Number(amount));
      setData((prev) => ({
        ...prev,
        expenses: [
          { id: Date.now(), title: title.trim(), amount: amt, category },
          ...prev.expenses,
        ],
        savings: Math.max(0, prev.savings - amt),
      }));
    },
    deleteExpense: (id) =>
      setData((prev) => {
        const target = prev.expenses.find((e) => e.id === id);
        return {
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== id),
          savings: target ? prev.savings + target.amount : prev.savings,
        };
      }),
    setSavings: (val) =>
      setData((prev) => ({ ...prev, savings: Math.max(0, val) })),
    setMonthlyBurn: (val) =>
      setData((prev) => ({ ...prev, monthlyBurn: Math.max(100, val) })),
    completeFocusSprint: (category, durationMinutes) =>
      setData((prev) => ({
        ...prev,
        sprintsCompleted: prev.sprintsCompleted + 1,
        xp: prev.xp + 20,
        studyMinutesToday:
          category === "study"
            ? prev.studyMinutesToday + durationMinutes
            : prev.studyMinutesToday,
        energy:
          category === "fitness"
            ? Math.min(100, prev.energy + 8)
            : prev.energy,
      })),
    resetTwinData: () => setData(DEFAULT_TWIN_DATA),
  };

  return <TwinContext.Provider value={value}>{children}</TwinContext.Provider>;
}

export function useTwin(): TwinContextValue {
  const ctx = useContext(TwinContext);
  if (!ctx) {
    throw new Error("useTwin must be used inside a TwinProvider");
  }
  return ctx;
}
