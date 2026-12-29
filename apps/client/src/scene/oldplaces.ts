// Lighthouses, churches, town halls and the other old stone things, all drawn ten high and
// blown up to suit. Nobody can tell which way round they are on the map, so the front's on both sides.

import { SIDES, oval, steps, type Coat, type Spot } from "./parts";
import { Toy, domed, ring, type Template } from "./toy";

const WHITE: Coat = ["#fbfaf4", "plaster"];
const SAND: Coat = ["#e6c188", "ashlar"];
const PALE: Coat = ["#f3dfb6", "plain"];
const BRICK: Coat = ["#c9583c", "brick"];
const CREAM: Coat = ["#fbecc8", "plaster"];
const SLATE: Coat = ["#6d7688", "roof"];
const COPPER: Coat = ["#62b394", "plain"];
const RED: Coat = ["#e5442f", "plaster"];
const DARK: Coat = ["#3f4c66", "glass"];
const GLASS: Coat = ["#bfeaf5", "glass"];
const GOLD: Coat = ["#ffc72e", "plain"];
const STONE: Coat = ["#8b8f9c", "ashlar"];

const LIGHTS: Array<[wall: Coat, cap: Coat, band?: Coat]> = [
  [WHITE, ["#dfe6ea", "plain"]],
  [WHITE, RED],
  [WHITE, RED, RED],
  [["#3a3f4c", "ashlar"], ["#2f3440", "plain"]],
  [WHITE, ["#3fa66a", "plain"]],
  [SAND, WHITE],
  [WHITE, ["#dfe6ea", "plain"], RED],
  [["#fdf6e4", "board"], RED],
  [["#d8503c", "ashlar"], WHITE],
  [CREAM, ["#3aa0f2", "plain"]],
];

const lighthouse = (t: Toy, look: number, base: number): void => {
  const [wall, cap, band] = LIGHTS[look % LIGHTS.length]!;
  // A headland to stand on, for when there's only the skyline under it.
  const foot = base ? 4.4 : 0;
  if (base) {
    t.pot([[2.2, t.low], [2.2, 0.4], [1.9, 1.6], [1.75, 3]], ["#b0927a", "rock"], 0, 0, 9).pot([[1.78, 2.9], [1.5, 3.9], [0.8, 4.4], [0, 4.5]], ["#62c04a", "meadow"], 0, 0, 9);
  }
  const s = (10 - foot) / 10;
  const up = (n: number) => foot + n * s;
  const fat = look === 7 ? 1.7 : 1.35;
  const shaft = (n: number) => (fat - (fat - 0.88) * Math.min(1, n / 7)) * s;
  t.pot([[1.6 * s + (fat - 1.35) * s, base ? foot - 0.6 : t.low], [1.6 * s + (fat - 1.35) * s, up(0.5)], [fat * s, up(0.6)]], PALE, 0, 0, 12);
  const cuts = look === 2 ? [0.5, 1.8, 3.1, 4.4, 5.7, 7] : look === 6 ? [0.5, 3.4, 5.2, 7] : [0.5, 7];
  for (let i = 1; i < cuts.length; i++) t.pot([[shaft(cuts[i - 1]!), up(cuts[i - 1]!)], [shaft(cuts[i]!), up(cuts[i]!)]], band && i % 2 === 0 ? band : wall, 0, 0, 12);
  t.pot([[0.88 * s, up(6.6)], [1.4 * s, up(7.05)], [1.4 * s, up(7.3)], [0.7 * s, up(7.3)]], look === 3 ? wall : WHITE, 0, 0, 12);
  for (let i = 0; i < 10; i++) {
    const [x, y] = [1.3 * s * Math.cos((i * Math.PI) / 5), 1.3 * s * Math.sin((i * Math.PI) / 5)];
    const [a, b] = [1.3 * s * Math.cos(((i + 1) * Math.PI) / 5), 1.3 * s * Math.sin(((i + 1) * Math.PI) / 5)];
    t.bar([x, y, up(7.3)], [x, y, up(7.95)], 0.06 * s, WHITE).bar([x, y, up(7.95)], [a, b, up(7.95)], 0.07 * s, WHITE);
  }
  t.pot([[0.78 * s, up(7.3)], [0.78 * s, up(8.65)]], GLASS, 0, 0, 8).pot([[0.3 * s, up(7.3)], [0.42 * s, up(8)], [0.3 * s, up(8.6)]], GOLD, 0, 0, 6);
  t.pot([[1.02 * s, up(8.55)], [0.95 * s, up(8.85)], [0.62 * s, up(9.3)], [0.16 * s, up(9.55)], [0.13 * s, up(9.8)], [0, up(10)]], cap, 0, 0, 10);
  for (const side of SIDES) t.block(side * fat * 0.97 * s, 0, 0.2 * s, 0.6 * s, up(0.5), up(1.9), ["#3a78c4", "board"]).block(side * shaft(4) * s ** 0, 0, 0.12 * s, 0.36 * s, up(3.8), up(4.6), DARK);
};

const lancets = (t: Toy, count: number, from: number, to: number, y: number, low: number, high: number, wide = 0.42): void => {
  t.row(count, from, to, (x) => {
    for (const s of SIDES) t.block(x, s * y, wide, 0.12, low, high, DARK).block(x + (to - from) / Math.max(1, count - 1) / 2, s * (y + 0.1), 0.18, 0.4, 0, high * 0.96, PALE);
  });
};

