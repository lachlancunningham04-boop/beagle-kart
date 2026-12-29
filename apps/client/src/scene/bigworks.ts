// Mills, mines, stadiums, towers and the other big working things, all drawn ten high and blown
// up to suit, the same as oldplaces.ts.

import { SIDES, oval, steps, type Coat, type Spot } from "./parts";
import { domed, ring, type Plan, type Template, type Toy } from "./toy";

const WHITE: Coat = ["#fbfbf7", "plain"];
const TIN: Coat = ["#cdd8dd", "metal"];
const RUST: Coat = ["#cf7a4a", "metal"];
const STEEL: Coat = ["#8a939c", "plain"];
const GREY: Coat = ["#d8d6ce", "concrete"];
const TIMBER: Coat = ["#a87445", "plank"];
const DARK: Coat = ["#3f4c66", "glass"];
const RED: Coat = ["#e5442f", "plain"];
const YELLOW: Coat = ["#ffc72e", "plain"];
const GLASS: Coat = ["#8fd3ea", "curtain"];
const GRASS: Coat = ["#62c04a", "meadow"];
const ORANGE: Coat = ["#ff8b2b", "plain"];


const chimney: Template = (t, look) => {
  if (look === 1) {
    // They dropped hot lead down the inside to make it round.
    const stone: Coat = ["#dcb98a", "ashlar"];
    t.pot([[1, t.low], [0.98, 0.4], [0.5, 9], [0.72, 9.25], [0.72, 9.75]], stone, 0, 0, 14);
    for (let i = 0; i < 8; i++) t.block(0.64 * Math.cos((i * Math.PI) / 4), 0.64 * Math.sin((i * Math.PI) / 4), 0.16, 0.2, 9.7, 10, stone, (i * Math.PI) / 4);
    for (const up of [2, 4.4, 6.8]) for (const s of SIDES) t.block(s * (0.95 - up * 0.052), 0, 0.1, 0.2, up, up + 0.5, DARK);
    t.pot([[0.5, 9.6], [0, 9.6]], stone, 0, 0, 8);
    return;
  }
  t.block(0, 0, 1.9, 1.9, t.low, 1.2, ["#c9583c", "brick"]).pot([[0.72, 1.2], [0.42, 9.2], [0.58, 9.4], [0.58, 9.8], [0.36, 10], [0, 9.8]], ["#c9583c", "brick"], 0, 0, 10);
};

const stacks: Template = (t, look) => {
  const stack = (x: number, y: number, r: number, top: number, wall: Coat, bands: Coat) => {
    t.pot([[r, t.low], [r * 0.62, top * 0.8]], wall, x, y, 12).pot([[r * 0.62, top * 0.8], [r * 0.6, top * 0.86]], bands, x, y, 12).pot([[r * 0.6, top * 0.86], [r * 0.58, top * 0.92]], WHITE, x, y, 12).pot([[r * 0.58, top * 0.92], [r * 0.6, top], [r * 0.4, top], [0, top - 0.1]], bands, x, y, 12);
  };
  if (look === 1) {
    // One fat and stripy, one thin and plain.
    stack(-2.4, 0, 0.62, 10, GREY, RED);
    stack(2.6, 0, 0.46, 5.8, WHITE, RUST);
    t.block(0.2, 0, 3.4, 1.8, t.low, 1.6, RUST).gable(0.2, 0, 3.4, 1.8, 1.6, 2.1, TIN, RUST).block(4.8, 0, 2, 2.2, t.low, 0.9, TIN).bar([-2.2, 0, 1.4], [4.4, 0, 0.8], 0.24, STEEL);
    return;
  }
  // The furnace hall with its chimneys down one side.
  const high = look ? 3.4 : 2.7;
  t.block(-0.6, 0.9, 11.6, 2, t.low, high, TIN).block(-0.6, 0.9, 11.8, 2.1, high * 0.45, high * 0.55, look ? ORANGE : ["#3aa0f2", "plain"]).block(-0.6, 2.05, 11.6, 0.7, t.low, high * 0.5, GREY);
  t.row(4, -5, 3.8, (x) => t.block(x, 0.9, 1.8, 1.6, high, high + 0.6, RUST));
  if (look) {
    stack(-3.4, -1.4, 0.6, 10, GREY, RED);
    stack(2.4, -1.4, 0.6, 10, GREY, RED);
    // And two fat ones that only let off steam.
    t.pot([[1.1, t.low], [0.72, 2.8], [0.66, 3.6], [0.74, 4.4], [0.6, 4.4], [0, 3.8]], GREY, 5.8, 1.1, 14);
  } else t.row(3, -4.4, 4.2, (x) => stack(x, -1.4, 0.55, 10, GREY, RED));
  t.bar([5, 0.9, high + 0.3], [6.6, -1.9, 0], 0.3, STEEL);
};

const mill: Template = (t, look) => {
  // Long tin sheds, a couple of chimneys going all night, and a line of cane bins out the side.
  const wall: Coat = ([["#eef2ee", "metal"], ["#9fd3c0", "metal"], ["#ffd98a", "metal"]] as Coat[])[look % 3]!;
  const roof: Coat = ([["#e0634a", "metal"], TIN, ["#4aa3c7", "metal"]] as Coat[])[look % 3]!;
  const shed = (x: number, y: number, l: number, w: number, high: number, turn = false) => {
    t.block(x, y, turn ? w : l, turn ? l : w, t.low, high, wall).gable(x, y, l, w, high, high + w * 0.22, roof, wall, turn);
    if (!turn) for (const s of SIDES) t.row(Math.max(2, Math.round(l / 2.4)), x - l / 2 + 1, x + l / 2 - 1, (a) => t.block(a, y + (s * w) / 2, 1.2, 0.08, high * 0.5, high * 0.78, DARK));
  };
  shed(-5.5, -1.4, 13, 4.6, 3.4);
  shed(4.6, -1.4, 7, 5.4, 5.2);
  shed(-3, 3, 9, 3.6, 2.4);
  if (look === 1) shed(9.6, 1.4, 8, 4, 2.8, true);
  else shed(9.8, 0, 9, 4.4, look ? 4 : 3, true);
  const stack = (x: number, y: number, top: number) => t.pot([[0.7, t.low], [0.46, top - 0.6], [0.62, top - 0.5], [0.62, top], [0, top - 0.1]], look === 1 ? ["#c9583c", "brick"] : GREY, x, y, 10);
  stack(2.6, 2.6, 10);
  if (look !== 1) stack(5.2, 2.6, look ? 8.6 : 10);
  if (look === 2) t.pot([[1.5, t.low], [1.5, 4.2], [0, 5]], WHITE, 7.6, 3.8, 12);
  t.bar([-11.6, 1.6, 0.7], [1.6, -1, 5.6], 0.55, YELLOW, 0.7);
  for (const x of [-9, -5]) t.bar([x, 1.6 - (x + 11.6) * 0.2, 0], [x, 1.6 - (x + 11.6) * 0.2, 0.7 + (x + 11.6) * 0.37], 0.2, STEEL);
  // The cane train.
  t.row(9, -11.6, 0, (x, i) => t.block(x, 5.4, 1.15, 0.9, i ? 0.25 : 0, i ? 0.95 : 1.4, i ? YELLOW : RED).block(x, 5.4, 0.98, 0.7, 0.9, i ? 1.15 : 1.5, i ? ["#7cb83c", "leaf"] : WHITE));
};

