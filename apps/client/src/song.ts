// The song for the introduction, streamed by SoundCloud's own small player. It isn't ours to copy into
// the game, so the player stays on screen, with the names on it, for as long as it's playing.
// "7 tearz 7 doves 7 blunts" instrumental: https://soundcloud.com/user-565374432/paradise

const THEM = "https://w.soundcloud.com";
const TRACK = "https://api.soundcloud.com/tracks/929395264";
const PATIENCE = 8; // seconds, before the tune has a go instead

export class Song {
  private readonly frame = document.querySelector<HTMLIFrameElement>("#song")!;
  private ready = false;
  private playing = false;
  private loud = 0;
  private waited = 0;
  private deck = 0;
  /** SoundCloud can't be reached from here. */
  missing = false;

  constructor() {
    addEventListener("message", (e) => {
      if (e.source !== this.frame.contentWindow || e.origin !== THEM || typeof e.data !== "string") return;
      const { method } = JSON.parse(e.data) as { method?: string };
      if (method === "ready" && !this.ready) {
        this.ready = true;
        for (const event of ["play", "pause", "finish"]) this.send("addEventListener", event);
      } else if (method === "play") this.playing = true;
      else if (method === "pause") this.playing = false;
      else if (method === "finish") {
        this.send("seekTo", 0);
        this.send("play");
      }
    });
  }

  load(): void {
    if (this.frame.src) return;
    const wants = { url: TRACK, color: "#ff8a1f", auto_play: "false", hide_related: "true", show_comments: "false", show_reposts: "false", visual: "false" };
    this.frame.src = `${THEM}/player/?${new URLSearchParams(wants)}`;
  }

  /** Once a frame: whether this is a place for it, and how loud, 0 to 1. `deck` is how much of the bottom the menu has. */
  update(here: boolean, loud: number, dt: number, deck: number): void {
    if (!this.frame.src || this.missing) return;
    this.frame.classList.toggle("shown", here && this.ready);
    if (deck !== this.deck) this.frame.style.setProperty("--deck", `${(this.deck = deck)}px`);
    if (!this.ready) {
      if (loud > 0) this.waited += dt;
      this.missing = this.waited > PATIENCE;
      return;
    }
    if (!here && this.playing) {
      this.playing = false;
      this.send("pause"); // even if it was the player's own button that started it
    }
    if (loud === this.loud) return;
    if (loud > 0) this.send("setVolume", loud * 100);
    if (loud > 0 !== this.loud > 0) this.send(loud > 0 ? "play" : "pause");
    this.loud = loud;
  }

  private send(method: string, value: unknown = null): void {
    this.frame.contentWindow?.postMessage(JSON.stringify({ method, value }), THEM);
  }
}
