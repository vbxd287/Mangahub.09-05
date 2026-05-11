import React, { useEffect, useState, useRef } from "react";
import "../../css/layout.css";

interface LayoutProps {
  children: React.ReactNode;
  onProfile?: () => void;
  onSearch?: (query: string) => void;
  searchValue?: string;
  onSelectManga?: (id: number, title: string) => void;
}

interface Manga {
  ID: number;
  id?: number;
  title: string;
  CoverImage?: string;
  coverImage?: string;
  cover?: string;
  Genre?: string;
  genre?: string;
  Author?: string;
  author?: string;
}

function getMangaId(m: Manga): number {
  return m.ID || m.id || 0;
}

function getMangaCover(m: Manga): string {
  return m.CoverImage || m.coverImage || m.cover || "";
}

function getMangaGenre(m: Manga): string {
  return m.Genre || m.genre || "";
}

function getMangaAuthor(m: Manga): string {
  return m.Author || m.author || "";
}

function getTokenData(): { username: string; id: number } | null {
  try {
    const token = localStorage.getItem("token");
    if (!token) return null;
    const payload = JSON.parse(atob(token.split(".")[1]));
    return { username: payload.username || "User", id: payload.id };
  } catch {
    return null;
  }
}

export default function Layout({ children, onProfile, onSearch, searchValue = "", onSelectManga }: LayoutProps) {
  const [user, setUser] = useState<{ username: string; avatar: string } | null>(null);
  const [searchInput, setSearchInput] = useState(searchValue);
  const [searchFocused, setSearchFocused] = useState(false);
  const [allMangas, setAllMangas] = useState<Manga[]>([]);
  const [suggestions, setSuggestions] = useState<Manga[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Dùng ref để luôn có bản mới nhất của callback, tránh stale closure
  const onSelectMangaRef = useRef(onSelectManga);
  useEffect(() => { onSelectMangaRef.current = onSelectManga; }, [onSelectManga]);

  const onSearchRef = useRef(onSearch);
  useEffect(() => { onSearchRef.current = onSearch; }, [onSearch]);

  useEffect(() => { setSearchInput(searchValue); }, [searchValue]);

  useEffect(() => {
    fetch("http://localhost:8080/manga")
      .then((r) => r.json())
      .then((data) => setAllMangas(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const tokenData = getTokenData();
    if (!tokenData) return;
    fetch("http://localhost:8080/users/me", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    })
      .then((r) => r.json())
      .then((data) => setUser({ username: data.username, avatar: data.avatar }))
      .catch(() => { if (tokenData) setUser({ username: tokenData.username, avatar: "" }); });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchInput(val);
    if (val.trim() === "") {
      setSuggestions([]);
      setShowDropdown(false);
      onSearchRef.current?.("");
      return;
    }
    const filtered = allMangas
      .filter((m) => m.title?.toLowerCase().includes(val.toLowerCase()))
      .slice(0, 6);
    setSuggestions(filtered);
    setShowDropdown(true);
  };

  const handleSelectSuggestion = (manga: Manga) => {
    const id = getMangaId(manga);
    console.log("[Layout] handleSelectSuggestion id:", id, "title:", manga.title);
    setSearchInput("");
    setSuggestions([]);
    setShowDropdown(false);
    inputRef.current?.blur();
    // Gọi qua ref để luôn có bản mới nhất
    console.log("[Layout] onSelectMangaRef.current:", onSelectMangaRef.current);
    if (onSelectMangaRef.current && id) {
      onSelectMangaRef.current(id, manga.title);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      setShowDropdown(false);
      onSearchRef.current?.(searchInput);
      inputRef.current?.blur();
    }
    if (e.key === "Escape") {
      setSearchInput("");
      setSuggestions([]);
      setShowDropdown(false);
      onSearchRef.current?.("");
      inputRef.current?.blur();
    }
  };

  const handleClear = () => {
    setSearchInput("");
    setSuggestions([]);
    setShowDropdown(false);
    onSearchRef.current?.("");
    inputRef.current?.focus();
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.reload();
  };

  const initials = user?.username?.charAt(0).toUpperCase() ?? "?";

  return (
    <div className="layout-root">
      <nav className="mh-navbar">
        <div className="mh-navbar-inner">
          <div className="mh-logo">
            <span className="mh-logo-icon">⬡</span>
            <span className="mh-logo-text">manga<span className="mh-logo-accent">hub</span></span>
          </div>

          <div ref={wrapRef} className={`mh-search-wrap ${searchFocused ? "focused" : ""}`}>
            <svg className="mh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              ref={inputRef}
              className="mh-search-input"
              type="text"
              placeholder="Search manga…"
              value={searchInput}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                setSearchFocused(true);
                if (suggestions.length > 0) setShowDropdown(true);
              }}
              onBlur={() => setSearchFocused(false)}
            />
            {searchInput && (
              <button className="mh-search-clear" onClick={handleClear} tabIndex={-1}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            )}

            {showDropdown && suggestions.length > 0 && (
              <div className="mh-search-dropdown">
                {suggestions.map((manga) => {
                  const id = getMangaId(manga);
                  const cover = getMangaCover(manga);
                  const genre = getMangaGenre(manga);
                  const author = getMangaAuthor(manga);
                  return (
                    <div
                      key={id || manga.title}
                      className="mh-search-item"
                      onMouseDown={(e) => { e.preventDefault(); handleSelectSuggestion(manga); }}
                    >
                      <div className="mh-search-item-cover">
                        {cover
                          ? <img src={cover} alt={manga.title} />
                          : <span>{manga.title.charAt(0)}</span>
                        }
                      </div>
                      <div className="mh-search-item-info">
                        <span className="mh-search-item-title">{manga.title}</span>
                        {author && <span className="mh-search-item-author">{author}</span>}
                        {genre && <span className="mh-search-item-genre">{genre.split(",")[0].trim()}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mh-nav-right">
            <span className="mh-nav-tag">読む</span>
            {user && (
              <button className="mh-user-btn" onClick={onProfile}>
                <div className="mh-avatar">
                  {user.avatar
                    ? <img src={user.avatar} alt={user.username} />
                    : <span>{initials}</span>
                  }
                </div>
                <span className="mh-username">{user.username}</span>
              </button>
            )}
            <button className="mh-logout-btn" onClick={handleLogout}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16,17 21,12 16,7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>
        </div>
      </nav>
      <main className="mh-main">{children}</main>
    </div>
  );
}