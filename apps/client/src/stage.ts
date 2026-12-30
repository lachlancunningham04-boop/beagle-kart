// What's behind the ring of cubes: tiles that run back along the floor, curve up and make a wall, with the sides coming round.

type Point = readonly [number, number, number]; // across, up, away

const TILE = 0.86;
const FLOOR = 7; // how far back the floor goes before it starts to curve
const NEAR = 1.5;
const BEND = 3; // how big the curve is
const ARC = (BEND * Math.PI) / 2;
const EYE = 1.6;

/** Where `s` along the tiles gets to, from the front of the floor to the top of the wall, `x` to the side. */
export function bent(x: number, s: number): Point {
  const up = s - (FLOOR - NEAR);
  const angle = Math.min(Math.PI / 2, Math.max(0, up / BEND));
  const away = up < 0 ? NEAR + s : FLOOR + Math.sin(angle) * BEND;
  const high = up < 0 ? 0 : (1 - Math.cos(angle)) * BEND + Math.max(0, up - ARC);
  return [x, high, away - 0.032 * x * x * Math.min(1, away / 8)];
}

/** The outline of a square with round corners, a unit across. */
const OUTLINE = Array.from({ length: 24 }, (_, i) => {
  const corner = Math.floor(i / 6);
  const angle = ((corner + (i % 6) / 5) * Math.PI) / 2;
  const out = (c: number) => Math.sign(c) * 0.26;
  const mid = (corner + 0.5) * (Math.PI / 2);
  return [out(Math.cos(mid)) + Math.cos(angle) * 0.2, out(Math.sin(mid)) + Math.sin(angle) * 0.2] as const;
});

const circle = (x: number, y: number, w: number, h: number) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i * Math.PI) / 6) * w, y + Math.sin((i * Math.PI) / 6) * h] as const);
const PAW = [circle(0, -0.1, 0.15, 0.12), circle(-0.2, 0.06, 0.055, 0.075), circle(-0.075, 0.17, 0.055, 0.08), circle(0.075, 0.17, 0.055, 0.08), circle(0.2, 0.06, 0.055, 0.075)];

/** Draws it once for each size it's given. */
export function stage(canvas: HTMLCanvasElement, painted: () => void): void {
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const sharp = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    const g = canvas.getContext("2d");
    if (!g) return;
    g.scale(sharp, sharp);
    paint(g, w, h);
    painted();
  }).observe(canvas);
}

function paint(g: CanvasRenderingContext2D, w: number, h: number): void {
  const tall = Math.min(h, w * 1.15); // down the side there's a lot of floor, and it shouldn't all get bigger
  const zoom = tall * 1.2;
  const level = tall * 0.3;
  const flat = ([x, y, z]: Point) => [w / 2 + (x * zoom) / z, level + ((EYE - y) * zoom) / z] as const;
  const fade = (stops: [number, string][]) => {
    const down = g.createLinearGradient(0, 0, 0, tall);
    for (const [at, colour] of stops) down.addColorStop(at, colour);
    return down;
  };
  const trace = (shape: readonly (readonly [number, number])[], x: number, s: number, drop: number) => {
    g.beginPath();
    for (const [a, b] of shape) {
      const [px, py] = flat(bent(x + a * TILE, s + b * TILE));
      g.lineTo(px, py + drop);
    }
    g.closePath();
    g.fill();
  };

  // Darkest where the floor turns up, so the wall looks further off.
  g.fillStyle = fade([[0, "#e6e9f0"], [0.2, "#dde1ea"], [0.42, "#cdd3df"], [0.58, "#d8dde7"], [1, "#f1f3f7"]]);
  g.fillRect(0, 0, w, h);

  const across = Math.ceil(Math.min(12, (w / 2 / zoom) * (FLOOR + BEND) + 2) / TILE);
  const along = Math.ceil((FLOOR - NEAR + ARC + 3.5) / TILE);
  for (let row = along; row >= 0; row--) {
    for (let i = -across; i <= across; i++) {
      const x = i * TILE;
      const s = row * TILE;
      const z = bent(x, s)[2];
      if (z < 1) continue;
      const luck = Math.abs(Math.sin(i * 127.1 + row * 311.7) * 43758.5) % 1; // the same every time
      const deep = (zoom * 0.035) / z;
      g.fillStyle = "rgb(70 84 120 / 0.13)";
      trace(OUTLINE, x, s, deep);
      g.fillStyle = "rgb(255 255 255 / 0.85)";
      trace(OUTLINE, x, s, -deep * 0.35);
      const grey = 229 + luck * 17;
      g.fillStyle = `rgb(${grey} ${grey + 2} ${grey + 7})`;
      trace(OUTLINE, x, s, 0);
      if (luck < 0.86) continue;
      g.fillStyle = "rgb(110 124 156 / 0.17)";
      for (const pad of PAW) trace(pad, x, s, 0);
    }
  }

  // A light over the middle, and shade in the bend and down the sides.
  g.fillStyle = fade([[0, "rgb(90 104 140 / 0.1)"], [0.16, "rgb(90 104 140 / 0)"], [0.4, "rgb(90 104 140 / 0.2)"], [0.62, "rgb(90 104 140 / 0.05)"], [1, "rgb(255 255 255 / 0.15)"]]);
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, tall * 0.72);
  g.scale(1, Math.min(1, (tall * 0.45) / (w * 0.5)));
  const pool = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
  pool.addColorStop(0, "rgb(255 255 255 / 0.85)");
  pool.addColorStop(0.55, "rgb(255 255 255 / 0.4)");
  pool.addColorStop(1, "rgb(255 255 255 / 0)");
  g.fillStyle = pool;
  g.fillRect(-w, -w * 2, w * 2, w * 4);
  g.restore();
  const sides = g.createLinearGradient(0, 0, w, 0);
  for (const [at, dark] of [[0, 0.26], [0.22, 0], [0.78, 0], [1, 0.26]] as const) sides.addColorStop(at, `rgb(80 94 132 / ${dark})`);
  g.fillStyle = sides;
  g.fillRect(0, 0, w, h);
}
