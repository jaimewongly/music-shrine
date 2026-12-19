// Music Shrine: type an artist, and the shrine fills with their album covers,
// candles, a brass nameplate and their top songs.

import { findArtist, getAlbums, getTopTracks } from "./api.js";
import { drawFairyLights } from "./lights.js";
import { HymnPlayer } from "./player.js";

const SUGGESTIONS = ["Elvis Presley", "The Beach Boys", "Slipknot", "Motionless in White", "Bill Evans", "Chet Baker"];
const SHRINE_FOUNDED = 2025; // shown before anyone is summoned
const COVER_SECONDS = 3.5; // how long each album cover stays in the frame
const MAX_CANDLES = 12;
const STARTING_CANDLES = 4;

const $ = (selector) => document.querySelector(selector);
const shrine = $("#shrine");
const form = $("#summon-form");
const input = $("#artist-input");
const summonBtn = $("#summon-btn");
const portraitLayers = [...document.querySelectorAll(".portrait-layer")];
const portraitMessage = $("#portrait-message");
const plaqueName = $("#plaque-name");
const plaqueFans = $("#plaque-fans");
const established = $("#established");
const candleBtn = $("#candle-btn");
const candleCount = $("#candle-count");
const notice = $("#notice");
const offerings = $("#offerings");
const tracklist = $("#tracklist");
const relicGrid = $("#relic-grid");

const player = new HymnPlayer({ bar: $("#now-playing"), onChange: highlightTrack });

let coverTimer = null;
let candles = 0;
let lastSearch = "";
let searchId = 0; // so a slow old search can't overwrite a newer one

// ───────── Small helpers ─────────

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function formatFans(count) {
  if (!count) return "\u00a0";
  const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(count);
  return `${short} devoted fans`;
}

/** The little line above the title: "est. 1958 · open all hours". */
function setEstablished(year, note) {
  established.textContent = `est. ${year ?? "ages ago"} \u00b7 open all hours`;
  established.title = note;
}

function setMessage(big, small) {
  portraitMessage.replaceChildren(make("p", "big", big), make("p", null, small));
}

// ───────── Candles ─────────

function addCandle({ quiet = false } = {}) {
  if (candles >= MAX_CANDLES) return;
  const side = candles % 2 === 0 ? $("#candles-left") : $("#candles-right");
  const candle = make("span", candles % 5 === 2 ? "candle pink" : "candle");
  candle.style.setProperty("--h", `${[56, 40, 68, 48, 34, 60][candles % 6]}px`);
  candle.append(make("span", "flame"));
  // Left candles grow outward from the plaque, so add them at the start.
  if (side.id === "candles-left") side.prepend(candle);
  else side.append(candle);
  candles += 1;
  if (!quiet) updateCandleText();
}

function updateCandleText() {
  const lines = {
    5: "a candle for luck",
    6: "the spirits are pleased",
    8: "this is getting toasty",
    10: "fire marshal has been notified",
    12: "maximum devotion reached!",
  };
  const extra = candles - STARTING_CANDLES;
  candleCount.textContent = lines[candles] ?? (extra > 0 ? `${extra} extra candle${extra > 1 ? "s" : ""} lit` : "");
  candleBtn.disabled = candles >= MAX_CANDLES;
}

function resetCandles() {
  $("#candles-left").replaceChildren();
  $("#candles-right").replaceChildren();
  candles = 0;
  candleCount.textContent = "";
}

function drawUnlitCandles() {
  resetCandles();
  for (let i = 0; i < STARTING_CANDLES; i++) addCandle({ quiet: true });
  document.querySelectorAll(".candle").forEach((c) => c.classList.add("unlit"));
}

// ───────── The framed portrait (cycles album covers, like the original) ─────────

function showInFrame(urls) {
  clearInterval(coverTimer);
  let front = 0;
  let index = 0;
  const show = (url) => {
    const next = portraitLayers[1 - front];
    next.onload = () => {
      next.classList.add("is-showing");
      portraitLayers[front].classList.remove("is-showing");
      front = 1 - front;
    };
    next.src = url;
  };
  show(urls[0]);
  if (urls.length > 1) {
    coverTimer = setInterval(() => {
      index = (index + 1) % urls.length;
      show(urls[index]);
    }, COVER_SECONDS * 1000);
  }
}

function clearFrame() {
  clearInterval(coverTimer);
  portraitLayers.forEach((layer) => {
    layer.classList.remove("is-showing");
    layer.onload = null;
    layer.removeAttribute("src");
  });
}

// ───────── Tracks + albums ─────────

function renderTracks(tracks) {
  if (!tracks.length) {
    tracklist.replaceChildren(make("p", "empty-note", "No song previews for this one, sadly. Hum along instead?"));
    return;
  }
  tracklist.replaceChildren(
    ...tracks.map((track, i) => {
      const item = make("li");
      const button = make("button", "track");
      button.type = "button";
      button.dataset.index = i;
      const cover = make("span", "track-cover");
      const img = make("img");
      img.src = track.album?.cover_small ?? "";
      img.alt = "";
      img.loading = "lazy";
      cover.append(img);
      const text = make("span", "track-text");
      text.append(make("p", "track-title", track.title), make("p", "track-album", track.album?.title ?? ""));
      button.append(make("span", "track-num", i + 1), cover, text);
      button.setAttribute("aria-label", `Play ${track.title}`);
      button.addEventListener("click", () => player.play(i));
      item.append(button);
      return item;
    })
  );
}

