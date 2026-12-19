// A tiny go-between for the Deezer music API.
// Deezer needs no key, but browsers aren't allowed to call it directly
// (it doesn't send CORS headers), so the page asks this function instead.
//
//   /api/deezer?path=search/artist&q=abba
//   /api/deezer?path=artist/123/top&limit=10
//   /api/deezer?path=artist/123/albums&limit=50

// Only these Deezer paths may be fetched through here.
const ALLOWED_PATH = /^(search\/artist|artist\/\d+(\/(top|albums))?)$/;
const ALLOWED_PARAMS = ["q", "limit"];

export default async function handler(req, res) {
  const { path } = req.query;
  if (!path || !ALLOWED_PATH.test(path)) {
    return res.status(400).json({ error: "That isn't a path the shrine knows about." });
  }

  const url = new URL(`https://api.deezer.com/${path}`);
  for (const name of ALLOWED_PARAMS) {
    if (req.query[name]) url.searchParams.set(name, String(req.query[name]).slice(0, 100));
  }

  try {
    const deezerRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await deezerRes.json();
    // Let Vercel's edge cache answers for an hour so repeat visits are quick.
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    res.status(deezerRes.ok ? 200 : 502).json(data);
  } catch (error) {
    console.error("Deezer API error:", error);
    res.status(502).json({ error: "Couldn't reach Deezer." });
  }
}
