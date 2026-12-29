// The bridges people know, at their real size. Everything runs along the way landmarks.ts in
// packages/town says, and the road part comes from there too, so the karts and the picture agree.

import type { Batch } from "./kit";
import { CONCRETE, DEEP, GRANITE, SIDES, STEEL, at, bar, block, deck, skin4, stack, steps, truss, type Coat, type Room } from "./parts";
import { ring } from "./toy";

const WHITE: Coat = ["#f7f8f4", "plain"];
const PALE: Coat = ["#e6e3da", "plaster"];
type Bridge = (batch: Batch, room: Room) => void;

/** Two steel posts, for most of them. */
const posts = (batch: Batch, out: number, thick: number, coat: Coat) => (along: number, across: number, top: number) => {
  for (const s of SIDES) block(batch, along, across + s * out, thick, thick, -DEEP * 2, top, coat);
  block(batch, along, across, thick * 1.1, out * 2 + thick * 1.6, top - thick, top, coat);
};

const burdekin: Bridge = (batch, room) => {
  const silver: Coat = ["#b9c4cc", "plain"];
  deck(batch, "burdekinbridge", silver, room, (x, y, top) => {
    block(batch, x, y, 3.4, 13, -DEEP * 2, top, CONCRETE);
    block(batch, x, y, 4.4, 14.4, top - 2, top, CONCRETE);
  }, 76);
  // Ten humps of steel, one after another.
  for (let i = 0; i < 10; i++) {
    const mid = -342 + i * 76;
    const xs = steps(mid - 37, mid + 37, 8);
    truss(batch, xs, (x) => 31.8 - (6.4 * (x - mid) ** 2) / 1369, () => 20, 6.6, silver, 1, (x) => Math.abs(x - mid) < 34);
  }
};

const gateway: Bridge = (batch, room) => {
  deck(batch, "gatewaybridge", PALE, room, (x, y, top) => {
    for (const s of SIDES) stack(batch, [[-DEEP * 2, ring(x, y + s * 6.6, 7, 9)], [top, ring(x, y + s * 6.6, 5, 8)]], PALE);
  }, 77, (x) => Math.abs(x) < 120);
  // It gets thicker where it has to hold up the long part in the middle.
  for (const s of SIDES) for (const side of SIDES) {
    const xs = steps(20, 236, 12);
    const low = (x: number) => 60 - (x > 130 ? (x - 130) * 0.074 : 0) - 13 * Math.exp(-(((x - 130) / 46) ** 2)) - 2;
    const top = (x: number) => (x < 130 ? 65 - (x / 130) * 2 : 63 - ((x - 130) / 270) * 20) - 3;
    for (const y of [2, 11.4]) skin4(batch, [xs.map((x) => at([side * x, s * y, top(x)])), xs.map((x) => at([side * x, s * y, low(x)]))], PALE, false, true);
    skin4(batch, [xs.map((x) => at([side * x, s * 2, low(x)])), xs.map((x) => at([side * x, s * 11.4, low(x)]))], PALE, false, true);
  }
};

const grafton: Bridge = (batch, room) => {
  // Trains went underneath and cars over the top.
  const brown: Coat = ["#9aa3a0", "plain"];
  deck(batch, "graftonbridge", brown, room, (x, y, top) => {
    for (const s of SIDES) stack(batch, [[-DEEP * 2, ring(x, y + s * 3.6, 4.6)], [top, ring(x, y + s * 3.6, 3.4)]], CONCRETE);
    block(batch, x, y, 1.4, 6, top * 0.3, top, CONCRETE);
  }, 65);
  for (let i = 0; i < 6; i++) {
    const mid = -162 + i * 65;
    truss(batch, steps(mid - 31, mid + 31, 6), (x) => 23.6 - Math.abs(x - mid) * 0.06, () => 15.4, 5.6, brown, 0.8, (x) => Math.abs(x - mid) < 28);
  }
};

const gladesville: Bridge = (batch, room) => {
  const up = (x: number) => 37.4 - 35.4 * (x / 155) ** 2;
  deck(batch, "gladesvillebridge", PALE, room, (x, y, top) => {
    const from = Math.abs(x) < 150 ? up(x) - 1 : -DEEP * 2;
    if (top - from > 1.5) for (const s of SIDES) block(batch, x, y + s * 7, 1.6, 6, from, top, PALE);
  }, 29);
  // One jump, and nothing in the water.
  const xs = steps(-155, 155, 24);
  for (const s of SIDES) {
    const row = (x: number) => {
      const thick = 3.6 + Math.abs(x / 155) * 2;
      return ([[2.4, 0], [11.4, 0], [11.4, -thick], [2.4, -thick]] as const).map(([y, z]) => at([x, s * y, up(x) + z]));
    };
    skin4(batch, xs.map(row), PALE, true, true);
  }
  for (const x of [-155, 155]) if (room(x, 0, 14)) block(batch, x, 0, 16, 28, -DEEP * 2, 5, GRANITE);
};

/** Cables fanned out from a tower, each side of it. */
const fan = (batch: Batch, x: number, y: number, top: number, count: number, reach: number, foot: (x: number) => number, across: number, coat: Coat, down = 2.6): void => {
  for (const way of SIDES) for (let i = 1; i <= count; i++) {
    const on = x + way * (reach * (i / count));
    bar(batch, [x, y, top - (count - i) * down], [on, across, foot(on)], 0.35, coat);
  }
};

