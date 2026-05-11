import { useEffect, useState } from "react";
import { getManga } from "../api/manga";
import "../../css/mangalist.css";

interface Manga {
  id: number | string;
  title: string;
  cover?: string;
  genre?: string;
  status?: string;
  description?: string;
  author?: string;
}

interface Props {
  onSelectManga: (id: number, title: string) => void;
  globalSearch?: string;
  onClearSearch?: () => void;
}

export default function Mangalist({ onSelectManga, globalSearch = "", onClearSearch }: Props) {
  const [mangas, setMangas] = useState<Manga[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getManga()
      .then((data) => setMangas(Array.isArray(data) ? data : []))
      .catch(() => setError("Failed to load manga list."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = mangas.filter((m) =>
    m.title?.toLowerCase().includes(globalSearch.toLowerCase())
  );

  return (
    <div className="ml-root">
      <div className="ml-header">
        <div>
          <h1 className="ml-title">Library</h1>
          <p className="ml-count">
            {globalSearch
              ? `${filtered.length} result${filtered.length !== 1 ? "s" : ""} for "${globalSearch}"`
              : `${mangas.length} titles available`}
          </p>
        </div>
        {/* Hiện nút clear nếu đang search */}
        {globalSearch && (
          <button className="ml-clear-search" onClick={onClearSearch}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            Clear search
          </button>
        )}
      </div>

      {loading && (
        <div className="ml-state">
          <div className="ml-loader" />
          <span>Loading library…</span>
        </div>
      )}

      {error && <div className="ml-error">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="ml-state">
          <span className="ml-empty-icon">⊘</span>
          <span>{globalSearch ? `No results for "${globalSearch}"` : "No manga available."}</span>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="ml-grid">
          {filtered.map((manga, i) => (
            <div
              className="ml-card"
              key={manga.id}
              style={{ animationDelay: `${i * 40}ms`, cursor: "pointer" }}
              onClick={() => onSelectManga(Number(manga.id), manga.title)}
            >
              <div className="ml-cover">
                {manga.cover ? (
                  <img
                    src={manga.cover}
                    alt={manga.title}
                    onError={(e) => {
                      const target = e.currentTarget;
                      target.style.display = "none";
                      const placeholder = target.nextElementSibling as HTMLElement;
                      if (placeholder) placeholder.style.display = "flex";
                    }}
                  />
                ) : null}
                <div
                  className="ml-cover-placeholder"
                  style={{ display: manga.cover ? "none" : "flex" }}
                >
                  <span>{manga.title?.charAt(0) ?? "?"}</span>
                </div>
                {manga.status && (
                  <span className={`ml-status-badge ml-status-${manga.status.toLowerCase()}`}>
                    {manga.status}
                  </span>
                )}
              </div>
              <div className="ml-info">
                <h3 className="ml-manga-title">{manga.title}</h3>
                <div className="ml-meta">
                  {manga.genre && <span className="ml-genre">{manga.genre}</span>}
                  {manga.author && <span className="ml-chapters">{manga.author}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}