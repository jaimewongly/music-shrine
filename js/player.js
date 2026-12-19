// Plays the 30-second song previews one after another (like the original shrine did),
// and keeps the now-playing bar and the tracklist highlight in step.

export class HymnPlayer {
  constructor({ bar, onChange }) {
    this.audio = new Audio();
    this.audio.preload = "none";
    this.tracks = [];
    this.index = -1;
    this.onChange = onChange;

    this.bar = bar;
    this.cover = bar.querySelector("#np-cover");
    this.title = bar.querySelector("#np-title");
    this.sub = bar.querySelector("#np-sub");
    this.progress = bar.querySelector("#np-progress");
    this.toggleBtn = bar.querySelector("#np-toggle");

    this.toggleBtn.addEventListener("click", () => this.toggle());
    bar.querySelector("#np-next").addEventListener("click", () => this.step(1));
    bar.querySelector("#np-prev").addEventListener("click", () => this.step(-1));

    this.audio.addEventListener("ended", () => this.step(1));
    this.audio.addEventListener("play", () => this.render());
    this.audio.addEventListener("pause", () => this.render());
    this.audio.addEventListener("timeupdate", () => {
      const fraction = this.audio.duration ? this.audio.currentTime / this.audio.duration : 0;
      this.progress.style.width = `${(fraction * 100).toFixed(1)}%`;
    });
    // A preview that won't load just gets skipped.
    this.audio.addEventListener("error", () => {
      if (this.tracks.length > 1) this.step(1);
    });
  }

  load(tracks) {
    this.stop();
    this.tracks = tracks;
  }

  play(index) {
    if (!this.tracks.length) return;
    if (index === this.index && this.audio.src) {
      this.toggle();
      return;
    }
    this.index = (index + this.tracks.length) % this.tracks.length;
    const track = this.tracks[this.index];
    this.audio.src = track.preview;
    this.progress.style.width = "0";
    this.cover.src = track.album?.cover_small ?? "";
    this.title.textContent = track.title;
    this.sub.textContent = `${track.artist?.name ?? ""} \u00b7 ${track.album?.title ?? ""}`;
    this.bar.hidden = false;
    document.body.classList.add("has-player");
    // Browsers may refuse to autoplay; the play button is right there if so.
    this.audio.play().catch(() => this.render());
    this.render();
  }

  step(direction) {
    if (this.tracks.length) this.play(this.index + direction);
  }

  toggle() {
    if (this.index < 0) return this.play(0);
    if (this.audio.paused) this.audio.play().catch(() => {});
    else this.audio.pause();
  }

  stop() {
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
    this.index = -1;
    this.tracks = [];
    this.bar.hidden = true;
    document.body.classList.remove("has-player");
    this.render();
  }

  get isPaused() {
    return this.audio.paused;
  }

  render() {
    const paused = this.audio.paused;
    this.bar.classList.toggle("is-paused", paused);
    this.toggleBtn.setAttribute("aria-label", paused ? "Play" : "Pause");
    this.onChange?.(this.index, paused);
  }
}
