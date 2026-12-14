import { useEffect, useRef, useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/api";

// Each browser gets its own session id, saved in localStorage
function getSessionId() {
  let id = localStorage.getItem("sessionId");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("sessionId", id);
  }
  return id;
}

const sessionId = getSessionId();

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  // Load old messages when the page opens
useEffect(() => {
  fetch(`${API_URL}/history/${sessionId}`)
    .then((res) => res.json())
    .then((data) => {
      // Only use the data if it is a list of messages
      if (Array.isArray(data)) {
        setMessages(data);
      }
    })
    .catch((err) => console.error("Could not load history:", err));
}, []);
  // Scroll to the newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", message: text }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setMessages((prev) => [...prev, { role: "model", message: data.reply }]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          message: "Sorry, something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <header className="header">CS Tutor Chatbot</header>

      <main className="messages">
        {messages.length === 0 && (
          <p className="empty">Ask me anything about Computer Science!</p>
        )}

        {messages.map((m, index) => (
          <div key={index} className={`bubble ${m.role}`}>
            {m.message}
          </div>
        ))}

        {loading && <div className="bubble model typing">Thinking...</div>}
        <div ref={bottomRef} />
      </main>

      <form className="input-bar" onSubmit={sendMessage}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your question..."
        />
        <button type="submit" disabled={loading}>
          Send
        </button>
      </form>
    </div>
  );
}