function renderAlbums(albums) {
  if (!albums.length) {
    relicGrid.replaceChildren(make("p", "empty-note", "No albums found. Very mysterious."));
    return;
  }
  relicGrid.replaceChildren(
    ...albums.map((album, i) => {
      const item = make("li", "relic");
      item.style.setProperty("--tilt", `${[-3, 2, -1.5, 3, -2.5, 1][i % 6]}deg`);
      const img = make("img");
      img.src = album.cover_medium;
      img.alt = `${album.title} cover`;
      img.loading = "lazy";
      item.append(img, make("p", null, album.title), make("p", "year", album.release_date?.slice(0, 4) ?? ""));
      return item;
    })
  );
}

function renderSkeletons() {
  tracklist.replaceChildren(...Array.from({ length: 5 }, () => make("li", "skeleton track-row")));
  relicGrid.replaceChildren(...Array.from({ length: 6 }, () => make("li", "skeleton relic-tile")));
}

function highlightTrack(index, paused) {
  tracklist.querySelectorAll(".track").forEach((button) => {
    const playing = Number(button.dataset.index) === index && !paused;
    button.classList.toggle("is-playing", playing);
    button.setAttribute("aria-pressed", playing);
  });
}

// ───────── States: empty → loading → ready / error ─────────

function setState(state) {
  shrine.dataset.state = state;
  summonBtn.disabled = state === "loading";
  summonBtn.textContent = state === "loading" ? "Summoning\u2026" : "Summon";
}

function showError(error, name) {
  setState("error");
  clearFrame();
  offerings.hidden = true;
  plaqueName.textContent = "\u2026nobody yet";
  setEstablished(SHRINE_FOUNDED, "When the shrine itself was built");
  plaqueFans.textContent = "\u00a0";
  candleBtn.disabled = true;
  drawUnlitCandles();
  notice.hidden = false;
  const notFound = error.kind === "not-found";
  setMessage(notFound ? "?" : "\u2026", notFound ? "The spirits are confused." : "The spirits aren't answering.");
  $("#notice-title").textContent = notFound ? `Nobody called \u201c${name}\u201d answered` : "Couldn't reach the music library";
  $("#notice-text").textContent = notFound
    ? "Check the spelling, or try one of the suggestions above."
    : "It might be your internet, or Deezer is having a nap. Give it another go in a moment.";
  $("#retry-btn").hidden = notFound;
}

async function summon(name) {
  name = name.trim();
  if (!name) return;
  lastSearch = name;
  const id = ++searchId;

  player.stop();
  notice.hidden = true;
  setState("loading");
  clearFrame();
  setMessage("\u2026", "Lighting the candles\u2026");
  plaqueName.textContent = name;
  plaqueFans.textContent = "\u00a0";
  offerings.hidden = false;
  renderSkeletons();

  try {
    const artist = await findArtist(name);
    if (id !== searchId) return;
    const [tracks, { albums, firstYear }] = await Promise.all([getTopTracks(artist.id), getAlbums(artist.id)]);
    if (id !== searchId) return;

    setState("ready");
    plaqueName.textContent = artist.name;
    plaqueFans.textContent = formatFans(artist.nb_fan);
    setEstablished(firstYear, firstYear ? `${artist.name}'s earliest release on Deezer is from ${firstYear}` : "Nobody knows quite when");
    document.title = `${artist.name} \u00b7 Music Shrine`;
    const url = new URL(location.href);
    url.searchParams.set("artist", artist.name);
    history.replaceState(null, "", url);

    const covers = albums.map((a) => a.cover_big).filter(Boolean);
    showInFrame(covers.length ? covers : [artist.picture_big]);
    resetCandles();
    for (let i = 0; i < STARTING_CANDLES; i++) addCandle({ quiet: true });
    updateCandleText();
    renderTracks(tracks);
    renderAlbums(albums);
    player.load(tracks);
    // The original shrine started singing straight away. Still does!
    if (tracks.length) player.play(0);
  } catch (error) {
    if (id !== searchId) return;
    if (error.kind !== "not-found") console.error(error);
    showError(error, name);
  }
}

// ───────── Start up ─────────

drawFairyLights($("#fairy-lights"));
drawUnlitCandles();

const chips = $("#suggestions");
for (const name of SUGGESTIONS) {
  const chip = make("button", "chip", name);
  chip.type = "button";
  chip.addEventListener("click", () => {
    input.value = name;
    summon(name);
  });
  chips.append(chip);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  input.blur(); // tuck the phone keyboard away so the shrine is visible
  summon(input.value);
});
candleBtn.addEventListener("click", () => addCandle());
$("#retry-btn").addEventListener("click", () => summon(lastSearch));

// A shared link like ?artist=ABBA opens that shrine straight away. (Browsers usually
// block sound until the visitor taps something, so the player may start paused.)
const fromLink = new URLSearchParams(location.search).get("artist");
if (fromLink) {
  input.value = fromLink;
  summon(fromLink);
}
