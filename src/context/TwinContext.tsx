import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { TwinContext as ApiTwinContext } from "../lib/api";
import { supabase, supabaseConfigured } from "../lib/supabase";

export type SyncStatus = "local" | "syncing" | "synced" | "offline";

export type GoalItem = {
  id: string;
  title: string;
  progress: number;
};

export type TaskItem = {
  id: string;
  title: string;
  completed: boolean;
  goalId?: string | null;
};

export type HabitItem = {
  id: string;
  title: string;
  streak: number;
  checked: boolean;
  goalId?: string | null;
};

export type SkillTopic = {
  id: string;
  title: string;
  category: string;
  progress: number;
  reviewDue: string;
};

export type WorkoutEntry = {
  id: string;
  activity: string;
  duration: number;
  intensity: "Light" | "Moderate" | "High";
  time: string;
};

export type ExpenseRecord = {
  id: string;
  title: string;
  amount: number;
  category: string;
  date?: string; // YYYY-MM-DD
};

export interface DailyActivityRecord {
  date: string; // YYYY-MM-DD (local time)
  actions: number;
  xpEarned: number;
  tasksCompleted: number;
  habitsChecked: number;
  studyMinutes: number;
  workouts: number;
  goalsUpdated: number;
  expensesLogged: number;
  score: number; // 0..100
  lastUpdated: string;
}

export type ActivityLevel = "high" | "moderate" | "inactive";

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeActivityScore(r: {
  actions?: number;
  xpEarned: number;
  tasksCompleted: number;
  habitsChecked: number;
  studyMinutes: number;
  workouts: number;
  goalsUpdated: number;
  expensesLogged: number;
}): number {
  const raw =
    r.tasksCompleted * 16 +
    r.habitsChecked * 14 +
    r.studyMinutes * 0.55 +
    r.workouts * 26 +
    r.goalsUpdated * 12 +
    r.expensesLogged * 6 +
    r.xpEarned * 0.35;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

export function getActivityLevel(score: number): ActivityLevel {
  if (score >= 65) return "high";
  if (score >= 25) return "moderate";
  return "inactive";
}

function emptyActivityRecord(dateKey: string): DailyActivityRecord {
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
    lastUpdated: new Date().toISOString(),
  };
}

function applyActivityDelta(
  map: Record<string, DailyActivityRecord>,
  dateKey: string,
  delta: Partial<{
    actions: number;
    xpEarned: number;
    tasksCompleted: number;
    habitsChecked: number;
    studyMinutes: number;
    workouts: number;
    goalsUpdated: number;
    expensesLogged: number;
  }>
): Record<string, DailyActivityRecord> {
  const existing = map[dateKey] ?? emptyActivityRecord(dateKey);
  const nextBase = {
    actions: Math.max(0, existing.actions + (delta.actions ?? 0)),
    xpEarned: Math.max(0, existing.xpEarned + (delta.xpEarned ?? 0)),
    tasksCompleted: Math.max(0, existing.tasksCompleted + (delta.tasksCompleted ?? 0)),
    habitsChecked: Math.max(0, existing.habitsChecked + (delta.habitsChecked ?? 0)),
    studyMinutes: Math.max(0, existing.studyMinutes + (delta.studyMinutes ?? 0)),
    workouts: Math.max(0, existing.workouts + (delta.workouts ?? 0)),
    goalsUpdated: Math.max(0, existing.goalsUpdated + (delta.goalsUpdated ?? 0)),
    expensesLogged: Math.max(0, existing.expensesLogged + (delta.expensesLogged ?? 0)),
  };
  return {
    ...map,
    [dateKey]: {
      date: dateKey,
      ...nextBase,
      score: computeActivityScore(nextBase),
      lastUpdated: new Date().toISOString(),
    },
  };
}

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
  dailyActivity: Record<string, DailyActivityRecord>;
  desiredScores: Record<string, number>;
}