const cathedral: Template = (whole, look) => {
  // The one with the tall spires is only smaller underneath them.
  const t = look === 3 ? new Toy(whole.batch, whole.k * 0.78) : whole;
  const wall = ([SAND, BRICK, ["#d98f62", "ashlar"], ["#b9a07a", "ashlar"], ["#fffdf6", "board"], CREAM] as Coat[])[look % 6]!;
  const roof = look === 4 ? (["#e0523c", "roof"] as Coat) : look === 5 ? COPPER : SLATE;
  const cross = (x: number, y: number, up: number, k = 1) => t.bar([x, y, up - 0.3], [x, y, up + 0.55 * k], 0.09 * k, GOLD).bar([x, y - 0.2 * k, up + 0.3 * k], [x, y + 0.2 * k, up + 0.3 * k], 0.09 * k, GOLD);
  if (look === 4) {
    // Little and white, with a bell in the top.
    t.block(-0.6, 0, 9, 4.8, t.low, 3.6, wall).gable(-0.6, 0, 9, 4.8, 3.6, 6.4, roof, wall, false, 0.3);
    t.block(4.6, 0, 2.4, 2.6, t.low, 6.2, wall).block(4.6, 0, 1.9, 2, 6.2, 7, WHITE).spire(4.6, 0, 2.8, 6.9, 9.5, roof).block(5.85, 0, 0.12, 1.2, 0, 2.4, ["#3a78c4", "board"]);
    lancets(t, 4, -4, 2.4, 2.4, 1.2, 2.9, 0.7);
    t.face(5.8, 0, 4.4, 0.6, DARK, "along");
    cross(4.6, 0, 9.4);
    return;
  }
  if (look === 5) {
    // A plain Georgian box with columns out the front and a round tower on top.
    t.block(-0.8, 0, 9.6, 5.2, t.low, 4, wall).gable(-0.8, 0, 9.6, 5.2, 4, 5.3, SLATE, wall);
    t.block(4.6, 0, 1.8, 5.4, t.low, 0.5, PALE).block(4.6, 0, 1.8, 5.4, 3.6, 4.1, PALE).gable(4.6, 0, 1.8, 5.4, 4.1, 5.3, SLATE, PALE);
    for (const y of [-2.3, -0.8, 0.8, 2.3]) t.pot([[0.28, 0.4], [0.24, 3.7]], WHITE, 5.1, y, 7);
    t.block(2.6, 0, 2.6, 2.6, 3.8, 6.4, wall).pot([[1.15, 6.4], [1.15, 8.2], [1.3, 8.3], [1.3, 8.5]], WHITE, 2.6, 0, 10).pot(domed(1.15, 8.5, 1), COPPER, 2.6, 0, 10).clocks(2.6, 0, 2.62, 5.6, 0.6);
    lancets(t, 5, -4.8, 1.2, 2.6, 1, 3.1, 0.8);
    cross(2.6, 0, 9.4, 0.8);
    return;
  }
  // The long part, with a lower bit down each side and arms sticking out.
  t.block(-0.7, 0, 10.4, 2.4, t.low, 4, wall).gable(-0.7, 0, 10.4, 2.4, 4, 5.6, roof, wall).block(-0.7, 0, 9.6, 4.4, t.low, 2.3, wall);
  for (const s of SIDES) t.skin([[[-5.5, s * 2.3, 2.25], [4.1, s * 2.3, 2.25]], [[-5.5, s * 1.2, 3.1], [4.1, s * 1.2, 3.1]]], roof, false, true);
  t.block(-2.2, 0, 2.2, 5.7, t.low, 3.9, wall).gable(-2.2, 0, 5.7, 2.2, 3.9, 5.5, roof, wall, true);
  lancets(t, 6, -5, 3.6, 2.2, 0.6, 1.8, 0.4);
  t.row(7, -5.2, 3.6, (x) => { for (const s of SIDES) t.block(x, s * 1.2, 0.36, 0.1, 3.05, 3.8, DARK); });
  for (const s of SIDES) t.face(-2.2, s * 2.86, 3, 0.62, DARK, "across").block(-2.2, s * 2.86, 0.9, 0.1, 0.4, 1.9, DARK);
  t.face(4.55, 0, 3.7, 0.7, DARK, "along").block(4.55, 0, 0.12, 0.9, 0, 1.7, ["#7a4a2c", "board"]);
  const tower = (x: number, y: number, w: number, top: number, tip: number, spire: Coat) => {
    t.block(x, y, w, w, t.low, top, wall);
    for (const f of [0.38, 0.68]) t.block(x, y, w * 1.1, w * 1.1, top * f, top * f + 0.14, PALE);
    for (const s of SIDES) t.block(x + (s * w) / 2, y, 0.1, w * 0.3, top * 0.74, top * 0.94, DARK).block(x, y + (s * w) / 2, w * 0.3, 0.1, top * 0.74, top * 0.94, DARK);
    for (const i of SIDES) for (const j of SIDES) t.spire(x + i * w * 0.44, y + j * w * 0.44, w * 0.22, top - 0.05, top + w * 0.7, PALE);
    if (tip > top + 1) t.spire(x, y, w * 0.86, top, tip, spire);
    cross(x, y, Math.max(top + 0.1, tip) - 0.55, 0.9);
  };
  if (look === 2) {
    tower(1.2, 0, 2.6, 8.1, 8.6, wall);
    tower(4.6, 0, 2.3, 4.6, 5.4, wall);
  } else if (look === 1) {
    tower(4.4, -1.5, 1.7, 6.2, 9.9, SLATE);
    tower(4.4, 1.5, 1.5, 4.8, 6.3, SLATE);
  } else {
    for (const s of SIDES) tower(4.7, s * 1.75, 1.45, look ? 5.6 : 6.6, look ? 9.4 : 9.95, look ? wall : ["#d8b27c", "ashlar"]);
    if (look === 3) tower(-2.2, 0, 1.9, 7.2, 12.75, wall);
    else t.block(-2.2, 0, 1.9, 1.9, 4, 6.1, wall).spire(-2.2, 0, 2, 6.1, 6.9, SLATE);
  }
};

