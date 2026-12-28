const pick = (root: HTMLElement, selector: string) => root.querySelector<HTMLElement>(selector)!;

/** The title and lobby screens, laid out like a handheld's home menu: one thing is always selected. */
export class Menu {
  private readonly choices: HTMLElement[];
  private chosen: HTMLElement | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly moved: () => void,
  ) {
    this.choices = [...root.querySelectorAll<HTMLElement>("[data-pick]")];
    for (const el of this.choices) {
      el.addEventListener("focus", () => this.choose(el));
      el.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && this.choose(el));
    }
    this.show("[data-home]");

    const keys = pick(root, "[data-keys]");
    const course = pick(root, "[data-course]");
    const controls = pick(root, "[data-controls]");
    controls.addEventListener("click", () => {
      keys.hidden = !keys.hidden;
      course.hidden = !keys.hidden;
      controls.setAttribute("aria-pressed", String(!keys.hidden));
    });
    addEventListener("keydown", (e) => {
      if (this.root.hidden || e.target instanceof HTMLInputElement) return;
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code];
      if (!step || document.body.classList.contains("yard")) return; // those keys are driving
      e.preventDefault();
      const open = this.choices.filter((el) => el.offsetParent !== null);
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
    this.choose(pick(this.root, `${deck} [data-first]`), true);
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
