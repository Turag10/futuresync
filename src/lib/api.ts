import { supabase, supabaseConfigured } from "./supabase";

const configuredApiUrl = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const BACKEND_URL = configuredApiUrl || (import.meta.env.DEV ? "http://localhost:3001" : "");

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (supabaseConfigured && supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    } catch {
      // Ignore auth header errors when offline
    }
  }
  return headers;
}

export interface TwinContext {
  goals?: { title: string; progress: number }[];
  tasks?: { title: string; completed: boolean }[];
  habits?: { title: string; streak: number; checked: boolean }[];
  energy?: number;
  sleep?: number;
  savings?: number;
  currentTime?: string;
}

export interface ChatMessage {
  role: "user" | "ai";
  content: string;
}

export interface BackendHealth {
  online: boolean;
  aiConnected: boolean;
  model?: string;
}

/* ─── Check Backend & Server-Side AI Status ─── */
export async function checkBackendHealth(): Promise<BackendHealth> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/health`);
    if (!res.ok) return { online: false, aiConnected: false };
    const data = await res.json();
    return {
      online: data.status === "ok",
      aiConnected: Boolean(data.ai),
      model: typeof data.model === "string" ? data.model : undefined,
    };
  } catch {
    return { online: false, aiConnected: false };
  }
}

/* ─── Chat with AI (Backend Gemini Proxy -> Smart Local Assistant) ─── */
export async function chatWithAI(
  message: string,
  history: ChatMessage[] = [],
  context?: TwinContext
): Promise<string> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify({ message, history, context }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.response) return data.response;
    } else if (res.status === 429) {
      return "You're sending messages very quickly. Please wait a few seconds and try again.";
    }
  } catch {
    // Backend offline — fall through to local assistant
  }

  return buildSmartLocalResponse(message, context);
}

/* ─── Predict next action (Strictly via Backend Proxy) ─── */
export interface AIPrediction {
  title: string;
  category: "study" | "fitness" | "finance" | "task";
  durationMinutes: number;
  impact: string;
  reason: string;
}

export async function predictNextAction(
  twinState: TwinContext
): Promise<AIPrediction | null> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/api/predict`, {
      method: "POST",
      headers,
      body: JSON.stringify({ twinState }),
    });

    if (res.ok) {
      const data = await res.json();
      return data.prediction ?? null;
    }
  } catch {
    // Backend offline
  }

  return null;
}

/* ─── Safe Basic Arithmetic Helper (no eval) ─── */
function trySolveMath(input: string): string | null {
  const lower = input.toLowerCase().trim();

  // Percentage: e.g. "15% of 240"
  const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const ans = (pct / 100) * base;
    return `**${pct}% of ${base}** is **${Number(ans.toFixed(4))}**.`;
  }

  // Binary arithmetic: e.g. "what is 25 * 48" or "144 / 12"
  const exprMatch = lower.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/x×÷^])\s*(-?\d+(?:\.\d+)?)/);
  if (!exprMatch) return null;
  const a = Number(exprMatch[1]);
  const op = exprMatch[2];
  const b = Number(exprMatch[3]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  let res: number;
  if (op === "+") res = a + b;
  else if (op === "-") res = a - b;
  else if (op === "*" || op === "x" || op === "×") res = a * b;
  else if (op === "/" || op === "÷") {
    if (b === 0) return "Division by zero is undefined.";
    res = a / b;
  } else if (op === "^") res = Math.pow(a, b);
  else return null;

  return `${a} ${op} ${b} = **${Number(res.toFixed(6))}**`;
}

