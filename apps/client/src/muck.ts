// What ends up on the lens: mud off the back wheels in front, sand, and leaves. It lands, slides
// down a bit and it's gone. All of it's drawn once, small, and the browser does the moving.

export type Muck = "mud" | "sand" | "leaves";

const SIZE = 48; // pixels across, blown up to match the picture
const MOST = 9; // on the screen at once, or you can't see where you're going
const SHAPES = 3; // of each

const PAINTS: Record<Muck, string[]> = {
  mud: ["#5d4028", "#7a5636", "#8f6a45"],
  sand: ["#d9b779", "#ecd09a", "#f6e2b6"],
  leaves: ["#4f9a3a", "#c9902f", "#79b84a"],
};

function splat(g: CanvasRenderingContext2D, [dark, base, light]: string[], sand: boolean): void {
  const blob = (x: number, y: number, r: number, paint: string) => {
    g.fillStyle = paint;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const mid = SIZE / 2;
  if (sand) {
    // A handful of it, thick in the middle.
    for (let i = 0; i < 230; i++) {
      const [way, out] = [Math.random() * 7, Math.random() ** 1.5 * (mid - 2)];
      g.fillStyle = [dark!, base!, light!][i % 3]!;
      const r = Math.random() < 0.2 ? 3 : 2;
      g.fillRect(mid + Math.cos(way) * out, mid + Math.sin(way) * out * 0.8, r, r);
    }
    return;
  }
  // A lump in the middle with arms flung out of it, and drops that got away.
  const arms = Array.from({ length: 13 }, (_, i) => {
    const way = (i / 13) * Math.PI * 2 + Math.random() * 0.3;
    return { way, out: 10 + Math.random() ** 1.6 * 12, r: 1 + Math.random() * 1.5, loose: Math.random() < 0.4 };
  });
  for (const [grow, paint, by] of [[1.4, dark!, 1], [0, base!, 0]] as const) {
    blob(mid, mid + by, 8 + grow, paint);
    for (const { way, out, r, loose } of arms) {
      const at = (far: number) => [mid + Math.cos(way) * far, mid + Math.sin(way) * far * 0.9 + by] as const;
      for (let far = 5; far < out; far++) blob(...at(far), Math.max(0.6, 3.4 * (1 - far / out)) + grow, paint);
      if (loose) blob(...at(out + 1.5), r + grow * 0.7, paint);
    }
  }
  blob(mid - 4, mid - 5, 2.6, light!);
  blob(mid + 1, mid - 7, 1.3, light!);
}

function leaf(g: CanvasRenderingContext2D, paint: string): void {
  g.translate(SIZE / 2, SIZE / 2);
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(-19, 0);
  g.quadraticCurveTo(-4, -15, 18, 0);
  g.quadraticCurveTo(-4, 15, -19, 0);
  g.fill();
  g.strokeStyle = "rgba(40,50,20,.45)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-22, 0);
  g.lineTo(14, 0);
  for (const x of [-9, -1, 7]) {
    g.moveTo(x - 4, 0);
    g.lineTo(x + 1, -6);
    g.moveTo(x - 4, 0);
    g.lineTo(x + 1, 6);
  }
  g.stroke();
}

export class Lens {
  readonly root = document.createElement("div");
  private readonly pictures = new Map<string, string>();
  private owed = 0;

  constructor() {
    this.root.id = "muck";
    this.root.setAttribute("aria-hidden", "true");
  }

  private picture(what: Muck, which: number): string {
    const key = `${what}${which}`;
    let url = this.pictures.get(key);
    if (!url) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      const g = canvas.getContext("2d")!;
      if (what === "leaves") leaf(g, PAINTS.leaves[which]!);
      else splat(g, PAINTS[what], what === "sand");
      url = `url(${canvas.toDataURL()})`;
      this.pictures.set(key, url);
    }
    return url;
  }

  /** `much` lumps of it at once. */
  hit(what: Muck, much: number): void {
    for (let i = 0; i < much && this.root.childElementCount < MOST; i++) {
      const bit = document.createElement("i");
      // Round the outside mostly, so the road ahead stays clear.
      let [x, y] = [0, 0];
      do [x, y] = [Math.random() * 100, Math.random() * 92];
      while (Math.hypot((x - 50) / 30, (y - 55) / 34) < 1);
      const size = what === "leaves" ? 9 + Math.random() * 6 : 11 + Math.random() * 13;
      bit.className = what;
      bit.style.cssText = `left:${x}%;top:${y}%;width:${size}vmax;height:${size}vmax;--turn:${Math.random() * 360}deg;--fall:${8 + Math.random() * 14}vh;--for:${2.2 + Math.random() * 1.8}s;background-image:${this.picture(what, Math.floor(Math.random() * SHAPES))}`;
      bit.addEventListener("animationend", () => bit.remove());
      this.root.append(bit);
    }
  }

  /** The same, but a bit at a time for as long as it goes on: `rate` lumps a second. */
  drip(what: Muck, rate: number, dt: number): void {
    for (this.owed += rate * dt * (0.4 + Math.random() * 1.2); this.owed >= 1; this.owed--) this.hit(what, 1);
  }

  wipe(): void {
    this.root.replaceChildren();
    this.owed = 0;
  }
}