const clocktower: Template = (t, look) => {
  if (look === 3) {
    // A white monument with a light on top, thinner every step of the way up.
    t.block(0, 0, 3, 3, t.low, 0.7, PALE).stack([[0.7, ring(0, 0, 2.3)], [2.2, ring(0, 0, 2)], [2.2, ring(0, 0, 1.7)], [8.4, ring(0, 0, 1.05)]], WHITE);
    for (const s of SIDES) t.block(s * 0.68, 0, 0.6, 0.34, 0.7, 8.7, ["#e9eef2", "plain"]).block(0, s * 0.68, 0.34, 0.6, 0.7, 8.7, ["#e9eef2", "plain"]);
    t.pot([[0.5, 8.4], [0.5, 9.3]], GLASS, 0, 0, 8).pot([[0.65, 9.2], [0.4, 9.6], [0, 10]], COPPER, 0, 0, 8);
    return;
  }
  const wall = ([WHITE, BRICK, SAND, WHITE, STONE] as Coat[])[look % 5]!;
  t.block(0, 0, 3, 3, t.low, 0.8, look === 4 ? wall : PALE).stack([[0.8, ring(0, 0, 2.5)], [6.6, ring(0, 0, 2.3)]], wall);
  for (const s of SIDES) {
    t.block(s * 1.22, 0, 0.1, 0.8, 0.5, 2.1, ["#7a4a2c", "board"]);
    for (const up of [2.9, 4.4]) t.block(s * 1.2, 0, 0.12, 0.5, up, up + 0.9, DARK).block(0, s * 1.2, 0.5, 0.12, up, up + 0.9, DARK);
  }
  if (look === 4) {
    // The ball drops at one o'clock so the ships can set their clocks.
    t.block(0, 0, 2.7, 2.7, 6.6, 7, PALE).block(0, 0, 1.7, 1.7, 7, 8, GLASS).block(0, 0, 2, 2, 8, 8.2, PALE).bar([0, 0, 8.2], [0, 0, 10], 0.12, WHITE).ball(0, 0, 9, 0.62, ["#2f3440", "plain"]);
    return;
  }
  t.block(0, 0, 2.8, 2.8, 6.5, 6.75, PALE).block(0, 0, 2.5, 2.5, 6.75, 8.4, wall).clocks(0, 0, 2.52, 7.55, 0.74).block(0, 0, 2.95, 2.95, 8.3, 8.55, PALE);
  for (const i of SIDES) for (const j of SIDES) t.spire(i * 1.2, j * 1.2, 0.42, 8.5, 9.3, PALE);
  if (look === 2) t.pot([[1.1, 8.5], [1, 9.1]], WHITE, 0, 0, 8).pot(domed(1.05, 9.1, 0.65), COPPER, 0, 0, 8).bar([0, 0, 9.6], [0, 0, 10], 0.1, GOLD);
  else t.spire(0, 0, 2.3, 8.5, 9.8, look ? COPPER : RED).bar([0, 0, 9.6], [0, 0, 10], 0.1, GOLD);
};

/** Columns with a triangle on top, sticking out of both long sides. */
const portico = (t: Toy, x: number, y: number, long: number, out: number, high: number, coat: Coat, count = 6): void => {
  for (const s of SIDES) {
    t.block(x, s * (y + out / 2), long, out, t.low, 0.25, PALE).block(x, s * (y + out / 2), long, out, high - 0.3, high, coat);
    t.gable(x, s * (y + out / 2), out, long, high, high + long * 0.14, SLATE, coat, true, 0.05);
    t.row(count, x - long / 2 + 0.2, x + long / 2 - 0.2, (a) => t.pot([[0.15, 0.2], [0.12, high - 0.28]], coat, a, s * (y + out - 0.16), 6));
  }
};