const windmill: Template = (t, look) => {
  const wall: Coat = look ? ["#e6c188", "ashlar"] : ["#fffdf6", "board"];
  const cap: Coat = look ? WHITE : ["#c8553d", "roof"];
  t.pot([[1.75, t.low], [1.7, 0.3], [1.15, 5.6], [1.3, 5.7], [1.3, 5.9]], wall, 0, 0, look ? 16 : 8);
  t.pot([[2.3, 2.1], [2.3, 2.25], [1.4, 2.25]], TIMBER, 0, 0, 12).pot(domed(1.3, 5.9, 1.2), cap, 0, 0, look ? 14 : 8);
  for (let i = 0; i < 10; i++) t.bar([2.2 * Math.cos((i * Math.PI) / 5), 2.2 * Math.sin((i * Math.PI) / 5), 2.2], [2.2 * Math.cos((i * Math.PI) / 5), 2.2 * Math.sin((i * Math.PI) / 5), 2.8], 0.08, WHITE);
  for (const s of SIDES) t.block(s * 1.62, 0, 0.2, 0.8, 0, 1.6, ["#3a78c4", "board"]);
  for (const up of [3, 4.4]) for (const s of SIDES) t.block(0, s * (1.76 - up * 0.1), 0.5, 0.14, up, up + 0.6, DARK).block(-(1.76 - up * 0.1), 0, 0.14, 0.5, up, up + 0.6, DARK);
  t.bar([0.6, 0, 6.1], [2.1, 0, 6.1], 0.34, TIMBER).ball(2.1, 0, 6.1, 0.3, YELLOW);
  // Four sails with a cloth on each.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.35;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const on = (out: number, side: number): Spot => [2.05, out * c - side * s, 6.1 + out * s + side * c];
    t.bar(on(0, 0), on(4.05, 0), 0.16, TIMBER);
    t.skin([[on(0.7, 0.05), on(4, 0.05)], [on(0.7, 0.85), on(4, 0.85)]], ["#fff6e0", "plain"], false, true);
    for (const o of [0.7, 1.8, 2.9, 4]) t.bar(on(o, 0), on(o, 0.88), 0.08, TIMBER);
    t.bar(on(0.7, 0.86), on(4, 0.86), 0.08, TIMBER);
  }
  t.bar([-1, 0, 6.3], [-2.8, 0, 6.6], 0.14, TIMBER).block(-2.9, 0, 0.8, 0.1, 6.2, 7.2, RED);
};

const turbine: Template = (t) => {
  t.pot([[0.26, t.low], [0.13, 6.3]], WHITE, 0, 0, 10).block(-0.1, 0, 0.95, 0.36, 6.2, 6.6, WHITE).ball(0.45, 0, 6.4, 0.24, WHITE);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const on = (out: number, side: number, x = 0.46): Spot => [x, out * c - side * s, 6.4 + out * s + side * c];
    t.skin([[on(0.1, -0.07), on(0.9, -0.09), on(3.6, -0.02)], [on(0.1, 0.07, 0.56), on(0.9, 0.2, 0.56), on(3.6, 0.03, 0.5)]], WHITE, false, true);
    t.skin([[on(0.1, 0.07, 0.56), on(0.9, 0.2, 0.56), on(3.6, 0.03, 0.5)], [on(0.1, -0.07, 0.4), on(0.9, -0.09, 0.4), on(3.6, -0.02, 0.44)]], WHITE, false, true);
  }
};

const pier: Template = (t, look) => {
  // Out over the water on a lot of legs. Ten high counts the shelters.
  const [l, w, top] = [380, look ? 14 : 8, 5.6];
  t.block(0, 0, l, w, top - 0.8, top, TIMBER);
  for (const s of SIDES) {
    t.block(0, s * (w / 2 - 0.3), l, 0.35, top + 1, top + 1.3, WHITE).block(0, s * (w / 2 - 0.3), l, 0.25, top + 0.4, top + 0.6, WHITE);
    t.row(39, -l / 2 + 2, l / 2 - 2, (x) => t.block(x, s * (w / 2 - 1.2), 0.9, 0.9, t.low - 6, top - 0.7, ["#8a5a38", "bark"]).block(x, s * (w / 2 - 0.3), 0.4, 0.4, top, top + 1.4, WHITE));
  }
  t.row(39, -l / 2 + 2, l / 2 - 2, (x, i) => { if (i % 2) t.bar([x, -w / 2 + 1, 0], [x, w / 2 - 1, top - 0.8], 0.5, TIMBER); });
  const shelter = (x: number, long: number, wide: number, roof: Coat) => {
    t.block(x, 0, long, wide, top, top + 0.3, TIMBER);
    for (const i of SIDES) for (const j of SIDES) t.block(x + i * long * 0.42, j * wide * 0.42, 0.5, 0.5, top, top + 2.6, WHITE);
    t.gable(x, 0, long, wide, top + 2.5, 10, roof, WHITE);
  };
  if (look) {
    t.block(l / 2 - 14, 0, 28, 23, top - 0.8, top, TIMBER).block(l / 2 - 14, 0, 18, 13, top, top + 2.4, WHITE).gable(l / 2 - 14, 0, 18, 13, top + 2.3, 10, ["#e0523c", "roof"], WHITE);
    for (const i of SIDES) for (const j of SIDES) t.block(l / 2 - 14 + i * 12, j * 10, 1, 1, t.low - 6, top - 0.7, TIMBER);
    shelter(0, 12, 9, ["#4aa3c7", "roof"]);
  } else t.row(4, -l / 2 + 40, l / 2 - 10, (x, i) => shelter(x, 10, 7.4, i % 2 ? ["#4aa3c7", "roof"] : ["#e0523c", "roof"]));
};

