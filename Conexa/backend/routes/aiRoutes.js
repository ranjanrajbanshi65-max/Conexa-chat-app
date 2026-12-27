const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");

const SYSTEM_PROMPT =
  "You are Conexa AI, the personal AI assistant inside the Conexa communication app. " +
  "Help users with messages, writing, replies, summaries, translations, brainstorming, " +
  "questions, productivity, and general assistance. " +
  "Be helpful, clear, friendly, and concise unless the user asks for more detail. " +
  "You are running locally through Ollama, so never claim to be connected to Anthropic, OpenAI, Gemini, or another external AI service.";

/*
|--------------------------------------------------------------------------
| Conexa AI - Local Ollama
|--------------------------------------------------------------------------
|
| Browser
|    ↓
| POST /api/ai/chat
|    ↓
| Conexa Backend
|    ↓
| Ollama
|    ↓
| llama3.2
|
| No external API key is required.
|--------------------------------------------------------------------------
*/

router.post("/chat", protect, async (req, res) => {
  try {
    const ollamaUrl =
      process.env.OLLAMA_URL || "http://127.0.0.1:11434";

    const model =
      process.env.AI_MODEL || "llama3.2";

    // --------------------------------------------------
    // Validate request
    // --------------------------------------------------

    const raw = Array.isArray(req.body?.messages)
      ? req.body.messages
      : [];

    let messages = raw
      .filter(
        (message) =>
          (message.role === "user" ||
            message.role === "assistant") &&
          typeof message.content === "string" &&
          message.content.trim()
      )
      .slice(-20)
      .map((message) => ({
        role: message.role,
        content: message.content.trim().slice(0, 4000),
      }));

    // Ollama conversation should start with user
    while (
      messages.length &&
      messages[0].role !== "user"
    ) {
      messages.shift();
    }

    if (!messages.length) {
      return res.status(400).json({
        message: "Send a message first.",
      });
    }

    if (
      messages[messages.length - 1].role !== "user"
    ) {
      return res.status(400).json({
        message: "Your latest message must be from the user.",
      });
    }

    console.log("");
    console.log("==========================================");
    console.log("           CONEXA LOCAL AI");
    console.log("==========================================");
    console.log("Provider : Ollama");
    console.log("Model    :", model);
    console.log("URL      :", ollamaUrl);
    console.log("Messages :", messages.length);
    console.log("==========================================");

    // --------------------------------------------------
    // Check Ollama
    // --------------------------------------------------

    const tagsResponse = await fetch(
      `${ollamaUrl}/api/tags`
    );

    if (!tagsResponse.ok) {
      console.error(
        "Ollama health check failed:",
        tagsResponse.status
      );

      return res.status(503).json({
        message:
          "Conexa AI is not available. Please make sure Ollama is running.",
      });
    }

    // --------------------------------------------------
    // Send request to Ollama
    // --------------------------------------------------

    const ollamaMessages = [
      {
        role: "system",
        content: SYSTEM_PROMPT,
      },
      ...messages,
    ];

    const response = await fetch(
      `${ollamaUrl}/api/chat`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          model,
          messages: ollamaMessages,
          stream: false,
          options: {
            temperature: 0.7,
          },
        }),
      }
    );

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error(
        "Ollama returned invalid JSON:",
        responseText
      );

      return res.status(502).json({
        message:
          "Conexa AI returned an invalid response.",
      });
    }

    // --------------------------------------------------
    // Ollama error
    // --------------------------------------------------

    if (!response.ok) {
      console.error("");
      console.error("==========================================");
      console.error("        CONEXA LOCAL AI ERROR");
      console.error("==========================================");
      console.error("HTTP Status:", response.status);
      console.error(
        "Error:",
        data?.error || "Unknown Ollama error"
      );
      console.error("==========================================");
      console.error("");

      return res.status(502).json({
        message:
          data?.error ||
          "The local AI service returned an error.",
      });
    }

    // --------------------------------------------------
    // Extract response
    // --------------------------------------------------

    const reply =
      data?.message?.content?.trim() || "";

    if (!reply) {
      console.error(
        "Ollama returned an empty response."
      );

      return res.status(502).json({
        message:
          "Conexa AI returned an empty response.",
      });
    }

    console.log("✅ Conexa local AI response received");
    console.log("");

    return res.json({
      reply,
      provider: "ollama",
      model,
    });
  } catch (error) {
    console.error("");
    console.error("==========================================");
    console.error("        CONEXA LOCAL AI CONNECTION ERROR");
    console.error("==========================================");
    console.error("Name   :", error.name);
    console.error("Message:", error.message);
    console.error("==========================================");
    console.error("");

    // Common Ollama connection failure
    if (
      error.code === "ECONNREFUSED" ||
      error.cause?.code === "ECONNREFUSED"
    ) {
      return res.status(503).json({
        message:
          "Ollama is not running. Please start Ollama and try again.",
      });
    }

    return res.status(500).json({
      message:
        "Something went wrong while contacting Conexa AI.",
    });
  }
});

module.exports = router;