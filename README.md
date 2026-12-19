# Music Shrine (jukebox version)

> This `jukebox` branch is a retro 1950s jukebox take on the shrine, to compare with the
> candle-lit version on `main`. Same data and songs, different cabinet.

A goofy, cozy little shrine for any musician. Type an artist and the shrine fills up:
their album covers take turns in a fairy-lit frame, candles flicker on the shelf, a brass
plaque shows their name, and their top songs play as 30-second previews.

Live at **https://music-shrine.vercel.app/** (try `?artist=ABBA` on the end).

## How it works

- Music data comes from the free [Deezer API](https://developers.deezer.com/api), which needs no key.
- Browsers can't call Deezer directly, so `api/deezer.js` (a Vercel serverless function)
  fetches it for the page. It only allows artist search, artist, top tracks and albums.
- `js/api.js` talks to that function, `js/player.js` plays the previews,
  and `js/main.js` runs the jukebox (title strips, spinning record, coin slot).

## Run it on your computer

```
python dev-server.py
```

Then open http://localhost:8180. The dev server does the same job as `api/deezer.js`.

## Deploying

Vercel deploys every push to `main` automatically.
