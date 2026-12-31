import { BOTS, STEP_HZ } from "@beagle/kart";
import {
  CODE_LENGTH,
  CODE_LETTERS,
  type CourseFile,
  type FromServer,
  type Mode,
  type Player,
  type RaceState,
  type RoomInfo,
  type RaceNotice,
  type Rules,
  type Yard,
} from "@beagle/protocol";
import type { TownFile } from "@beagle/town";
import qrcode from "qrcode-generator";
import { called, getup } from "./me";
import { bring } from "./place/bring";
import { Link, type Ears as LinkEars } from "./race/link";
import { findQuick, findRace, isKey, shareTown } from "./race/towns";
import { liveryOf } from "./scene/livery";

const NAME_KEY = "beagle-kart:name";
const MOVED = "beagle-kart:moved"; // the road the room moved us to, so we only reload for it once
const HOP = "beagle-kart:hop"; // the public race we were sent to in another town
const DELAYS = [0, 50, 100, 150, 200];

/** What a race starts out with, until its host says otherwise. A quick race is up to the server. */
const USUAL: Record<Exclude<Mode, "quick">, Rules> = {
  mates: { items: true, knockout: false, bots: 3 },
  cup: { items: true, knockout: false, bots: BOTS.length },
};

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

/** What to send a mate. In a plain race they pick a place of their own on the way in. */
const invite = ({ code, mode }: RoomInfo, town: string | null) => (mode === "mates" ? new URL(`./place.html#${code}`, location.href).href : linkTo(code, town));

const ARROW = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M18 7l9 9-9 9v-5H6v-8h12Z" /></svg>';

/** The town in this page's address, if it's one the server has. */
const townHere = (): string | null => {
  const key = new URLSearchParams(location.search).get("town");
  return isKey(key) ? key : null;
};

interface Ears {
  /** We're in, and it's time to muck about in the park. `ours` if we opened the room, so nobody has the code yet. */
  inside(ours: boolean): void;
  /** Someone came, went, got ready or changed their name. */
  crew(): void;
  /** The room is off to another town, and this page is about to load it. */
  moving(town: string): void;
  state(state: RaceState): void;
  yard(yard: Yard): void;
  howl(howl: FromServer["howl"]): void;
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
  /** Done once the town's here. We don't say we're ready before then. */
  loaded: Promise<void> = Promise.resolve();
  private asked: string | null = null; // a code we have been given and not joined yet
  private key = townHere(); // our town's key on the server, once it has one
  private mode: Mode = "mates";
  private rules = USUAL.mates; // for the race we're setting up
  private now = 0; // the tick it is on the server
  private seconds = -1; // on the countdown, as last shown
  private leaving = false; // for another town
  private arrived = false; // from another town, so we're ready as soon as we're in
  private busy = false;
  private visit = 0; // goes up when we leave, so a slow answer from the last try is ignored
  private racing = false;
  private readonly name = find<HTMLInputElement>("[data-name]");
  private readonly enter = find<HTMLInputElement>("[data-enter]");
  private readonly word = find("[data-word]");
  private readonly go = find<HTMLButtonElement>("[data-ready]");
  private readonly shares = document.querySelectorAll<HTMLButtonElement>("[data-share]");
  private readonly lobby = find("[data-lobby]");

