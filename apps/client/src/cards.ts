// Holiday cards. Tap something famous a few times on the way past and it goes in the book.

import { called } from "./me";
import type { View } from "./scene/portrait";
import type { Spotted, Spotter } from "./scene/spotting";
import { cards, stick, type Card } from "./shelf";

export const TAPS = 3;
const QUICK = 350; // milliseconds: any longer and it's a thumb steering
const STILL = 14; // pixels it can slide and still be a tap

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const put = (tag: string, name: string, ...inside: (Node | string)[]) => {
  const el = document.createElement(tag);
  if (name) el.className = name;
  el.append(...inside);
  return el;
};

/** Always the same number for the same card, so it never changes its picture. */
export const luckOf = (id: string) => [...id].reduce((n, letter) => (n * 31 + letter.charCodeAt(0)) >>> 0, 7);
const dayOf = (on: number) => new Date(on).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
/** Some towns were typed in without any capitals. */
export const proper = (town: string) => town.replace(/(^|[\s-])\p{Ll}/gu, (letter) => letter.toUpperCase());

const GREETINGS = ["Greetings from", "Wish you were here", "G'day from", "Hello from"];
const NOTES = [
  "Saw it from the kart. Didn't stop.",
  "Barked at it. It didn't bark back.",
  "Smelled it before I saw it.",
  "Nearly hit a wall looking at it.",
  "Better than the photos. Couldn't eat it.",
  "Stuck my head out the side the whole way past.",
  "Came sixth, but look at this.",
  "Would have weed on it. No time.",
];

/** A town's own big thing has the town in its id. The real ones don't. */
const madeUp = (id: string) => id === "goldenbone" || id.includes(" ");

/** The front of one. It's drawn to whatever width it's given. */
export function front({ id, name, town, picture }: Omit<Card, "on">): HTMLElement {
  const luck = luckOf(id);
  const image = new Image();
  image.src = picture;
  image.alt = "";
  const truth = madeUp(id) ? put("small", "truth", `${called} made it up`) : put("small", "truth real", "Real landmark");
  const card = put("div", "holiday", put("i", "sun"), put("i", "land"), image, put("span", "greeting", GREETINGS[luck % GREETINGS.length]!), put("b", "from", proper(town)), put("span", "what", name, truth));
  card.dataset.view = String((luck >> 3) % 5);
  return card;
}

/** And the back, with a stamp and a line from Otto. */
export function back({ id, name, on, moved }: Card): HTMLElement {
  const paw = '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="21" rx="7" ry="6"/><ellipse cx="6.5" cy="14" rx="3" ry="4"/><ellipse cx="12.5" cy="8" rx="3" ry="4.2"/><ellipse cx="19.5" cy="8" rx="3" ry="4.2"/><ellipse cx="25.5" cy="14" rx="3" ry="4"/></svg>';
  const [stamp, mark] = [put("i", "stamp"), put("span", "mark", dayOf(on))];
  stamp.innerHTML = paw;
  return put("div", "holiday behind", put("p", "note", NOTES[luckOf(id) % NOTES.length]!, put("b", "", called)), put("p", "to", name), ...(moved ? [put("p", "aside", "The real one's further out. We moved it closer.")] : []), stamp, mark);
}

/** What's been collected on this device, and the tapping that does it. */
export class Cards {
  readonly have = new Map<string, Card>();
  private readonly taps = new Map<string, number>();
  private readonly pictures = new Map<string, string>();
  private readonly ring = find("[data-ring]");
  private readonly prize = find("[data-prize]");
  private spotter: Spotter | null = null;
  private marked: Spotted | null = null;
  private town = "";
  private away = 0;
  private driving = false;
  private readonly wanted = (view: View) => view.name !== "" && !this.have.has(view.id);

  constructor(
    private readonly draw: (view: View) => string,
    private readonly heard: { tap(times: number): void; won(): void },
  ) {
    void cards().then(
      (all) => {
        for (const card of all) this.have.set(card.id, card);
        this.count();
      },
      () => undefined, // Private window: they last until the page is shut.
    );
    const down = new Map<number, { x: number; y: number; at: number }>();
    addEventListener("pointerdown", (e) => {
      if (!this.driving || (e.target as Element).closest("button, a, input, dialog")) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp });
    }, { capture: true });
    // On the way up, so a thumb that has come down to steer isn't one.
    addEventListener("pointerup", (e) => {
      const from = down.get(e.pointerId);
      down.delete(e.pointerId);
      if (!from || !this.driving || e.timeStamp - from.at > QUICK || Math.hypot(e.clientX - from.x, e.clientY - from.y) > STILL) return;
      const view = this.spotter?.at(from.x, from.y, innerWidth, innerHeight, this.wanted);
      if (view) this.tap(view);
    }, { capture: true });
    addEventListener("pointercancel", (e) => down.delete(e.pointerId), { capture: true });
    addEventListener("keydown", (e) => {
      if (e.code === "KeyC" && !e.repeat && !(e.target instanceof HTMLInputElement) && this.driving && this.marked) this.tap(this.marked.view);
    });
  }

  /** Somewhere new to look. The pictures get drawn one at a time beforehand, so the race never has to wait for one. */
  arrive(spotter: Spotter, town: string, busy: () => boolean): void {
    this.spotter = spotter;
    this.town = town;
    const left = spotter.views.filter(this.wanted);
    const next = () => {
      if (!busy()) {
        const view = left.shift();
        if (!view) return;
        if (!this.have.has(view.id)) this.pictureOf(view);
      }
      setTimeout(next, 400);
    };
    setTimeout(next, 1200);
  }

  /** Once a frame. */
  update(driving: boolean): void {
    this.driving = driving;
    this.marked = (driving && this.spotter?.look(performance.now(), this.wanted)) || null;
    this.ring.hidden = !this.marked;
    if (!this.marked) return;
    const { view, x, y } = this.marked;
    this.ring.style.transform = `translate(${(x * innerWidth).toFixed(1)}px, ${(y * innerHeight).toFixed(1)}px)`;
    const times = String(this.taps.get(view.id) ?? 0);
    if (this.ring.dataset.taps !== times) this.ring.dataset.taps = times;
  }

  private tap(view: View): void {
    const times = (this.taps.get(view.id) ?? 0) + 1;
    this.taps.set(view.id, times);
    this.heard.tap(times);
    this.ring.classList.remove("hit");
    void this.ring.offsetWidth; // restart the animation
    this.ring.classList.add("hit");
    if (times >= TAPS) this.win(view);
  }

  private win(view: View): void {
    const card: Card = { id: view.id, name: view.name, town: this.town, picture: this.pictureOf(view), on: Date.now(), ...(view.moved && { moved: true }) };
    this.have.set(card.id, card);
    void stick(card).catch(() => undefined);
    this.count();
    this.heard.won();
    this.prize.replaceChildren(put("b", "", "New card!"), front(card));
    this.prize.hidden = false;
    this.prize.classList.remove("show");
    void this.prize.offsetWidth;
    this.prize.classList.add("show");
    clearTimeout(this.away);
    this.away = window.setTimeout(() => (this.prize.hidden = true), 3200);
  }

  private pictureOf(view: View): string {
    const done = this.pictures.get(view.id) ?? this.draw(view);
    this.pictures.set(view.id, done);
    return done;
  }

  private count(): void {
    const { size } = this.have;
    const cube = find("[data-cards]");
    cube.querySelector("b")!.textContent = size ? String(size) : "";
    cube.dataset.hint = size ? `${size} ${size === 1 ? "card" : "cards"} so far` : "Tap landmarks to fill it";
  }
}