/** The same corners each time, so the stands join up: 0 is an oval and 1 is close to a box. */
const bowl = (long: number, wide: number, square: number, count = 32): Plan =>
  oval(2, 2, count).map(([x, y]) => {
    const p = 1 - square * 0.62;
    return [Math.sign(x) * Math.abs(x) ** p * (long / 2), Math.sign(y) * Math.abs(y) ** p * (wide / 2)];
  });

const stadium: Template = (t, look) => {
  const box = look === 1 ? 1 : look === 2 ? 0 : 0.25;
  const [l, w] = look === 1 ? [60, 46] : look === 2 ? [58, 50] : [50, 47];
  const seats: Coat = ([STEEL, ["#8a2f4a", "plain"], ["#3a78c4", "plain"], ["#4a6fd0", "plain"]] as Coat[])[look % 4]!;
  const [pl, pw] = look === 1 ? [29, 17.5] : look === 2 ? [37, 30] : [30, 26];
  const at = (long: number, wide: number, up: number, k = box): Spot[] => [...bowl(long, wide, k)].reverse().map(([x, y]): Spot => [x, y, up]);
  const wall: Coat = ["#eceff2", "precast"];
  const roofed = look === 2 ? 7 : 8.2;
  t.skin([at(l, w, t.low), at(l, w, 5.4)], wall, true).skin([at(l + 0.4, w + 0.4, 1.7), at(l + 0.4, w + 0.4, 3.4)], GLASS, true);
  t.skin([at(l, w, 5.4), at(l - 5, w - 5, 5.2), at(l - 11, w - 11, 2.8), at(l - 11.4, w - 11.4, 2), at(pl + 1, pw + 1, 0.3)], seats, true, true);
  // The roof, held up from outside, with a hole for the ball.
  const inside: [number, number] = look === 2 ? [l - 12, w - 12] : [l - 17, w - 17];
  t.skin([at(l + 1.4, w + 1.4, roofed - 1.4), at(...inside, roofed), at(...inside, roofed + 0.2), at(l + 1.4, w + 1.4, roofed - 1), at(l + 1.4, w + 1.4, roofed - 1.4)], WHITE, true, true);
  const posts = bowl(l + 1.6, w + 1.6, box, 20);
  for (const [x, y] of posts) t.bar([x, y, 0], [x, y, roofed - 0.4], 0.5, STEEL).bar([x, y, roofed - 0.6], [x * 0.8, y * 0.8, roofed + 0.4], 0.34, STEEL);
  if (look === 3) {
    // Two great big arches over the top.
    for (const s of SIDES) t.path(steps(0, 1, 12).map((u): Spot => [(l / 2) * Math.cos(u * Math.PI), s * (inside[1] / 2 + 2), 5 + 4.8 * Math.sin(u * Math.PI)]), 0.8, WHITE);
  } else {
    for (const [i, [x, y]] of bowl(l - 2, w - 2, box, look === 2 ? 6 : 4).entries()) {
      const [a, b] = look === 2 ? [x, y] : [(i < 2 ? 1 : -1) * (l / 2 - 5), (i % 2 ? 1 : -1) * (w / 2 - 4)];
      const turn = Math.atan2(-b, -a);
      t.bar([a, b, 5], [a, b, 9.6], 0.5, WHITE).block(a, b, 0.6, 4.4, 8.4, 10, ["#fffbe6", "plain"], turn).block(a * 1.01, b * 1.01, 0.7, 4.8, 8.2, 10, STEEL, turn);
    }
  }
  // The grass, mown in stripes.
  const strips = look === 1 ? 10 : 1;
  if (strips === 1) t.stack([[t.low, bowl(pl, pw, box)], [0.35, bowl(pl, pw, box)]], GRASS).block(0, 0, 3.4, 0.7, 0.3, 0.42, ["#e9d69a", "sand"]);
  else {
    t.row(strips, -pl / 2 + pl / 20, pl / 2 - pl / 20, (x, i) => t.block(x, 0, pl / strips, pw, t.low, 0.35, i % 2 ? GRASS : ["#7bd460", "meadow"]));
    for (const x of [-13, 0, 13]) t.block(x, 0, 0.3, pw, 0.3, 0.42, WHITE);
    for (const s of SIDES) for (const y of SIDES) t.bar([s * 13, y, 0.3], [s * 13, y, 3.6], 0.24, WHITE).bar([s * 13, -1, 1.4], [s * 13, 1, 1.4], 0.24, WHITE);
  }
};

