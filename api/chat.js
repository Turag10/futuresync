import {
  SYSTEM_PROMPT,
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
    const { message, context, history } = req.body ?? {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "A non-empty message is required." });
    }

    if (message.length > 4000) {
      return res.status(400).json({ error: "Message exceeds 4,000 character limit." });
    }

    if (!isAIConfigured()) {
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

    const { text, model } = await generateWithFallback(prompt);
    return res.status(200).json({ response: text, model });
  } catch (err) {
    return res.status(500).json({
      error: "AI request failed",
      details: err instanceof Error ? err.message : String(err),
    });
  }
}