const DEFAULT_TWIN_DATA: TwinData = {
  goals: [
    { id: "seed-goal-1", title: "Learn TypeScript", progress: 70 },
    { id: "seed-goal-2", title: "Build FutureSync", progress: 45 },
    { id: "seed-goal-3", title: "Improve React Skills", progress: 80 },
  ],
  tasks: [
    { id: "seed-task-1", title: "Practice TypeScript", completed: false, goalId: "seed-goal-1" },
    { id: "seed-task-2", title: "Work on FutureSync UI", completed: true, goalId: "seed-goal-2" },
    { id: "seed-task-3", title: "Review React concepts", completed: false, goalId: "seed-goal-3" },
  ],
  habits: [
    { id: "seed-habit-1", title: "Code for 1 hour", streak: 7, checked: false, goalId: "seed-goal-1" },
    { id: "seed-habit-2", title: "Read documentation", streak: 4, checked: false, goalId: "seed-goal-3" },
    { id: "seed-habit-3", title: "Exercise", streak: 10, checked: true, goalId: null },
  ],
  studyTopics: [
    {
      id: "seed-topic-1",
      title: "TypeScript Generics & Utility Types",
      category: "Frontend",
      progress: 75,
      reviewDue: "Today",
    },
    {
      id: "seed-topic-2",
      title: "React 19 & Server Components",
      category: "Frontend",
      progress: 60,
      reviewDue: "In 2 days",
    },
    {
      id: "seed-topic-3",
      title: "System Design: Caching & WebSockets",
      category: "Architecture",
      progress: 40,
      reviewDue: "Today",
    },
    {
      id: "seed-topic-4",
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
      id: "seed-workout-1",
      activity: "Calisthenics & Core Sprint",
      duration: 30,
      intensity: "Moderate",
      time: "Today 08:00 AM",
    },
    {
      id: "seed-workout-2",
      activity: "5km Tempo Run",
      duration: 26,
      intensity: "High",
      time: "Yesterday 06:30 PM",
    },
  ],
  savings: 14500,
  monthlyBurn: 2100,
  expenses: [
    { id: "seed-expense-1", title: "Cloud APIs & Server Hosting", amount: 35, category: "Tech & Work" },
    { id: "seed-expense-2", title: "High-Protein Nutrition", amount: 85, category: "Health" },
    { id: "seed-expense-3", title: "Online Course Subscription", amount: 29, category: "Education" },
  ],
  sprintsCompleted: 1,
  xp: 120,
  dailyActivity: {},
  desiredScores: {},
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
  syncStatus: SyncStatus;
  // Goals
  addGoal: (title: string) => void;
  deleteGoal: (id: string) => void;
  increaseGoalProgress: (id: string) => void;
  // Tasks
  addTask: (title: string, goalId?: string | null) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  linkTaskToGoal: (taskId: string, goalId: string | null) => void;
  // Habits
  addHabit: (title: string, goalId?: string | null) => void;
  toggleHabit: (id: string) => void;
  deleteHabit: (id: string) => void;
  linkHabitToGoal: (habitId: string, goalId: string | null) => void;
  // Study
  addTopic: (title: string, category: string) => void;
  deleteTopic: (id: string) => void;
  practiceTopic: (id: string) => void;
  // Fitness
  setEnergy: (val: number) => void;
  setSleep: (val: number) => void;
  addWorkout: (activity: string, duration: number, intensity: "Light" | "Moderate" | "High") => void;
  deleteWorkout: (id: string) => void;
  // Finances
  addExpense: (title: string, amount: number, category?: string) => void;
  deleteExpense: (id: string) => void;
  setSavings: (val: number) => void;
  setMonthlyBurn: (val: number) => void;
  // Focus Sprint
  completeFocusSprint: (category: "study" | "fitness" | "finance" | "task", durationMinutes: number) => void;
  // Daily Activity Calendar
  adjustDailyActivity: (
    dateKey: string,
    delta: Partial<{
      tasksCompleted: number;
      habitsChecked: number;
      studyMinutes: number;
      workouts: number;
      goalsUpdated: number;
      expensesLogged: number;
      xpEarned: number;
      actions: number;
    }>
  ) => void;
  resetDailyActivity: (dateKey: string) => void;
  setDesiredScore: (dateKey: string, score: number | null) => void;
  // Reset
  resetTwinData: () => void;
}

const TwinContext = createContext<TwinContextValue | null>(null);

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function getStorageKey(userEmail?: string | null) {
  const safe = (userEmail || "guest").toLowerCase().trim();
  return `futuresync_twin_v3_${safe}`;
}