const poppet: Template = (t, look) => {
  // The frame over the top of a mine, with the wheel that winds the cage up.
  const coat: Coat = look === 0 ? TIMBER : look === 1 ? ["#c8452f", "plain"] : ["#8d6a55", "plain"];
  const foot = look === 0 ? 1.7 : 1.9;
  const leg = (i: number, j: number, up: number): Spot => [i * (foot - (up / 8) * (foot - 0.7)), j * (foot * 0.9 - (up / 8) * (foot * 0.9 - 0.6)), up];
  for (const i of SIDES) for (const j of SIDES) t.bar(leg(i, j, t.low), leg(i, j, 8), 0.26, coat);
  for (const up of [2, 4, 6, 8]) {
    for (const i of SIDES) t.bar(leg(i, 1, up), leg(i, -1, up), 0.18, coat).bar(leg(1, i, up), leg(-1, i, up), 0.18, coat);
    if (up < 8) for (const i of SIDES) t.bar(leg(i, 1, up), leg(i, -1, up + 2), 0.12, coat).bar(leg(1, i, up), leg(-1, i, up + 2), 0.12, coat);
  }
  t.bar([0.4, 0, 8], [2.8, 0, t.low], 0.24, coat).block(0, 0, 1.8, 1.6, 8, 8.2, TIMBER);
  for (const y of look === 1 ? [-0.4, 0.4] : [0]) {
    const spots = steps(0, 1, 14).map((u): Spot => [Math.cos(u * Math.PI * 2) * 0.95, y, 8.95 + Math.sin(u * Math.PI * 2) * 0.95]);
    t.path(spots, 0.17, ["#3a3f4c", "plain"]);
    for (let i = 0; i < 7; i++) t.bar(spots[i]!, spots[i + 7]!, 0.08, STEEL);
  }
  for (const s of SIDES) t.bar([0, s * 0.62, 8.1], [0, s * 0.62, 9], 0.16, coat);
  t.block(-1.9, 0, 1.9, 3.6, t.low, 1.7, RUST).gable(-1.9, 0, 3.6, 1.9, 1.7, 2.4, TIN, RUST, true, 0.1);
  if (look === 0) t.gable(0, 0, 1.6, 1.5, 9.1, 9.98, RED, TIMBER);
  if (look === 2) t.pot([[0.55, 2.6], [0.55, 4], [0, 4.4]], TIN, -1.9, 0, 10).block(-1.9, 0, 0.9, 0.9, 1.6, 2.7, STEEL);
};

const dish: Template = (t) => {
  // A very big ear, listening to the sky.
  t.pot([[2, t.low], [2, 2.4], [2.2, 2.5], [2.2, 2.9], [1.3, 3.2], [1.1, 4]], ["#f0dcb4", "precast"], 0, 0, 14);
  for (const up of [0.5, 1.5]) for (let i = 0; i < 8; i++) t.block(2 * Math.cos((i * Math.PI) / 4), 2 * Math.sin((i * Math.PI) / 4), 0.12, 0.7, up, up + 0.55, DARK, (i * Math.PI) / 4);
  t.block(0, 0, 1.6, 1.6, 3.4, 4.6, STEEL);
  t.batch.within({ at: [0, 4.6 * t.k, 0], turn: [0, 0, -0.62] }, () => {
    const bowls = steps(0, 1, 5).map((u): [number, number] => [u * 5.1, 0.55 + u * u * 1.75]);
    t.pot(bowls, ["#c9d3da", "plain"], 0, 0, 24).pot([...bowls].reverse().map(([a, b]) => [a, b + 0.08]), WHITE, 0, 0, 24);
    for (let i = 0; i < 3; i++) t.bar([3 * Math.cos((i * Math.PI * 2) / 3), 3 * Math.sin((i * Math.PI * 2) / 3), 1.2], [0, 0, 4], 0.14, STEEL);
    t.pot([[0.45, 3.7], [0.45, 4.3], [0, 4.4]], WHITE, 0, 0, 8).pot([[0, -0.4], [1.2, 0], [1.6, 0.7]], STEEL, 0, 0, 10);
    for (let i = 0; i < 12; i++) t.bar([1.2 * Math.cos((i * Math.PI) / 6), 1.2 * Math.sin((i * Math.PI) / 6), 0.1], [4.6 * Math.cos((i * Math.PI) / 6), 4.6 * Math.sin((i * Math.PI) / 6), 1.95], 0.1, STEEL);
  });
};

/** A hull from the front: how far along, how wide, how low and how high at each place. */
const hull = (t: Toy, rows: Array<[x: number, wide: number, low: number, high: number]>, coat: Coat, count = 12, y = 0): void => {
  t.skin(rows.map(([x, w, low, high]) => Array.from({ length: count }, (_, i): Spot => {
    const a = (i / count) * Math.PI * 2;
    return [x, y - (Math.sin(a) * w) / 2, (low + high) / 2 + (Math.cos(a) * (high - low)) / 2];
  })), coat, true);
};

const ship: Template = (t) => {
  // A sail and a mast, for the singing.
  t.block(0, 0, 13, 5, t.low, 0.4, ["#c9b48a", "paver"]);
  const white: Coat = ["#ffffff", "plaster"];
  t.skin([[[-6, -1.8, 0.4], [-3, -2, 0.4], [3.6, -1.5, 0.4], [6.9, 0, 0.4]], [[-6.4, -2.1, 2], [-3, -2.3, 1.6], [3.6, -1.8, 1.8], [7.4, 0, 2.8]]], white, false, true);
  t.skin([[[-6, 1.8, 0.4], [-3, 2, 0.4], [3.6, 1.5, 0.4], [6.9, 0, 0.4]], [[-6.4, 2.1, 2], [-3, 2.3, 1.6], [3.6, 1.8, 1.8], [7.4, 0, 2.8]]], white, false, true);
  t.skin([[[-6, -1.8, 0.4], [-6.4, -2.1, 2]], [[-6, 1.8, 0.4], [-6.4, 2.1, 2]]], white, false, true);
  t.bar([0.4, 0, 0], [0.4, 0, 10], 0.34, white);
  const sail = (from: number, tip: number, low: number, top: number) => {
    const rows = steps(0, 1, 6).map((u) => steps(0, 1, 4).map((v): Spot => [from + (tip - from) * v * (1 - u), 1.5 * Math.sin(v * Math.PI) * (1 - u) * 0.9, low + (top - low) * u]));
    t.skin(rows, white, false, true);
  };
  sail(0.3, -5.8, 2, 9.6);
  sail(0.5, 6.8, 2.8, 8.6);
  t.bar([0.4, 0, 9.8], [7.2, 0, 2.8], 0.07, STEEL).bar([0.4, 0, 9.8], [-6.2, 0, 2], 0.07, STEEL);
};

