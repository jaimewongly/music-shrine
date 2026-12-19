// Music Shrine Jukebox: type an artist and the jukebox loads their records.
// Their top songs become title strips (A1, B3...), the record behind the glass
// spins with the album art as its label, and you can drop dimes in the slot.

import { findArtist, getAlbums, getTopTracks } from "./api.js";
import { HymnPlayer } from "./player.js";

const SUGGESTIONS = ["Elvis Presley", "The Beach Boys", "Slipknot", "Motionless in White", "Bill Evans", "Chet Baker"];
const JUKEBOX_BUILT = 2025; // shown before anyone is loaded
const BUBBLES_PER_TUBE = 7;

const $ = (selector) => document.querySelector(selector);
const cabinet = $("#cabinet");
const form = $("#summon-form");
const input = $("#artist-input");
const summonBtn = $("#summon-btn");
const established = $("#established");
const recordArt = $("#record-art");
const labelText = $("#label-text");
const windowMessage = $("#window-message");
const plaqueName = $("#plaque-name");
const plaqueFans = $("#plaque-fans");
const notice = $("#notice");
const tracklist = $("#tracklist");
const rack = $("#rack");
const relicGrid = $("#relic-grid");
const coinBtn = $("#coin-btn");
const dimeCount = $("#dime-count");
const dimeQuip = $("#dime-quip");

const player = new HymnPlayer({ bar: $("#now-playing"), onChange: onPlayerChange });

let tracks = [];
let dimes = 0;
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
  return `${short} fans on the dance floor`;
}

/** The little line above the title: "est. 1958 · open all hours". */
function setEstablished(year, note) {
  established.textContent = `est. ${year ?? "ages ago"} \u00b7 open all hours`;
  established.title = note;
}

/** Jukebox codes: first column A1, A2..., second column B1, B2... */
function stripCode(index, rows) {
  return index < rows ? `A${index + 1}` : `B${index - rows + 1}`;
}

// ───────── Bubble tubes ─────────

function fillTubes() {
  document.querySelectorAll(".tube").forEach((tube, t) => {
    for (let i = 0; i < BUBBLES_PER_TUBE; i++) {
      const bubble = make("span", "bubble");
      bubble.style.setProperty("--size", `${5 + ((i * 3 + t) % 5)}px`);
      // negative delays spread the bubbles along the tube from the start
      bubble.style.setProperty("--delay", `calc(var(--bubble-dur) * ${(-(i + t * 0.5) / BUBBLES_PER_TUBE).toFixed(2)})`);
      tube.append(bubble);
    }
  });
}

// ───────── The coin slot ─────────

const QUIPS = {
  1: "Ka-ching!",
  3: "The neon's warming up",
  5: "The bubbles are excited",
  10: "Big spender!",
  15: "You've bought everyone a milkshake",
  25: "The diner is now yours",
  50: "Please, the slot is full",
};

function dropDime() {
  dimes += 1;
  dimeCount.textContent = `${dimes} ${dimes === 1 ? "dime" : "dimes"} dropped`;
  if (QUIPS[dimes]) dimeQuip.textContent = QUIPS[dimes];

  // the coin falls into the slot
  const slot = coinBtn.querySelector(".slot");
  const panel = coinBtn.parentElement;
  const coin = make("span", "coin");
  const slotBox = slot.getBoundingClientRect();
  const panelBox = panel.getBoundingClientRect();
  coin.style.left = `${slotBox.left - panelBox.left + slotBox.width / 2}px`;
  coin.style.top = `${slotBox.top - panelBox.top + slotBox.height / 2 - 13}px`;
  coin.addEventListener("animationend", () => coin.remove());
  panel.append(coin);

  // ...and the whole jukebox reacts
  setTimeout(() => {
    cabinet.classList.remove("shake");
    void cabinet.offsetWidth; // restart the shake animation
    cabinet.classList.add("shake");
  }, 380);
  cabinet.style.setProperty("--bubble-dur", `${Math.max(0.9, 4 - dimes * 0.3).toFixed(2)}s`);
  if (dimes >= 3) cabinet.classList.add("neon-on");

  // A dime with nothing playing starts the music.
  if (tracks.length && player.isPaused) player.toggle();
}

// ───────── Record + song strips ─────────

function showOnRecord(track) {
  const url = track?.album?.cover_medium;
  if (!url) {
    recordArt.classList.remove("is-showing");
    return;
  }
  recordArt.onload = () => recordArt.classList.add("is-showing");
  if (recordArt.src !== url) recordArt.src = url;
  else recordArt.classList.add("is-showing");
}

function onPlayerChange(index, paused) {
  const playing = index >= 0 && !paused;
  cabinet.classList.toggle("is-playing", playing);
  if (index >= 0) {
    showOnRecord(tracks[index]);
    windowMessage.textContent = playing ? `Now spinning ${stripCode(index, rowsFor(tracks))}` : "Paused \u2013 drop a dime?";
  }
  tracklist.querySelectorAll(".strip").forEach((strip) => {
    const on = Number(strip.dataset.index) === index && !paused;
    strip.classList.toggle("is-playing", on);
    strip.setAttribute("aria-pressed", on);
  });
}

