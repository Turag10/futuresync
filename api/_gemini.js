import { GoogleGenerativeAI } from "@google/generative-ai";

const DEFAULT_MODEL = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
const isPlaceholderKey =
  !geminiKey || geminiKey === "your_gemini_api_key_here" || geminiKey.startsWith("your_");

const MODEL_CANDIDATES = Array.from(
  new Set([
    DEFAULT_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-latest",
    "gemini-3.8-flash",
  ])
);

const genAI = !isPlaceholderKey ? new GoogleGenerativeAI(geminiKey) : null;

export const SYSTEM_PROMPT = `You are FutureSync AI — a clear, thoughtful, and highly capable assistant built into the FutureSync personal workspace.

Guidelines:
- Answer ANY question the user asks accurately and directly — whether it is about programming, math, science, writing, career, business, history, everyday life, or general curiosity.
- Be clear, concise, well-structured, and professional. Use short paragraphs, bullet points, or code blocks when helpful. Avoid hype, fluff, or excessive emojis.
- You also have access to the user's live FutureSync data (goals, tasks, habits, energy, sleep, savings). Reference it naturally when the user asks about their day, plans, progress, or personal optimization — do NOT force it into unrelated general questions.
- When giving recommendations or plans, be specific and actionable.`;

export const VALID_CATEGORIES = new Set(["study", "fitness", "finance", "task"]);

export function isAIConfigured() {
  return Boolean(genAI);
}

export function getDefaultModelName() {
  return DEFAULT_MODEL;
}

export function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
}

/**
 * Server-side authorization via Supabase Auth JWT when SUPABASE_URL + SUPABASE_ANON_KEY are configured.
 * If Supabase is not configured on the server, requests are allowed through.
 */
export async function verifyServerAuth(req) {
  const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!sbUrl || !sbKey || sbUrl.includes("your-project") || sbKey.startsWith("your_")) {
    return { ok: true, userId: null };
  }

  const authHeader = String(req.headers?.authorization || "");
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, error: "Authorization token required" };
  }

  const token = authHeader.slice(7).trim();
  try {
    const resp = await fetch(`${sbUrl}/auth/v1/user`, {
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) {
      return { ok: false, status: 401, error: "Invalid or expired session token" };
    }
    const user = await resp.json();
    return { ok: true, userId: user?.id || null };
  } catch {
    return { ok: false, status: 503, error: "Auth verification service unavailable" };
  }
}

export async function generateWithFallback(prompt) {
  if (!genAI) {
    throw new Error("AI not configured");
  }

  let lastError = null;
  for (const candidate of MODEL_CANDIDATES) {
    try {
      const m = genAI.getGenerativeModel({ model: candidate });
      const result = await Promise.race([
        m.generateContent(prompt),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Model timeout (12s)")), 12000)
        ),
      ]);
      const text = result.response.text();
      if (text) {
        return { text, model: candidate };
      }
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || "");
      if (
        msg.includes("timeout") ||
        msg.includes("503") ||
        msg.includes("429") ||
        msg.includes("404") ||
        msg.includes("overloaded") ||
        msg.includes("high demand")
      ) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error("All Gemini models temporarily unavailable");
}
