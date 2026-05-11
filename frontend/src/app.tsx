import { useState, useEffect, useCallback } from "react";
import Login from "./pages/login";
import Mangalist from "./pages/mangalist";
import MangaDetail from "./pages/mangadetail";
import ChapterReader from "./pages/chapterreader";
import Chatbox from "./components/chatbox";
import Layout from "./components/layout";
import Profile from "./pages/profile";
import NotificationPopup from "./components/noti";
import "../css/app.css";

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState<"manga" | "chat">("manga");

  const [selectedManga, setSelectedManga] = useState<{
    id: number;
    title: string;
  } | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const [selectedChapter, setSelectedChapter] = useState<{
    id: string;
    num: string;
    title: string;
  } | null>(null);

  // =========================
  // VERIFY TOKEN
  // =========================
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      setLoading(false);
      return;
    }

    fetch("http://localhost:8080/users/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error("Invalid token");
        }

        return res.json();
      })
      .then(() => {
        setIsLoggedIn(true);
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");

        setIsLoggedIn(false);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // =========================
  // WEBSOCKET
  // =========================
  useEffect(() => {
    if (!isLoggedIn) return;

    const username =
      localStorage.getItem("username") || "User";

    const socket = new WebSocket(
      `ws://localhost:8080/ws?username=${username}`
    );

    socket.onopen = () => {
      console.log("✅ WS Connected");
    };

    socket.onclose = () => {
      console.log("❌ WS Disconnected");
    };

    return () => {
      socket.close();
    };
  }, [isLoggedIn]);

  // =========================
  // HANDLERS
  // =========================
  const handleSelectManga = useCallback(
    (id: number, title: string) => {
      setSelectedManga({ id, title });

      setDetailOpen(true);
      setProfileOpen(false);

      setSelectedChapter(null);

      setGlobalSearch("");
    },
    []
  );

  const handleSearch = useCallback((query: string) => {
    setGlobalSearch(query);

    setDetailOpen(false);
    setProfileOpen(false);

    setSelectedChapter(null);

    setPage("manga");
  }, []);

  const handleReadChapter = useCallback(
    (id: string, num: string, title: string) => {
      setSelectedChapter({ id, num, title });
    },
    []
  );

  // =========================
  // LOADING
  // =========================
  if (loading) {
    return <div>Loading...</div>;
  }

  // =========================
  // NOT LOGIN
  // =========================
  if (!isLoggedIn) {
    return (
      <Login
        onLogin={() => {
          setIsLoggedIn(true);
        }}
      />
    );
  }

  // =========================
  // READING CHAPTER
  // =========================
  if (selectedChapter && selectedManga) {
    return (
      <ChapterReader
        chapterId={selectedChapter.id}
        chapterNum={selectedChapter.num}
        chapterTitle={selectedChapter.title}
        mangaTitle={selectedManga.title}
        onBack={() => setSelectedChapter(null)}
      />
    );
  }

  // =========================
  // MAIN APP
  // =========================
  return (
    <Layout
      onProfile={() => setProfileOpen(true)}
      onSearch={handleSearch}
      searchValue={globalSearch}
      onSelectManga={handleSelectManga}
    >
      <NotificationPopup />

      {profileOpen ? (
        <Profile
          onBack={() => setProfileOpen(false)}
          onSelectManga={(id, title) => {
            setSelectedManga({ id, title });

            setDetailOpen(true);
            setProfileOpen(false);
          }}
        />
      ) : detailOpen && selectedManga ? (
        <MangaDetail
          mangaId={selectedManga.id}
          mangaTitle={selectedManga.title}
          onBack={() => {
            setDetailOpen(false);
            setSelectedManga(null);
          }}
          onReadChapter={handleReadChapter}
        />
      ) : (
        <>
          <div className="app-tabs">
            <button
              className={`app-tab ${
                page === "manga" ? "app-tab-active" : ""
              }`}
              onClick={() => {
                setPage("manga");
                setGlobalSearch("");
              }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              Library
            </button>

            <button
              className={`app-tab ${
                page === "chat" ? "app-tab-active" : ""
              }`}
              onClick={() => setPage("chat")}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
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
              globalSearch={globalSearch}
              onClearSearch={() => setGlobalSearch("")}
            />
          )}

          {page === "chat" && <Chatbox />}
        </>
      )}
    </Layout>
  );
}