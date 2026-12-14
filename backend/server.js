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

const SYSTEM_INSTRUCTION = `
You are a friendly and knowledgeable Computer Science tutor.
Your job is to answer questions about Computer Science clearly and accurately.
Topics include programming, data structures, algorithms, databases, operating systems,
computer networks, software engineering, web development, AI, and cybersecurity.

Rules:
- Explain concepts in simple language, as if teaching a beginner, then add depth if needed.
- Use short examples and code snippets when they help understanding.
- If the question is not related to Computer Science, politely say you can only help with CS topics.
- If you are not sure about something, say so instead of guessing.
- Reply in the same language the user writes in.
`;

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
