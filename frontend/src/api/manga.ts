const BASE_URL = "http://localhost:8080";

export const getManga = async () => {
  const res = await fetch(`${BASE_URL}/manga`);
  const data = await res.json();

  // Map field backend → field frontend
  return data.map((m: any) => ({
    id: m.ID,
    title: m.title,
    cover: m.coverImage,   // backend: coverImage → frontend: cover
    genre: m.genre,
    status: m.status,
    description: m.description,
    author: m.author,
  }));
};