const jumbo: Template = (t) => {
  // Four engines, a hump and a red tail, parked out in the scrub.
  const white: Coat = ["#ffffff", "duco"];
  const red: Coat = ["#e2322b", "duco"];
  hull(t, [[16, 0.3, 2.8, 3.1], [15.2, 1.7, 2, 4], [13.6, 2.9, 1.4, 5.3], [11.4, 3.3, 1.2, 5.9], [6, 3.4, 1.2, 5.9], [3.6, 3.4, 1.2, 4.9], [-6, 3.4, 1.2, 4.7], [-11, 2.4, 2, 4.7], [-15.6, 0.7, 3.4, 4.4], [-16.4, 0.1, 3.8, 4]], white);
  hull(t, [[-10.8, 2.46, 1.96, 4.74], [-15.6, 0.76, 3.37, 4.43], [-16.4, 0.1, 3.8, 4]], red);
  t.skin([[[-11.4, 0, 4.4], [-14.8, 0, 10], [-16.3, 0, 10], [-15.8, 0, 4.2]], [[-11.4, 0.36, 4.4], [-14.8, 0.2, 10], [-16.3, 0.2, 10], [-15.8, 0.3, 4.2]]], red, true, true).skin([[[-11.4, 0.2, 4.4], [-14.8, 0.2, 10]], [[-15.8, 0.2, 4.2], [-16.3, 0.2, 10]]], red, false, true).skin([[[-11.4, -0.02, 4.4], [-14.8, -0.02, 10]], [[-15.8, -0.02, 4.2], [-16.3, -0.02, 10]]], red, false, true);
  for (const s of SIDES) {
    t.skin([[[4.6, s * 1.4, 1.9], [-3.4, s * 14.6, 3.2]], [[4, s * 1.4, 2.3], [-3.6, s * 14.6, 3.4]], [[-2.8, s * 1.4, 2], [-5, s * 14.6, 3.2]], [[4.6, s * 1.4, 1.9], [-3.4, s * 14.6, 3.2]]], ["#d5dde3", "duco"], false, true);
    t.skin([[[-12.4, s * 0.5, 4], [-14.8, s * 5, 4.6]], [[-15.4, s * 0.5, 4], [-16, s * 5, 4.6]]], ["#d5dde3", "duco"], false, true);
    for (const [x, y, up] of [[3, 5.2, 1.55], [-0.4, 9.6, 2.05]] as const) {
      hull(t, [[x + 1.5, 1.05, up - 0.6, up + 0.45], [x + 0.6, 1.25, up - 0.7, up + 0.55], [x - 1, 0.7, up - 0.4, up + 0.3], [x - 1.6, 0.1, up - 0.05, up]], red, 12, s * y);
    }
    t.row(26, -8.6, 11.4, (x) => t.block(x, s * 1.66, 0.3, 0.12, 3.5, 3.95, DARK));
    t.row(7, 6.6, 11.6, (x) => t.block(x, s * 1.24, 0.3, 0.12, 4.95, 5.3, DARK));
    for (const [x, y] of [[1, 2], [-1.6, 2]] as const) t.block(x, s * y, 0.3, 0.3, t.low, 1.8, STEEL).face(x, s * y, 0.45, 0.45, ["#2b2f3a", "plain"], "across", 0.5);
  }
  t.block(12.4, 0, 0.3, 0.3, t.low, 1.8, STEEL).face(12.4, 0, 0.45, 0.45, ["#2b2f3a", "plain"], "across", 0.6).block(14.1, 0, 1, 2.2, 4.2, 4.7, DARK);
};

const submarine: Template = (t) => {
  const black: Coat = ["#3a4356", "duco"];
  const under: Coat = ["#c8452f", "duco"];
  const rows: Array<[number, number, number, number]> = [[43.5, 0.6, 2.4, 3.4], [41, 4, 0.8, 5], [34, 7.4, -0.8, 6], [10, 8.4, -1.2, 6.2], [-14, 8.2, -1, 6.2], [-32, 5.6, 0.4, 5.8], [-41, 2, 2.4, 4.8], [-43.5, 0.2, 3.4, 3.8]];
  hull(t, rows, black, 14);
  hull(t, rows.map(([x, w, low, high]) => [x, w + 0.1, low - 0.06, low + (high - low) * 0.4]), under, 14);
  t.block(-1, 0, 74, 2.6, 6, 6.35, ["#59637a", "plank"]);
  t.stack([[5.8, [[-1, -1.3], [9, -1.4], [12, 0], [9, 1.4], [-1, 1.3]]], [8.4, [[0, -1.1], [8.6, -1.1], [10.8, 0], [8.6, 1.1], [0, 1.1]]]], black);
  t.block(5, 0, 0.6, 0.6, 8.3, 10, STEEL).block(7, 0, 0.5, 0.5, 8.3, 9.4, STEEL).block(5.4, 0, 1.2, 0.6, 9.6, 10, STEEL).block(2, 0, 0.3, 0.3, 8.3, 9.8, WHITE);
  t.skin([[[-34, 0, 3], [-39, 0, 8.4]], [[-41, 0, 3], [-42, 0, 8.4]]], black, false, true);
  for (const s of SIDES) t.skin([[[33, s * 3, 3.6], [32, s * 4.9, 3.6]], [[30, s * 3, 3.6], [30.4, s * 4.9, 3.6]]], black, false, true).face(36, s * 2.9, 3.2, 0.7, WHITE, "across", 1.2);
  t.pot([[0.5, 6.2], [0.5, 7.2]], STEEL, 20, 0, 8).bar([20, 0, 7.2], [26, 0, 7.6], 0.4, STEEL);
};

const rig: Template = (t) => {
  // For oil. Mostly there was water.
  const leg = (i: number, j: number, up: number): Spot => [i * (1.8 - up * 0.145), j * (1.8 - up * 0.145), up];
  t.block(0, 0, 4, 4, t.low, 0.5, TIMBER).block(-1.2, 1.2, 1.1, 1.1, 0.5, 1.5, RED);
  for (const i of SIDES) for (const j of SIDES) t.bar(leg(i, j, 0.4), leg(i, j, 9), 0.2, TIMBER);
  t.row(6, 1.6, 9, (up) => { for (const i of SIDES) t.bar(leg(i, 1, up), leg(i, -1, up), 0.13, TIMBER).bar(leg(1, i, up), leg(-1, i, up), 0.13, TIMBER); });
  t.row(5, 1.6, 7.52, (up) => { for (const i of SIDES) t.bar(leg(i, 1, up), leg(i, -1, up + 1.48), 0.09, STEEL).bar(leg(i, -1, up), leg(i, 1, up + 1.48), 0.09, STEEL).bar(leg(1, i, up), leg(-1, i, up + 1.48), 0.09, STEEL); });
  t.block(0, 0, 1.6, 1.6, 9, 9.2, TIMBER).gable(0, 0, 1.2, 1.2, 9.4, 10, RED, TIMBER).block(0, 0, 0.8, 0.8, 9.2, 9.5, STEEL).bar([0, 0, 0.5], [0, 0, 9], 0.14, STEEL);
};

