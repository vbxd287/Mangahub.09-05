import { useEffect, useState } from "react";
import "../../css/chapterreader.css";

const BASE_URL = "http://localhost:8080";

interface Props {
  chapterId: string;
  chapterNum: string;
  chapterTitle: string;
  mangaTitle: string;
  onBack: () => void;
}

export default function ChapterReader({ chapterId, chapterNum, chapterTitle, mangaTitle, onBack }: Props) {
  const [pages, setPages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [failedPages, setFailedPages] = useState<Set<number>>(new Set());

  useEffect(() => {
    setLoading(true);
    setError(false);
    fetch(`${BASE_URL}/chapter/${chapterId}/pages`)
      .then((res) => res.json())
      .then((data) => {
        if (data.pages && Array.isArray(data.pages)) {
          setPages(data.pages);
        } else {
          setError(true);
        }
        setLoading(false);
      })
      .catch(() => { setError(true); setLoading(false); });
  }, [chapterId]);

  const handleImgError = (index: number) => {
    setFailedPages((prev) => new Set(prev).add(index));
  };

  return (
    <div className="cr-page">
      {/* Navbar */}
      <nav className="cr-navbar">
        <div className="cr-navbar-inner">
          <div className="cr-nav-left">
            <button className="cr-back-btn" onClick={onBack}>← Quay lại</button>
            <div className="cr-nav-info">
              <span className="cr-manga-name">{mangaTitle}</span>
              <span className="cr-sep">·</span>
              <span className="cr-chapter-name">
                Chương {chapterNum}{chapterTitle ? ` — ${chapterTitle}` : ""}
              </span>
            </div>
          </div>
          <div className="cr-logo">
            <span className="cr-logo-icon">⬡</span>
            <span className="cr-logo-text">manga<span className="cr-logo-accent">hub</span></span>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="cr-content">
        {loading && (
          <div className="cr-state">
            <div className="cr-loader" />
            <span>Đang tải trang truyện…</span>
          </div>
        )}

        {error && !loading && (
          <div className="cr-state">
            <span className="cr-error-icon">⚠️</span>
            <span>Không tải được trang truyện.</span>
            <button className="cr-retry-btn" onClick={() => window.location.reload()}>Thử lại</button>
          </div>
        )}

        {!loading && !error && pages.length === 0 && (
          <div className="cr-state">
            <span>Chương này không có trang nào.</span>
          </div>
        )}

        {!loading && !error && pages.length > 0 && (
          <div className="cr-pages">
            {pages.map((url, i) =>
              failedPages.has(i) ? (
                <div key={i} className="cr-page-error">
                  Trang {i + 1} không tải được
                </div>
              ) : (
                <img
                  key={i}
                  src={url}
                  alt={`Trang ${i + 1}`}
                  className="cr-page-img"
                  loading="lazy"
                  onError={() => handleImgError(i)}
                />
              )
            )}
            <div className="cr-end">
              <span>Hết chương</span>
              <button className="cr-back-bottom" onClick={onBack}>← Quay lại danh sách</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