const hall: Template = (t, look) => {
  if (look === 0) {
    // Low and wide, with a clock tower you can see from all over town.
    t.block(0, 0, 9.2, 7.6, t.low, 2, SAND).block(0, 0, 9.4, 7.8, 2, 2.2, PALE).block(0, 0, 8.6, 7, 2.2, 2.5, SAND);
    portico(t, 0, 3.7, 3.4, 0.7, 2.1, PALE);
    for (const s of SIDES) t.row(8, -4, 4, (x) => { if (Math.abs(x) > 1.8) t.block(x, s * 3.82, 0.4, 0.06, 0.4, 0.95, DARK).block(x, s * 3.82, 0.4, 0.06, 1.2, 1.75, DARK); });
    t.block(0, 0, 1.6, 1.6, 2.2, 6.9, SAND).clocks(0, 0, 1.62, 6.1, 0.56).block(0, 0, 1.85, 1.85, 6.9, 7.1, PALE);
    for (const i of SIDES) for (const j of SIDES) t.block(i * 0.6, j * 0.6, 0.28, 0.28, 7.1, 8.2, PALE);
    t.block(0, 0, 0.9, 0.9, 7.1, 8.2, DARK).block(0, 0, 1.7, 1.7, 8.2, 8.4, PALE).spire(0, 0, 1.6, 8.4, 9.7, COPPER).ball(0, 0, 9.75, 0.2, GOLD);
    return;
  }
  const wall = look === 1 ? BRICK : SAND;
  const [top, l, w] = look === 1 ? [4.3, 10, 6] : [5, 10.2, 5.6];
  t.block(0, 0, l, w, t.low, top, wall).block(0, 0, l + 0.3, w + 0.3, top / 2 - 0.1, top / 2 + 0.1, PALE).block(0, 0, l + 0.4, w + 0.4, top - 0.1, top + 0.18, PALE);
  t.block(0, 0, l * 0.9, w * 0.86, top + 0.18, top + 0.8, SLATE);
  for (const s of SIDES) {
    t.row(9, -l / 2 + 0.7, l / 2 - 0.7, (x) => {
      if (Math.abs(x) < 1.2) return;
      t.block(x, (s * w) / 2, 0.55, 0.08, 0.3, top / 2 - 0.4, DARK).block(x, (s * w) / 2, 0.55, 0.08, top / 2 + 0.4, top - 0.4, DARK).block(x + 0.55, s * (w / 2 + 0.04), 0.16, 0.16, 0, top, PALE);
    });
    // The bit in the middle that sticks out, and one at each end.
    t.block(0, s * (w / 2 + 0.12), 2.6, 0.5, t.low, top + 0.5, wall).gable(0, s * (w / 2 + 0.12), 0.5, 2.6, top + 0.5, top + 1.25, SLATE, PALE, true, 0.05).block(0, s * (w / 2 + 0.38), 1, 0.08, 0, 1.7, ["#7a4a2c", "board"]).block(0, s * (w / 2 + 0.38), 1.5, 0.08, top / 2 + 0.35, top - 0.2, DARK);
    for (const e of SIDES) t.spire(e * (l / 2 - 0.6), s * (w / 2 - 0.6), 1.3, top + 0.2, top + 1.5, SLATE);
  }
  t.block(0, 0, 2, 2, top, 7.6, wall).clocks(0, 0, 2.02, 6.8, 0.62).block(0, 0, 2.3, 2.3, 7.6, 7.8, PALE);
  if (look === 1) t.block(0, 0, 1.5, 1.5, 7.8, 8.6, wall).spire(0, 0, 1.8, 8.6, 9.8, COPPER);
  else t.pot([[0.95, 7.8], [0.95, 8.5]], PALE, 0, 0, 10).pot(domed(1.05, 8.5, 1), SLATE, 0, 0, 10);
  t.bar([0, 0, 9.4], [0, 0, 10], 0.09, GOLD);
};