function loadCachedTwinData(storageKey: string): TwinData {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_TWIN_DATA;
    const parsed = JSON.parse(raw) as Partial<TwinData>;
    return {
      ...DEFAULT_TWIN_DATA,
      ...parsed,
      goals: (parsed.goals ?? DEFAULT_TWIN_DATA.goals).map((g) => ({ ...g, id: String(g.id) })),
      tasks: (parsed.tasks ?? DEFAULT_TWIN_DATA.tasks).map((t) => ({ ...t, id: String(t.id) })),
      habits: (parsed.habits ?? DEFAULT_TWIN_DATA.habits).map((h) => ({ ...h, id: String(h.id) })),
      studyTopics: (parsed.studyTopics ?? DEFAULT_TWIN_DATA.studyTopics).map((s) => ({
        ...s,
        id: String(s.id),
      })),
      workouts: (parsed.workouts ?? DEFAULT_TWIN_DATA.workouts).map((w) => ({
        ...w,
        id: String(w.id),
      })),
      expenses: (parsed.expenses ?? DEFAULT_TWIN_DATA.expenses).map((e) => ({
        ...e,
        id: String(e.id),
      })),
      dailyActivity:
        parsed.dailyActivity && typeof parsed.dailyActivity === "object"
          ? parsed.dailyActivity
          : {},
      desiredScores:
        parsed.desiredScores && typeof parsed.desiredScores === "object"
          ? parsed.desiredScores
          : {},
    };
  } catch {
    return DEFAULT_TWIN_DATA;
  }
}

