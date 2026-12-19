import express from "express";
import cors from "cors";
import { config } from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:4173",
      "http://localhost:3000",
    ],
  })
);
app.use(express.json());

/* ─── Gemini Setup ─── */
let model = null;

if (process.env.GEMINI_API_KEY) {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });
  console.log("✅ Gemini API connected (gemini-3.5-flash)");
} else {
  console.log(
    "⚠️  No GEMINI_API_KEY in .env — AI endpoints will return fallback responses."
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
app.post("/api/chat", async (req, res) => {
  try {
    const { message, context, history } = req.body;

    if (!model) {
      return res.status(503).json({ error: "AI not configured", fallback: true });
    }

    let prompt = SYSTEM_PROMPT;

    if (context) {
      prompt += `\n\nUser's Current Digital Twin State:\n${JSON.stringify(context, null, 2)}`;
    }

    if (history && history.length > 0) {
      prompt += "\n\nConversation so far:";
      for (const msg of history.slice(-10)) {
        prompt += `\n${msg.role === "user" ? "User" : "FutureSync AI"}: ${msg.content}`;
      }
    }

    prompt += `\n\nUser: ${message}\n\nFutureSync AI:`;

    const result = await model.generateContent(prompt);
    const response = result.response.text();

    res.json({ response });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ error: "AI request failed", details: err.message });
  }
});

/* ─── POST /api/predict — Next-Action Prediction ─── */
app.post("/api/predict", async (req, res) => {
  try {
    const { twinState } = req.body;

    if (!model) {
      return res.status(503).json({ error: "AI not configured", fallback: true });
    }

    const prompt = `${SYSTEM_PROMPT}

Based on the user's current digital twin state below, recommend the single highest-impact action they should take RIGHT NOW.

Current time: ${new Date().toLocaleTimeString()}
Digital Twin State:
${JSON.stringify(twinState, null, 2)}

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

    const prediction = JSON.parse(text);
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
    timestamp: new Date().toISOString(),
  });
});

/* ─── Start ─── */
app.listen(PORT, () => {
  console.log(`\n🚀 FutureSync API Server running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
  console.log(
    `   AI status: ${model ? "CONNECTED ✅" : "NOT CONFIGURED ⚠️  (add GEMINI_API_KEY to server/.env)"}\n`
  );
});