const dome: Template = (t, look) => {
  if (look === 1) {
    // Nine sides, nine doors and a dome like an egg.
    t.pot([[4.3, t.low], [4.3, 0.4]], PALE, 0, 0, 9).pot([[3.7, 0.4], [3.7, 3.2], [3.95, 3.3], [3.95, 3.6], [2.9, 3.7]], WHITE, 0, 0, 9).pot([[2.7, 3.7], [2.7, 5.6], [2.95, 5.7], [2.95, 5.95], [2.5, 6]], WHITE, 0, 0, 9);
    t.pot(domed(2.5, 6, 3.3, 7), ["#ffffff", "plain"], 0, 0, 18).pot([[0.4, 9], [0.4, 9.5], [0, 10]], GOLD, 0, 0, 7);
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      t.block(c * 3.48, s * 3.48, 0.12, 1.2, 0.4, 2.6, DARK, a).block(c * 2.56, s * 2.56, 0.12, 0.9, 4, 5.2, DARK, a);
      const rib = steps(0, 1, 5).map((u): Spot => [c * 2.55 * Math.cos((u * Math.PI) / 2), s * 2.55 * Math.cos((u * Math.PI) / 2), 6 + 3.32 * Math.sin((u * Math.PI) / 2)]);
      t.path(rib, 0.12, PALE);
    }
    return;
  }
  if (look === 2) {
    // A whole block of shops with a big copper dome in the middle and little ones all along.
    t.block(0, 0, 31, 5, t.low, 4, SAND).block(0, 0, 31.4, 5.3, 1.1, 1.3, PALE).block(0, 0, 31.4, 5.3, 4, 4.25, PALE).gable(0, 0, 30, 2.4, 4.3, 5, GLASS, PALE);
    for (const s of SIDES) t.row(22, -14.6, 14.6, (x) => t.block(x, s * 2.52, 0.95, 0.06, 0, 1, DARK).block(x, s * 2.52, 0.75, 0.06, 1.6, 3.6, DARK));
    for (const x of [-14.6, -9, -4.4, 4.4, 9, 14.6]) for (const s of SIDES) t.pot([[0.7, 4.2], [0.7, 5.1]], PALE, x, s * 1.8, 8).pot([...domed(0.8, 5.1, 0.8, 3), [0, 6.4]], COPPER, x, s * 1.8, 8);
    t.block(0, 0, 5.4, 5.2, 4, 5.4, SAND).pot([[2.1, 5.4], [2.1, 6.6], [2.3, 6.7]], PALE, 0, 0, 14).pot(domed(2.2, 6.7, 2.1), COPPER, 0, 0, 14).pot([[0.4, 8.7], [0.4, 9.4], [0, 10]], PALE, 0, 0, 7);
    return;
  }
  if (look === 3) {
    // Somewhere to keep a telescope, with the lid open.
    t.pot([[3.7, t.low], [3.7, 1.7], [3.9, 1.8], [3.9, 2]], SAND, 0, 0, 14).pot([[3.1, 2], [3.1, 5]], WHITE, 0, 0, 16).pot([[3.4, 4.9], [3.4, 5.3]], ["#cfd8df", "plain"], 0, 0, 16).pot(domed(3.35, 5.3, 4.5, 7), ["#ffffff", "plain"], 0, 0, 16);
    const slit = steps(0.12, 0.93, 5).map((u) => (u * Math.PI) / 2);
    t.skin(slit.map((a) => [-0.55, 0.55].map((y): Spot => [3.42 * Math.cos(a), y, 5.3 + 4.6 * Math.sin(a)])), ["#2b3150", "plain"], false, true);
    t.bar([1.6, 0, 6.8], [3.6, 0, 8.6], 0.8, ["#5a6478", "plain"]);
    for (const s of SIDES) t.block(0, s * 3.62, 1, 0.12, 0, 1.4, ["#7a4a2c", "board"]).block(s * 3.62, 0, 0.12, 1, 0, 1.4, ["#7a4a2c", "board"]);
    return;
  }
  // Steps, columns and a round roof: a library, or somewhere to remember people.
  t.block(0, 0, 19, 10.4, t.low, 0.8, PALE).block(0, 0, 17, 9, 0.8, 3.4, SAND).block(0, 0, 17.4, 9.4, 3.4, 3.8, PALE).block(0, 0, 8.4, 7.4, 3.8, 5, SAND);
  for (const s of SIDES) {
    t.row(6, -2.6, 2.6, (x) => t.pot([[0.3, 0.8], [0.25, 3.5]], PALE, x, s * 5, 7));
    t.block(0, s * 4.9, 6.2, 0.9, 3.4, 4, PALE).gable(0, s * 4.9, 0.9, 6.2, 4, 5.1, SLATE, PALE, true, 0.05);
    t.row(8, -7.6, 7.6, (x) => { if (Math.abs(x) > 3.2) t.block(x, s * 4.52, 0.8, 0.08, 1.4, 2.8, DARK); });
    for (const e of SIDES) t.block(e * 7, s * 3, 2.6, 2.6, 3.8, 4.7, SAND).spire(e * 7, s * 3, 2.8, 4.7, 5.6, COPPER);
  }
  t.pot([[3.3, 5], [3.3, 6.6], [3.6, 6.7], [3.6, 6.95]], SAND, 0, 0, 16).pot(domed(3.4, 6.95, 2.6), COPPER, 0, 0, 16).pot([[0.45, 9.4], [0.45, 9.7], [0, 10]], PALE, 0, 0, 7);
};

const gaol: Template = (t, look) => {
  const wall: Coat = look ? ["#d9b27a", "ashlar"] : ["#cfa878", "ashlar"];
  const [l, w] = look ? [25, 17] : [48, 26];
  for (const s of SIDES) {
    t.block(0, (s * w) / 2, l, 0.7, t.low, 4.6, wall).block(0, (s * w) / 2, l, 1, 4.6, 4.9, PALE).block((s * l) / 2, 0, 0.7, w, t.low, 4.6, wall).block((s * l) / 2, 0, 1, w, 4.6, 4.9, PALE);
    for (const e of SIDES) t.block((e * l) / 2, (s * w) / 2, 2.2, 2.2, t.low, 6, wall).block((e * l) / 2, (s * w) / 2, 1.8, 1.8, 6, 7.2, GLASS).spire((e * l) / 2, (s * w) / 2, 3, 7.2, 8.6, SLATE);
    // The front gate, with a battlement on it.
    t.block(0, (s * w) / 2, 5.4, 2.4, t.low, 6.8, wall).block(0, s * (w / 2 + 1.22), 2.4, 0.1, 0, 3.6, ["#5a3a28", "board"]);
    for (const e of SIDES) t.pot([[1, t.low], [1, 7.8], [1.2, 7.9], [1.2, 8.6], [0, 8.6]], wall, e * 2.7, s * (w / 2 + 0.6), 8);
    t.row(5, -1.7, 1.7, (x) => t.block(x, s * (w / 2 + 0.9), 0.45, 0.45, 6.8, 7.4, wall));
    t.block((s * l) / 4, 0, l * 0.34, w * 0.26, t.low, 6.2, wall).gable((s * l) / 4, 0, l * 0.34, w * 0.26, 6.2, 8.2, SLATE, wall);
    for (const e of SIDES) t.row(7, (s * l) / 4 - l * 0.14, (s * l) / 4 + l * 0.14, (x) => { for (const up of [1.4, 4]) t.block(x, e * (w * 0.13 + 0.02), 0.5, 0.1, up, up + 0.9, DARK); });
  }
  t.pot([[2.1, t.low], [2.1, 7.6], [2.4, 7.7]], wall, 0, 0, 10).pot([[2.6, 7.6], [0.5, 9.4], [0.4, 10], [0, 10]], SLATE, 0, 0, 10);
};