function formatLoggedAt(iso?: string | null): string {
  if (!iso) return "Logged";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Logged";
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TwinProvider({
  userId,
  userEmail,
  children,
}: {
  userId?: string | null;
  userEmail?: string | null;
  children: ReactNode;
}) {
  const storageKey = getStorageKey(userEmail);
  const [data, setData] = useState<TwinData>(() => loadCachedTwinData(storageKey));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    supabaseConfigured && userId ? "syncing" : "local"
  );
  const dataRef = useRef<TwinData>(data);
  dataRef.current = data;

  const canSync = Boolean(supabaseConfigured && supabase && userId);

  // Helper to run background Supabase writes with graceful offline fallback
  const syncWrite = (operation: () => PromiseLike<{ error: unknown }>) => {
    if (!canSync) return;
    setSyncStatus("syncing");
    Promise.resolve(operation())
      .then(({ error }) => {
        if (error) {
          console.warn("Supabase sync write error:", error);
          setSyncStatus("offline");
        } else {
          setSyncStatus("synced");
        }
      })
      .catch((err) => {
        console.warn("Supabase sync failed (using offline cache):", err);
        setSyncStatus("offline");
      });
  };

  const syncProfile = (patch: Partial<{
    energy: number;
    sleep: number;
    savings: number;
    monthly_burn: number;
    study_minutes_today: number;
    sprints_completed: number;
    xp: number;
  }>) => {
    const client = supabase;
    if (!canSync || !client || !userId) return;
    syncWrite(() =>
      client
        .from("profiles")
        .upsert({ id: userId, ...patch }, { onConflict: "id" })
    );
  };

  const syncProgressRecord = (record?: DailyActivityRecord) => {
    const client = supabase;
    if (!canSync || !client || !userId || !record) return;
    syncWrite(() =>
      client.from("progress_records").upsert(
        {
          user_id: userId,
          record_date: record.date,
          actions: record.actions,
          xp_earned: record.xpEarned,
          tasks_completed: record.tasksCompleted,
          habits_checked: record.habitsChecked,
          study_minutes: record.studyMinutes,
          workouts: record.workouts,
          goals_updated: record.goalsUpdated,
          expenses_logged: record.expensesLogged,
          score: record.score,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,record_date" }
      )
    );
  };

  // Reload local cache when active user changes
  useEffect(() => {
    setData(loadCachedTwinData(storageKey));
  }, [storageKey]);

  // Persist every change automatically to localStorage as an offline cache
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey, data]);

  // Hydrate from Supabase when authenticated
  useEffect(() => {
    if (!canSync || !supabase || !userId) {
      setSyncStatus("local");
      return;
    }

    let cancelled = false;
    setSyncStatus("syncing");

    async function hydrateFromSupabase() {
      if (!supabase || !userId) return;
      try {
        const [
          goalsRes,
          tasksRes,
          habitsRes,
          topicsRes,
          workoutsRes,
          expensesRes,
          profileRes,
          progressRes,
        ] = await Promise.all([
          supabase.from("goals").select("id,title,progress").order("created_at", { ascending: true }),
          supabase.from("tasks").select("id,title,completed,goal_id").order("created_at", { ascending: true }),
          supabase.from("habits").select("id,title,streak,checked,goal_id").order("created_at", { ascending: true }),
          supabase
            .from("study_topics")
            .select("id,title,category,progress,review_due")
            .order("created_at", { ascending: true }),
          supabase
            .from("workouts")
            .select("id,activity,duration,intensity,logged_at")
            .order("logged_at", { ascending: false }),
          supabase
            .from("expenses")
            .select("id,title,amount,category,created_at")
            .order("created_at", { ascending: false }),
          supabase
            .from("profiles")
            .select("energy,sleep,savings,monthly_burn,study_minutes_today,sprints_completed,xp")
            .eq("id", userId)
            .maybeSingle(),
          supabase
            .from("progress_records")
            .select("record_date,actions,xp_earned,tasks_completed,habits_checked,study_minutes,workouts,goals_updated,expenses_logged,score,updated_at")
            .order("record_date", { ascending: true }),
        ]);

        if (cancelled) return;

        const hasQueryError =
          goalsRes.error ||
          tasksRes.error ||
          habitsRes.error ||
          topicsRes.error ||
          workoutsRes.error ||
          expensesRes.error ||
          profileRes.error ||
          progressRes.error;

        if (hasQueryError) {
          console.warn("Supabase hydration partial error:", {
            goals: goalsRes.error,
            tasks: tasksRes.error,
            habits: habitsRes.error,
            topics: topicsRes.error,
            workouts: workoutsRes.error,
            expenses: expensesRes.error,
            profile: profileRes.error,
          });
          setSyncStatus("offline");
          return;
        }

        const remoteCounts =
          (goalsRes.data?.length ?? 0) +
          (tasksRes.data?.length ?? 0) +
          (habitsRes.data?.length ?? 0) +
          (topicsRes.data?.length ?? 0) +
          (workoutsRes.data?.length ?? 0) +
          (expensesRes.data?.length ?? 0);

        const profile = profileRes.data;
        const remoteProgressRows = progressRes.data ?? [];
        const hydratedActivity: Record<string, DailyActivityRecord> = {};
        for (const r of remoteProgressRows) {
          hydratedActivity[r.record_date] = {
            date: r.record_date,
            actions: r.actions ?? 0,
            xpEarned: r.xp_earned ?? 0,
            tasksCompleted: r.tasks_completed ?? 0,
            habitsChecked: r.habits_checked ?? 0,
            studyMinutes: r.study_minutes ?? 0,
            workouts: r.workouts ?? 0,
            goalsUpdated: r.goals_updated ?? 0,
            expensesLogged: r.expenses_logged ?? 0,
            score: r.score ?? 0,
            lastUpdated: r.updated_at ?? new Date().toISOString(),
          };
        }

        setData((prev) => ({
          ...prev,
          goals:
            remoteCounts > 0
              ? (goalsRes.data ?? []).map((g) => ({
                  id: g.id,
                  title: g.title,
                  progress: g.progress ?? 0,
                }))
              : prev.goals,
          tasks:
            remoteCounts > 0
              ? (tasksRes.data ?? []).map((t) => ({
                  id: t.id,
                  title: t.title,
                  completed: Boolean(t.completed),
                  goalId: t.goal_id ?? null,
                }))
              : prev.tasks,
          habits:
            remoteCounts > 0
              ? (habitsRes.data ?? []).map((h) => ({
                  id: h.id,
                  title: h.title,
                  streak: h.streak ?? 0,
                  checked: Boolean(h.checked),
                  goalId: h.goal_id ?? null,
                }))
              : prev.habits,
          studyTopics:
            remoteCounts > 0
              ? (topicsRes.data ?? []).map((s) => ({
                  id: s.id,
                  title: s.title,
                  category: s.category ?? "General",
                  progress: s.progress ?? 0,
                  reviewDue: s.review_due ?? "Today",
                }))
              : prev.studyTopics,
          workouts:
            remoteCounts > 0
              ? (workoutsRes.data ?? []).map((w) => ({
                  id: w.id,
                  activity: w.activity,
                  duration: w.duration ?? 20,
                  intensity:
                    w.intensity === "Light" || w.intensity === "High"
                      ? w.intensity
                      : "Moderate",
                  time: formatLoggedAt(w.logged_at),
                }))
              : prev.workouts,
          expenses:
            remoteCounts > 0
              ? (expensesRes.data ?? []).map((e) => ({
                  id: e.id,
                  title: e.title,
                  amount: Number(e.amount ?? 0),
                  category: e.category ?? "General",
                  date: e.created_at ? String(e.created_at).slice(0, 10) : undefined,
                }))
              : prev.expenses,
          dailyActivity:
            remoteProgressRows.length > 0 ? hydratedActivity : prev.dailyActivity,
          energy: profile?.energy ?? prev.energy,
          sleep: profile?.sleep != null ? Number(profile.sleep) : prev.sleep,
          savings: profile?.savings != null ? Number(profile.savings) : prev.savings,
          monthlyBurn:
            profile?.monthly_burn != null ? Number(profile.monthly_burn) : prev.monthlyBurn,
          studyMinutesToday: profile?.study_minutes_today ?? prev.studyMinutesToday,
          sprintsCompleted: profile?.sprints_completed ?? prev.sprintsCompleted,
          xp: profile?.xp ?? prev.xp,
        }));

        setSyncStatus("synced");
      } catch (err) {
        console.warn("Supabase offline, serving cached state:", err);
        if (!cancelled) setSyncStatus("offline");
      }
    }

    hydrateFromSupabase();

    return () => {
      cancelled = true;
    };
  }, [canSync, userId]);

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
    syncStatus,
    addGoal: (title) => {
      const clean = title.trim();
      if (!clean) return;
      const id = makeId();
      const todayKey = getLocalDateKey();
      const nextXp = dataRef.current.xp + 5;
      setData((prev) => ({
        ...prev,
        goals: [...prev.goals, { id, title: clean, progress: 0 }],
        xp: nextXp,
        dailyActivity: applyActivityDelta(prev.dailyActivity, todayKey, {
          actions: 1,
          goalsUpdated: 1,
          xpEarned: 5,
        }),
      }));
      const client = supabase;
      if (client && userId) {
        syncWrite(() =>
          client.from("goals").insert({ id, user_id: userId, title: clean, progress: 0 })
        );
      }
      syncProfile({ xp: nextXp });
    },
    deleteGoal: (id) => {
      setData((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
        tasks: prev.tasks.map((t) => (t.goalId === id ? { ...t, goalId: null } : t)),
        habits: prev.habits.map((h) => (h.goalId === id ? { ...h, goalId: null } : h)),
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() => client.from("goals").delete().eq("id", id));
      }
    },
    increaseGoalProgress: (id) => {
      const current = dataRef.current.goals.find((g) => g.id === id);
      if (!current) return;
      const nextProgress = Math.min(100, current.progress + 10);
      const nextXp = dataRef.current.xp + 10;
      const todayKey = getLocalDateKey();
      const nextDaily = applyActivityDelta(dataRef.current.dailyActivity, todayKey, {
        actions: 1,
        goalsUpdated: 1,
        xpEarned: 10,
      });
      setData((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, progress: nextProgress } : g)),
        xp: nextXp,
        dailyActivity: nextDaily,
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() =>
          client.from("goals").update({ progress: nextProgress }).eq("id", id)
        );
      }
      syncProfile({ xp: nextXp });
      syncProgressRecord(nextDaily[todayKey]);
    },
    addTask: (title, goalId = null) => {
      const clean = title.trim();
      if (!clean) return;
      const id = makeId();
      const todayKey = getLocalDateKey();
      const normalizedGoalId = goalId || null;
      const nextDaily = applyActivityDelta(dataRef.current.dailyActivity, todayKey, {
        actions: 1,
      });
      setData((prev) => ({
        ...prev,
        tasks: [...prev.tasks, { id, title: clean, completed: false, goalId: normalizedGoalId }],
        dailyActivity: nextDaily,
      }));
      const client = supabase;
      if (client && userId) {
        syncWrite(() =>
          client.from("tasks").insert({
            id,
            user_id: userId,
            goal_id: normalizedGoalId && isUuid(normalizedGoalId) ? normalizedGoalId : null,
            title: clean,
            completed: false,
          })
        );
      }
      syncProgressRecord(nextDaily[todayKey]);
    },
    toggleTask: (id) => {
      const target = dataRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextDone = !target.completed;
      const nextXp = nextDone
        ? dataRef.current.xp + 15
        : Math.max(0, dataRef.current.xp - 15);
      const todayKey = getLocalDateKey();
      const nextDaily = applyActivityDelta(dataRef.current.dailyActivity, todayKey, {
        actions: nextDone ? 1 : -1,
        tasksCompleted: nextDone ? 1 : -1,
        xpEarned: nextDone ? 15 : -15,
      });

      const linkedGoal = target.goalId
        ? dataRef.current.goals.find((g) => g.id === target.goalId)
        : undefined;
      const nextGoalProgress = linkedGoal
        ? Math.min(100, Math.max(0, linkedGoal.progress + (nextDone ? 10 : -10)))
        : null;

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, completed: nextDone } : t
        ),
        goals:
          linkedGoal && nextGoalProgress !== null
            ? prev.goals.map((g) =>
                g.id === linkedGoal.id ? { ...g, progress: nextGoalProgress } : g
              )
            : prev.goals,
        xp: nextXp,
        dailyActivity: nextDaily,
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() =>
          client.from("tasks").update({ completed: nextDone }).eq("id", id)
        );
      }
      if (client && linkedGoal && nextGoalProgress !== null && isUuid(linkedGoal.id)) {
        syncWrite(() =>
          client.from("goals").update({ progress: nextGoalProgress }).eq("id", linkedGoal.id)
        );
      }
      syncProfile({ xp: nextXp });
      syncProgressRecord(nextDaily[todayKey]);
    },
    deleteTask: (id) => {
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() => client.from("tasks").delete().eq("id", id));
      }
    },
    linkTaskToGoal: (taskId, goalId) => {
      const normalized = goalId || null;
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, goalId: normalized } : t
        ),
      }));
      const client = supabase;
      if (client && isUuid(taskId)) {
        syncWrite(() =>
          client
            .from("tasks")
            .update({ goal_id: normalized && isUuid(normalized) ? normalized : null })
            .eq("id", taskId)
        );
      }
    },
    addHabit: (title, goalId = null) => {
      const clean = title.trim();
      if (!clean) return;
      const id = makeId();
      const todayKey = getLocalDateKey();
      const normalizedGoalId = goalId || null;
      const nextDaily = applyActivityDelta(dataRef.current.dailyActivity, todayKey, {
        actions: 1,
      });
      setData((prev) => ({
        ...prev,
        habits: [
          ...prev.habits,
          { id, title: clean, streak: 0, checked: false, goalId: normalizedGoalId },
        ],
        dailyActivity: nextDaily,
      }));
      const client = supabase;
      if (client && userId) {
        syncWrite(() =>
          client.from("habits").insert({
            id,
            user_id: userId,
            goal_id: normalizedGoalId && isUuid(normalizedGoalId) ? normalizedGoalId : null,
            title: clean,
            streak: 0,
            checked: false,
          })
        );
      }
      syncProgressRecord(nextDaily[todayKey]);
    },
    toggleHabit: (id) => {
      const target = dataRef.current.habits.find((h) => h.id === id);
      if (!target) return;
      const nextChecked = !target.checked;
      const nextStreak = target.checked ? Math.max(0, target.streak - 1) : target.streak + 1;
      const nextXp = nextChecked
        ? dataRef.current.xp + 10
        : Math.max(0, dataRef.current.xp - 10);
      const todayKey = getLocalDateKey();
      const nextDaily = applyActivityDelta(dataRef.current.dailyActivity, todayKey, {
        actions: nextChecked ? 1 : -1,
        habitsChecked: nextChecked ? 1 : -1,
        xpEarned: nextChecked ? 10 : -10,
      });

      const linkedGoal = target.goalId
        ? dataRef.current.goals.find((g) => g.id === target.goalId)
        : undefined;
      const nextGoalProgress = linkedGoal
        ? Math.min(100, Math.max(0, linkedGoal.progress + (nextChecked ? 5 : -5)))
        : null;

      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === id ? { ...h, checked: nextChecked, streak: nextStreak } : h
        ),
        goals:
          linkedGoal && nextGoalProgress !== null
            ? prev.goals.map((g) =>
                g.id === linkedGoal.id ? { ...g, progress: nextGoalProgress } : g
              )
            : prev.goals,
        xp: nextXp,
        dailyActivity: nextDaily,
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() =>
          client
            .from("habits")
            .update({ checked: nextChecked, streak: nextStreak })
            .eq("id", id)
        );
      }
      if (client && linkedGoal && nextGoalProgress !== null && isUuid(linkedGoal.id)) {
        syncWrite(() =>
          client.from("goals").update({ progress: nextGoalProgress }).eq("id", linkedGoal.id)
        );
      }
      syncProfile({ xp: nextXp });
      syncProgressRecord(nextDaily[todayKey]);
    },
    deleteHabit: (id) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() => client.from("habits").delete().eq("id", id));
      }
    },
    linkHabitToGoal: (habitId, goalId) => {
      const normalized = goalId || null;
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === habitId ? { ...h, goalId: normalized } : h
        ),
      }));
      const client = supabase;
      if (client && isUuid(habitId)) {
        syncWrite(() =>
          client
            .from("habits")
            .update({ goal_id: normalized && isUuid(normalized) ? normalized : null })
            .eq("id", habitId)
        );
      }
    },
    addTopic: (title, category) => {
      const clean = title.trim();
      if (!clean) return;
      const id = makeId();
      const todayKey = getLocalDateKey();
      setData((prev) => ({
        ...prev,
        studyTopics: [
          ...prev.studyTopics,
          { id, title: clean, category, progress: 0, reviewDue: "Today" },
        ],
        dailyActivity: applyActivityDelta(prev.dailyActivity, todayKey, {
          actions: 1,
        }),
      }));
      const client = supabase;
      if (client && userId) {
        syncWrite(() =>
          client.from("study_topics").insert({
            id,
            user_id: userId,
            title: clean,
            category,
            progress: 0,
            review_due: "Today",
          })
        );
      }
    },
    deleteTopic: (id) => {
      setData((prev) => ({
        ...prev,
        studyTopics: prev.studyTopics.filter((t) => t.id !== id),
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() => client.from("study_topics").delete().eq("id", id));
      }
    },
    practiceTopic: (id) => {
      const target = dataRef.current.studyTopics.find((t) => t.id === id);
      if (!target) return;
      const nextProgress = Math.min(100, target.progress + 15);
      const nextReviewDue = nextProgress >= 85 ? "Mastered" : "In 3 days";
      const nextStudyMinutes = dataRef.current.studyMinutesToday + 25;
      const nextXp = dataRef.current.xp + 20;
      const todayKey = getLocalDateKey();
      setData((prev) => ({
        ...prev,
        studyTopics: prev.studyTopics.map((t) =>
          t.id === id ? { ...t, progress: nextProgress, reviewDue: nextReviewDue } : t
        ),
        studyMinutesToday: nextStudyMinutes,
        xp: nextXp,
        dailyActivity: applyActivityDelta(prev.dailyActivity, todayKey, {
          actions: 1,
          studyMinutes: 25,
          xpEarned: 20,
        }),
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() =>
          client
            .from("study_topics")
            .update({ progress: nextProgress, review_due: nextReviewDue })
            .eq("id", id)
        );
      }
      syncProfile({ study_minutes_today: nextStudyMinutes, xp: nextXp });
    },
    setEnergy: (val) => {
      const nextEnergy = Math.max(10, Math.min(100, val));
      setData((prev) => ({ ...prev, energy: nextEnergy }));
      syncProfile({ energy: nextEnergy });
    },
    setSleep: (val) => {
      const nextSleep = Math.max(3, Math.min(12, val));
      setData((prev) => ({ ...prev, sleep: nextSleep }));
      syncProfile({ sleep: nextSleep });
    },
    addWorkout: (activity, duration, intensity) => {
      const clean = activity.trim();
      if (!clean) return;
      const id = makeId();
      const dur = Number(duration) || 20;
      const nextEnergy = Math.min(100, dataRef.current.energy + 10);
      const nextXp = dataRef.current.xp + 25;
      const todayKey = getLocalDateKey();
      setData((prev) => ({
        ...prev,
        workouts: [
          { id, activity: clean, duration: dur, intensity, time: "Just now" },
          ...prev.workouts,
        ],
        energy: nextEnergy,
        xp: nextXp,
        dailyActivity: applyActivityDelta(prev.dailyActivity, todayKey, {
          actions: 1,
          workouts: 1,
          xpEarned: 25,
        }),
      }));
      const client = supabase;
      if (client && userId) {
        syncWrite(() =>
          client.from("workouts").insert({
            id,
            user_id: userId,
            activity: clean,
            duration: dur,
            intensity,
          })
        );
      }
      syncProfile({ energy: nextEnergy, xp: nextXp });
    },
    deleteWorkout: (id) => {
      setData((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== id),
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() => client.from("workouts").delete().eq("id", id));
      }
    },
    addExpense: (title, amount, category = "General") => {
      const clean = title.trim();
      if (!clean || !amount) return;
      const id = makeId();
      const amt = Math.max(0, Number(amount));
      const nextSavings = Math.max(0, dataRef.current.savings - amt);
      const nextXp = dataRef.current.xp + 5;
      const todayKey = getLocalDateKey();
      setData((prev) => ({
        ...prev,
        expenses: [
          { id, title: clean, amount: amt, category, date: todayKey },
          ...prev.expenses,
        ],
        savings: nextSavings,
        xp: nextXp,
        dailyActivity: applyActivityDelta(prev.dailyActivity, todayKey, {
          actions: 1,
          expensesLogged: 1,
          xpEarned: 5,
        }),
      }));
      const client = supabase;
      if (client && userId) {
        syncWrite(() =>
          client.from("expenses").insert({
            id,
            user_id: userId,
            title: clean,
            amount: amt,
            category,
          })
        );
      }
      syncProfile({ savings: nextSavings, xp: nextXp });
    },
    deleteExpense: (id) => {
      const target = dataRef.current.expenses.find((e) => e.id === id);
      const nextSavings = target
        ? dataRef.current.savings + target.amount
        : dataRef.current.savings;
      setData((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
        savings: nextSavings,
      }));
      const client = supabase;
      if (client && isUuid(id)) {
        syncWrite(() => client.from("expenses").delete().eq("id", id));
      }
      if (target) {
        syncProfile({ savings: nextSavings });
      }
    },
    setSavings: (val) => {
      const nextSavings = Math.max(0, val);
      setData((prev) => ({ ...prev, savings: nextSavings }));
      syncProfile({ savings: nextSavings });
    },
    setMonthlyBurn: (val) => {
      const nextBurn = Math.max(100, val);
      setData((prev) => ({ ...prev, monthlyBurn: nextBurn }));
      syncProfile({ monthly_burn: nextBurn });
    },
    completeFocusSprint: (category, durationMinutes) => {
      const nextSprints = dataRef.current.sprintsCompleted + 1;
      const nextXp = dataRef.current.xp + 20;
      const nextStudyMinutes =
        category === "study"
          ? dataRef.current.studyMinutesToday + durationMinutes
          : dataRef.current.studyMinutesToday;
      const nextEnergy =
        category === "fitness"
          ? Math.min(100, dataRef.current.energy + 8)
          : dataRef.current.energy;
      const todayKey = getLocalDateKey();

      setData((prev) => ({
        ...prev,
        sprintsCompleted: nextSprints,
        xp: nextXp,
        studyMinutesToday: nextStudyMinutes,
        energy: nextEnergy,
        dailyActivity: applyActivityDelta(prev.dailyActivity, todayKey, {
          actions: 1,
          studyMinutes: category === "study" ? durationMinutes : 0,
          workouts: category === "fitness" ? 1 : 0,
          tasksCompleted: category === "task" ? 1 : 0,
          expensesLogged: category === "finance" ? 1 : 0,
          xpEarned: 20,
        }),
      }));
      syncProfile({
        sprints_completed: nextSprints,
        xp: nextXp,
        study_minutes_today: nextStudyMinutes,
        energy: nextEnergy,
      });
    },
    adjustDailyActivity: (dateKey, delta) => {
      const nextDaily = applyActivityDelta(dataRef.current.dailyActivity, dateKey, delta);
      const nextXp = Math.max(0, dataRef.current.xp + (delta.xpEarned ?? 0));
      setData((prev) => ({
        ...prev,
        dailyActivity: nextDaily,
        xp: nextXp,
      }));
      syncProfile({ xp: nextXp });
      syncProgressRecord(nextDaily[dateKey]);
    },
    resetDailyActivity: (dateKey) => {
      const cleared = emptyActivityRecord(dateKey);
      setData((prev) => ({
        ...prev,
        dailyActivity: {
          ...prev.dailyActivity,
          [dateKey]: cleared,
        },
      }));
      syncProgressRecord(cleared);
    },
    setDesiredScore: (dateKey, score) => {
      setData((prev) => {
        const next = { ...prev.desiredScores };
        if (score === null || Number.isNaN(score)) {
          delete next[dateKey];
        } else {
          next[dateKey] = Math.min(100, Math.max(0, Math.round(score)));
        }
        return { ...prev, desiredScores: next };
      });
    },
    resetTwinData: () => {
      setData({
        ...DEFAULT_TWIN_DATA,
        dailyActivity: {},
        desiredScores: {},
      });
      syncProfile({
        energy: DEFAULT_TWIN_DATA.energy,
        sleep: DEFAULT_TWIN_DATA.sleep,
        savings: DEFAULT_TWIN_DATA.savings,
        monthly_burn: DEFAULT_TWIN_DATA.monthlyBurn,
        study_minutes_today: DEFAULT_TWIN_DATA.studyMinutesToday,
        sprints_completed: DEFAULT_TWIN_DATA.sprintsCompleted,
        xp: DEFAULT_TWIN_DATA.xp,
      });
    },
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
