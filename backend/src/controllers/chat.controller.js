import { answer, sanitizeMessages } from "../chat/chat.service.js";

export async function chat(req, res) {
  const messages = sanitizeMessages(req.body?.messages);
  if (!messages) {
    return res.status(400).json({ message: "Send a messages array that ends with a user message." });
  }

  try {
    const result = await answer({ messages, user: req.user });

    if (!result.configured) {
      return res.status(503).json({ message: "Chat is not set up yet. The admin needs to add an AI API key." });
    }

    res.json({ reply: result.reply || "Sorry, I could not find an answer to that. Please try asking in a different way." });
  } catch (err) {
    console.error("[chat] provider error:", err.status || "", err.message);

    if (err.status === 429) {
      return res.status(429).json({ message: "The helper is busy right now. Please try again in a moment." });
    }
    if (err.status === 504) {
      return res.status(504).json({ message: "The helper took too long to answer. Please try again." });
    }
    // Key galat ho, quota khatam ho ya model ka naam galat ho: user ko generic message, logs mein asal wajah
    res.status(502).json({ message: "The helper could not answer right now. Please try again." });
  }
}
