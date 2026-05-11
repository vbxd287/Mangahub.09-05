import { useEffect, useState } from "react";
import "../../css/mangadetail.css";

const BASE_URL = "http://localhost:8080";

interface Chapter {
  id: string;
  chapter: string;
  title: string;
  pages: number;
}

interface MangaInfo {
  ID: number;
  title: string;
  description: string;
  coverImage: string;
  author: string;
  genre: string;
  status: string;
  mangaDexId: string;
}

interface Props {
  mangaId: number;
  mangaTitle: string;
  onBack: () => void;
  onReadChapter: (id: string, num: string, title: string) => void;
}

export default function MangaDetail({ mangaId, mangaTitle, onBack, onReadChapter }: Props) {
  const [manga, setManga] = useState<MangaInfo | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [descExpanded, setDescExpanded] = useState(false);

  useEffect(() => {
    fetch(`${BASE_URL}/manga/${mangaId}`)
      .then((res) => res.json())
      .then((data) => { setManga(data); setLoadingInfo(false); })
      .catch(() => setLoadingInfo(false));

    fetch(`${BASE_URL}/manga/${mangaId}/chapters`)
      .then((res) => res.json())
      .then((data) => { setChapters(Array.isArray(data) ? data : []); setLoadingChapters(false); })
      .catch(() => setLoadingChapters(false));
  }, [mangaId]);

  const genres = manga?.genre?.split(",").map((g) => g.trim()).filter(Boolean) ?? [];
  const desc = manga?.description ?? "";
  const shortDesc = desc.length > 300 ? desc.slice(0, 300) + "..." : desc;

  return (
    <div className="md-main">
      <div className="md-breadcrumb">
        <button className="md-breadcrumb-btn" onClick={onBack}>← Library</button>
        <span className="md-breadcrumb-sep">/</span>
        <span className="md-breadcrumb-current">{mangaTitle}</span>
      </div>

      {loadingInfo ? (
        <div className="md-state"><div className="md-loader" /><span>Loading...</span></div>
      ) : manga ? (
        <>
          <div className="md-info-card">
            <img className="md-cover" src={manga.coverImage} alt={manga.title} />
            <div className="md-info-body">
              <h1 className="md-manga-title">{manga.title}</h1>
              <div className="md-meta-table">
                <div className="md-meta-row">
                  <span className="md-meta-label">👤 Tác giả</span>
                  <span className="md-meta-value">{manga.author}</span>
                </div>
                <div className="md-meta-row">
                  <span className="md-meta-label">📊 Tình trạng</span>
                  <span className={`md-status md-status-${manga.status}`}>{manga.status}</span>
                </div>
                <div className="md-meta-row">
                  <span className="md-meta-label">📚 Số chap</span>
                  <span className="md-meta-value">{loadingChapters ? "..." : `${chapters.length} chapters`}</span>
                </div>
              </div>
              {genres.length > 0 && (
                <div className="md-genres">
                  {genres.map((g) => <span key={g} className="md-genre-tag">{g}</span>)}
                </div>
              )}
              <div className="md-actions">
                <button
                  className="md-btn-read"
                  onClick={() => {
                    if (chapters.length > 0) {
                      const ch = chapters[0];
                      onReadChapter(ch.id, ch.chapter, ch.title);
                    }
                  }}
                  disabled={chapters.length === 0 || loadingChapters}
                >
                  📖 Đọc từ đầu
                </button>
              </div>
            </div>
          </div>

          {desc && (
            <div className="md-section">
              <h3 className="md-section-title">ℹ️ Giới Thiệu</h3>
              <p className="md-desc">{descExpanded ? desc : shortDesc}</p>
              {desc.length > 300 && (
                <button className="md-expand-btn" onClick={() => setDescExpanded(!descExpanded)}>
                  {descExpanded ? "Thu gọn ▲" : "Xem thêm ▼"}
                </button>
              )}
            </div>
          )}

          <div className="md-section">
            <h3 className="md-section-title">📋 Danh Sách Chương</h3>
            {loadingChapters ? (
              <div className="md-state"><div className="md-loader" /><span>Loading chapters…</span></div>
            ) : chapters.length === 0 ? (
              <div className="md-state"><span className="md-empty-icon">⊘</span><span>No English chapters found.</span></div>
            ) : (
              <div className="md-list">
                <div className="md-list-header">
                  <span>Chương</span>
                  <span>Pages</span>
                </div>
                {chapters.map((ch, i) => (
                  <div
                    key={ch.id}
                    className="md-chapter-row"
                    style={{ animationDelay: `${i * 15}ms` }}
                    onClick={() => onReadChapter(ch.id, ch.chapter, ch.title)}
                  >
                    <div className="md-chapter-info">
                      <span className="md-chapter-num">Chương {ch.chapter ?? "?"}</span>
                      {ch.title && <span className="md-chapter-title">{ch.title}</span>}
                    </div>
                    <div className="md-chapter-meta">
                      {ch.pages > 0 && <span className="md-pages">{ch.pages} pages</span>}
                      <span className="md-read-icon">→</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="md-state"><span>Không tìm thấy manga.</span></div>
      )}
    </div>
  );
}