import { useEffect, useState } from "react";

const BASE_URL = "http://localhost:8080";

interface Chapter {
  id: string;
  chapter: string;
  title: string;
  pages: number;
}

interface Props {
  mangaId: number;
  mangaTitle: string;
  onBack: () => void;
}

export default function MangaDetail({ mangaId, mangaTitle, onBack }: Props) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE_URL}/manga/${mangaId}/chapters`)
      .then((res) => res.json())
      .then((data) => {
        setChapters(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [mangaId]);

  const handleReadChapter = (chapterId: string) => {
    window.open(`https://mangadex.org/chapter/${chapterId}`, "_blank");
  };

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: "24px 16px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <button
          onClick={onBack}
          style={{
            background: "none",
            border: "1px solid #ddd",
            borderRadius: 8,
            padding: "6px 14px",
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          ← Back
        </button>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>{mangaTitle}</h2>
      </div>

      {/* Loading */}
      {loading && (
        <div style={{ textAlign: "center", padding: 40, color: "#888" }}>
          Loading chapters...
        </div>
      )}

      {/* Empty */}
      {!loading && chapters.length === 0 && (
        <div style={{ textAlign: "center", padding: 40, color: "#888" }}>
          No English chapters found for this manga.
        </div>
      )}

      {/* Chapter list */}
      {!loading && chapters.length > 0 && (
        <div style={{ border: "1px solid #eee", borderRadius: 12, overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", background: "#f9f9f9", borderBottom: "1px solid #eee", fontSize: 13, color: "#888" }}>
            {chapters.length} chapters available
          </div>
          {chapters.map((ch, i) => (
            <div
              key={ch.id}
              onClick={() => handleReadChapter(ch.id)}
              style={{
                padding: "14px 16px",
                borderBottom: i < chapters.length - 1 ? "1px solid #f0f0f0" : "none",
                cursor: "pointer",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f5f5")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <div>
                <span style={{ fontWeight: 500 }}>
                  Chapter {ch.chapter}
                </span>
                {ch.title && (
                  <span style={{ marginLeft: 8, color: "#888", fontSize: 14 }}>
                    — {ch.title}
                  </span>
                )}
              </div>
              <span style={{ color: "#aaa", fontSize: 13 }}>
                {ch.pages} pages →
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}