const pick = (root: HTMLElement, selector: string) => root.querySelector<HTMLElement>(selector)!;

/** The title screen, laid out like a handheld's home menu: one thing is always selected. */
export class Menu {
  private readonly choices: HTMLElement[];
  private chosen = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly moved: () => void,
  ) {
    this.choices = [...root.querySelectorAll<HTMLElement>("[data-pick]")];
    this.choices.forEach((el, i) => {
      el.addEventListener("focus", () => this.choose(i));
      el.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && this.choose(i));
    });
    this.choose(this.choices.findIndex((el) => el.matches("[data-drive]")));

    const keys = pick(root, "[data-keys]");
    const course = pick(root, "[data-course]");
    const controls = pick(root, "[data-controls]");
    controls.addEventListener("click", () => {
      keys.hidden = !keys.hidden;
      course.hidden = !keys.hidden;
      controls.setAttribute("aria-pressed", String(!keys.hidden));
    });
    addEventListener("keydown", (e) => {
      if (this.root.hidden) return;
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code];
      if (!step) return;
      e.preventDefault();
      const next = Math.min(this.choices.length - 1, Math.max(0, this.chosen + step));
      this.choices[next]!.focus({ preventScroll: true });
    });
    this.tick();
    setInterval(() => this.tick(), 1000);
  }

  /** How much of the window the menu covers, so the view can centre Otto in the rest. */
  cover(): { left: number; bottom: number } {
    const deck = pick(this.root, ".deck").getBoundingClientRect();
    return deck.width < innerWidth ? { left: deck.right, bottom: 0 } : { left: 0, bottom: innerHeight - deck.top };
  }

  private choose(i: number): void {
    if (this.chosen !== i && this.choices[this.chosen]?.classList.contains("on")) this.moved();
    this.chosen = i;
    this.choices.forEach((el, k) => el.classList.toggle("on", k === i));
  }

  private tick(): void {
    if (this.root.hidden) return;
    const now = new Date();
    pick(this.root, "[data-date]").textContent = now.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
    pick(this.root, "[data-now]").textContent = now.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit", hour12: false });
  }
}
