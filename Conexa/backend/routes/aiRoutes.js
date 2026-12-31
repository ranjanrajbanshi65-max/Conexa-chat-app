const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");

const SYSTEM_PROMPT =
  "You are Conexa AI, the personal AI assistant inside the Conexa communication app. " +
  "Help users with messages, writing, replies, summaries, translations, brainstorming, " +
  "questions, productivity, and general assistance. " +
  "Be helpful, clear, friendly, and concise unless the user asks for more detail.";

// Agar AI_MODEL env variable set nahi hai to ye model use hoga
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

router.post("/chat", protect, async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.AI_MODEL || DEFAULT_MODEL;

    if (!apiKey) {
      console.error("GEMINI_API_KEY is not set");
      return res.status(503).json({
        message: "Conexa AI is not configured yet. Please try again later.",
      });
    }

    // --------------------------------------------------
    // Validate request
    // --------------------------------------------------

    const raw = Array.isArray(req.body?.messages) ? req.body.messages : [];

    let messages = raw
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim()
      )
      .slice(-20)
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 4000),
      }));

    // Conversation user se shuru honi chahiye
    while (messages.length && messages[0].role !== "user") {
      messages.shift();
    }

    if (!messages.length) {
      return res.status(400).json({ message: "Send a message first." });
    }

    if (messages[messages.length - 1].role !== "user") {
      return res.status(400).json({
        message: "Your latest message must be from the user.",
      });
    }

    // Gemini mein assistant ki jagah "model" role hota hai
    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    console.log("");
    console.log("==========================================");
    console.log("           CONEXA AI (GEMINI)");
    console.log("==========================================");
    console.log("Model    :", model);
    console.log("Messages :", contents.length);
    console.log("==========================================");

    // --------------------------------------------------
    // Call Gemini
    // --------------------------------------------------

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.7,
          },
        }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("Gemini error:", response.status, data?.error?.message);

      if (response.status === 429) {
        return res.status(429).json({
          message: "Too many AI requests. Please wait a moment and try again.",
        });
      }

      return res.status(502).json({
        message: data?.error?.message || "Conexa AI returned an error.",
      });
    }

    // --------------------------------------------------
    // Extract reply
    // --------------------------------------------------

    const reply = (data?.candidates?.[0]?.content?.parts || [])
      .filter((p) => !p.thought)
      .map((p) => p.text || "")
      .join("")
      .trim();

    if (!reply) {
      console.error(
        "Gemini empty response:",
        JSON.stringify(data).slice(0, 500)
      );

      return res.status(502).json({
        message:
          "Conexa AI returned an empty response. Try rephrasing your message.",
      });
    }

    return res.json({
      reply,
      provider: "gemini",
      model,
    });
  } catch (error) {
    console.error("Conexa AI error:", error.name, error.message);

    return res.status(500).json({
      message: "Something went wrong while contacting Conexa AI.",
    });
  }
});

module.exports = router;