const shaker: Template = (t, look) => {
  if (look === 0) {
    // A round block of flats that everybody thinks looks like a sugar shaker.
    const wall: Coat = ["#f7efe0", "balcony"];
    t.pot([[1.6, t.low], [1.6, 0.8]], ["#c9b48a", "precast"], 0, 0, 20).pot([[1.32, 0.8], [1.32, 8.4], [1.5, 8.5], [1.5, 8.8]], wall, 0, 0, 20).pot([[1.36, 8.8], [1.36, 9.2], [0.9, 9.5], [0.16, 9.6], [0.14, 10], [0, 10]], WHITE, 0, 0, 20);
    t.row(19, 1.1, 8.1, (up) => t.pot([[1.33, up], [1.45, up], [1.45, up + 0.09], [1.33, up + 0.09]], WHITE, 0, 0, 20));
    return;
  }
  if (look === 2) {
    // Eight sides of old brick, with a hat on.
    const brick: Coat = ["#d0633f", "brick"];
    t.pot([[1.25, t.low], [1.2, 0.5], [0.95, 6.2], [1.2, 6.6], [1.2, 8.2]], brick, 0, 0, 8).pot([[1.36, 8.2], [1.36, 8.4], [0.18, 9.5], [0.1, 10], [0, 10]], ["#6d7688", "roof"], 0, 0, 8);
    for (const up of [1.9, 3.9, 6]) t.pot([[1.2 - up * 0.02, up], [1.26 - up * 0.04, up + 0.05], [1.2 - up * 0.02, up + 0.2]], ["#f3dfb6", "plain"], 0, 0, 8);
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; for (const [up, r] of [[1, 1.07], [2.9, 0.98], [6.9, 1.11]] as const) t.block(Math.cos(a) * r, Math.sin(a) * r, 0.1, 0.36, up, up + 0.8, DARK, a); }
    return;
  }
  // A tank up on a trunk, with fins like a rocket.
  t.pot([[0.6, t.low], [0.5, 6.4], [1.55, 7.6], [1.55, 9.2], [0, 9.7]], ["#f8e3b0", "plaster"], 0, 0, 14).pot([[1.6, 8.2], [1.6, 8.7]], ["#3fb8a8", "plain"], 0, 0, 14).bar([0, 0, 9.6], [0, 0, 10], 0.1, WHITE);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; const c = Math.cos(a), s = Math.sin(a); t.bar([1.4 * c, 1.4 * s, t.low], [1.3 * c, 1.3 * s, 7.5], 0.22, ["#fff6e0", "plain"]); }
  for (const up of [2.4, 4.8]) t.pot([[1.3, up], [1.42, up], [1.42, up + 0.18], [0.5, up + 0.18]], ["#3fb8a8", "plain"], 0, 0, 12);
};

const needle: Template = (t, look) => {
  if (look === 1) {
    t.block(0, 0, 1.2, 1.2, t.low, 0.5, GREY).block(0, 0, 0.62, 0.62, 0.5, 9.99, WHITE).block(0, 0, 0.55, 3.2, 7, 7.7, WHITE).block(0.3, 0, 0.1, 0.2, 2, 7, YELLOW).block(0.3, 0, 0.1, 1.6, 7.25, 7.45, YELLOW);
    return;
  }
  // Somebody bought it for a hair salon. It still lights up.
  t.pot([[0.6, t.low], [0.5, 0.3], [0.3, 0.6]], GREY, 0, 0, 10).pot([[0.34, 0.5], [0.4, 3], [0.36, 6], [0.2, 8.4]], ["#e9f2f7", "plain"], 0, 0, 10).pot([[0.4, 8.3], [0.5, 8.5], [0.4, 8.7]], ["#3aa0f2", "plain"], 0, 0, 10).pot([[0.14, 8.6], [0.05, 10], [0, 10]], YELLOW, 0, 0, 7);
  for (const up of [2, 4, 6]) t.pot([[0.41, up], [0.48, up + 0.1], [0.41, up + 0.2]], ["#3aa0f2", "plain"], 0, 0, 10);
};

const capital: Template = (t) => {
  // Mostly under a lawn, with the biggest flagpole anybody could think of.
  t.stack([[t.low, bowl(13, 8, 0.4)], [0.3, bowl(12.4, 7.4, 0.4)], [1, bowl(7, 4.4, 0.4)]], GRASS);
  for (const s of SIDES) {
    t.path(steps(0, 1, 6).map((u): Spot => [s * (1 + 5 * u * u), -3.6 + 7.2 * u * 0.5 + 3.4 * (1 - (1 - u) ** 2) * 0.5, 0.9 - u * 0.4]), 0.24, ["#f4ede0", "precast"], 1.3);
    t.block(s * 4.4, 0, 2.6, 4, t.low, 0.95, ["#f4ede0", "window"]).block(s * 4.4, 0, 2.8, 4.2, 0.95, 1.1, ["#e06a4a", "roof"]).block(0, s * 3.2, 4, 1.4, t.low, 1.05, ["#f4ede0", "precast"]);
    t.row(8, -1.8, 1.8, (x) => t.block(x, s * 3.95, 0.2, 0.2, 0, 1.05, WHITE));
  }
  for (const i of SIDES) for (const j of SIDES) t.path([[i * 2.3, j * 1.7, 0.6], [i * 1.7, j * 1.25, 3.4], [i * 0.26, j * 0.2, 5.6]], 0.26, STEEL);
  t.block(0, 0, 0.75, 0.6, 5.4, 5.7, STEEL).bar([0, 0, 5.6], [0, 0, 10], 0.18, STEEL).block(1.05, 0, 1.9, 0.08, 8.7, 9.9, ["#2f4fa8", "plain"]).block(0.55, 0, 0.8, 0.1, 9.35, 9.85, RED).ball(1.5, 0, 9.3, 0.17, WHITE);
};