const ruin: Template = (t, look) => {
  if (look === 0) {
    // Four floors of empty windows and no roof.
    const wall: Coat = ["#dd9a68", "brick"];
    const [l, w] = [34, 8];
    const tops = [7.4, 8.4, 9, 8.2, 8.8, 10, 9.2, 8.4, 8.8, 7, 7.6];
    for (const s of SIDES) {
      const y = (s * w) / 2;
      t.row(11, -l / 2 + 1.55, l / 2 - 1.55, (x, i) => {
        t.block(x, y, 3.1, 0.6, t.low, tops[(i + (s > 0 ? 0 : 4)) % 11]!, wall);
        for (const z of [1, 3.4, 5.6]) t.block(x, y, 1.25, 0.72, z, z + 1.35, DARK);
      });
      t.block((s * l) / 2, 0, 0.6, w, t.low, 6.4, wall).block((s * l) / 2, w * 0.3, 0.6, w * 0.4, 6.4, 8.6, wall);
      for (const z of [1, 3.4]) for (const v of SIDES) t.block((s * l) / 2, v * 1.8, 0.72, 1.25, z, z + 1.35, DARK);
    }
    t.block(0, 0, l - 1, w - 1, t.low, 0.25, ["#6cc24e", "meadow"]);
    for (const x of [-6, 5]) t.block(x, 0, 0.6, w - 0.6, t.low, 5.4, wall);
    return;
  }
  // A small castle somebody built in the rainforest, going green.
  const wall: Coat = ["#b9b29c", "rock"];
  const moss: Coat = ["#5fae3f", "leaf"];
  const tower = (x: number, y: number, r: number, top: number) => {
    t.pot([[r, t.low], [r, top], [r * 1.25, top + 0.3], [r * 1.25, top + 0.9], [0, top + 0.9]], wall, x, y, 8);
    for (let i = 0; i < 8; i++) if (i !== 3) t.block(x + r * 1.1 * Math.cos((i * Math.PI) / 4), y + r * 1.1 * Math.sin((i * Math.PI) / 4), 0.45, 0.45, top + 0.9, top + 1.5, wall, (i * Math.PI) / 4);
    for (const s of SIDES) t.block(x, y + s * r * 0.95, 0.6, 0.2, top * 0.55, top * 0.8, DARK);
  };
  t.block(-1, 0, 13, 4, t.low, 4.6, wall).block(-1, 0, 13.4, 4.4, 4.6, 4.9, PALE);
  t.row(10, -7.2, 5.2, (x) => { for (const s of SIDES) t.block(x, s * 2, 0.6, 0.4, 4.9, 5.6, wall); });
  for (const s of SIDES) t.row(5, -6, 4, (x) => t.block(x, s * 2.02, 1.3, 0.1, 0.4, 3.2, DARK));
  tower(-8.6, 0, 1.7, 6.6);
  tower(6.8, 0, 1.6, 8.5);
  t.row(7, 8.6, 12, (x, i) => t.block(x, 0, 0.62, 3, t.low, 3.6 - i * 0.52, PALE));
  for (const [x, y, up, r] of [[-7, 1.8, 6.9, 1.1], [-3, 2, 4.9, 0.9], [2, -2, 4.7, 1], [6, 1.4, 5.4, 0.9], [-4.6, -2, 3.4, 0.8], [4, 2.1, 2.4, 0.7]] as const) t.ball(x, y, up, r, moss, [1, 0.8, 0.8]);
};

const pyramid: Template = (t) => {
  // Steps all the way round, a stepped roof and a temple front on two sides.
  const stone: Coat = ["#dcd3c0", "ashlar"];
  t.block(0, 0, 14.8, 14.8, t.low, 0.6, PALE).block(0, 0, 12.8, 12.8, 0.6, 1.2, PALE).block(0, 0, 9.4, 8.6, 1.2, 5, stone).block(0, 0, 9.8, 9, 5, 5.5, PALE);
  for (const s of SIDES) {
    t.row(8, -3.6, 3.6, (x) => t.pot([[0.38, 1.2], [0.31, 4.7]], PALE, x, s * 5.7, 7));
    t.block(0, s * 5.2, 8.2, 2, 4.6, 5.2, PALE).gable(0, s * 5.2, 2, 8.2, 5.2, 6.8, stone, stone, true, 0.1).block(0, s * 4.32, 1.6, 0.1, 1.2, 4, DARK);
    for (const e of SIDES) t.block(e * 5.2, s * 4.6, 1.8, 1.8, 0.6, 4, stone).spire(e * 5.2, s * 4.6, 1.8, 4, 4.6, PALE);
  }
  for (let i = 0; i < 9; i++) t.block(0, 0, 7.8 - i * 0.8, 7.4 - i * 0.76, 5.4 + i * 0.44, 5.86 + i * 0.44, i % 2 ? PALE : stone);
  t.pot([[0.6, 9.2], [0.4, 9.6], [0.2, 10], [0, 10]], GOLD, 0, 0, 7);
};

