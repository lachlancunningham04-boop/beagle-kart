import { Cubes } from "./cubes";
import { stage } from "./stage";
import { Wheel } from "./wheel";

const pick = (root: HTMLElement, selector: string) => root.querySelector<HTMLElement>(selector)!;

/** The title and lobby screens, laid out like a handheld's home menu: one thing is always selected. */
export class Menu {
  private readonly choices: HTMLElement[];
  private chosen: HTMLElement | null = null;
  readonly wheel: Wheel;
  /** Room for the whole menu down the left, with what's at the front written under the ring. style.css has the same size. */
  private readonly roomy = matchMedia("(orientation: landscape) and (min-width: 1000px) and (min-height: 480px)");

  constructor(
    private readonly root: HTMLElement,
    private readonly moved: () => void,
  ) {
    this.choices = [...root.querySelectorAll<HTMLElement>("[data-pick]")];
    const backdrop = pick(root, "[data-stage]") as HTMLCanvasElement;
    const cubes = new Cubes(pick(root, "[data-cubes]") as HTMLCanvasElement, backdrop, this.choices.filter((el) => el.matches(".cube")));
    stage(backdrop, () => cubes.behind());
    this.wheel = new Wheel(pick(root, "[data-wheel]"), cubes, (cube) => {
      this.choose(cube, !cube.offsetParent);
      this.name();
    });
    this.wheel.lay();
    this.roomy.addEventListener("change", () => this.shut());
    pick(root, "[data-act]").addEventListener("click", () => this.wheel.press());
    for (const el of this.choices) {
      if (el.matches(".cube")) continue; // the ring says when one of those is chosen
      el.addEventListener("focus", () => this.choose(el));
      el.addEventListener("pointermove", (e) => e.pointerType === "mouse" && this.choose(el)); // not pointerenter, or one that turns up under a resting mouse gets chosen
    }
    this.show("[data-home]");

    for (const el of root.querySelectorAll<HTMLElement>("[data-open]")) el.addEventListener("click", () => this.open(el));
    pick(root, "[data-back]").addEventListener("click", () => this.shut());
    pick(root, "[data-play]").addEventListener("click", () => this.swap("race"));
    pick(root, "[data-out]").addEventListener("click", () => this.swap(""));
    addEventListener("keydown", (e) => {
      if (this.root.hidden || e.target instanceof HTMLInputElement) return;
      const inside = this.roomy.matches && !!this.chosen?.closest("[data-info]");
      if (e.code === "Escape" && (this.opened || inside)) return this.shut();
      if (e.code === "Escape" && this.wheel.ring && this.wheel.front?.offsetParent) return this.swap("");
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code];
      if (!step || document.body.classList.contains("yard")) return; // those keys are driving
      e.preventDefault();
      if (this.chosen?.matches(".cube") || (inside && /Left|Right/.test(e.code))) {
        (document.activeElement as HTMLElement | null)?.blur(); // or Enter would press the one that was at the front before
        return this.wheel.step(step);
      }
      const open = this.choices.filter((el) => el.offsetParent !== null && (!inside || el.closest("[data-info]")));
      const next = Math.min(open.length - 1, Math.max(0, open.indexOf(this.chosen!) + step));
      open[next]?.focus({ preventScroll: true });
    });
    this.tick();
    setInterval(() => this.tick(), 1000);
  }

  /** Swap between the title's deck and the lobby's. */
  show(deck: "[data-home]" | "[data-lobby]"): void {
    for (const each of this.root.querySelectorAll<HTMLElement>(".deck")) each.hidden = !each.matches(deck);
    this.fold(false);
    if (deck === "[data-lobby]") return this.choose(pick(this.root, "[data-lobby] [data-first]"), true);
    this.shut();
    this.wheel.enter();
  }

  /** What Enter does when nothing has the focus. */
  press(): void {
    if (this.chosen?.offsetParent) this.chosen.click();
  }

  /** What's written under the ring. Some of it changes, like whether the sound's on. */
  name(): void {
    const cube = this.wheel.front;
    if (!cube) return;
    const [name, hint] = pick(this.root, "[data-label]").children;
    name!.textContent = cube.getAttribute("aria-label");
    hint!.textContent = cube.matches("[data-mute]") ? (cube.getAttribute("aria-pressed") === "true" ? "On" : "Off") : cube.dataset.hint!;
    pick(this.root, "[data-more-of]").textContent = cube.dataset.more ?? "";
    const act = pick(this.root, "[data-act]");
    act.textContent = cube.dataset.go ?? "";
    act.hidden = !cube.dataset.go;
    pick(this.root, "[data-info]").style.setProperty("--tint", cube.style.getPropertyValue("--tint"));
    if (!this.roomy.matches) return;
    for (const card of this.root.querySelectorAll<HTMLElement>("[data-info] > .card")) card.hidden = !card.matches(`[data-${cube.dataset.open ?? cube.dataset.beside}]`);
  }

  /** Brings out another ring of cubes: the races, or the main one again. */
  private swap(ring: string): void {
    (document.activeElement as HTMLElement | null)?.blur();
    pick(this.root, "[data-out]").hidden = !ring;
    this.wheel.lay(ring);
    this.wheel.enter();
  }

  private get opened(): boolean {
    return pick(this.root, "[data-home]").classList.contains("opened");
  }

  /** Shows what's behind a cube where the ring was. */
  private open(cube: HTMLElement): void {
    if (this.roomy.matches) {
      const first = pick(this.root, `[data-${cube.dataset.open}]`).querySelector<HTMLElement>("[data-pick]");
      return first?.focus({ preventScroll: true });
    }
    pick(this.root, "[data-home]").classList.add("opened");
    pick(this.root, `[data-${cube.dataset.open}]`).hidden = false;
    const back = pick(this.root, "[data-back]");
    back.hidden = false;
    back.focus({ preventScroll: true });
    this.choose(back, true);
  }

  private shut(): void {
    const home = pick(this.root, "[data-home]");
    home.classList.remove("opened");
    for (const each of home.querySelectorAll<HTMLElement>(".card, [data-back]")) each.hidden = true;
    if (document.activeElement?.closest("[data-info]")) (document.activeElement as HTMLElement).blur();
    if (this.wheel.front) this.choose(this.wheel.front, true);
    this.name();
  }

  /** Puts the lobby away for a strip along the top, so there's room to drive. */
  fold(away: boolean): void {
    pick(this.root, "[data-strip]").hidden = !away;
    this.root.classList.toggle("folded", away);
  }

  /** How much of the window the menu covers, so the view can centre Otto in the rest. */
  cover(): { left: number; bottom: number } {
    if (this.root.classList.contains("folded")) return { left: 0, bottom: 0 };
    const deck = pick(this.root, ".deck:not([hidden])").getBoundingClientRect();
    return deck.width < innerWidth ? { left: deck.right, bottom: 0 } : { left: 0, bottom: innerHeight - deck.top };
  }

  private choose(el: HTMLElement, quiet = false): void {
    if (!quiet && this.chosen !== el) this.moved();
    this.chosen = el;
    for (const each of this.choices) each.classList.toggle("on", each === el);
  }

  private tick(): void {
    if (this.root.hidden) return;
    const now = new Date();
    pick(this.root, "[data-date]").textContent = now.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
    pick(this.root, "[data-now]").textContent = now.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit", hour12: false });
  }
}
