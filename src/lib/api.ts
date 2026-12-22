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

/* ─── Chat with AI (Strictly via Backend Proxy -> Fallback) ─── */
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
      return "⏳ Rate limit reached. Please wait a few seconds before sending another message.";
    }
  } catch {
    // Backend offline — fall through to local guidance
  }

  return fallbackChat(message);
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

/* ─── Fallback Chat (when backend or server API key is unavailable) ─── */
function fallbackChat(message: string): string {
  const t = message.toLowerCase();

  if (
    t.includes("study") ||
    t.includes("learn") ||
    t.includes("coding") ||
    t.includes("typescript") ||
    t.includes("react")
  ) {
    return "📚 I recommend a focused 45-minute deep learning block. Spend 30 minutes writing code and 15 minutes reviewing mistakes. Consistency compounds faster than occasional marathons.";
  }
  if (t.includes("task") || t.includes("productivity") || t.includes("productive")) {
    return "⚡ Pick your single hardest, highest-leverage task right now. Work on it for 25 minutes with zero tabs open. Finishing one priority task creates momentum for the rest of the day.";
  }
  if (t.includes("goal") || t.includes("future")) {
    return "🎯 Break your primary goal into 3 weekly milestones. Your FutureSync Score grows when you complete daily micro-actions consistently rather than relying on motivation bursts.";
  }
  if (t.includes("habit") || t.includes("routine")) {
    return "🔥 Pick one keystone habit and make it impossible to skip. For instance: 'Write 10 lines of code every morning' or '10 pushups after waking up'. Momentum is built by repetition.";
  }
  if (t.includes("fitness") || t.includes("exercise") || t.includes("workout")) {
    return "💪 Even a 20-minute bodyweight circuit or brisk tempo walk increases cognitive bloodflow by up to 25%. Log your session in the Fitness tab to boost your readiness score!";
  }
  if (t.includes("finance") || t.includes("money") || t.includes("budget") || t.includes("saving")) {
    return "💰 Track every single expense for the next 7 days. Most individuals identify 15–25% in impulse leakages. Divert those funds into your emergency runway cushion!";
  }
  if (t.includes("sleep") || t.includes("energy") || t.includes("tired")) {
    return "🌙 Restorative sleep is your #1 cognitive multiplier. Aim for a consistent wind-down window at 10:30 PM. High sleep quality directly powers tomorrow's Deep Work block.";
  }

  return "🤖 AI backend is currently in offline demo mode. To enable secure live Gemini responses, start the Express server (`cd server && npm run dev`) with `GEMINI_API_KEY` set in `server/.env`.";
}
