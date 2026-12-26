import type { KartState, RaceState } from "@beagle/protocol";
import { TICK_HZ } from "./race/source";

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

export const showTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const rest = (seconds - minutes * 60).toFixed(2);
  return minutes ? `${minutes}:${rest.padStart(5, "0")}` : rest;
};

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
  private dot: SVGElement | null = null;

  drawMap(svg: string): void {
    find("[data-map]").innerHTML = svg;
    this.dot = find<SVGElement>("[data-map] .me");
  }

  update(race: RaceState, kart: KartState, toGo: number): void {
    const end = kart.finishTick >= 0 ? kart.finishTick : race.tick;
    this.set(this.time, showTime(Math.max(0, end - race.greenTick) / TICK_HZ));
    this.set(this.left, kart.finishTick >= 0 ? "Finished" : `${Math.max(0, Math.ceil(toGo))} m to go`);

    const wait = (race.greenTick - race.tick) / TICK_HZ;
    [...this.lights.children].forEach((lamp, i) => lamp.classList.toggle("lit", wait <= 3 - i));
    this.lights.classList.toggle("green", wait <= 0);
    this.root.classList.toggle("held", wait > 0);

    this.charge.style.transform = `scaleX(${kart.driftCharge})`;
    this.bone.classList.toggle("ready", kart.driftCharge >= 0.5);
    this.bone.classList.toggle("full", kart.driftCharge >= 1);
    this.dot?.setAttribute("cx", kart.x.toFixed(1));
    this.dot?.setAttribute("cy", (-kart.y).toFixed(1));
    this.boost.style.transform = `scaleX(${Math.min(1, kart.boostLeft / FULL_BOOST)})`;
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

  finish(seconds: number, best: number | null): void {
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

  private set(el: HTMLElement, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }
}
