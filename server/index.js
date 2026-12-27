import express from "express";
import cors from "cors";
import { config } from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

config();

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  "http://localhost:5173,http://localhost:4173,http://localhost:3000"
)
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g. curl, health checks) and configured origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "64kb" }));

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// Lightweight in-memory rate limiter for AI endpoints (30 requests/min per IP)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map();

function aiRateLimit(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now - entry.windowStart >= RATE_WINDOW_MS) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return next();
  }

  if (entry.count >= RATE_MAX_REQUESTS) {
    return res
      .status(429)
      .json({ error: "Too many AI requests. Please wait a moment and try again." });
  }

  entry.count += 1;
  return next();
}

async function requireAuth(req, res, next) {
  const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!sbUrl || !sbKey || sbUrl.includes("your-project") || sbKey.startsWith("your_")) {
    return next();
  }

  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authorization token required" });
  }

  const token = authHeader.slice(7).trim();
  try {
    const resp = await fetch(`${sbUrl}/auth/v1/user`, {
      headers: { apikey: sbKey, Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      return res.status(401).json({ error: "Invalid or expired session token" });
    }
    const user = await resp.json();
    req.authUserId = user?.id || null;
    return next();
  } catch {
    return res.status(503).json({ error: "Auth verification service unavailable" });
  }
}

/* ─── Gemini Setup (with automatic fallback models on 503/404 spikes) ─── */
let genAI = null;
const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
const isPlaceholderKey =
  !geminiKey || geminiKey === "your_gemini_api_key_here" || geminiKey.startsWith("your_");

const MODEL_CANDIDATES = Array.from(
  new Set([
    GEMINI_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-latest",
    "gemini-3.8-flash",
  ])
);

let activeModelName = GEMINI_MODEL;

if (!isPlaceholderKey) {
  genAI = new GoogleGenerativeAI(geminiKey);
  console.log(`✅ Gemini API connected (primary: ${GEMINI_MODEL})`);
} else {
  console.log(
    "⚠️  No valid GEMINI_API_KEY in server/.env — AI endpoints will return fallback responses."
  );
}

async function generateWithFallback(prompt) {
  if (!genAI) throw new Error("AI not configured");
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
        activeModelName = candidate;
        return text;
      }
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || "");
      // Retry next candidate on timeout, temporary overload/unavailable, or retired model
      if (
        msg.includes("timeout") ||
        msg.includes("503") ||
        msg.includes("429") ||
        msg.includes("404") ||
        msg.includes("overloaded") ||
        msg.includes("high demand")
      ) {
        console.warn(`⚠️  Model ${candidate} unavailable (${msg.slice(0, 60)}), trying fallback...`);
        continue;
      }
      throw err;
    }
  }
  throw lastError || new Error("All Gemini models temporarily unavailable");
}

const SYSTEM_PROMPT = `You are FutureSync AI — a clear, thoughtful, and highly capable assistant built into the FutureSync personal workspace.

Guidelines:
- Answer ANY question the user asks accurately and directly — whether it is about programming, math, science, writing, career, business, history, everyday life, or general curiosity.
- Be clear, concise, well-structured, and professional. Use short paragraphs, bullet points, or code blocks when helpful. Avoid hype, fluff, or excessive emojis.
- You also have access to the user's live FutureSync data (goals, tasks, habits, energy, sleep, savings). Reference it naturally when the user asks about their day, plans, progress, or personal optimization — do NOT force it into unrelated general questions.
- When giving recommendations or plans, be specific and actionable.`;

/* ─── POST /api/chat — General AI Conversation ─── */
app.post("/api/chat", aiRateLimit, requireAuth, async (req, res) => {
  try {
    const { message, context, history } = req.body ?? {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "A non-empty message is required." });
    }

    if (message.length > 4000) {
      return res.status(400).json({ error: "Message exceeds 4,000 character limit." });
    }

    if (!genAI) {
      return res.status(503).json({ error: "AI not configured", fallback: true });
    }

    let prompt = SYSTEM_PROMPT;

    if (context && typeof context === "object") {
      prompt += `\n\nUser's Current Digital Twin State:\n${JSON.stringify(context, null, 2)}`;
    }

    if (Array.isArray(history) && history.length > 0) {
      prompt += "\n\nConversation so far:";
      for (const msg of history.slice(-10)) {
        if (!msg || typeof msg.content !== "string") continue;
        prompt += `\n${msg.role === "user" ? "User" : "FutureSync AI"}: ${msg.content.slice(0, 2000)}`;
      }
    }

    prompt += `\n\nUser: ${message.trim()}\n\nFutureSync AI:`;

    const response = await generateWithFallback(prompt);

    res.json({ response, model: activeModelName });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ error: "AI request failed", details: err.message });
  }
});

/* ─── POST /api/predict — Next-Action Prediction ─── */
const VALID_CATEGORIES = new Set(["study", "fitness", "finance", "task"]);

app.post("/api/predict", aiRateLimit, requireAuth, async (req, res) => {
  try {
    const { twinState } = req.body ?? {};

    if (!genAI) {
      return res.status(503).json({ error: "AI not configured", fallback: true });
    }

    const prompt = `${SYSTEM_PROMPT}

Based on the user's current digital twin state below, recommend the single highest-impact action they should take RIGHT NOW.

Current time: ${new Date().toLocaleTimeString()}
Digital Twin State:
${JSON.stringify(twinState ?? {}, null, 2)}

Respond in this exact JSON format (no markdown fences, just raw JSON):
{
  "title": "Brief action title (5-8 words)",
  "category": "study",
  "durationMinutes": 25,
  "impact": "+20 FutureSync XP",
  "reason": "1-2 sentence explanation of why this action matters right now, referencing the user's data."
}

category MUST be one of: "study", "fitness", "finance", "task"`;

    let text = (await generateWithFallback(prompt)).trim();

    // Strip markdown code fences if Gemini wraps in them
    if (text.startsWith("```")) {
      text = text.replace(/^```json?\n?/, "").replace(/\n?```$/, "");
    }

    const rawPrediction = JSON.parse(text);
    const prediction = {
      title:
        typeof rawPrediction.title === "string"
          ? rawPrediction.title
          : "Focus Sprint on Top Priority",
      category: VALID_CATEGORIES.has(rawPrediction.category)
        ? rawPrediction.category
        : "task",
      durationMinutes: Number.isFinite(Number(rawPrediction.durationMinutes))
        ? Math.min(120, Math.max(5, Number(rawPrediction.durationMinutes)))
        : 25,
      impact:
        typeof rawPrediction.impact === "string"
          ? rawPrediction.impact
          : "+20 FutureSync XP",
      reason:
        typeof rawPrediction.reason === "string"
          ? rawPrediction.reason
          : "Matches your current energy and open priorities.",
    };

    res.json({ prediction });
  } catch (err) {
    console.error("Predict error:", err.message);
    res.status(500).json({ error: "Prediction failed", details: err.message });
  }
});

/* ─── Health ─── */
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    ai: !!genAI,
    model: activeModelName,
    timestamp: new Date().toISOString(),
  });
});

/* ─── Start ─── */
app.listen(PORT, () => {
  console.log(`\n🚀 FutureSync API Server running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
  console.log(`   Allowed CORS: ${allowedOrigins.join(", ")}`);
  console.log(
    `   AI status: ${genAI ? `CONNECTED ✅ (${GEMINI_MODEL} + fallbacks)` : "NOT CONFIGURED ⚠️  (add GEMINI_API_KEY to server/.env)"}\n`
  );
});
