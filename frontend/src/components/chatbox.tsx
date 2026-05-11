import { useState, useRef, useEffect } from "react";
import "../../css/chatbox.css";

interface Message {
  id: number;
  username: string;
  text: string;
  time: string;
  isSystem?: boolean;
}

function nowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getUsername(): string {
  try {
    const token = localStorage.getItem("token");
    if (!token) return "Anonymous";
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.username || payload.email?.split("@")[0] || "User";
  } catch {
    return "Anonymous";
  }
}

export default function Chatbox() {
  const username = getUsername();

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      username: "System",
      text: "Welcome to MangaHub Chat 📚 Say hi!",
      time: nowTime(),
      isSystem: true,
    },
  ]);

  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);

  const socketRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // =========================
  // LOAD HISTORY FROM DB
  // =========================
  useEffect(() => {
    fetch("http://localhost:8080/messages")
      .then((res) => res.json())
      .then((data) => {
        console.log("HISTORY:", data);

        const history: Message[] = data.map((m: any, index: number) => ({
          id: Date.now() + index,
          username: m.username,
          text: m.content || m.text,
          time: m.created_at
            ? new Date(m.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "",
        }));

        setMessages((prev) => [
          ...prev.filter((m) => m.isSystem),
          ...history,
        ]);
      })
      .catch((err) => console.error("Load history error:", err));
  }, []);

  // =========================
  // WEBSOCKET CONNECT
  // =========================
  useEffect(() => {
    const ws = new WebSocket(
      `ws://localhost:8080/ws?username=${encodeURIComponent(username)}`
    );

    socketRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      console.log("WS connected");
    };

    ws.onmessage = (event) => {
      console.log("WS RAW:", event.data);

      try {
        const msg = JSON.parse(event.data);

        setMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            username: msg.username || "Unknown",
            text: msg.text || "",
            time: msg.time || nowTime(),
            isSystem: msg.username === "System",
          },
        ]);
      } catch (err) {
        console.error("WS parse error:", err);
      }
    };

    ws.onerror = (err) => {
      console.error("WS error:", err);
    };

    ws.onclose = () => {
      setConnected(false);
      console.log("WS disconnected");
    };

    return () => ws.close();
  }, [username]);

  // =========================
  // AUTO SCROLL
  // =========================
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // =========================
  // SEND MESSAGE
  // =========================
  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN)
      return;

    socketRef.current.send(
      JSON.stringify({
        text,
      })
    );

    setInput("");
    inputRef.current?.focus();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // =========================
  // UI
  // =========================
  return (
    <div className="cb-root">
      {/* HEADER */}
      <div className="cb-header">
        <div className={`cb-header-dot ${connected ? "" : "cb-header-dot-off"}`} />
        <span className="cb-header-title">MangaHub Chat</span>
        <span className={`cb-header-sub ${connected ? "" : "cb-header-sub-off"}`}>
          {connected ? "online" : "connecting..."}
        </span>
      </div>

      {/* MESSAGES */}
      <div className="cb-messages">
        {messages.map((msg) => {
          const isMe = msg.username === username && !msg.isSystem;

          return (
            <div
              key={msg.id}
              className={`cb-msg ${
                isMe
                  ? "cb-msg-user"
                  : msg.isSystem
                  ? "cb-msg-system"
                  : "cb-msg-bot"
              }`}
            >
              {!isMe && !msg.isSystem && (
                <div className="cb-avatar">
                  {msg.username?.charAt(0)?.toUpperCase()}
                </div>
              )}

              {msg.isSystem ? (
                <div className="cb-system-msg">{msg.text}</div>
              ) : (
                <div className="cb-bubble-wrap">
                  {!isMe && <span className="cb-sender">{msg.username}</span>}
                  <div className="cb-bubble">{msg.text}</div>
                  <span className="cb-time">{msg.time}</span>
                </div>
              )}
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* INPUT */}
      <div className="cb-input-row">
        <input
          ref={inputRef}
          className="cb-input"
          type="text"
          placeholder={connected ? "Nhắn gì đó..." : "Đang kết nối..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={!connected}
        />

        <button
          className="cb-send"
          onClick={sendMessage}
          disabled={!input.trim() || !connected}
        >
          ➤
        </button>
      </div>
    </div>
  );
}