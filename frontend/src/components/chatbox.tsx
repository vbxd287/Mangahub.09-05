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
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// Lấy username từ JWT token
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
    { id: 0, username: "System", text: "Welcome to MangaHub Chat 📚 Say hi!", time: nowTime(), isSystem: true }
  ]);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Kết nối WebSocket, truyền username qua query param
    const ws = new WebSocket(`ws://localhost:8080/ws?username=${encodeURIComponent(username)}`);
    socketRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            username: msg.username,
            text: msg.text,
            time: msg.time || nowTime(),
            isSystem: msg.username === "System",
          },
        ]);
      } catch {
        // ignore malformed messages
      }
    };

    ws.onclose = () => {
      setConnected(false);
    };

    return () => ws.close();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = () => {
    const text = input.trim();
    if (!text || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;

    // Gửi lên server dưới dạng JSON
    socketRef.current.send(JSON.stringify({ text }));
    setInput("");
    inputRef.current?.focus();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="cb-root">
      {/* Header */}
      <div className="cb-header">
        <div className={`cb-header-dot ${connected ? "" : "cb-header-dot-off"}`} />
        <span className="cb-header-title">MangaHub Chat</span>
        <span className={`cb-header-sub ${connected ? "" : "cb-header-sub-off"}`}>
          {connected ? "online" : "connecting..."}
        </span>
      </div>

      {/* Messages */}
      <div className="cb-messages">
        {messages.map((msg) => {
          const isMe = msg.username === username && !msg.isSystem;
          return (
            <div
              key={msg.id}
              className={`cb-msg ${isMe ? "cb-msg-user" : msg.isSystem ? "cb-msg-system" : "cb-msg-bot"}`}
            >
              {/* Avatar — chỉ hiện cho người khác */}
              {!isMe && !msg.isSystem && (
                <div className="cb-avatar">
                  {msg.username.charAt(0).toUpperCase()}
                </div>
              )}

              {msg.isSystem ? (
                <div className="cb-system-msg">{msg.text}</div>
              ) : (
                <div className="cb-bubble-wrap">
                  {/* Tên người gửi — chỉ hiện cho người khác */}
                  {!isMe && (
                    <span className="cb-sender">{msg.username}</span>
                  )}
                  <div className="cb-bubble">{msg.text}</div>
                  <span className="cb-time">{msg.time}</span>
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="cb-input-row">
        <input
          ref={inputRef}
          className="cb-input"
          type="text"
          placeholder={connected ? "Nhắn gì đó…" : "Đang kết nối..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={!connected}
        />
        <button
          className="cb-send"
          onClick={sendMessage}
          disabled={!input.trim() || !connected}
          aria-label="Send"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22,2 15,22 11,13 2,9"/>
          </svg>
        </button>
      </div>
    </div>
  );
}