const beagle = (t: Toy, up: number, r: number): void => {
  // Not anybody else's face: ours, with its tongue out. Karts would go in under the chin.
  const tan: Coat = ["#d98a43", "plain"];
  const brown: Coat = ["#8a4f2b", "plain"];
  const cream: Coat = ["#fff3dc", "plain"];
  const black: Coat = ["#2b2430", "plain"];
  t.ball(0, 0, up, r, tan, [0.55, 1, 0.92]);
  for (const f of SIDES) {
    t.ball(f * r * 0.3, 0, up + r * 0.22, r * 0.62, cream, [0.55, 0.36, 1]).ball(f * r * 0.52, 0, up - r * 0.26, r * 0.44, cream, [0.6, 1.25, 0.72]).ball(f * r * 0.78, 0, up - r * 0.08, r * 0.17, black, [0.8, 1.3, 1]);
    for (const s of SIDES) t.ball(f * r * 0.45, s * r * 0.4, up + r * 0.2, r * 0.17, WHITE, [0.7, 1, 1.25]).ball(f * r * 0.54, s * r * 0.38, up + r * 0.19, r * 0.1, black, [0.7, 1, 1.2]);
    t.ball(f * r * 0.62, 0, up - r * 0.62, r * 0.2, ["#ff6f7d", "plain"], [0.5, 1, 1.3]);
  }
  for (const s of SIDES) t.ball(0, s * r * 1.02, up + r * 0.02, r * 0.42, brown, [0.5, 0.5, 1.5]);
};

const funfair: Template = (t, look) => {
  const colours: Coat[] = [["#ff5fa2", "plain"], ["#3ec1e0", "plain"], YELLOW, ["#7bd460", "plain"]];
  // Two stripy towers with the gate between them.
  for (const s of SIDES) {
    for (let i = 0; i < 6; i++) t.block(0, s * 2.2, 1.3, 1.3, i ? i * 1.15 : t.low, (i + 1) * 1.15, i % 2 ? WHITE : colours[look ? 1 : 0]!);
    t.block(0, s * 2.2, 1.6, 1.5, 6.9, 7.2, YELLOW).pot([[0.75, 7.2], [0.5, 8.1], [0.12, 8.7], [0.08, 9.1], [0, 9.1]], look ? RED : ["#3ec1e0", "plain"], 0, s * 2.2, 8).ball(0, s * 2.2, 9.2, 0.22, YELLOW);
  }
  beagle(t, 6.6, 1.95);
  t.block(0, 0, 0.7, 3.2, 3.6, 4.7, YELLOW);
  if (look) {
    // The old wooden roller coaster, all the way round.
    const rail = steps(0, 1, 26).map((u): Spot => {
      const a = u * Math.PI * 2;
      return [-0.2 + 7 * Math.cos(a), 2.7 * Math.sin(a), 2.2 + 1.5 * Math.sin(a * 4 + 1)];
    });
    for (const [x, y, up] of rail) if (Math.abs(x) > 1.2) t.bar([x, y, t.low], [x, y, up], 0.14, WHITE);
    t.path(rail.map(([x, y, up]): Spot => [x, y, Math.abs(x) < 1.2 && up < 2.6 ? 2.6 : up]), 0.3, WHITE, 0.16).path(rail.map(([x, y, up]): Spot => [x, y, up * 0.5]), 0.1, WHITE);
    for (const i of [2, 3, 4]) { const [x, y, up] = rail[i]!; t.block(x, y, 0.5, 0.5, up + 0.1, up + 0.6, RED); }
    return;
  }
  // A big wheel out the back and a helter-skelter.
  const spots = steps(0, 1, 16).map((u): Spot => [-4.6 + 2.6 * Math.cos(u * Math.PI * 2), 0, 3.6 + 2.6 * Math.sin(u * Math.PI * 2)]);
  for (const s of SIDES) t.path(spots.map(([x, , up]): Spot => [x, s * 0.35, up]), 0.12, WHITE).bar([-5.8, s * 0.8, t.low], [-4.6, s * 0.4, 3.6], 0.18, STEEL).bar([-3.4, s * 0.8, t.low], [-4.6, s * 0.4, 3.6], 0.18, STEEL);
  for (let i = 0; i < 8; i++) t.bar(spots[i]!, spots[i + 8]!, 0.08, WHITE).block(spots[i]![0], 0, 0.55, 0.8, spots[i]![2] - 0.5, spots[i]![2], colours[i % 4]!).block(spots[i + 8]![0], 0, 0.55, 0.8, spots[i + 8]![2] - 0.5, spots[i + 8]![2], colours[(i + 1) % 4]!);
  t.pot([[0.95, t.low], [0.55, 5]], ["#ff5fa2", "plain"], 4.8, 0, 10).pot([[0.9, 5], [0, 6.4]], YELLOW, 4.8, 0, 10);
  const slide = steps(0, 1, 26).map((u): Spot => { const a = u * Math.PI * 5; const r = 1.6 - u * 0.75; return [4.8 + r * Math.cos(a), r * Math.sin(a), 0.2 + u * 4.5]; });
  t.path(slide, 0.6, ["#3ec1e0", "plain"], 0.14);
};

