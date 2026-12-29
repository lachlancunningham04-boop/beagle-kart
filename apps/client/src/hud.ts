import { STEP_HZ } from "@beagle/kart";
import type { Item, KartState, RaceState } from "@beagle/protocol";
import type { Driver } from "./scene/field";
import { ITEMS } from "./items";
import { liveryOf } from "./scene/livery";

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

export const showTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const rest = (seconds - minutes * 60).toFixed(2);
  return minutes ? `${minutes}:${rest.padStart(5, "0")}` : rest;
};

export const ordinal = (place: number) => `${place}${["st", "nd", "rd"][place - 1] ?? "th"}`; // 1 to 8

export interface Result {
  name: string;
  slot: number;
  seconds: number | null; // null if they never got there
  me: boolean;
  out: boolean; // knocked out on the way
  cup: { won: number; total: number } | null; // points, on a road trip
}

const FULL_BOOST = 3; // seconds, the longest boost in the plan

/** Everything drawn over the race. Reads the race state, never changes it. */
export class Hud {
  readonly root = find("#hud");
  readonly pad = find("#pad");
  readonly title = find("#title");
  readonly result = find("#result");
  readonly perf = find("[data-perf]");
  private readonly time = find("[data-time]");
  private readonly left = find("[data-left]");
  private readonly lights = find("[data-lights]");
  private readonly shoutLine = find("[data-shout]");
  private readonly bone = find<SVGElement>(".bone");
  private readonly charge = find<SVGElement>("[data-charge]");
  private readonly boost = find("[data-boost]");
  private readonly place = find("[data-place]");
  private readonly notice = find("[data-notice]");
  private readonly table = find("[data-table]");
  private readonly bag = find("[data-bag]");
  private readonly use = find("[data-item]");
  private readonly tow = find("[data-tow]");
  private readonly cutLine = find("[data-cut]");
  private holding: Item | null = null;
  private readonly dots = new Map<string, SVGElement>();

  drawMap(svg: string): void {
    find("[data-map]").innerHTML = svg;
  }

  /** A dot on the map for everyone, ours on top. */
  cast(drivers: Driver[], myId: string): void {
    for (const dot of this.dots.values()) dot.remove();
    this.dots.clear();
    const map = find<SVGSVGElement>("[data-map] svg");
    for (const { id, slot } of [...drivers].sort((a, b) => Number(a.id === myId) - Number(b.id === myId))) {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("class", id === myId ? "me" : "rival");
      dot.setAttribute("r", String(map.viewBox.baseVal.width * (id === myId ? 0.055 : 0.045)));
      if (drivers.length > 1) dot.style.fill = liveryOf(slot).trim;
      map.append(dot);
      this.dots.set(id, dot);
    }
  }

  /** `place` is 0 when racing alone, and `left` is the metres to go. */
  update(race: RaceState, kart: KartState, laps: number, place: number, left: number): void {
    const end = kart.finishTick >= 0 ? kart.finishTick : race.tick;
    this.set(this.time, showTime(Math.max(0, end - race.greenTick) / STEP_HZ));
    this.set(this.left, kart.finishTick >= 0 ? "Finished" : laps > 1 ? `Lap ${Math.max(1, kart.lap)}/${laps}` : `${Math.ceil(Math.max(0, left) / 10) * 10} m to go`);

    const wait = (race.greenTick - race.tick) / STEP_HZ;
    [...this.lights.children].forEach((lamp, i) => lamp.classList.toggle("lit", wait <= 3 - i));
    this.lights.classList.toggle("green", wait <= 0);
    this.root.classList.toggle("held", wait > 0);

    this.charge.style.transform = `scaleX(${kart.driftCharge})`;
    this.bone.classList.toggle("ready", kart.driftCharge >= 0.5);
    this.bone.classList.toggle("full", kart.driftCharge >= 1);
    for (const { id, x, y } of race.karts) {
      this.dots.get(id)?.setAttribute("cx", x.toFixed(1));
      this.dots.get(id)?.setAttribute("cy", (-y).toFixed(1));
    }
    this.place.hidden = place === 0 || wait > 0;
    this.set(this.place, place ? ordinal(place) : "");
    this.boost.style.transform = `scaleX(${Math.min(1, kart.boostLeft / FULL_BOOST)})`;
  }