const arch: Template = (t) => {
  const wall: Coat = ["#f0dcb4", "plaster"];
  for (const s of SIDES) t.block(s * 4.4, 0, 3.4, 2.7, t.low, 6.6, wall).block(s * 4.4, 0, 3.7, 3, t.low, 0.8, PALE).block(s * 4.4, 0, 3.6, 2.9, 4, 4.3, PALE).ball(s * 4.4, 0, 9.1, 0.6, GOLD);
  // Round underneath, one piece at a time.
  const spots = steps(0, 1, 8).map((u): [number, number] => [-2.75 * Math.cos(u * Math.PI), 4.2 + 2.4 * Math.sin(u * Math.PI)]);
  for (const s of SIDES) t.skin([spots.map(([x]): Spot => [x, s * 1.3, 7]), spots.map(([x, up]): Spot => [x, s * 1.3, up])], wall, false, true);
  t.skin([spots.map(([x, up]): Spot => [x, 1.3, up]), spots.map(([x, up]): Spot => [x, -1.3, up])], PALE, false, true);
  t.block(0, 0, 12, 2.9, 6.6, 7, PALE).block(0, 0, 11.6, 2.6, 7, 8.2, wall).block(0, 0, 12, 3, 8.2, 8.5, PALE).block(0, 0, 5, 2.2, 8.5, 9.3, wall).block(0, 0, 5.3, 2.5, 9.3, 9.5, PALE);
  for (const s of SIDES) t.face(0, s * 1.36, 7.6, 0.55, GOLD, "across");
  t.bar([0, 0, 9.4], [0, 0, 10], 0.12, GOLD);
};

const exhibition: Template = (t) => {
  // One very long hall, one very big dome.
  const wall: Coat = ["#f7dfa8", "plaster"];
  const roof: Coat = ["#7f8a9c", "roof"];
  t.block(0, 0, 21.4, 5.6, t.low, 2.9, wall).block(0, 0, 21.8, 6, 2.9, 3.15, PALE).gable(0, 0, 21.4, 4, 3.1, 4.4, roof, wall).block(0, 0, 5.2, 11.6, t.low, 3.4, wall).gable(0, 0, 11.6, 5.2, 3.4, 4.9, roof, wall, true);
  for (const s of SIDES) {
    t.row(15, -10, 10, (x) => { if (Math.abs(x) > 2.8) t.block(x, s * 2.82, 0.66, 0.06, 0.4, 1.3, DARK).block(x, s * 2.82, 0.66, 0.06, 1.7, 2.6, DARK); });
    t.face(0, s * 5.82, 2.4, 1.3, DARK, "across").block(0, s * 5.8, 1.6, 0.14, 0, 1.6, ["#7a4a2c", "board"]);
    for (const e of SIDES) t.block(e * 2.4, s * 5.6, 0.9, 0.9, t.low, 4.6, wall).pot([[0.55, 4.6], [0.5, 5.2], [0, 5.9]], COPPER, e * 2.4, s * 5.6, 8).block(e * 10.2, s * 2.4, 1.2, 1.2, t.low, 3.9, wall).spire(e * 10.2, s * 2.4, 1.3, 3.9, 4.9, roof);
  }
  t.block(0, 0, 4.6, 4.6, 3, 5.2, wall).pot([[2, 5.2], [2, 6.5], [2.25, 6.6], [2.25, 6.8]], PALE, 0, 0, 8);
  t.pot([[2.1, 6.8], [1.95, 7.6], [1.35, 8.6], [0.5, 9.1]], ["#c9563c", "roof"], 0, 0, 8).pot([[0.45, 9], [0.45, 9.5], [0, 10]], GOLD, 0, 0, 7);
};

const brewery: Template = (t) => {
  // Stone, seven floors in the middle, with a curly front like a very big gingerbread house.
  const wall: Coat = ["#eccb8e", "ashlar"];
  t.block(0, 0, 5.6, 5.6, t.low, 7.4, wall).block(-5.2, 0, 5, 5, t.low, 4.8, wall).block(5.2, 0, 5, 5, t.low, 5.6, wall);
  t.gable(-5.2, 0, 5, 5, 4.8, 6.4, SLATE, wall).gable(5.2, 0, 5, 5, 5.6, 7.2, SLATE, wall).gable(0, 0, 5.4, 5.4, 7.4, 9.2, SLATE, wall, true);
  for (const s of SIDES) {
    for (const [i, w] of [5.8, 4.4, 3, 1.6].entries()) t.block(0, s * 2.84, w, 0.4, 7.2 + i * 0.6, 7.95 + i * 0.6, PALE);
    t.ball(0, s * 2.84, 9.75, 0.25, GOLD);
    for (const [x, floors] of [[-1.9, 4], [0, 4], [1.9, 4], [-6.6, 3], [-4.9, 3], [4.2, 3], [6, 3]] as const) for (let i = 0; i < floors; i++) t.block(x, s * (Math.abs(x) < 3 ? 2.82 : 2.52), 0.8, 0.1, 0.7 + i * 1.65, 1.8 + i * 1.65, DARK);
    for (const up of [2.05, 3.7, 5.35, 7]) t.block(0, s * 2.84, 5.8, 0.14, up, up + 0.16, PALE);
    t.block(0, s * 2.9, 1.2, 0.1, 0, 1.6, ["#c8452f", "board"]);
  }
  t.pot([[0.55, 5], [0.42, 9.4], [0.55, 9.5], [0.55, 9.7], [0, 9.7]], BRICK, 6.4, 0, 8);
};

