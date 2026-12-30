// The home screen's ring of coins. Swipe it, scroll it, use the arrow keys or tap one to bring it round.

const STIFF = 150; // how hard it pulls to the next coin, and how soon it settles
const DAMP = 19;
const DRAG = 8; // pixels before it's a swipe and not a tap
const FLING = 0.16; // seconds of a swipe's speed that carry on after it

export interface Spot {
  x: number; // -1 to 1 across the ring
  back: number; // 0 at the front, 1 at the far side
  size: number;
  turn: number; // degrees
}

/** Where a coin `off` places round from the front goes, out of `count`. They're spread out near the front, so the big ones don't bump. */
export function spot(off: number, count: number): Spot {
  const round = (off / count) * Math.PI * 2;
  const at = round + 0.3 * Math.sin(round);
  const back = (1 - Math.cos(at)) / 2;
  return { x: Math.sin(at), back, size: 0.36 + 0.64 * (1 - back) ** 2.2, turn: Math.sin(at) * 52 };
}

/** The shortest way round from one place to another. */
export const apart = (to: number, from: number, count: number) => {
  const gap = (((to - from) % count) + count) % count;
  return gap > count / 2 ? gap - count : gap;
};

export class Wheel {
  private coins: HTMLElement[] = [];
  private at = 0; // which one's at the front, and anywhere in between while it turns
  private to = 0;
  private speed = 0;
  private frame = 0;
  private last = 0;
  private wide = 0;
  private deep = 0;
  front: HTMLElement | null = null;
  private held: { id: number; x: number; from: number; moved: boolean; seen: [x: number, t: number][] } | null = null;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    private readonly root: HTMLElement,
    private readonly turned: (coin: HTMLElement) => void,
  ) {
    for (const [n, coin] of root.querySelectorAll<HTMLElement>(".coin").entries()) {
      const glass = document.createElement("span");
      const face = document.createElement("span");
      face.className = "face";
      face.append(...coin.children);
      const behind = face.cloneNode(true) as HTMLElement; // it spins, so there's a picture on both sides
      behind.classList.add("behind");
      const edge = document.createElement("u"); // the rest of it's flat, so there'd be nothing to see side on
      glass.append(document.createElement("i"), document.createElement("i"), edge, behind, face);
      glass.style.setProperty("--late", `${(-n * 1.3).toFixed(1)}s`);
      coin.append(glass, document.createElement("b"));
      coin.draggable = false;
      coin.addEventListener("focus", () => !this.held && this.bring(coin));
    }
    this.listen();
    new ResizeObserver(() => this.measure()).observe(root);
  }

  /** Works out which coins there are again, after some have been hidden. */
  lay(): void {
    this.coins = [...this.root.querySelectorAll<HTMLElement>(".coin:not([hidden])")];
    this.at = this.to = Math.max(0, this.coins.indexOf(this.front!));
    this.measure();
  }

  /** Comes round to the front from the far side, for when the menu turns up. */
  enter(): void {
    if (this.calm.matches) return;
    this.at = this.to - this.coins.length / 2;
    this.speed = 0;
    this.go();
  }

  step(by: number): void {
    this.aim(Math.round(this.to) + by);
  }

  bring(coin: HTMLElement): void {
    this.aim(this.to + apart(this.coins.indexOf(coin), this.to, this.coins.length));
  }

  get top(): number {
    return this.root.getBoundingClientRect().top;
  }

  press(): void {
    this.front?.click();
  }

  private aim(to: number): void {
    this.to = to;
    if (this.calm.matches) this.at = to;
    this.go();
  }

  private listen(): void {
    const { root } = this;
    let blocked = false; // the click at the end of a swipe, or one that only brought a coin round
    root.addEventListener("pointerdown", (e) => {
      if (this.held || e.button) return;
      blocked = false;
      this.held = { id: e.pointerId, x: e.clientX, from: this.at, moved: false, seen: [[e.clientX, e.timeStamp]] };
    });
    root.addEventListener("pointermove", (e) => {
      const { held } = this;
      if (held?.id !== e.pointerId) return;
      if (!held.moved) {
        if (Math.abs(e.clientX - held.x) < DRAG) return;
        held.moved = true;
        held.x = e.clientX;
        root.setPointerCapture(e.pointerId);
        root.classList.add("held");
      }
      held.seen = [...held.seen.filter(([, t]) => e.timeStamp - t < 90), [e.clientX, e.timeStamp]];
      this.at = this.to = held.from - (e.clientX - held.x) / this.apiece();
      this.speed = 0;
      this.go();
    });
    const release = (e: PointerEvent) => {
      const { held } = this;
      if (held?.id !== e.pointerId) return;
      this.held = null;
      root.classList.remove("held");
      if (!held.moved) return;
      blocked = true;
      const [x, t] = held.seen[0]!;
      const speed = -(e.clientX - x) / Math.max(16, e.timeStamp - t) / this.apiece() * 1000;
      this.speed = Math.max(-14, Math.min(14, speed));
      this.aim(Math.round(this.at + this.speed * FLING));
    };
    addEventListener("pointerup", release);
    addEventListener("pointercancel", release);
    // Only the one at the front does anything. The rest come round to the front first.
    root.addEventListener("click", (e) => {
      const coin = (e.target as Element).closest<HTMLElement>(".coin");
      const byHand = e.detail > 0; // not Enter, or a script
      if (!byHand || !coin || (!blocked && coin === this.front)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!blocked) this.bring(coin);
      blocked = false;
    }, { capture: true });
    let scrolled = 0;
    let since = 0;
    root.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (e.timeStamp - since < 110) return; // one at a time, however hard they scroll
      scrolled += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(scrolled) < 30) return;
      this.step(Math.sign(scrolled));
      scrolled = 0;
      since = e.timeStamp;
    }, { passive: false });
  }

  /** How far to swipe for the next one: as far as it is from the front to the one beside it. */
  private apiece(): number {
    return Math.max(40, spot(1, this.coins.length).x * this.wide);
  }

  private measure(): void {
    const { clientWidth: w, clientHeight: h } = this.root;
    if (!w || !h) return;
    const coin = Math.min(h * 0.74, w * 0.32, 200);
    this.wide = Math.min(w / 2 - coin * 0.31 - 10, coin * 2.7);
    this.deep = Math.min(h - coin * 0.6, this.wide * (w > h * 1.4 ? 0.52 : 0.95));
    const floor = Math.min(h - coin * 0.06, h / 2 + Math.max(coin, this.deep + coin * 0.36) / 2);
    const { style } = this.root;
    style.setProperty("--coin", `${coin.toFixed(1)}px`);
    style.setProperty("--wide", `${this.wide.toFixed(1)}px`);
    style.setProperty("--deep", `${this.deep.toFixed(1)}px`);
    style.setProperty("--floor", `${floor.toFixed(1)}px`);
    this.draw();
  }

  private go(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    let left = Math.min(0.1, Math.max(0, now - this.last) / 1000);
    this.last = now;
    // Little steps, so it doesn't fly off on a slow phone.
    for (; !this.held && left > 0; left -= 1 / 120) {
      const dt = Math.min(left, 1 / 120);
      this.speed += ((this.to - this.at) * STIFF - this.speed * DAMP) * dt;
      this.at += this.speed * dt;
    }
    const still = Math.abs(this.to - this.at) < 0.002 && Math.abs(this.speed) < 0.02;
    if (still) this.at = this.to;
    this.draw();
    if (!still && !this.held) this.frame = requestAnimationFrame(this.tick);
  };

  private draw(): void {
    const count = this.coins.length;
    if (!count) return;
    this.coins.forEach((coin, i) => {
      const { x, back, size, turn } = spot(apart(i, this.at, count), count);
      coin.style.transform = `translate(${(x * this.wide).toFixed(1)}px, ${(-back * this.deep).toFixed(1)}px) scale(${size.toFixed(3)})`;
      coin.style.zIndex = String(100 - Math.round(back * 99));
      coin.style.setProperty("--back", back.toFixed(2));
      coin.style.setProperty("--turn", `${turn.toFixed(1)}deg`);
    });
    const front = this.coins[((Math.round(this.at) % count) + count) % count]!;
    if (front === this.front) return;
    this.front = front;
    this.turned(front);
  }
}