  constructor(
    private readonly course: CourseFile,
    private readonly town: TownFile | null, // the one we are in, unless it is Nelson Bay
    private readonly ears: Ears,
  ) {
    this.ownName();
    this.name.addEventListener("change", () => {
      try {
        localStorage.setItem(NAME_KEY, this.name.value.trim());
      } catch {
        // As above.
      }
      this.link?.send("name", this.name.value.trim() || called);
    });
    this.enter.addEventListener("input", () => (this.enter.value = code(this.enter.value)));
    this.enter.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      this.joinTyped();
    });
    find("[data-join]").addEventListener("click", () => this.joinTyped());
    for (const share of this.shares) share.addEventListener("click", () => void this.sendLink());
    const change = (to: (rules: Rules) => Partial<Rules>) => () => {
      if (this.planning && !this.busy) {
        this.rules = { ...this.rules, ...to(this.rules) };
        return this.render();
      }
      if (!this.info || !this.hosting) return;
      this.link?.send("rules", { ...this.info.rules, ...to(this.info.rules) });
    };
    find("[data-bags]").addEventListener("click", change((r) => ({ items: !r.items })));
    find("[data-knockout]").addEventListener("click", change((r) => ({ knockout: !r.knockout })));
    find("[data-fewer]").addEventListener("click", change((r) => ({ bots: Math.max(0, r.bots - 1) })));
    find("[data-rules] [data-more]").addEventListener("click", change((r) => ({ bots: Math.min(BOTS.length, r.bots + 1) })));
    this.lobby.addEventListener("submit", (e) => {
      e.preventDefault();
      if (document.activeElement === this.name) this.name.blur(); // done typing, not ready yet
      else if (this.tinkering) this.ears.inside(true); // only the park's button starts a race
      else this.press();
    });
  }

  get me(): Player | undefined {
    return this.info?.players.find((p) => p.id === this.link?.myId);
  }

  /** Mates we are still waiting on, as words, or null when there are none. */
  get waitingFor(): string | null {
    const others = this.info?.players.filter((p) => p !== this.me && p.here && !p.bot) ?? [];
    if (!others.length) return this.info?.rules.bots ? null : "a mate";
    const slow = others.filter((p) => !p.ready);
    return slow.length === 0 ? null : slow.length === 1 ? slow[0]!.name : `${slow.length} mates`;
  }

  /** Still choosing how to race, with no room yet. */
  private get planning(): boolean {
    return this.mode === "mates" && !this.info && !this.asked;
  }

  /** In a race with mates, having come back from the park to change something. */
  private get tinkering(): boolean {
    return this.mode === "mates" && this.info !== null;
  }

  private get hosting(): boolean {
    return this.info !== null && this.info.host === this.link?.myId;
  }

  /** Whole seconds until it starts by itself, or null if nothing's counting down. */
  get countdown(): number | null {
    const start = this.info?.startTick ?? 0;
    return start > 0 ? Math.max(0, Math.ceil((start - this.now) / STEP_HZ)) : null;
  }

  /** The screen for setting up a race here. */
  plan(): void {
    this.mode = "mates";
    this.render();
  }

  /** Open a fresh room. */
  async make(mode: "mates" | "cup" = "mates"): Promise<void> {
    this.mode = mode;
    await this.connect(mode === "cup" ? "Packing the van" : "Setting up your race", async (name, ears) => {
      this.key = this.town && (await shareTown(this.town));
      return Link.make(name, this.course.fingerprint, this.key, mode, mode === "cup" ? USUAL.cup : this.rules, ears);
    });
    if (this.link && mode === "mates") this.ears.inside(true);
  }

  /** Straight into a public race, wherever it is. */
  async quick(): Promise<void> {
    this.mode = "quick";
    await this.connect("Finding a race", async (name, ears) => {
      const race = await findQuick();
      return this.enterRace(race.code, race, name, false, ears);
    });
  }

  /**
   * Someone sent us a link: show it, and wait for a tap. A refreshed page goes straight back in,
   * and so does anyone who has just picked a place, though they aren't ready yet.
   */
  async invited(asked: string, picked: boolean): Promise<void> {
    this.asked = asked;
    this.arrived = justMoved(this.course.fingerprint);
    if (hopped(asked)) {
      this.mode = "quick";
      return this.join(asked);
    }
    if (picked) {
      await this.join(asked, false);
      if (this.link) this.ears.inside(false);
      return;
    }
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
    else if (this.mode === "quick") void this.quick();
    else void this.make(this.mode);
  }

  ready(on: boolean): void {
    const { link } = this;
    if (!on) link?.send("ready", false);
    else void this.loaded.then(() => link === this.link && link?.send("ready", true));
  }

  /** More time in the park. */
  wait(): void {
    this.link?.send("wait", true);
  }

  leave(): void {
    this.visit++;
    this.link?.leave();
    this.reset();
    history.replaceState(null, "", location.pathname + location.search.replace(/[?&]mates\b/, ""));
  }

  /** For checking how a race feels on a bad connection. */
  nextDelay(): void {
    if (this.link) this.link.delay = DELAYS[(DELAYS.indexOf(this.link.delay) + 1) % DELAYS.length]!;
  }

  /** News of the race. Keeps the countdown and the "they're racing" line right. */
  heard({ tick }: RaceState, watching: boolean): void {
    this.now = tick;
    this.setRacing(watching);
    const seconds = this.countdown ?? -1;
    if (seconds === this.seconds) return;
    this.seconds = seconds;
    this.render();
  }

  private setRacing(racing: boolean): void {
    if (racing === this.racing) return;
    this.racing = racing;
    this.render();
  }

  private joinTyped(): void {
    const typed = code(this.enter.value);
    if (typed.length === CODE_LENGTH) void this.join(typed, false).then(() => this.link && this.ears.inside(false));
    else this.word.textContent = "A code is four letters.";
  }

  private async join(asked: string, ready = this.mode !== "quick"): Promise<void> {
    if (asked === this.info?.code) return;
    this.visit++;
    this.link?.leave();
    this.reset();
    this.asked = asked;
    await this.connect("Joining", async (name, ears) => this.enterRace(asked, await findRace(asked), name, ready, ears));
  }

  private enterRace(asked: string, { fingerprint, town }: RaceNotice, name: string, ready: boolean, ears: LinkEars): Promise<Link> {
    if (fingerprint === this.course.fingerprint) {
      this.key = town;
      return Link.join(asked, name, fingerprint, ready, ears);
    }
    // It is in another town, so start the page again there.
    if (this.mode === "quick") hop(asked);
    else bring(asked, this.town && this.town.course.id); // the town we'd picked goes in the queue
    history.replaceState(null, "", linkTo(asked, town));
    location.reload();
    return new Promise(() => undefined);
  }

  private ownName(): void {
    try {
      this.name.value = localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      this.name.value = ""; // Private window: they type it again next time.
    }
  }

  private reset(): void {
    if (this.name.readOnly) this.ownName();
    this.link = this.info = this.asked = null;
    this.busy = this.racing = false;
    this.now = 0;
    this.seconds = -1;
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
        yard: (yard) => ours() && this.ears.yard(yard),
        howl: (howl) => ours() && this.ears.howl(howl),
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
          this.render("You lost the race's signal. Type the code to get back in, or start a new one.");
          this.ears.gone();
        },
      });
      if (!ours()) return link?.leave();
      this.link = link;
      if (link) this.asked = null;
      if (link && this.arrived) void this.loaded.then(() => ours() && link.send("ready", true));
      this.arrived = false;
      if (this.name.value !== name) link?.send("name", this.name.value.trim() || called); // typed while we were connecting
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
    for (const p of info.players) if (p.id === this.link?.myId) p.getup = getup(); // strangers can't see what we've drawn, but we can
    this.info = info;
    this.mode = info.mode;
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

  /** We've got changed. */
  dress(): void {
    this.link?.send("getup", getup());
  }

  /** Puts a town we built in the room's queue. */
  async lineUp(town: TownFile): Promise<void> {
    this.link?.send("next", await shareTown(town));
  }

  private async sendLink(): Promise<void> {
    const url = invite(this.info!, this.key);
    const say = (text: string) => this.shares.forEach((share) => (share.textContent = text));
    const done = (text: string) => {
      say(text);
      setTimeout(() => say("Send the link"), 2000);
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
    const { info, me, mode, planning, tinkering } = this;
    this.lobby.dataset.mode = mode;
    this.lobby.toggleAttribute("data-plan", planning || tinkering);
    this.lobby.toggleAttribute("data-inside", tinkering);
    find("[data-spot]").toggleAttribute("inert", tinkering); // it's settled once there's a race
    const shown = info?.code ?? this.asked;
    find("[data-heading]").textContent = { mates: "Race code", cup: "Road Trip Cup", quick: "Quick Race" }[mode];
    for (const at of document.querySelectorAll("[data-code]")) at.textContent = shown ?? "----";
    const open = info !== null && mode !== "quick"; // a quick race is with strangers, so there's nobody to send it to
    for (const share of this.shares) share.hidden = !open;
    for (const qr of document.querySelectorAll<HTMLElement>("[data-qr]")) {
      qr.hidden = !open;
      if (!open || qr.dataset.for === info.code) continue;
      const square = qrcode(0, "M");
      square.addData(invite(info, this.key));
      square.make();
      qr.innerHTML = square.createSvgTag({ scalable: true, margin: 2 });
      qr.dataset.for = info.code;
    }
    this.renderRoute();
    this.renderRules();

    find("[data-chip]").style.background = liveryOf(me?.slot ?? 0).trim;
    this.name.readOnly = mode === "quick"; // everybody gets a made-up one there
    if (mode === "quick" && me) this.name.value = me.name;
    const others = info?.players.filter((p) => p !== me) ?? [];
    const row = (slot: number, called: string, how: string, kind = "") => {
      const li = document.createElement("li");
      const chip = document.createElement("i");
      chip.style.background = liveryOf(slot).trim;
      const name = document.createElement("span");
      name.textContent = called;
      const word = document.createElement("span");
      word.className = kind;
      word.textContent = how;
      li.append(chip, name, word);
      return li;
    };
    const people = others.filter((p) => !p.bot);
    const spare = info ? Math.min(info.rules.bots, 7 - people.length) : 0;
    for (const crew of document.querySelectorAll("[data-crew]")) crew.replaceChildren(
      ...people.map((p) => row(p.slot, p.name, !p.here ? "Dropped out" : p.ready ? "Ready" : "Not ready", p.ready ? "ready" : "")),
      ...(spare > 0 ? [row(7, BOTS.slice(0, spare).map((b) => b.name).join(", "), spare > 1 ? "Bots" : "Bot", "bot")] : []),
    );
    find("[data-other]").hidden = !planning;

    const going = info?.cup && info.cup.round > 0 && !info.cup.over;
    const go = this.busy
      ? "Hang on"
      : !info
        ? this.asked
          ? "Join the race"
          : mode === "quick"
            ? "Try again"
            : "To the dog park"
        : me?.ready
          ? `Waiting for ${this.waitingFor ?? "the lights"}`
          : info.cup && !going
            ? "Start the cup"
            : mode === "mates" && !people.length && spare > 0
              ? "Race the bots"
              : "I'm ready";
    for (const button of [this.go, find<HTMLButtonElement>("[data-ready-too]")]) {
      const back = tinkering && button === this.go;
      const says = back ? "Back to the dog park" : go;
      button.disabled = this.busy;
      button.setAttribute("aria-pressed", String(!back && (me?.ready ?? false)));
      if (button.ariaLabel === says) continue;
      button.ariaLabel = says;
      if (back || (planning && !this.busy)) button.innerHTML = ARROW;
      else button.textContent = says;
    }

    const wait = this.countdown;
    for (const button of document.querySelectorAll<HTMLElement>("[data-wait]")) button.hidden = wait === null || this.racing || !info?.canWait;
    const starts = wait === null ? "" : wait > 0 ? `Starts in ${wait} s, or when everyone's ready.` : "Starting now.";
    this.word.textContent =
      word ??
      (!info
        ? this.asked
          ? `Your mate wants to race you round ${this.course.name}.`
          : ""
        : this.racing
          ? "They're racing now. You're in the next one."
          : starts ||
            (people.length || (info.rules.bots && info.cup)
              ? `It starts when everyone's ready.${info.next.length && !info.cup ? ` Next up: ${upNext(info)}.` : ""}`
              : tinkering
                ? ""
                : "Send a mate the link. The clock starts once they're in the park."));
    find("[data-running]").textContent = info ? `First up: ${this.course.name}.${info.next.length ? ` Then ${upNext(info)}.` : ""}` : "";
    // The same thing in a few words, for when the panel is folded away.
    find("[data-brief]").textContent = !info
      ? this.busy
        ? word ?? "Hang on"
        : "Not in a race"
      : this.racing
        ? "They're racing"
        : wait !== null
          ? `Off in ${wait} s`
          : people.length || mode !== "mates"
            ? `${people.length + 1} here`
            : "Invite";
  }

  /** The cup's towns in order, with the ones we've been to ticked off. */
  private renderRoute(): void {
    const cup = this.info?.cup;
    find("[data-cup]").hidden = !cup;
    if (!cup) return;
    find("[data-round]").textContent = cup.over ? "All done" : cup.round ? `Race ${cup.round} of ${cup.towns.length}` : `${cup.towns.length} towns, one night`;
    find("[data-route]").replaceChildren(
      ...cup.towns.map(({ name, by, from }, i) => {
        const li = document.createElement("li");
        const here = i + 1 === Math.max(1, cup.round) && !cup.over;
        li.className = here ? "here" : cup.over || i + 1 < cup.round ? "been" : "";
        const town = document.createElement("b");
        town.textContent = name;
        const whose = document.createElement("span");
        whose.textContent = !by ? "" : from === this.link?.myId ? "Your town" : `${by}'s town`;
        li.append(town, whose);
        return li;
      }),
    );
  }

  /** The switches. Only the host's do anything. */
  private renderRules(): void {
    const { info, planning } = this;
    const rules = info?.rules ?? (planning ? this.rules : null);
    find("[data-rules]").hidden = !rules || info?.mode === "quick";
    if (!rules) return;
    find("[data-bags]").setAttribute("aria-pressed", String(rules.items));
    find("[data-knockout]").setAttribute("aria-pressed", String(rules.knockout));
    find("[data-bots]").textContent = String(rules.bots);
    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-rules] button")) button.disabled = planning ? this.busy : !this.hosting || this.racing;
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

const hop = (to: string): void => {
  try {
    sessionStorage.setItem(HOP, to);
  } catch {
    // Private window: they tap once more when they get there.
  }
};

/** Whether we're here for a public race, so there's no need to ask again. Only true once. */
function hopped(to: string): boolean {
  try {
    const sent = sessionStorage.getItem(HOP) === to;
    sessionStorage.removeItem(HOP);
    return sent;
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
