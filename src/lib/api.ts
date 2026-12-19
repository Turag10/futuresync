const BACKEND_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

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

const SYSTEM_PROMPT = `You are FutureSync AI — an intelligent, futuristic digital twin companion embedded in FutureSync.
You help users optimize their daily life across 6 interconnected dimensions:
1. Goals — Long-term milestones
2. Tasks — Actionable daily items
3. Study & Skills — Learning roadmaps, spaced repetition
4. Fitness & Bio-Energy — Physical readiness, workouts, energy
5. Smart Finances — Budget tracking, runway radar, impulse control
6. Habits — Daily routines and consistency

You can answer ANY question the user asks — whether about coding, life, science, philosophy, planning, or general curiosity.
Be insightful, actionable, concise, and encourage compounding progress. Use relevant emojis for visual clarity.`;

/* ─── API Key Management ─── */
export function getGeminiApiKey(): string {
  return (
    localStorage.getItem("futuresync_gemini_key") ||
    import.meta.env.VITE_GEMINI_API_KEY ||
    ""
  );
}

export function setGeminiApiKey(key: string): void {
  if (key) {
    localStorage.setItem("futuresync_gemini_key", key.trim());
  } else {
    localStorage.removeItem("futuresync_gemini_key");
  }
}

/* ─── Direct Google Gemini REST API Call ─── */
async function callGeminiDirect(
  apiKey: string,
  message: string,
  history: ChatMessage[] = [],
  context?: TwinContext
): Promise<string> {
  const contents = [];

  for (const msg of history.slice(-8)) {
    contents.push({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.content }],
    });
  }

  let userText = message;
  if (context) {
    userText = `[User Live Digital Twin State: ${JSON.stringify(context)}]\n\n${message}`;
  }

  contents.push({
    role: "user",
    parts: [{ text: userText }],
  });

  const models = [
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-flash-latest",
  ];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1000,
          },
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (answer) return answer.trim();
    } catch (e) {
      lastError = e;
      continue;
    }
  }

  throw lastError || new Error("Failed to generate response from Gemini");
}

/* ─── Chat with AI (Direct Gemini -> Backend -> Fallback) ─── */
export async function chatWithAI(
  message: string,
  history: ChatMessage[] = [],
  context?: TwinContext
): Promise<string> {
  const directKey = getGeminiApiKey();

  // 1. If direct Gemini API key is configured, call Gemini API directly!
  if (directKey) {
    try {
      return await callGeminiDirect(directKey, message, history, context);
    } catch (err: unknown) {
      console.warn("Direct Gemini call failed:", err);
      const errMsg = err instanceof Error ? err.message : String(err);
      return `⚠️ Gemini API Error: ${errMsg}\n\nPlease verify that your API key is active in Google AI Studio.`;
    }
  }

  // 2. Try local Node/Express backend if running
  try {
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history, context }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.response) return data.response;
    }
  } catch {
    // Backend offline
  }

  // 3. Fallback when no API key is provided
  return fallbackChat(message);
}

/* ─── Predict next action ─── */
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
  const directKey = getGeminiApiKey();

  if (directKey) {
    try {
      const prompt = `Based on the user's digital twin state below, recommend the single highest-impact action they should take right now.
State:
${JSON.stringify(twinState, null, 2)}

Respond with ONLY valid raw JSON:
{
  "title": "Action title (5-8 words)",
  "category": "study",
  "durationMinutes": 25,
  "impact": "+20 FutureSync XP",
  "reason": "1-2 sentence explanation of why this matters now."
}
Category MUST be one of: "study", "fitness", "finance", "task"`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${directKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        let raw = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        if (raw.startsWith("```")) {
          raw = raw.replace(/^```json?\n?/, "").replace(/\n?```$/, "");
        }
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Direct predict failed:", e);
    }
  }

  // Try backend
  try {
    const res = await fetch(`${BACKEND_URL}/api/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ twinState }),
    });

    if (res.ok) {
      const data = await res.json();
      return data.prediction;
    }
  } catch {
    // Offline
  }

  return null;
}

/* ─── Fallback Chat ─── */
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

  return `🤖 I'm currently in offline demo mode. To let me answer ANY question (coding, math, questions, or personalized plans) with live AI, click the "⚡ Connect API Key" button above and paste your free Google Gemini API key!`;
}
