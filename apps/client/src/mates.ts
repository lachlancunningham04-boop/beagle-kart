import { CODE_LENGTH, CODE_LETTERS, type CourseFile, type Player, type RaceState, type RoomInfo } from "@beagle/protocol";
import type { TownFile } from "@beagle/town";
import qrcode from "qrcode-generator";
import { Link, type Ears as LinkEars } from "./race/link";
import { findRace, isKey, shareTown } from "./race/towns";
import { liveryOf } from "./scene/livery";

const NAME_KEY = "beagle-kart:name";
const MOVED = "beagle-kart:moved"; // the road the room moved us to, so we only reload for it once
const DELAYS = [0, 50, 100, 150, 200];

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const code = (text: string) => [...text.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join("").slice(0, CODE_LENGTH);

/** The code in this page's address, if someone sent us a link. */
export const invitation = (): string | null => {
  const asked = code(location.hash.slice(1));
  return asked.length === CODE_LENGTH ? asked : null;
};

/**
 * The address to send. It has the town's key on the server too, so it still opens the town once
 * the race has packed up.
 */
const linkTo = (asked: string, town: string | null) => new URL(`./${town ? `?town=${town}` : ""}#${asked}`, location.href).href;

/** The town in this page's address, if it's one the server has. */
const townHere = (): string | null => {
  const key = new URLSearchParams(location.search).get("town");
  return isKey(key) ? key : null;
};

interface Ears {
  /** Someone came, went, got ready or changed their name. */
  crew(): void;
  /** The room is off to another town, and this page is about to load it. */
  moving(town: string): void;
  state(state: RaceState): void;
  signal(ok: boolean): void;
  /** The room has gone, and not because we left. */
  gone(): void;
}

/** Racing with mates: the lobby screen, and our link to the room. */
export class Mates {
  link: Link | null = null;
  info: RoomInfo | null = null;
  /** Everyone we have met, so a kart keeps its name after its driver leaves. */
  readonly met = new Map<string, Player>();
  private asked: string | null = null; // a code we have been given and not joined yet
  private key = townHere(); // our town's key on the server, once it has one
  private leaving = false; // for another town
  private arrived = false; // from another town, so we're ready as soon as we're in
  private busy = false;
  private visit = 0; // goes up when we leave, so a slow answer from the last try is ignored
  private racing = false;
  private readonly name = find<HTMLInputElement>("[data-name]");
  private readonly enter = find<HTMLInputElement>("[data-enter]");
  private readonly word = find("[data-word]");
  private readonly go = find<HTMLButtonElement>("[data-ready]");
  private readonly share = find<HTMLButtonElement>("[data-share]");

  constructor(
    private readonly course: CourseFile,
    private readonly town: TownFile | null, // the one we are in, unless it is Nelson Bay
    private readonly ears: Ears,
  ) {
    try {
      this.name.value = localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      // Private window: they type it again next time.
    }
    this.name.addEventListener("change", () => {
      try {
        localStorage.setItem(NAME_KEY, this.name.value.trim());
      } catch {
        // As above.
      }
      this.link?.send("name", this.name.value);
    });
    this.enter.addEventListener("input", () => (this.enter.value = code(this.enter.value)));
    this.enter.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      this.joinTyped();
    });
    find("[data-join]").addEventListener("click", () => this.joinTyped());
    this.share.addEventListener("click", () => void this.sendLink());
    find("[data-lobby]").addEventListener("submit", (e) => {
      e.preventDefault();
      if (document.activeElement === this.name) this.name.blur(); // done typing, not ready yet
      else this.press();
    });
  }

  get me(): Player | undefined {
    return this.info?.players.find((p) => p.id === this.link?.myId);
  }

  /** Mates we are still waiting on, as words, or null when there are none. */
  get waitingFor(): string | null {
    const others = this.info?.players.filter((p) => p !== this.me && p.here) ?? [];
    if (!others.length) return "a mate";
    const slow = others.filter((p) => !p.ready);
    return slow.length === 0 ? null : slow.length === 1 ? slow[0]!.name : `${slow.length} mates`;
  }

  /** Open a fresh room. */
  async make(): Promise<void> {
    await this.connect("Setting up your race", async (name, ears) => {
      this.key = this.town && (await shareTown(this.town));
      return Link.make(name, this.course.fingerprint, this.key, ears);
    });
  }

  /** Someone sent us a link: show it, and wait for a tap. A refreshed page goes straight back in. */
  async invited(asked: string): Promise<void> {
    this.asked = asked;
    this.arrived = justMoved(this.course.fingerprint);
    this.render();
    await this.connect("Finding the race", async (_, ears) => {
      const link = await Link.resume(asked, ears);
      if (!link) this.key = (await findRace(asked)).town; // says so straight away if it has packed up
      return link;
    });
  }

  /** The big green button. */
  press(): void {
    if (this.busy) return;
    if (this.link) this.ready(!this.me?.ready);
    else if (this.asked) void this.join(this.asked);
    else void this.make();
  }

  ready(on: boolean): void {
    this.link?.send("ready", on);
  }

  leave(): void {
    this.visit++;
    this.link?.leave();
    this.reset();
    history.replaceState(null, "", location.pathname + location.search);
  }

  /** For checking how a race feels on a bad connection. */
  nextDelay(): void {
    if (this.link) this.link.delay = DELAYS[(DELAYS.indexOf(this.link.delay) + 1) % DELAYS.length]!;
  }

  setRacing(racing: boolean): void {
    if (racing === this.racing) return;
    this.racing = racing;
    this.render();
  }

  private joinTyped(): void {
    const typed = code(this.enter.value);
    if (typed.length === CODE_LENGTH) void this.join(typed);
    else this.word.textContent = "A code is four letters.";
  }

  private async join(asked: string): Promise<void> {
    if (asked === this.info?.code) return;
    this.visit++;
    this.link?.leave();
    this.reset();
    this.asked = asked;
    await this.connect("Joining", async (name, ears) => {
      const { fingerprint, town } = await findRace(asked);
      if (fingerprint === this.course.fingerprint) {
        this.key = town;
        return Link.join(asked, name, fingerprint, ears);
      }
      // It is in another town, so start the page again there.
      history.replaceState(null, "", linkTo(asked, town));
      location.reload();
      return new Promise<null>(() => undefined);
    });
  }

  private reset(): void {
    this.link = this.info = this.asked = null;
    this.busy = this.racing = false;
    this.met.clear();
    this.enter.value = "";
  }

  private async connect(
    doing: string,
    open: (name: string, ears: LinkEars) => Promise<Link | null>,
  ): Promise<void> {
    const visit = ++this.visit;
    const ours = () => visit === this.visit;
    this.busy = true;
    this.render(`${doing}...`);
    let trouble: string | undefined;
    const name = this.name.value;
    try {
      const link = await open(name, {
        room: (info) => ours() && this.hearRoom(info),
        state: (state) => ours() && this.link && !this.leaving && this.ears.state(state),
        dropped: () => {
          if (!ours()) return;
          this.render("Signal dropped. Getting you back in...");
          this.ears.signal(false);
        },
        back: () => {
          if (!ours()) return;
          this.render();
          this.ears.signal(true);
        },
        gone: () => {
          if (!ours()) return;
          this.reset();
          this.render("You lost the race's signal. Start a new one, or type the code to get back in.");
          this.ears.gone();
        },
      });
      if (!ours()) return link?.leave();
      this.link = link;
      if (link) this.asked = null;
      if (link && this.arrived) link.send("ready", true);
      this.arrived = false;
      if (this.name.value !== name) link?.send("name", this.name.value); // typed while we were connecting
    } catch (error) {
      if (!ours()) return;
      trouble = explain(error);
      this.asked = null;
    }
    this.busy = false;
    this.render(trouble);
    if (this.info) this.ears.crew();
  }

  private hearRoom(info: RoomInfo): void {
    if (this.leaving) return;
    this.key = info.road.town;
    if (info.road.fingerprint !== this.course.fingerprint) return this.follow(info);
    this.info = info;
    for (const player of info.players) this.met.set(player.id, player);
    if (invitation() !== info.code || townHere() !== this.key) history.replaceState(null, "", linkTo(info.code, this.key));
    this.render();
    if (this.link) this.ears.crew();
  }

  /** The room has moved to another town, so start the page again there. Our seat is kept. */
  private follow({ code, road }: RoomInfo): void {
    if (!setOff(road.fingerprint)) {
      this.leave();
      this.ears.gone();
      return this.render(`Couldn't load the next town. The race is ${code} if you want back in.`);
    }
    this.leaving = true;
    this.ears.moving(this.info?.next[0]?.name ?? "the next town");
    history.replaceState(null, "", linkTo(code, road.town));
    location.reload();
  }

  /** Puts a town we built in the room's queue. */
  async lineUp(town: TownFile): Promise<void> {
    this.link?.send("next", await shareTown(town));
  }

  private async sendLink(): Promise<void> {
    const url = linkTo(this.info!.code, this.key);
    const done = (text: string) => {
      this.share.textContent = text;
      setTimeout(() => (this.share.textContent = "Send the link"), 2000);
    };
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Beagle Kart", text: `Race you round ${this.course.name}.`, url });
      } else {
        await navigator.clipboard.writeText(url);
        done("Copied");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") this.word.textContent = url; // copy it by hand
    }
  }

  private render(word?: string): void {
    const { info, me } = this;
    const shown = info?.code ?? this.asked;
    find("[data-code]").textContent = shown ?? "----";
    this.share.hidden = !info;
    const qr = find("[data-qr]");
    qr.hidden = !info;
    if (info && qr.dataset.for !== info.code) {
      const square = qrcode(0, "M");
      square.addData(linkTo(info.code, this.key));
      square.make();
      qr.innerHTML = square.createSvgTag({ scalable: true, margin: 2 });
      qr.dataset.for = info.code;
    }

    find("[data-chip]").style.background = liveryOf(me?.slot ?? 0).trim;
    const others = info?.players.filter((p) => p !== me) ?? [];
    find("[data-crew]").replaceChildren(
      ...others.map((player) => {
        const row = document.createElement("li");
        const chip = document.createElement("i");
        chip.style.background = liveryOf(player.slot).trim;
        const name = document.createElement("span");
        name.textContent = player.name;
        const how = document.createElement("span");
        how.className = player.ready ? "ready" : "";
        how.textContent = !player.here ? "Dropped out" : player.ready ? "Ready" : "Not ready";
        row.append(chip, name, how);
        return row;
      }),
    );
    find("[data-other]").hidden = this.busy || this.asked !== null || others.length > 0;

    this.go.disabled = this.busy;
    this.go.setAttribute("aria-pressed", String(me?.ready ?? false));
    this.go.textContent = this.busy
      ? "Hang on"
      : !info
        ? this.asked
          ? "Join the race"
          : "New race"
        : me?.ready
          ? `Waiting for ${this.waitingFor ?? "the lights"}`
          : "I'm ready";
    this.word.textContent =
      word ??
      (!info
        ? this.asked
          ? `Your mate wants to race you round ${this.course.name}.`
          : ""
        : this.racing
          ? "They're racing now. You're in the next one."
          : others.length
            ? `It starts when everyone's ready.${info.next.length ? ` Next up: ${upNext(info)}.` : ""}`
            : "Send a mate the link to race.");
  }
}

/** "Orange (Otto), then Bega (Biscuit)". */
export const upNext = ({ next }: RoomInfo): string => next.map(({ name, by }) => `${name} (${by})`).join(", then ");

/** Notes where we're going. False if we've just been and it didn't load, or our seat can't be kept. */
function setOff(fingerprint: string): boolean {
  try {
    const been = sessionStorage.getItem(MOVED) === fingerprint;
    if (been) sessionStorage.removeItem(MOVED);
    else sessionStorage.setItem(MOVED, fingerprint);
    return !been;
  } catch {
    return false;
  }
}

/** Whether the room brought us here. Only true once. */
function justMoved(fingerprint: string): boolean {
  try {
    const moved = sessionStorage.getItem(MOVED) === fingerprint;
    if (moved) sessionStorage.removeItem(MOVED);
    return moved;
  } catch {
    return false;
  }
}

/** Why we could not get in, in words. */
function explain(error: unknown): string {
  const { code, message } = error as { code?: number; message?: string };
  if ((code === 409 || code === 503) && message) return message;
  if (code === undefined || code === 0 || error instanceof TypeError) return "Can't reach the race server. Check your signal and try again.";
  return "That race is full or has packed up. Start a new one?";
}
