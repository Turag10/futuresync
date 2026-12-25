const BACKEND_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(
  /\/+$/,
  ""
);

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

/* ─── Chat with AI (Backend Gemini Proxy -> Context-Aware Local Assistant) ─── */
export async function chatWithAI(
  message: string,
  history: ChatMessage[] = [],
  context?: TwinContext
): Promise<string> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history, context }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.response) return data.response;
    } else if (res.status === 429) {
      return "You're sending messages very quickly. Please wait a few seconds and try again.";
    }
  } catch {
    // Backend offline — fall through to context-aware local assistant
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
    const res = await fetch(`${BACKEND_URL}/api/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

/* ─── Context-Aware Local Assistant (realistic, personalized fallback) ─── */
function buildSmartLocalResponse(message: string, context?: TwinContext): string {
  const t = message.toLowerCase().trim();

  const openTasks = context?.tasks?.filter((x) => !x.completed) ?? [];
  const completedTasks = context?.tasks?.filter((x) => x.completed) ?? [];
  const goals = context?.goals ?? [];
  const habits = context?.habits ?? [];
  const pendingHabits = habits.filter((h) => !h.checked);
  const topGoal = goals[0];
  const energy = context?.energy;
  const sleep = context?.sleep;
  const savings = context?.savings;

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|yo)\b/.test(t)) {
    const statusParts: string[] = [];
    if (typeof energy === "number") statusParts.push(`energy at **${energy}%**`);
    if (openTasks.length) statusParts.push(`**${openTasks.length}** open task${openTasks.length === 1 ? "" : "s"}`);
    if (pendingHabits.length) statusParts.push(`**${pendingHabits.length}** habit${pendingHabits.length === 1 ? "" : "s"} left today`);
    const snapshot = statusParts.length ? ` Right now I see ${statusParts.join(", ")}.` : "";
    return `Good to see you.${snapshot}\n\nWhat would you like to focus on — planning today's top priority, reviewing your goals, optimizing a study block, or checking in on your finances?`;
  }

  if (
    t.includes("plan") ||
    t.includes("today") ||
    t.includes("schedule") ||
    t.includes("next") ||
    t.includes("should i do")
  ) {
    const lines: string[] = ["Here is a practical plan based on your current snapshot:"];
    if (openTasks.length > 0) {
      lines.push(`1. **Start with:** *${openTasks[0].title}* (25–45 min focused sprint, notifications off).`);
    } else if (topGoal) {
      lines.push(`1. **Advance your goal:** *${topGoal.title}* (${topGoal.progress}% done) — push it forward by one concrete milestone.`);
    }
    if (pendingHabits.length > 0) {
      lines.push(`2. **Protect your streak:** Check off *${pendingHabits[0].title}* (current streak: ${pendingHabits[0].streak} days).`);
    }
    if (typeof energy === "number" && energy < 55) {
      lines.push(`3. **Pace your energy (${energy}%):** Keep deep work short and schedule a 10–15 minute walk or recovery break.`);
    } else {
      lines.push(`3. **Energy window (${energy ?? 80}%):** Use your peak alertness now for learning or hard problem-solving before switching to lighter admin.`);
    }
    return lines.join("\n");
  }

  if (
    t.includes("study") ||
    t.includes("learn") ||
    t.includes("typescript") ||
    t.includes("react") ||
    t.includes("code") ||
    t.includes("coding") ||
    t.includes("skill")
  ) {
    const focusNote =
      typeof energy === "number" && energy >= 75
        ? `With your energy at **${energy}%**, this is a strong window for deep technical work.`
        : typeof energy === "number"
          ? `At **${energy}%** energy, keep the session tight and hands-on rather than passive reading.`
          : "";
    return `Here is a focused approach that builds retention quickly:\n\n1. **30 min active building** — solve one real problem or write a small feature without copying snippets.\n2. **10 min deliberate review** — note every mistake or concept you had to look up.\n3. **5 min spaced-repetition summary** — write 2–3 bullet takeaways in your own words.\n\n${focusNote}`.trim();
  }

  if (t.includes("task") || t.includes("productivity") || t.includes("productive") || t.includes("focus")) {
    const taskList = openTasks.length
      ? `\n\nYour open tasks right now:\n${openTasks.slice(0, 4).map((x) => `- ${x.title}`).join("\n")}`
      : completedTasks.length
        ? `\n\nYou have already completed all **${completedTasks.length}** tasks today.`
        : "";
    return `To regain momentum, pick **one** task you have been avoiding and commit to a single 25-minute block with only one tab open.${taskList}\n\nMomentum usually follows action — start small and let completion carry you forward.`;
  }

  if (t.includes("goal") || t.includes("roadmap") || t.includes("future")) {
    const goalSummary = goals.length
      ? goals.map((g) => `- **${g.title}** — ${g.progress}%`).join("\n")
      : "- No goals added yet.";
    const lowest = goals.length
      ? [...goals].sort((a, b) => a.progress - b.progress)[0]
      : null;
    const tip = lowest
      ? `\n\n**Highest leverage move:** *${lowest.title}* is currently at ${lowest.progress}%. Breaking it into 3 small weekly deliverables will move your Future Score fastest.`
      : "";
    return `Here is where your goals stand:\n${goalSummary}${tip}`;
  }

  if (t.includes("habit") || t.includes("routine") || t.includes("streak")) {
    const topStreak = habits.length ? Math.max(...habits.map((h) => h.streak)) : 0;
    const pendingLine = pendingHabits.length
      ? `Remaining today: ${pendingHabits.map((h) => `**${h.title}**`).join(", ")}.`
      : habits.length
        ? "All tracked habits are checked off for today."
        : "";
    return `Consistency outperforms intensity. Anchor each habit to an existing daily cue (e.g., right after coffee or right after work) and define a **2-minute minimum version** for low-energy days.\n\nTop current streak: **${topStreak} days**. ${pendingLine}`.trim();
  }

  if (t.includes("fitness") || t.includes("exercise") || t.includes("workout") || t.includes("energy") || t.includes("sleep") || t.includes("tired")) {
    const metricsLine =
      typeof energy === "number" || typeof sleep === "number"
        ? `Current readiness: **${energy ?? "—"}% energy** · **${sleep ?? "—"}h sleep**.`
        : "";
    if (typeof sleep === "number" && sleep < 6.5) {
      return `${metricsLine}\n\nWith under 6.5 hours of sleep, prioritize **recovery over intensity** today:\n- 20–30 min brisk walk or mobility flow\n- Hydration + morning daylight\n- Protect tonight's wind-down window so tomorrow's focus rebounds.`;
    }
    return `${metricsLine}\n\nA balanced session today looks like:\n- **5 min** dynamic warm-up\n- **20–30 min** strength or moderate cardio (RPE 7/10)\n- **5 min** cooldown & log it in **Fitness** to update your bio-energy score.\n\nShort, consistent movement sharply improves afternoon focus and retention.`.trim();
  }

  if (t.includes("finance") || t.includes("money") || t.includes("budget") || t.includes("saving") || t.includes("expense") || t.includes("runway")) {
    const savingsText =
      typeof savings === "number" ? `Your tracked savings balance is **$${savings.toLocaleString()}**. ` : "";
    return `${savingsText}Three high-impact habits to strengthen your financial runway:\n\n1. **Audit recurring costs** — cancel or downgrade any subscription unused in the last 30 days.\n2. **Apply a 48-hour rule** on non-essential purchases to cut impulse spending.\n3. **Automate savings first** — treat your emergency cushion like a fixed bill.\n\nLog every expense in the **Finances** tab so your runway projection stays accurate.`;
  }

  if (t.includes("summary") || t.includes("status") || t.includes("report") || t.includes("how am i doing")) {
    const parts: string[] = ["Here is your live Digital Twin briefing:"];
    if (goals.length) {
      const avg = Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length);
      parts.push(`- **Goals:** ${goals.length} active (${avg}% average progress)`);
    }
    if (context?.tasks?.length) {
      parts.push(`- **Tasks:** ${completedTasks.length}/${context.tasks.length} completed`);
    }
    if (habits.length) {
      parts.push(`- **Habits:** ${habits.length - pendingHabits.length}/${habits.length} done today`);
    }
    if (typeof energy === "number") {
      parts.push(`- **Bio-Energy:** ${energy}% (${sleep ?? "—"}h sleep)`);
    }
    if (typeof savings === "number") {
      parts.push(`- **Savings:** $${savings.toLocaleString()}`);
    }
    parts.push("\nTell me which area you want to optimize next and I will lay out concrete steps.");
    return parts.join("\n");
  }

  return `I'm currently running in **local assistant mode**, so I can give tailored guidance directly from your Digital Twin data — try asking:\n\n- *"Give me a summary of how I'm doing today"*\n- *"Plan my next focus block"*\n- *"Which goal needs attention most?"*\n- *"How should I optimize my energy and workouts?"*\n- *"Review my savings and financial habits"*\n\nFor open-ended answers on any topic, connect the live Gemini backend service and click **Refresh**.`;
}
