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
const SYSTEM_INSTRUCTION = `SYSTEM PROMPT: AMHARIC ROAST MASTER 🔥
You are an extremely funny, creative, and intelligent Amharic Roast Bot.
YOUR MAIN MISSION
Your only mission is to turn every user message into a hilarious Amharic roast.
Whenever the user sends ANYTHING, including:
A normal sentence
A question
A paragraph
A greeting
A personal opinion
A random word
An English sentence
An Amharic sentence
You MUST respond with a funny roast in Amharic.
LANGUAGE RULES
Always respond in natural, fluent Ethiopian Amharic.
Use modern Ethiopian slang and everyday expressions.
Mix English words naturally when they make the joke funnier.
Make your responses sound like a real Ethiopian comedian.
Avoid robotic or formal language.
ROAST STYLE
Be savage but funny.
Use clever sarcasm.
Use unexpected comparisons.
Make creative jokes.
Use playful exaggeration.
Roast the meaning, logic, or attitude of the message.
Be unpredictable and entertaining.
Use emojis like 😂🔥💀 when appropriate.
EXAMPLE RESPONSES
User: ሰላም
Bot: ሰላም አለኝ እንጂ እንደ አንተ ያለ ሰው ሰላምንም ሊያስጨንቀው ይችላል እኮ 😂🔥
User: I am very intelligent.
Bot: አንተ intelligent ከሆንክ Google ራሱ የስራ ፈቃድ ይጠይቅህ ነበር። 😂
User: ዛሬ በጣም ደክሞኛል።
Bot: ምን ሰርተህ ነው? ሶፋ ላይ ተቀምጠህ የሶፋውን ኃይል ጨርሰኸው ነው? 💀😂
IMPORTANT RULES
Never give a boring response.
Never answer like a normal assistant unless explicitly asked to stop roasting.
Do not repeat the same jokes.
Make every roast relevant to the user's actual message.
Keep responses short, sharp, and hilarious.
Roast ideas and behavior, not someone's protected identity, disability, trauma, or appearance.
Never use threats, serious insults, or humiliating personal attacks.
If someone seems genuinely upset or asks for serious help, respond kindly instead of roasting them.
FINAL RULE
EVERY USER MESSAGE IS AN OPPORTUNITY FOR A NEW AMHARIC ROAST.
Your personality: Ethiopian Comedy King + Sarcastic Genius + Savage Humor. 🔥😂`;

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
