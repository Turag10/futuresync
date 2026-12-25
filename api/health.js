import { getDefaultModelName, isAIConfigured, setSecurityHeaders } from "./_gemini.js";

export default function handler(req, res) {
  setSecurityHeaders(res);

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  return res.status(200).json({
    status: "ok",
    ai: isAIConfigured(),
    model: getDefaultModelName(),
    timestamp: new Date().toISOString(),
  });
}