  /** What's in our mouth, how close the slingshot is, and the next cut. `room` is the metres to it, and `safe` whether we'd get through. */
  party(kart: KartState, cut: { room: number; keep: number; safe: boolean } | null): void {
    if (kart.item !== this.holding) {
      this.holding = kart.item;
      this.bag.hidden = this.use.hidden = !kart.item;
      if (kart.item) {
        const { name, art } = ITEMS[kart.item];
        this.bag.querySelector("svg")!.innerHTML = art;
        this.set(this.bag.querySelector("span")!, name);
        this.use.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${art}</svg>`;
        this.use.setAttribute("aria-label", `Use your ${name.toLowerCase()}`);
        for (const el of [this.bag, this.use]) {
          el.classList.remove("new");
          void el.offsetWidth; // restart the animation
          el.classList.add("new");
        }
      }
    }
    this.tow.style.transform = `scaleX(${kart.tail})`;
    this.tow.parentElement!.classList.toggle("on", kart.tail > 0.05);
    this.cutLine.hidden = !cut;
    if (!cut) return;
    this.set(this.cutLine, `${cut.safe ? `Top ${cut.keep} stay in` : `Get into the top ${cut.keep}`}: ${Math.ceil(Math.max(0, cut.room) / 10) * 10} m`);
    this.cutLine.classList.toggle("close", !cut.safe);
  }

  shout(text: string): void {
    this.shoutLine.textContent = text;
    this.shoutLine.classList.remove("show");
    void this.shoutLine.offsetWidth; // restart the animation
    this.shoutLine.classList.add("show");
  }

  hush(): void {
    this.shoutLine.textContent = "";
    this.shoutLine.classList.remove("show");
  }

  /** A line that stays up until it is cleared, for a lost signal. */
  tell(text: string): void {
    this.set(this.notice, text);
    this.notice.hidden = !text;
  }

  /** The order across the line. Called again as the others come in. */
  standings(verdict: string, results: Result[], go: string, waiting: boolean): void {
    this.set(find("[data-verdict]"), verdict);
    this.solo(false);
    find("[data-again-here]").hidden = true;
    const rows = results.map(({ name, slot, seconds, me, out, cup }, i) => {
      const row = document.createElement("li");
      row.classList.toggle("mine", me);
      const dot = document.createElement("i");
      dot.style.background = liveryOf(slot).trim;
      const cells = [ordinal(i + 1), name, cup ? `${cup.total} pts` : out ? "Out" : seconds === null ? "--.--" : showTime(seconds)].map((text) => {
        const cell = document.createElement("span");
        cell.textContent = text;
        return cell;
      });
      row.append(cells[0]!, dot, ...cells.slice(1));
      if (cup?.won) {
        const won = document.createElement("em");
        won.className = "won";
        won.textContent = `+${cup.won}`;
        cells[1]!.append(won);
      }
      return row;
    });
    const html = rows.map((row) => row.outerHTML).join("");
    if (this.table.innerHTML !== html) this.table.replaceChildren(...rows);
    const button = find("[data-rematch]");
    this.set(button, go);
    button.setAttribute("aria-pressed", String(waiting));
    this.result.hidden = false;
  }

  private solo(alone: boolean): void {
    this.table.hidden = alone;
    find("[data-final]").hidden = find("[data-best]").hidden = !alone;
  }

  finish(seconds: number, best: number | null): void {
    this.solo(true);
    this.queue("");
    find("[data-again-here]").hidden = true;
    this.set(find("[data-rematch]"), "Go again");
    find("[data-rematch]").removeAttribute("aria-pressed");
    const beaten = best === null || seconds < best;
    find("[data-verdict]").textContent = best === null ? "First time round" : beaten ? "New best" : "Across the line";
    find("[data-final]").textContent = showTime(seconds);
    find("[data-best]").textContent =
      best === null
        ? "That's the time to beat."
        : beaten
          ? `${(best - seconds).toFixed(2)} s faster than before`
          : `Your best is ${showTime(best)}`;
    this.result.hidden = false;
  }

  trophy(picture: string | null): void {
    const cup = find<HTMLImageElement>("[data-trophy]");
    cup.hidden = !picture;
    if (picture && cup.src !== picture) cup.src = picture;
  }

  /** The big button goes to the next town, now it's built. */
  onward(town: string): void {
    this.set(find("[data-rematch]"), `Next town: ${town}`);
    this.set(find("[data-again-here]"), "Go again here");
    find("[data-again-here]").hidden = false;
  }

  /** What everyone has lined up, under the results. */
  queue(text: string): void {
    this.set(find("[data-queue]"), text);
  }

  private set(el: HTMLElement, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }
}
