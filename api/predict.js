import {
  SYSTEM_PROMPT,
  VALID_CATEGORIES,
  generateWithFallback,
  isAIConfigured,
  setSecurityHeaders,
  verifyServerAuth,
} from "./_gemini.js";

export default async function handler(req, res) {
  setSecurityHeaders(res);

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const auth = await verifyServerAuth(req);
  if (!auth.ok) {
    return res.status(auth.status || 401).json({ error: auth.error });
  }

  try {
    const { twinState } = req.body ?? {};

    if (!isAIConfigured()) {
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

    let { text } = await generateWithFallback(prompt);
    text = text.trim();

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

    return res.status(200).json({ prediction });
  } catch (err) {
    return res.status(500).json({
      error: "Prediction failed",
      details: err instanceof Error ? err.message : String(err),
    });
  }
}
