# Music Shrine

A goofy retro jukebox for any musician. Type an artist and the jukebox loads their records:
their top songs become A1/B1 title strips, a record spins behind the glass with the album
art as its label, the albums sit in a lit record rack, and you can drop dimes in the coin
slot (the cabinet shakes, the bubbles speed up and the neon flickers on).

Live at **https://music-shrine.vercel.app/** (try `?artist=Elvis%20Presley` on the end).
The original candle-lit shrine is kept at **https://music-shrine.vercel.app/classic/**
(its files live in `classic/`).

## How it works

- Music data comes from the free [Deezer API](https://developers.deezer.com/api), which needs no key.
- Browsers can't call Deezer directly, so `api/deezer.js` (a Vercel serverless function)
  fetches it for the page. It only allows artist search, artist, top tracks and albums.
  If that helper can't reach Deezer, the page asks Deezer directly from the browser (JSONP).
- `js/api.js` talks to that function, `js/player.js` plays the previews,
  and `js/main.js` runs the jukebox (title strips, spinning record, coin slot).

## Run it on your computer

```
python dev-server.py
```

Then open http://localhost:8180. The dev server does the same job as `api/deezer.js`.

## Deploying

Vercel deploys every push to `main` automatically.