const rowsFor = (list) => Math.max(1, Math.ceil(list.length / 2));

function renderTracks(list) {
  const rows = rowsFor(list);
  tracklist.style.setProperty("--rows", rows);
  if (!list.length) {
    tracklist.replaceChildren(make("li", "strip-empty", "No song previews for this one, sadly. Hum along instead?"));
    return;
  }
  tracklist.replaceChildren(
    ...list.map((track, i) => {
      const item = make("li");
      const strip = make("button", "strip");
      strip.type = "button";
      strip.dataset.index = i;
      strip.setAttribute("aria-label", `${stripCode(i, rows)}: play ${track.title}`);
      const text = make("span", "strip-text");
      text.append(make("p", "strip-title", track.title), make("p", "strip-album", track.album?.title ?? ""));
      strip.append(make("span", "strip-code", stripCode(i, rows)), text);
      strip.addEventListener("click", () => player.play(i));
      item.append(strip);
      return item;
    })
  );
}

function renderAlbums(albums) {
  if (!albums.length) {
    relicGrid.replaceChildren(make("li", "empty-note", "No albums found. Very mysterious."));
    return;
  }
  relicGrid.replaceChildren(
    ...albums.map((album) => {
      const item = make("li", "sleeve");
      const art = make("div", "sleeve-art");
      const img = make("img");
      img.src = album.cover_medium;
      img.alt = `${album.title} cover`;
      img.loading = "lazy";
      art.append(img);
      item.append(art, make("p", null, album.title), make("p", "year", album.release_date?.slice(0, 4) ?? ""));
      return item;
    })
  );
}

function renderSkeletons() {
  tracklist.style.setProperty("--rows", 5);
  tracklist.replaceChildren(...Array.from({ length: 10 }, () => make("li", "skeleton")));
  relicGrid.replaceChildren(...Array.from({ length: 6 }, () => make("li", "skeleton sleeve-tile")));
}

function resetRecord() {
  recordArt.classList.remove("is-showing");
  recordArt.removeAttribute("src");
  labelText.hidden = false;
}

// ───────── States: empty → loading → ready / error ─────────

function setState(state) {
  cabinet.dataset.state = state;
  summonBtn.disabled = state === "loading";
  summonBtn.textContent = state === "loading" ? "Loading\u2026" : "Load records";
}

function showError(error, name) {
  setState("error");
  tracks = [];
  resetRecord();
  rack.hidden = true;
  tracklist.style.setProperty("--rows", 1);
  tracklist.replaceChildren(make("li", "strip-empty", "No records loaded."));
  plaqueName.textContent = "\u2026nobody yet";
  plaqueFans.textContent = "\u00a0";
  setEstablished(JUKEBOX_BUILT, "When the jukebox itself was built");
  notice.hidden = false;
  const notFound = error.kind === "not-found";
  windowMessage.textContent = notFound ? "Record not found" : "Out of order";
  $("#notice-title").textContent = notFound ? `No records by \u201c${name}\u201d` : "Couldn't reach the record shop";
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
  tracks = [];
  notice.hidden = true;
  setState("loading");
  resetRecord();
  windowMessage.textContent = "Loading records\u2026";
  plaqueName.textContent = name;
  plaqueFans.textContent = "\u00a0";
  rack.hidden = false;
  renderSkeletons();

  try {
    const artist = await findArtist(name);
    if (id !== searchId) return;
    const [topTracks, { albums, firstYear }] = await Promise.all([getTopTracks(artist.id), getAlbums(artist.id)]);
    if (id !== searchId) return;

    setState("ready");
    tracks = topTracks;
    plaqueName.textContent = artist.name;
    plaqueFans.textContent = formatFans(artist.nb_fan);
    setEstablished(firstYear, firstYear ? `${artist.name}'s earliest release on Deezer is from ${firstYear}` : "Nobody knows quite when");
    document.title = `${artist.name} \u00b7 Music Shrine Jukebox`;
    const url = new URL(location.href);
    url.searchParams.set("artist", artist.name);
    history.replaceState(null, "", url);

    labelText.hidden = true;
    windowMessage.textContent = tracks.length ? "Pick a song below" : "No previews, sadly";
    renderTracks(tracks);
    renderAlbums(albums);
    player.load(tracks);
    if (tracks.length) {
      showOnRecord(tracks[0]);
      // Like the original shrine, the first song starts straight away.
      player.play(0);
    }
  } catch (error) {
    if (id !== searchId) return;
    if (error.kind !== "not-found") console.error(error);
    showError(error, name);
  }
}

// ───────── Start up ─────────

fillTubes();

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
  input.blur(); // tuck the phone keyboard away so the jukebox is visible
  summon(input.value);
});
coinBtn.addEventListener("click", dropDime);
$("#retry-btn").addEventListener("click", () => summon(lastSearch));

// A shared link like ?artist=ABBA loads that artist straight away. (Browsers usually
// block sound until the visitor taps something, so the player may start paused.)
const fromLink = new URLSearchParams(location.search).get("artist");
if (fromLink) {
  input.value = fromLink;
  summon(fromLink);
}