const telecom: Template = (t) => {
  t.pot([[0.95, t.low], [0.95, 0.5], [0.42, 0.8], [0.32, 3.2]], GREY, 0, 0, 14).pot([[0.32, 3.1], [0.9, 3.5], [0.9, 3.9], [0.7, 4], [0.7, 4.3], [1, 4.4], [1, 4.75], [0.3, 5]], WHITE, 0, 0, 16).pot([[0.93, 3.55], [0.93, 3.8]], DARK, 0, 0, 16);
  t.pot([[0.26, 4.9], [0.22, 6.9]], WHITE, 0, 0, 8);
  for (const [i, up] of [5.2, 5.7, 6.2, 6.7].entries()) t.pot([[0.2, up], [0.5 - i * 0.05, up], [0.5 - i * 0.05, up + 0.12], [0.2, up + 0.12]], GREY, 0, 0, 10);
  for (let i = 0; i < 8; i++) t.ball(0.42 * Math.cos((i * Math.PI) / 4), 0.42 * Math.sin((i * Math.PI) / 4), 5.45 + (i % 3) * 0.5, 0.13, WHITE);
  t.pot([[0.14, 6.8], [0.1, 8.4]], RED, 0, 0, 6).pot([[0.1, 8.4], [0.03, 10], [0, 10]], WHITE, 0, 0, 6);
};

const roundel: Template = (t) => {
  // Seventeen floors of round hotel on the end of a point.
  const wall: Coat = ["#fff8ea", "balcony"];
  t.block(0, 0, 5.8, 5.8, t.low, 1, WHITE).pot([[1.75, 1], [1.75, 8.3]], wall, 0, 0, 20).pot([[1.75, 8.3], [2.1, 8.5], [2.1, 9.1], [1.6, 9.25], [1.6, 9.6], [0.4, 9.7], [0.2, 10], [0, 10]], WHITE, 0, 0, 20).pot([[2.13, 8.6], [2.13, 9]], DARK, 0, 0, 20);
  t.row(16, 1.3, 8.05, (up) => t.pot([[1.74, up], [1.9, up], [1.9, up + 0.13], [1.74, up + 0.13]], WHITE, 0, 0, 20));
};

const tower: Template = (t, look) => {
  const fin: Coat = ["#ffffff", "plain"];
  const curve = (long: number, wide: number, p = 0.6): Plan => oval(2, 2, 16).map(([x, y]) => [Math.sign(x) * Math.abs(x) ** p * (long / 2), Math.sign(y) * Math.abs(y) ** p * (wide / 2)]);
  if (look === 1) {
    // Two rounded ones back to back, one a bit taller.
    for (const [x, top] of [[-0.42, 10], [0.42, 9.6]] as const) t.stack([[t.low, curve(0.86, 1.4).map(([a, b]) => [a + x, b])], [top, curve(0.86, 1.4).map(([a, b]) => [a + x, b])]], ["#7fc4e8", "curtain"], WHITE);
    t.block(0, 0, 0.12, 1.5, 0, 9.8, fin).row(5, 1.6, 8.8, (up) => t.block(0, 0, 1.76, 1.46, up, up + 0.07, fin));
    return;
  }
  if (look === 2) {
    t.stack([[t.low, curve(1.5, 1)], [8.4, curve(1.4, 0.95)]], ["#d9f0fa", "balcony"], WHITE).stack([[8.3, curve(1.1, 0.8)], [9.2, curve(0.9, 0.7)]], ["#7fc4e8", "curtain"], WHITE);
    // The sail up the top.
    t.skin([[[-0.8, -0.06, 7], [0.1, -0.06, 10]], [[0.75, -0.06, 8.2], [0.75, -0.06, 8.7]]], fin, false, true).skin([[[-0.8, 0.06, 7], [0.1, 0.06, 10]], [[0.75, 0.06, 8.2], [0.75, 0.06, 8.7]]], fin, false, true);
    for (const s of SIDES) t.block(s * 0.72, 0, 0.1, 0.5, 0, 8.4, fin);
    return;
  }
  if (look === 3) {
    // Three petals that twist round each other on the way up.
    const petals = (up: number): Plan => Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const k = (1 - 0.34 * up) * (0.84 + 0.14 * Math.cos(3 * a));
      return [k * Math.cos(a + up * 1.1), k * Math.sin(a + up * 1.1) * 0.95];
    });
    t.stack([[t.low, petals(0)], ...steps(0, 0.94, 12).map((u): [number, Plan] => [u * 10, petals(u)])], ["#8fcbe6", "curtain"], WHITE).stack([[9.35, petals(0.94).map(([x, y]) => [x * 0.55, y * 0.55])], [10, petals(1).map(([x, y]) => [x * 0.4, y * 0.4])]], WHITE);
    t.pot([[1.2, t.low], [1.2, 0.5], [1, 0.6]], ["#f4ede0", "precast"], 0, 0, 16);
    return;
  }
  if (look === 4) {
    const blue: Coat = ["#5a97d4", "curtain"];
    const cut = (x: number, w: number): Plan => { const [a, b] = [w / 2, w / 2 - 0.22]; return [[x - b, -a], [x + b, -a], [x + a, -b], [x + a, b], [x + b, a], [x - b, a], [x - a, b], [x - a, -b]]; };
    for (const [x, w, top] of [[-0.45, 1.24, 10], [0.62, 1.08, 7.4]] as const) t.stack([[t.low, cut(x, w)], [top - 0.35, cut(x, w)]], blue, WHITE).stack([[top - 0.4, cut(x, w * 0.8)], [top, cut(x, w * 0.8)]], fin);
    return;
  }
  if (look === 5) {
    t.stack([[t.low, curve(1.5, 1.2, 0.35)], [8.3, curve(1.5, 1.2, 0.35)]], ["#4f8fd6", "curtain"], WHITE).stack([[8.3, curve(1.3, 1.02, 0.35)], [10, curve(1.2, 0.95, 0.35)]], ["#ffc72e", "duco"]);
    t.row(8, 1.2, 7.8, (up) => t.block(0, 0, 1.53, 1.23, up, up + 0.06, fin));
    for (const s of SIDES) t.block(0.32, s * 0.6, 0.12, 0.06, 4.6, 8.6, RED).block(s * 0.74, 0, 0.08, 0.3, 0, 8.3, fin);
    return;
  }
  t.stack([[t.low, ring(0, 0, 1.5, 1.2)], [9.4, ring(0, 0, 1.5, 1.2)]], GLASS, WHITE).block(0, 0, 0.8, 0.7, 9.4, 10, fin);
};

export const WORKS: Record<string, Template> = { chimney, stacks, mill, windmill, turbine, pier, stadium, poppet, dish, ship, jumbo, submarine, rig, shaker, needle, capital, funfair, telecom, roundel, tower };
