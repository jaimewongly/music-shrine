// Talking to Deezer (through our /api/deezer go-between, see api/deezer.js).

export class ShrineError extends Error {
  /** kind is "not-found" (no such artist) or "offline" (couldn't reach Deezer). */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

async function deezer(path, params = {}) {
  const query = new URLSearchParams({ path, ...params });
  let response;
  try {
    response = await fetch(`/api/deezer?${query}`);
  } catch {
    throw new ShrineError("offline", "Couldn't reach the music library.");
  }
  const data = await response.json().catch(() => null);
  // Deezer reports its own problems inside the JSON, with a normal 200 status.
  if (!response.ok || !data || data.error) {
    throw new ShrineError("offline", "The music library sent back something odd.");
  }
  return data;
}

/** Finds the best-matching artist, or throws a "not-found" ShrineError. */
export async function findArtist(name) {
  const { data } = await deezer("search/artist", { q: name, limit: 5 });
  if (!data || data.length === 0) {
    throw new ShrineError("not-found", `No artist called "${name}".`);
  }
  // Prefer an exact name match, otherwise Deezer's top result.
  const wanted = name.trim().toLowerCase();
  return data.find((artist) => artist.name.toLowerCase() === wanted) ?? data[0];
}

/** The artist's most popular songs that have a 30-second preview. */
export async function getTopTracks(artistId) {
  const { data = [] } = await deezer(`artist/${artistId}/top`, { limit: 10 });
  return data.filter((track) => track.preview);
}

/**
 * Albums, newest first (falls back to singles/EPs if there are no full albums),
 * plus the year of their earliest release on Deezer for the "est." line.
 */
export async function getAlbums(artistId) {
  const { data = [] } = await deezer(`artist/${artistId}/albums`, { limit: 100 });
  const albums = data.filter((album) => album.record_type === "album");
  const chosen = albums.length >= 3 ? albums : data;

  // Deezer often lists the same album several times (deluxe, clean, etc).
  const seen = new Set();
  const unique = chosen
    .filter((album) => {
      const key = album.title.toLowerCase().replace(/\s*[([].*$/, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (b.release_date || "").localeCompare(a.release_date || ""))
    .slice(0, 12);

  return { albums: unique, firstYear: earliestYear(data) };
}

/** The earliest believable release year, or null (Deezer sometimes has blank or odd dates). */
function earliestYear(releases) {
  const thisYear = new Date().getFullYear();
  const years = releases
    .map((release) => Number.parseInt(release.release_date?.slice(0, 4), 10))
    .filter((year) => year >= 1900 && year <= thisYear);
  return years.length ? Math.min(...years) : null;
}
