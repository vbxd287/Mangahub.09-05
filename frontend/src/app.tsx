import { useState, useEffect } from "react";
import Login from "./pages/login";
import Mangalist from "./pages/mangalist";
import MangaDetail from "./pages/mangadetail";
import Chatbox from "./components/chatbox";
import Layout from "./components/layout";
import "../css/app.css";

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    !!localStorage.getItem("token")
  );
  const [page, setPage] = useState<"manga" | "chat">("manga");
  const [selectedManga, setSelectedManga] = useState<{ id: number; title: string } | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    if (isLoggedIn) {
      const socket = new WebSocket("ws://localhost:8080/ws");

      socket.onopen = () => {
        console.log("WebSocket Connected!");
        socket.send("Hello from MangaHub Frontend");
      };

      socket.onmessage = (event) => {
        console.log("Server gui tin nhan:", event.data);
      };

      socket.onclose = () => {
        console.log("WebSocket Disconnected");
      };

      return () => socket.close();
    }
  }, [isLoggedIn]);

  if (!isLoggedIn) {
    return <Login onLogin={() => setIsLoggedIn(true)} />;
  }

  // Nếu đang xem detail thì render MangaDetail thay vì Layout
  if (detailOpen && selectedManga) {
    return (
      <MangaDetail
        mangaId={selectedManga.id}
        mangaTitle={selectedManga.title}
        onBack={() => {
          setDetailOpen(false);
          setSelectedManga(null);
        }}
      />
    );
  }

  return (
    <Layout>
      <div className="app-tabs">
        <button
          className={`app-tab ${page === "manga" ? "app-tab-active" : ""}`}
          onClick={() => setPage("manga")}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
          </svg>
          Library
        </button>
        <button
          className={`app-tab ${page === "chat" ? "app-tab-active" : ""}`}
          onClick={() => setPage("chat")}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          Chat
        </button>
      </div>

      {page === "manga" && (
        <Mangalist
          onSelectManga={(id, title) => {
            setSelectedManga({ id, title });
            setDetailOpen(true);
          }}
        />
      )}
      {page === "chat" && <Chatbox />}
    </Layout>
  );
}