const pagoda: Template = (t, look) => {
  const red: Coat = ["#d8402f", "plaster"];
  const tile: Coat = look ? ["#7a8a74", "roof"] : ["#f0a030", "roof"];
  // Roofs that turn up at the corners.
  const roof = (x: number, y: number, l: number, w: number, from: number, high: number) => {
    const flick = Math.min(l, w) * 0.09;
    const edge: Spot[] = [];
    for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const) edge.push([x + (a * l) / 2, y + (b * w) / 2, from + (a && b ? flick : -flick * 0.4)]);
    const waist = edge.map(([a, b]): Spot => [x + (a - x) * 0.6, y + (b - y) * 0.6, from + high * 0.42]);
    const top = edge.map(([a, b]): Spot => [x + (a - x) * 0.42, y + (b - y) * 0.06, from + high]);
    t.skin([top, waist, edge], tile, true, true);
    t.bar([x - l * 0.24, y, from + high], [x + l * 0.24, y, from + high], 0.16 * Math.min(1, w / 4), ["#c98a24", "plain"]);
  };
  if (look) {
    t.block(0, 0, 10, 7, t.low, 0.6, PALE).block(0, -0.4, 8.4, 5, 0.6, 5, ["#e0523c", "board"]);
    roof(0, 0, 10.8, 7.6, 5, 4.4);
    for (const s of SIDES) {
      t.row(6, -4.4, 4.4, (x) => t.pot([[0.22, 0.5], [0.2, 5.1]], ["#3fa66a", "plain"], x, s * 3, 6));
      t.block(0, s * 2.6, 2.2, 0.8, 0.6, 3.6, ["#7a2a20", "board"]).ball(s * 3, 3.1, 4.2, 0.42, ["#ff5a4a", "plain"]).ball(s * 3, -3.1, 4.2, 0.42, ["#ff5a4a", "plain"]).ball(s * 2.6, 0, 9.4, 0.36, GOLD);
    }
    t.ball(0, 0, 9.6, 0.4, GOLD);
    return;
  }
  // The big hall, and the tall one behind it.
  t.block(0, 0, 12, 8.4, t.low, 0.5, PALE).block(1.4, 0, 8, 5.6, 0.5, 2.6, red);
  roof(1.4, 0, 9, 7.2, 2.6, 1);
  t.block(1.4, 0, 5.6, 3.8, 3.2, 4.4, red);
  roof(1.4, 0, 7, 5.4, 4.4, 1.7);
  for (const s of SIDES) t.row(6, -1.9, 4.7, (x) => t.pot([[0.14, 0.5], [0.12, 2.6]], ["#ffcf6a", "plain"], x, s * 3.1, 6)).block(1.4, s * 2.82, 1.6, 0.1, 0.5, 2.1, DARK);
  for (let i = 0; i < 7; i++) {
    const w = 2 - i * 0.17;
    t.block(-4.6, 0, w, w, i ? 0.6 + i * 1.18 : t.low, 1.7 + i * 1.18, red).block(-4.6, 0, w * 0.4, w + 0.06, 0.8 + i * 1.18, 1.4 + i * 1.18, DARK);
    roof(-4.6, 0, w * 1.35, w * 1.35, 1.62 + i * 1.18, 0.4);
  }
  t.bar([-4.6, 0, 8.8], [-4.6, 0, 10], 0.14, GOLD);
};

const carillon: Template = (t) => {
  // Three thin towers leaning on each other's shoulders, full of bells.
  const white: Coat = ["#f1f3ee", "precast"];
  t.pot([[1.2, t.low], [1.2, 0.3], [0, 0.3]], PALE, 0, 0, 10);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const top = [10, 9.4, 8.8][i]!;
    const three = (k: number) => [0, 1, 2].map((j): [number, number] => [0.62 * Math.cos(a) + k * Math.cos(a + (j * Math.PI * 2) / 3), 0.62 * Math.sin(a) + k * Math.sin(a + (j * Math.PI * 2) / 3)]);
    t.stack([[t.low, three(0.5)], [top - 0.6, three(0.5)], [top, three(0.38)]], white, WHITE);
  }
  t.pot([[0.9, 5.2], [0.9, 5.5]], WHITE, 0, 0, 9).pot([[0.75, 7], [0.75, 8]], DARK, 0, 0, 9).pot([[0.9, 8], [0.9, 8.3], [0, 8.3]], WHITE, 0, 0, 9);
  for (const [x, y] of oval(1, 1, 5)) t.ball(x, y, 6.5, 0.16, GOLD);
};

export const OLD: Record<string, (t: Toy, look: number, base: number) => void> = { lighthouse, cathedral, clocktower, hall, dome, gaol, ruin, pyramid, arch, exhibition, brewery, pagoda, carillon };