const anzac: Bridge = (batch, room) => {
  const road = (x: number) => 31 - Math.max(0, Math.abs(x) - 172) * 0.07 - (Math.min(172, Math.abs(x)) / 172) * 3;
  deck(batch, "anzacbridge", PALE, room, posts(batch, 9, 3, PALE), 50, (x) => Math.abs(x) < 200);
  for (const x of [-172, 172]) {
    for (const s of SIDES) {
      if (room(x, s * 18, 4)) bar(batch, [x, s * 15, -DEEP * 2], [x, s * 19.4, 30], 6, PALE);
      bar(batch, [x, s * 19.4, 29], [x, s * 3, 84], 5, PALE);
      bar(batch, [x, s * 1.8, 82], [x, s * 1.6, 120], 3.6, PALE);
      fan(batch, x, 0, 117, 12, 158, (n) => road(n) + 1, s * 15.4, WHITE);
    }
    block(batch, x, 0, 6.6, 40, 24, 28, PALE);
    bar(batch, [x, 0, 119], [x, 0, 128], 0.5, WHITE);
  }
};

const bolte: Bridge = (batch, room) => {
  deck(batch, "bolte", PALE, room, posts(batch, 8, 5, PALE), 55, (x) => Math.abs(x) < 60);
  // The two big towers don't hold anything up. They just look good.
  for (const s of SIDES) if (room(0, s * 24, 5)) {
    stack(batch, [[-DEEP * 2, ring(0, s * 24, 9, 6)], [138, ring(0, s * 24, 8, 5)], [140, ring(0, s * 24, 6, 3)]], ["#cfd3d6", "precast"]);
    block(batch, 0, s * 24, 1, 7, 6, 132, ["#aab2ba", "plain"]);
  }
};

const westgate: Bridge = (batch, room) => {
  const road = (x: number) => 58 - (Math.min(300, Math.abs(x)) / 300) * 5 - (Math.max(0, Math.abs(x) - 300) / 320) * 19;
  deck(batch, "westgate", PALE, room, (x, y, top) => {
    stack(batch, [[-DEEP * 2, ring(x, y, 5, 12)], [top - 4, ring(x, y, 4, 10)], [top, ring(x, y, 4, 22)]], PALE);
  }, 67, (x) => Math.abs(x) < 130);
  for (const x of [-168, 168]) {
    block(batch, x, 0, 4, 3, road(x), 104, ["#dfe6ea", "plain"]);
    fan(batch, x, 0, 102, 2, 146, (n) => road(n) + 0.6, 0, ["#ffc72e", "plain"], 22);
  }
};

/** Low old stone ones with round holes underneath. */
const stone = (what: string, half: number, arches: number, coat: Coat): Bridge => (batch, room) => {
  deck(batch, what, coat, room);
  const each = (half * 2) / arches;
  const r = each * 0.4;
  const spring = 5 - Math.min(4.6, r);
  for (let i = 0; i < arches; i++) {
    const mid = -half + (i + 0.5) * each;
    // Up one side of the hole, over the top and down the other.
    const hole = steps(0, 1, 8).map((u) => ({ x: mid - r * Math.cos(u * Math.PI), up: spring + Math.min(4.6, r) * Math.sin(u * Math.PI) }));
    const edge = [{ x: mid - each / 2, up: -DEEP }, { x: mid - r, up: -DEEP }, ...hole, { x: mid + r, up: -DEEP }, { x: mid + each / 2, up: -DEEP }];
    for (const s of SIDES) skin4(batch, [edge.map(({ x }) => at([x, s * 4.5, 6.4])), edge.map(({ x, up }) => at([x, s * 4.5, up]))], coat, false, true);
    skin4(batch, [hole.map(({ x, up }) => at([x, 4.5, up])), hole.map(({ x, up }) => at([x, -4.5, up]))], coat, false, true);
    for (const e of SIDES) skin4(batch, [[at([mid + e * r, 4.5, spring]), at([mid + e * r, -4.5, spring])], [at([mid + e * r, 4.5, -DEEP]), at([mid + e * r, -4.5, -DEEP])]], coat, false, true);
    if (i) for (const s of SIDES) if (room(mid - each / 2, s * 5.6, 1.4)) stack(batch, [[-DEEP, [[mid - each / 2 - 1.5, s * 4.4], [mid - each / 2, s * 6.8], [mid - each / 2 + 1.5, s * 4.4]].sort((a, b) => s * (a[0]! - b[0]!)) as Array<[number, number]>], [4, [[mid - each / 2 - 1.5, s * 4.4], [mid - each / 2, s * 6.8], [mid - each / 2 + 1.5, s * 4.4]].sort((a, b) => s * (a[0]! - b[0]!)) as Array<[number, number]>]], coat);
  }
  for (const x of [-half, half]) for (const s of SIDES) if (room(x, s * 4.6, 1)) block(batch, x, s * 4.6, 1.6, 1.4, 5, 9, GRANITE);
};

export const BRIDGES: Record<string, Bridge> = {
  burdekinbridge: burdekin,
  gatewaybridge: gateway,
  graftonbridge: grafton,
  gladesvillebridge: gladesville,
  anzacbridge: anzac,
  bolte,
  westgate,
  rossbridge: stone("rossbridge", 21, 3, ["#e2bd85", "ashlar"]),
  richmondbridge: stone("richmondbridge", 24, 4, ["#dba873", "ashlar"]),
};
