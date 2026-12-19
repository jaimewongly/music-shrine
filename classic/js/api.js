// Talking to Deezer. First through our /api/deezer go-between (see api/deezer.js);
// if that fails (Deezer sometimes turns away Vercel's servers), the browser asks
// Deezer directly using JSONP, the one way Deezer lets a web page call it itself.

export class ShrineError extends Error {
  /** kind is "not-found" (no such artist) or "offline" (couldn't reach Deezer). */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

const JSONP_TIMEOUT_MS = 8000;
let jsonpCount = 0;

/** Asks our go-between; resolves to Deezer's data, or null if anything went wrong. */
async function viaGoBetween(path, params) {
  try {
    const response = await fetch(`/api/deezer?${new URLSearchParams({ path, ...params })}`);
    const data = await response.json();
    // Deezer reports its own problems inside the JSON, with a normal 200 status.
    return response.ok && data && !data.error ? data : null;
  } catch {
    return null;
  }
}

/** Asks Deezer straight from the browser with a <script> tag (JSONP). */
function viaJsonp(path, params) {
  return new Promise((resolve) => {
    const callback = `deezerReply${++jsonpCount}`;
    const script = document.createElement("script");
    const finish = (data) => {
      clearTimeout(timer);
      delete window[callback];
      script.remove();
      resolve(data && !data.error ? data : null);
    };
    const timer = setTimeout(() => finish(null), JSONP_TIMEOUT_MS);
    window[callback] = finish;
    script.onerror = () => finish(null);
    script.src = `https://api.deezer.com/${path}?${new URLSearchParams({ ...params, output: "jsonp", callback })}`;
    document.head.append(script);
  });
}

async function deezer(path, params = {}) {
  const data = (await viaGoBetween(path, params)) ?? (await viaJsonp(path, params));
  if (!data) throw new ShrineError("offline", "Couldn't reach the music library.");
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
