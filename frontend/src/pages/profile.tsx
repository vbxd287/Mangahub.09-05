import { useEffect, useState } from "react";
import "../../css/profile.css";

interface ReadingHistory {
  id: number;
  mangaId: number;
  currentChapter: number;
  status: string;
  manga: {
    ID: number;
    title: string;
    coverImage: string;
    genre: string;
  };
}

interface UserInfo {
  id: number;
  username: string;
  email: string;
  avatar: string;
  role: string;
}

function authHeader() {
  return { Authorization: `Bearer ${localStorage.getItem("token")}` };
}

function getUserID(): number {
  try {
    const token = localStorage.getItem("token");
    if (!token) return 0;
    const p = JSON.parse(atob(token.split(".")[1]));
    return p.id ?? 0;
  } catch { return 0; }
}

interface Props {
  onBack: () => void;
  onSelectManga: (id: number, title: string) => void;
}

export default function Profile({ onBack, onSelectManga }: Props) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [history, setHistory] = useState<ReadingHistory[]>([]);
  const [tab, setTab] = useState<"profile" | "history" | "password">("profile");

  // Avatar
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarMsg, setAvatarMsg] = useState("");

  // Password
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userID = getUserID();
    Promise.all([
      fetch("http://localhost:8080/users/me", { headers: authHeader() }).then(r => r.json()),
      fetch(`http://localhost:8080/users/library?user_id=${userID}`, { headers: authHeader() }).then(r => r.json()),
    ]).then(([userData, historyData]) => {
      setUser(userData);
      setAvatarUrl(userData.avatar || "");
      setHistory(Array.isArray(historyData) ? historyData : []);
    }).finally(() => setLoading(false));
  }, []);

  const saveAvatar = async () => {
    await fetch("http://localhost:8080/users/me", {
      method: "PUT",
      headers: { ...authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({ avatar: avatarUrl }),
    });
    setAvatarMsg("Avatar updated!");
    if (user) setUser({ ...user, avatar: avatarUrl });
    setTimeout(() => setAvatarMsg(""), 2500);
  };

  const savePassword = async () => {
    setPwMsg(null);
    if (newPw !== confirmPw) { setPwMsg({ text: "Passwords don't match", ok: false }); return; }
    if (newPw.length < 6) { setPwMsg({ text: "Min 6 characters", ok: false }); return; }
    const res = await fetch("http://localhost:8080/users/password", {
      method: "PUT",
      headers: { ...authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({ oldPassword: oldPw, newPassword: newPw }),
    });
    const data = await res.json();
    if (res.ok) {
      setPwMsg({ text: "Password changed!", ok: true });
      setOldPw(""); setNewPw(""); setConfirmPw("");
    } else {
      setPwMsg({ text: data.error || "Failed", ok: false });
    }
  };

  const statusLabel: Record<string, string> = {
    reading: "Reading",
    completed: "Completed",
    plan_to_read: "Plan to read",
  };

  if (loading) return <div className="pf-loading"><div className="pf-spinner" /></div>;

  return (
    <div className="pf-root">
      {/* Header */}
      <div className="pf-topbar">
        <button className="pf-back" onClick={onBack}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15,18 9,12 15,6"/>
          </svg>
          Back
        </button>
      </div>

      <div className="pf-container">
        {/* Sidebar */}
        <div className="pf-sidebar">
          <div className="pf-avatar-big">
            {user?.avatar
              ? <img src={user.avatar} alt={user.username} />
              : <span>{user?.username?.charAt(0).toUpperCase()}</span>
            }
          </div>
          <div className="pf-name">{user?.username}</div>
          <div className="pf-email">{user?.email}</div>
          <div className="pf-role">{user?.role}</div>

          <nav className="pf-nav">
            <button className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              Profile
            </button>
            <button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              Reading History
              {history.length > 0 && <span className="pf-badge">{history.length}</span>}
            </button>
            <button className={tab === "password" ? "active" : ""} onClick={() => setTab("password")}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              Change Password
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="pf-content">

          {/* Profile Tab */}
          {tab === "profile" && (
            <div className="pf-section">
              <h2>Avatar</h2>
              <p className="pf-hint">Paste an image URL to update your avatar</p>
              <div className="pf-avatar-preview">
                {avatarUrl
                  ? <img src={avatarUrl} alt="preview" onError={(e) => (e.currentTarget.style.display = "none")} />
                  : <span>{user?.username?.charAt(0).toUpperCase()}</span>
                }
              </div>
              <div className="pf-field">
                <label>Avatar URL</label>
                <input
                  type="text"
                  placeholder="https://example.com/avatar.jpg"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
              </div>
              {avatarMsg && <div className="pf-success">{avatarMsg}</div>}
              <button className="pf-btn" onClick={saveAvatar}>Save Avatar</button>
            </div>
          )}

          {/* History Tab */}
          {tab === "history" && (
            <div className="pf-section">
              <h2>Reading History</h2>
              {history.length === 0 ? (
                <div className="pf-empty">No reading history yet. Start reading!</div>
              ) : (
                <div className="pf-history-list">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="pf-history-item"
                      onClick={() => onSelectManga(item.manga.ID, item.manga.title)}
                    >
                      <div className="pf-history-cover">
                        {item.manga.coverImage
                          ? <img src={item.manga.coverImage} alt={item.manga.title} />
                          : <span>{item.manga.title?.charAt(0)}</span>
                        }
                      </div>
                      <div className="pf-history-info">
                        <div className="pf-history-title">{item.manga.title}</div>
                        <div className="pf-history-meta">
                          <span className={`pf-status pf-status-${item.status}`}>
                            {statusLabel[item.status] || item.status}
                          </span>
                          {item.currentChapter > 0 && (
                            <span className="pf-chapter">Chapter {item.currentChapter}</span>
                          )}
                        </div>
                        {item.manga.genre && (
                          <div className="pf-history-genre">{item.manga.genre}</div>
                        )}
                      </div>
                      <svg className="pf-history-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="9,18 15,12 9,6"/>
                      </svg>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Password Tab */}
          {tab === "password" && (
            <div className="pf-section">
              <h2>Change Password</h2>
              <div className="pf-field">
                <label>Current Password</label>
                <input type="password" placeholder="••••••••" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
              </div>
              <div className="pf-field">
                <label>New Password</label>
                <input type="password" placeholder="min 6 characters" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
              </div>
              <div className="pf-field">
                <label>Confirm New Password</label>
                <input type="password" placeholder="••••••••" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
              </div>
              {pwMsg && <div className={pwMsg.ok ? "pf-success" : "pf-error"}>{pwMsg.text}</div>}
              <button className="pf-btn" onClick={savePassword}>Update Password</button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