/* ─── Context-Aware Local Assistant ─── */
function buildSmartLocalResponse(message: string, context?: TwinContext): string {
  const t = message.toLowerCase().trim();

  // 1. Direct math questions
  const mathAnswer = trySolveMath(message);
  if (mathAnswer && (/\d/.test(t) && (t.includes("what is") || t.includes("calculate") || t.includes("=") || t.includes("% of") || /^[\d\s+\-*/x×÷^().?]+$/.test(t)))) {
    return mathAnswer;
  }

  // 2. Date / time questions
  if (/\b(what time|current time|what day|today's date|date today)\b/.test(t)) {
    const now = new Date();
    const dateStr = now.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `It is currently **${timeStr}** on **${dateStr}**.`;
  }

  const openTasks = context?.tasks?.filter((x) => !x.completed) ?? [];
  const completedTasks = context?.tasks?.filter((x) => x.completed) ?? [];
  const goals = context?.goals ?? [];
  const habits = context?.habits ?? [];
  const pendingHabits = habits.filter((h) => !h.checked);
  const energy = context?.energy;
  const sleep = context?.sleep;
  const savings = context?.savings;

  // 3. Greetings
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|yo|sup)\b/.test(t)) {
    return `Hello. How can I help you today? You can ask me about your schedule, goals, finances, writing, coding, math, or any general question.`;
  }

  // 4. Thanks / closing
  if (/^(thanks|thank you|thx|got it|great)\b/.test(t)) {
    return `Glad to help. Let me know if anything else comes up.`;
  }

  // 5. Daily status summary
  if (t.includes("summary") || t.includes("status") || t.includes("report") || t.includes("how am i doing")) {
    const parts: string[] = ["Here is your current overview:"];
    if (goals.length) {
      const avg = Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length);
      parts.push(`- **Goals:** ${goals.length} active (${avg}% average progress)`);
    }
    if (context?.tasks?.length) {
      parts.push(`- **Tasks:** ${completedTasks.length} of ${context.tasks.length} completed`);
    }
    if (habits.length) {
      parts.push(`- **Habits:** ${habits.length - pendingHabits.length} of ${habits.length} done today`);
    }
    if (typeof energy === "number") {
      parts.push(`- **Energy:** ${energy}% (${sleep ?? "—"}h sleep)`);
    }
    if (typeof savings === "number") {
      parts.push(`- **Savings:** $${savings.toLocaleString()}`);
    }
    return parts.join("\n");
  }

  // 6. Planning / next step
  if (t.includes("plan") || t.includes("today") || t.includes("schedule") || t.includes("next") || t.includes("should i do")) {
    const lines: string[] = ["A focused plan for your next block:"];
    if (openTasks.length > 0) {
      lines.push(`1. **Top task:** ${openTasks[0].title} (25–45 minutes, single tab).`);
    } else if (goals.length > 0) {
      lines.push(`1. **Move a goal forward:** ${goals[0].title} (${goals[0].progress}% complete).`);
    }
    if (pendingHabits.length > 0) {
      lines.push(`2. **Habit check-in:** Complete *${pendingHabits[0].title}* (${pendingHabits[0].streak}-day streak).`);
    }
    if (typeof energy === "number" && energy < 55) {
      lines.push(`3. **Energy management:** At ${energy}%, take a short break or walk after this block.`);
    } else {
      lines.push(`3. **Use peak focus:** Handle demanding thinking work before checking messages.`);
    }
    return lines.join("\n");
  }

  // 7. Writing / email / communication
  if (t.includes("email") || t.includes("write") || t.includes("draft") || t.includes("message") || t.includes("essay")) {
    return `Here is a clean structure you can use right away:\n\n- **Subject / Opening:** State the purpose in one clear line.\n- **Context:** 1–2 sentences giving the essential background.\n- **Ask / Next step:** One specific action and a realistic deadline.\n- **Sign-off:** Short and courteous.\n\nIf you share the topic and tone, you can refine the draft once live AI is connected.`;
  }

  // 8. Career / interview / resume
  if (t.includes("interview") || t.includes("resume") || t.includes("cv") || t.includes("career") || t.includes("job")) {
    return `Three high-leverage fundamentals for career growth and interviews:\n\n1. **Quantify outcomes:** Replace duties with measurable results (e.g., *reduced load time by 35%*).\n2. **Use the STAR method:** Structure interview stories around **Situation, Task, Action, Result**.\n3. **Show proof of work:** Keep 2–3 focused projects or case studies you can walk through clearly.`;
  }

  // 9. Decision-making
  if (t.includes("decide") || t.includes("decision") || t.includes("choose") || t.includes("vs ") || t.includes("compare")) {
    return `A simple framework for making a clear decision:\n\n1. **Reversibility:** If it is easy to undo, decide quickly and adjust.\n2. **10-10-10 check:** How will this look in 10 days, 10 months, and 10 years?\n3. **Opportunity cost:** Ask what you are saying *no* to if you pick each option.`;
  }

  // 10. Study / coding / learning
  if (
    t.includes("study") ||
    t.includes("learn") ||
    t.includes("typescript") ||
    t.includes("react") ||
    t.includes("javascript") ||
    t.includes("python") ||
    t.includes("code") ||
    t.includes("coding") ||
    t.includes("programming") ||
    t.includes("skill")
  ) {
    return `An effective learning loop for technical topics:\n\n1. **30 min active practice** — build a small example from scratch instead of only reading.\n2. **10 min review** — write down what broke and why it worked once fixed.\n3. **5 min recall** — summarize the concept in 2–3 plain sentences from memory.`;
  }

  // 11. Tasks / productivity / focus
  if (t.includes("task") || t.includes("productivity") || t.includes("productive") || t.includes("focus") || t.includes("procrastinat")) {
    const taskList = openTasks.length
      ? `\n\nOpen tasks:\n${openTasks.slice(0, 4).map((x) => `- ${x.title}`).join("\n")}`
      : "";
    return `Pick the single highest-impact item and work on it for **25 uninterrupted minutes**. Lower the friction to start — open only the file or tool required.${taskList}`;
  }

  // 12. Goals
  if (t.includes("goal") || t.includes("roadmap") || t.includes("future")) {
    const list = goals.length
      ? `\n\nCurrent goals:\n${goals.map((g) => `- **${g.title}** — ${g.progress}%`).join("\n")}`
      : "";
    return `Effective goals pair a clear outcome with a weekly repeatable action. Focus on your lowest-progress milestone first to create balanced momentum.${list}`;
  }

  // 13. Habits
  if (t.includes("habit") || t.includes("routine") || t.includes("streak")) {
    const topStreak = habits.length ? Math.max(...habits.map((h) => h.streak)) : 0;
    return `Pair a new habit with an existing daily cue, keep the minimum version under 2 minutes for busy days, and track consistency rather than perfection. Your longest current streak is **${topStreak} days**.`;
  }

  // 14. Fitness / health / energy / sleep
  if (t.includes("fitness") || t.includes("exercise") || t.includes("workout") || t.includes("energy") || t.includes("sleep") || t.includes("tired") || t.includes("stress")) {
    const state =
      typeof energy === "number" || typeof sleep === "number"
        ? `Current readings: **${energy ?? "—"}% energy**, **${sleep ?? "—"}h sleep**. `
        : "";
    if (typeof sleep === "number" && sleep < 6.5) {
      return `${state}Prioritize recovery today: light walking or mobility, steady hydration, and an earlier wind-down tonight.`;
    }
    return `${state}A solid baseline session is a 5-minute warm-up, 20–30 minutes of strength or brisk cardio, and a short cooldown. Log it in **Fitness** to keep your energy score accurate.`;
  }

  // 15. Finances
  if (t.includes("finance") || t.includes("money") || t.includes("budget") || t.includes("saving") || t.includes("expense") || t.includes("runway")) {
    const savingsText =
      typeof savings === "number" ? `Tracked savings: **$${savings.toLocaleString()}**. ` : "";
    return `${savingsText}To protect your runway, audit recurring subscriptions monthly, wait 48 hours on non-essential purchases, and automate savings before discretionary spending.`;
  }

  // 16. Honest concise response for arbitrary open-ended questions when live AI isn't connected
  return `I'm currently running in **local mode** (live AI isn't connected right now), so I can immediately help with your **FutureSync data** (daily plan, status summary, goals, tasks, habits, energy, finances), **basic math**, **current date/time**, and structured guidance on study, writing, career, and decisions.\n\nFor open-ended answers on *any* topic — like deeper explanations, custom code, or research — connect the live AI backend and click **Refresh**.`;
}
