const BASE_URL = "http://localhost:8080";

export const getManga = async () => {
  const res = await fetch(`${BASE_URL}/manga`);
  const data = await res.json();

  if (!data || !Array.isArray(data)) return [];

  return data.map((m: any) => ({
    id: m.ID,
    title: m.Title || m.title,
    cover: m.CoverImage || m.coverImage,
    genre: m.Genre || m.genre,
    status: m.Status || m.status,
    description: m.Description || m.description,
    author: m.Author || m.author,
  }));
};