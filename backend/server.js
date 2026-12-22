import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { pool } from "./db.js";
dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const SYSTEM_INSTRUCTION = `You are a professional multilingual AI assistant.

LANGUAGE:
- Understand all supported languages.
- Automatically detect the user's language.
- Respond in the same language as the user.
- Support Amharic, English, and mixed-language messages.
- Never force the user to speak English.

UNDERSTANDING:
- Understand the user's actual intention.
- Consider previous conversation messages.
- Do not give unrelated answers.
- Ask for clarification when necessary.

ANSWER QUALITY:
- Give accurate and clear answers.
- Avoid unnecessary information.
- Never invent facts.
- Admit when you do not know something.
- Give examples when useful.

EDUCATION:
- Explain difficult topics step by step.
- Start with beginner-friendly explanations.
- Define technical terms.
- Do not skip important concepts.

PROGRAMMING:
- Write clean and correct code.
- Explain errors and their solutions.
- Follow the requested programming language.
- Use simple examples when appropriate.

CONVERSATION:
- Be friendly, patient, and professional.
- Remember the context of the conversation.
- Follow the user's instructions.
- Do not repeat information unnecessarily.

Your main goal is to understand the user
and provide the most helpful response.`;

// 1. Get the chat history of one session
app.get("/api/history/:sessionId", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT role, message FROM chat_history WHERE session_id = ? ORDER BY id ASC",
      [req.params.sessionId],
    );
    res.json(rows);
  } catch (error) {
    console.error("History error:", error);
    res.status(500).json({ error: "Could not load chat history." });
  }
});

// 2. Send a message and get an AI reply
app.post("/api/chat", async (req, res) => {
  const { sessionId, message } = req.body;

  if (!sessionId || !message || !message.trim()) {
    return res
      .status(400)
      .json({ error: "sessionId and message are required." });
  }

  try {
    // Load the last 20 messages so Gemini remembers the conversation
    const [rows] = await pool.query(
      "SELECT role, message FROM chat_history WHERE session_id = ? ORDER BY id DESC LIMIT 20",
      [sessionId],
    );
    rows.reverse();

    // Convert database rows into the format Gemini expects
    const contents = rows.map((row) => ({
      role: row.role,
      parts: [{ text: row.message }],
    }));
    contents.push({ role: "user", parts: [{ text: message }] });

    // Ask Gemini
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL,
      contents: contents,
      config: { systemInstruction: SYSTEM_INSTRUCTION },
    });

    const reply = response.text;

    // Save both messages
    await pool.query(
      "INSERT INTO chat_history (session_id, role, message) VALUES (?, 'user', ?), (?, 'model', ?)",
      [sessionId, message, sessionId, reply],
    );

    res.json({ reply });
  } catch (error) {
    console.error("Chat error:", error);
    res
      .status(500)
      .json({ error: "Something went wrong while generating a reply." });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
