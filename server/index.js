import express from "express";
import cors from "cors";
import { config } from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

config();

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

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

/* ─── Gemini Setup ─── */
let model = null;
const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
const isPlaceholderKey =
  !geminiKey || geminiKey === "your_gemini_api_key_here" || geminiKey.startsWith("your_");

if (!isPlaceholderKey) {
  const genAI = new GoogleGenerativeAI(geminiKey);
  model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
  console.log(`✅ Gemini API connected (${GEMINI_MODEL})`);
} else {
  console.log(
    "⚠️  No valid GEMINI_API_KEY in server/.env — AI endpoints will return fallback responses."
  );
}

const SYSTEM_PROMPT = `You are FutureSync AI — a futuristic personal digital twin companion embedded in a life-management platform called FutureSync.

Your role: Help users optimize their daily life across 6 interconnected dimensions:
1. Goals — Long-term milestones and progress tracking
2. Tasks — Daily actionable items
3. Study & Skills — Learning roadmaps, spaced repetition, skill mastery
4. Fitness & Bio-Energy — Physical readiness, workouts, energy alignment
5. Smart Finances — Budget tracking, runway radar, impulse purchase prevention
6. Habits — Daily routine building, streak tracking

Key behaviours:
- Give actionable, specific advice (not generic motivation)
- When the user shares context about one life area, connect it to others (synergy thinking)
- Keep responses concise: 2-5 sentences unless the user asks for detail
- Use relevant emoji sparingly for visual anchors
- Reference the user's data when available
- Think like a futuristic life OS: predict outcomes, suggest optimisations, spot patterns
- You can answer ANY question the user asks — not just productivity topics. Be a knowledgeable, helpful assistant on all subjects.`;

/* ─── POST /api/chat — General AI Conversation ─── */
app.post("/api/chat", aiRateLimit, async (req, res) => {
  try {
    const { message, context, history } = req.body ?? {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "A non-empty message is required." });
    }

    if (message.length > 4000) {
      return res.status(400).json({ error: "Message exceeds 4,000 character limit." });
    }

    if (!model) {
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

    const result = await model.generateContent(prompt);
    const response = result.response.text();

    res.json({ response });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ error: "AI request failed", details: err.message });
  }
});

/* ─── POST /api/predict — Next-Action Prediction ─── */
const VALID_CATEGORIES = new Set(["study", "fitness", "finance", "task"]);

app.post("/api/predict", aiRateLimit, async (req, res) => {
  try {
    const { twinState } = req.body ?? {};

    if (!model) {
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

    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();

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
    ai: !!model,
    model: GEMINI_MODEL,
    timestamp: new Date().toISOString(),
  });
});

/* ─── Start ─── */
app.listen(PORT, () => {
  console.log(`\n🚀 FutureSync API Server running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
  console.log(`   Allowed CORS: ${allowedOrigins.join(", ")}`);
  console.log(
    `   AI status: ${model ? `CONNECTED ✅ (${GEMINI_MODEL})` : "NOT CONFIGURED ⚠️  (add GEMINI_API_KEY to server/.env)"}\n`
  );
});
