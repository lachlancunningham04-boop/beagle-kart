// What makes a house look like somebody lives there: a fence round it, a letterbox, a car on the
// drive, bins out for the morning, and whatever is down the back. The map knows none of this, so
// every garden is worked out from the house, its street and how far off next door is.

import { cornersOf } from "./buildings";
import type { Stand } from "./infrastructure";
import { Dice, holds, round, simplify } from "./geo";
import { Mask } from "./mask";
import type { Painting } from "./paint";
import type { Fronts } from "./regions";
import { within, type Site } from "./site";
import { paved, widthOf } from "./streets";
import type { Building, Environment, Fence, Point, TownFile } from "./types";

const VIEW = 95; // metres from the lap that a garden is worth having
const FENCING = 5200; // metres of it, the nearest first
const SIDE = 4.5; // the most garden a house gets down each side
const BACK = 13; // and behind
const KERBSIDE = 170; // cars left in the street

type Fences = NonNullable<TownFile["fences"]>;

/** Where nobody has looked into what people put up. */
const FRONTS: Record<Environment, Fronts> = {
  coast: [["picket", 3], ["render", 2], ["hedge", 2], ["open", 2]],
  bush: [["picket", 2], ["mesh", 2], ["rail", 2], ["open", 1]],
  outback: [["mesh", 4], ["wire", 3], ["sheet", 1], ["open", 2]],
  desert: [["render", 4], ["wire", 2], ["open", 2]],
  tropics: [["hedge", 3], ["render", 2], ["picket", 1], ["open", 2]],
  sunny: [["render", 5], ["drystone", 2], ["lace", 1]],
  green: [["hedge", 4], ["brick", 3], ["drystone", 1], ["picket", 1], ["open", 1]],
  snow: [["rail", 3], ["picket", 2], ["open", 3]],
};
const BACKS: Record<Environment, Fence> = { coast: "paling", bush: "paling", outback: "sheet", desert: "render", tropics: "paling", sunny: "render", green: "paling", snow: "rail" };

/** Things down the back, how much room each needs, and how many of these gardens have one. */
const YARD: Array<[what: string, r: number, often: number]> = [
  ["hoist", 2, 0.62], ["shed", 1.9, 0.5], ["trampoline", 2, 0.2], ["veggies", 1.5, 0.22], ["kennel", 0.8, 0.22], ["paddlepool", 1.1, 0.12], ["firewood", 1, 0.12],
];

export function homes(site: Site, buildings: Building[], { ground, bays }: Painting): { stands: Stand[]; fences: Fences } {
  const { survey, box, solid, taken, lines: tracks, kit } = site;
  const { environment } = survey;
  const dry = /outback|desert/.test(environment);
  const cold = environment === "snow";
  const dice = new Dice(site.dice.roll() * 2 ** 31);
  const stands: Stand[] = [];
  const fences: Fences = [];
  const count: Record<string, number> = {};
  let fenced = 0;

  const tar = new Mask(box, 1); // where people drive
  for (const w of survey.facts.ways.filter(paved)) for (const run of within(w.line, box)) tar.line(run, widthOf(w));
  const hard = new Mask(box, 1); // where nobody puts a fence
  for (const s of ground) {
    if (!/slab|brick|street|kerb|lot|path|water|pool|pitch|concrete|setts|dirt|ballast|softfall/.test(s.paint)) continue;
    if ("fill" in s) hard.fill(s.fill);
    else for (const run of within(s.line as Point[], box)) hard.line(run, s.width);
  }
  const used = new Mask(box, 1); // by something in this file
  for (const [x, y] of bays) used.disc(x, y, 2.6);

  const dryLand = (x: number, y: number) => survey.seaward(x, y) < -2;
  const put = (what: string, [x, y]: Point, r: number, turn: number, most: number, scale = 1, tint = dice.roll()) => {
    if ((count[what] ??= 0) >= most || !holds(box, x, y, -r) || solid.near(x, y, r) || hard.near(x, y, r * 0.8) || used.near(x, y, r) || tracks.near(x, y, r) || !dryLand(x, y)) return false;
    if (taken.near(x, y, r * 0.6) || site.gap(x, y).gap < r + 1.8) return false;
    count[what]!++;
    stands.push([what, x, y, turn, scale, tint]);
    used.disc(x, y, r);
    taken.disc(x, y, r);
    return true;
  };
  /** A car wherever people really leave them, which nothing else in here is allowed. */
  const leave = ([x, y]: Point, heading: number, what = "car", most = 400) => {
    const nose: Point[] = [-1.5, 0, 1.5].map((d) => [x + Math.cos(heading) * d, y + Math.sin(heading) * d]);
    if ((count[what] ??= 0) >= most) return false;
    if (!nose.every(([a, b]) => holds(box, a, b, -2) && !solid.near(a, b, 1.1) && !used.near(a, b, 1.1) && !tracks.near(a, b, 1.5) && site.gap(a, b).gap > 2.45) || !dryLand(x, y)) return false;
    count[what]!++;
    stands.push([what, x, y, heading + (dice.roll() < 0.3 ? Math.PI : 0), 1, what === "car" ? Math.floor(dice.roll() * 6) : dice.roll()]);
    for (const p of nose) used.disc(...p, 1.3), taken.disc(...p, 1.5);
    return true;
  };
  /** As much of a fence as there's room for. It stops for anything in the way and carries on after. */
  const fence = (of: Fence, tint: number, line: Point[]) => {
    let run: Point[] = [];
    const end = () => {
      const long = (run.length - 1) * 0.6;
      if (long > 1.5 && fenced < FENCING) {
        fences.push([of, tint, simplify(run, 0.12).map(([x, y]) => [round(x), round(y)])]);
        taken.line(run, 1);
        fenced += long;
      }
      run = [];
    };
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.6));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const [x, y] = [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n];
        const clear = holds(box, x, y, -1) && !solid.near(x, y, 0.1) && !hard.near(x, y, 0.2) && !tar.near(x, y, 1) && !tracks.near(x, y, 0.8) && site.gap(x, y).gap > 2.7 && dryLand(x, y);
        clear ? run.push([x, y]) : end();
      }
    }
    end();
  };

  const nearby = buildings.filter((b) => b.kind === "house" && b.fronts.length).map((b) => ({ b, far: site.gap(b.parts[0]![0], b.parts[0]![1]).gap })).filter(({ far }) => far < VIEW);
  const done = new Mask(box, 1); // fences already up, so next door shares one
  for (const { b } of nearby.sort((p, q) => p.far - q.far)) {
    const [part, side, gap] = b.fronts[0]!;
    const c = cornersOf(b.parts[part]!, b.turn);
    const [p, q] = [c[side]!, c[(side + 1) % 4]!];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const deep = b.parts[part]![side % 2 ? 2 : 3];
    if (long < 4 || deep < 4) continue;
    const [ux, uy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    /** So far along the front wall, and so far out from it. Less than 0 is behind it. */
    const at = (a: number, out: number): Point => [p[0] + ux * a + uy * out, p[1] + uy * a - ux * out];
    const outward = Math.atan2(-ux, uy);
    const facing = outward + Math.PI / 2; // turns a model's front to the street
    const roll = [...Array(8)].map(() => dice.roll());

    // How far to next door, and to whoever is over the back fence.
    const reach = (from: number, way: 1 | -1, most: number, spot: (d: number) => Point[]): [far: number, shared: boolean] => {
      for (let d = 0.8; d < most * 2; d += 0.6) {
        const spots = spot(from + way * d);
        if (spots.some((s) => done.near(...s, 0.5))) return [d, true];
        if (spots.some((s) => solid.near(...s, 0.3) || tar.near(...s, 1.5))) return [Math.min(most, d / 2), false];
      }
      return [most, false];
    };
    const [left, leftUp] = reach(0, -1, SIDE, (a) => [at(a, -1.5), at(a, -deep * 0.6)]);
    const [right, rightUp] = reach(long, 1, SIDE, (a) => [at(a, -1.5), at(a, -deep * 0.6)]);
    const [behind, behindUp] = reach(-deep, -1, BACK, (o) => [at(long * 0.25, o), at(long * 0.75, o)]);
    const [a0, a1, back] = [-left, long + right, -deep - behind];
    // Behind the footpath, wherever that is.
    let front = Math.min(gap, 14) - 2.1;
    for (let go = 0; go < 9 && hard.near(...at(long / 2, front), 0.4); go++) front -= 0.35;

    const terrace = b.style === "terrace" || (left < 1.2 && right < 1.2);
    const mix = kit.fronts ?? FRONTS[environment];
    let pick = roll[0]! * mix.reduce((t, [, often]) => t + often, 0);
    const of = mix.find(([, often]) => (pick -= often) < 0)?.[0] ?? "open";
    const rear = kit.back ?? BACKS[environment];
    if (front > 0.7 && of !== "open") {
      const line = [at(a0, terrace ? 0 : 0.4), at(a0, front), at(a1, front), at(a1, terrace ? 0 : 0.4)];
      fence(of, roll[1]!, line);
    }
    if (behind > 2.5) {
      const wing = -Math.min(2.2, deep * 0.3); // where the side fence meets the front of the house
      const line: Point[] = [];
      if (!leftUp && left > 0.9) line.push(at(a0, wing));
      line.push(at(a0, back));
      if (!behindUp) line.push(at(a1, back));
      if (!rightUp && right > 0.9) {
        if (behindUp) fence(rear, roll[2]!, line), line.splice(0);
        line.push(at(a1, back), at(a1, wing));
      }
      if (line.length > 1) fence(rear, roll[2]!, line);
      // A side gate across the narrow bit, on the side without the drive.
      const [w0, w1] = b.seed % 2 ? [long, a1] : [a0, 0];
      if (w1 - w0 > 1) fence(rear, roll[2]!, [at(w0, wing), at(w1, wing)]);
    }
    done.line([at(a0, 0), at(a0, back), at(a1, back), at(a1, 0)], 0.8);

    // The drive is where paint.ts put it.
    const drive = (b.seed % 2 ? 0.22 : 0.78) * long;
    const inwards = drive < long / 2 ? 1 : -1;
    if (gap >= 1.5 && gap <= 24) {
      if (gap > 7.6 && roll[3]! < 0.72) {
        const spot = at(drive, Math.max(2.9, Math.min(gap - 4.8, 3.2 + roll[4]! * 3)));
        roll[4]! < 0.16 ? leave(spot, outward, "ute", 26) : leave(spot, outward);
      } else if (roll[3]! > 0.93 && gap > 9) leave(at(drive, gap - 5.4), outward, roll[4]! < 0.5 ? "caravan" : "tinny", 14);
      put("letterbox", at(drive + inwards * 2.1, Math.max(0.8, front - 0.5)), 0.25, facing, 130, 1, roll[5]!);
      // Out for the truck in the morning, or down the side of the house.
      const bins = roll[6]! < 0.45 ? at(drive - inwards * 2.3, Math.max(0.9, front - 0.7)) : at(drive - inwards * (inwards > 0 ? drive + 0.9 : long - drive + 0.9), -1);
      if (put("wheelie", bins, 0.4, facing + (roll[7]! - 0.5) * 0.5, 120, 1, roll[7]!)) put("wheelie", [bins[0] + ux * 0.85, bins[1] + uy * 0.85], 0.35, facing + (roll[2]! - 0.5) * 0.6, 120, 1, (roll[7]! + 0.4) % 1);
    }

    // Along the front of the house, and one good thing on the lawn.
    if (front > 2.4) {
      for (let a = 0.9; a < long - 0.6; a += 1.5) {
        if (Math.abs(a - drive) < 2.1 || dice.roll() < (dry ? 0.75 : 0.35)) continue;
        put(dry || cold ? "stone" : dice.pick(["bush", "bush", "flowers", "fern"]), at(a, 0.8), 0.45, dice.roll() * 6, 150, dice.between(0.6, 0.95), Math.floor(dice.roll() * 5));
      }
      if (roll[1]! < 0.3) put(cold ? "firewood" : dice.pick(["gnome", "kidsbike", "flamingo", "birdbath", "tyreswan"]), at(drive + inwards * (3.4 + roll[2]! * 2), front * 0.55), 0.6, facing + roll[4]! - 0.5, 16);
    }
    // Rain off the roof, which is all some of them have to drink.
    if (roll[5]! < (dry ? 0.8 : /bush|tropics/.test(environment) ? 0.45 : 0.16)) put("rainwater", at(b.seed % 2 ? long + 1.5 : -1.5, -deep * 0.75), 1.1, facing, 60, 1, roll[6]!);
    if (behind > 4) {
      for (const [what, r, often] of YARD) {
        if (dice.roll() > often || (cold && what !== "shed" && what !== "firewood")) continue;
        for (let go = 0; go < 4; go++) {
          const [a, o] = [dice.between(a0 + r + 0.3, a1 - r - 0.3), dice.between(back + r + 0.3, -deep - r - 0.4)];
          const turn = what === "shed" ? facing + (dice.roll() < 0.5 ? 0 : Math.PI / 2) : dice.roll() * 6.28;
          if (a1 - a0 > r * 2 + 1 && put(what, at(a, o), r, turn, 70)) break;
        }
      }
    }
  }
  kerbside(site, buildings, tar, dice, leave);
  return { stands, fences };
}

/** Cars left along the street, wherever there is somebody to have left them. */
function kerbside(site: Site, buildings: Building[], tar: Mask, dice: Dice, leave: (at: Point, heading: number, what?: string) => boolean): void {
  const { survey, box, road } = site;
  const doors = new Mask(box, 4);
  for (const b of buildings) if (b.kind !== "works") for (const p of b.parts) doors.fill([cornersOf(p, b.turn, 9)]);
  const drives = new Mask(box, 1); // and nobody parks somebody else in
  for (const b of buildings) {
    if (b.kind !== "house" || !b.fronts.length) continue;
    const [part, side] = b.fronts[0]!;
    const c = cornersOf(b.parts[part]!, b.turn);
    const [p, q] = [c[side]!, c[(side + 1) % 4]!];
    const t = b.seed % 2 ? 0.22 : 0.78;
    const [x, y] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const far = b.fronts[0]![2] + 2;
    drives.line([[x, y], [x + ((q[1] - p[1]) / long) * far, y - ((q[0] - p[0]) / long) * far]], 3.4);
  }
  let left = KERBSIDE;
  const park = (x: number, y: number, heading: number) => {
    if (left > 0 && doors.near(x, y, 2) && !drives.near(x, y, 2.4) && leave([x, y], heading)) left--;
  };
  // Along the lap they are just over the fence.
  for (let s = 6; s < road.length; s += 6.2) {
    for (const side of [1, -1] as const) {
      if (dice.roll() > 0.4) continue;
      const p = site.beside(s, side, 3.1);
      if (!tar.near(p.x, p.y, 1.2)) park(p.x, p.y, p.heading);
    }
  }
  const streets = survey.facts.ways.filter((w) => /^(residential|tertiary|secondary|unclassified|living_street)$/.test(w.tags.highway ?? "") && paved(w) && !w.tags.bridge && !w.tags.tunnel);
  for (const w of streets) {
    const half = widthOf(w) / 2;
    for (const run of within(w.line, box)) {
      for (let i = 1; i < run.length; i++) {
        const [[ax, ay], [bx, by]] = [run[i - 1]!, run[i]!];
        const long = Math.hypot(bx - ax, by - ay);
        const along = Math.atan2(by - ay, bx - ax);
        for (let d = 9; d < long - 8; d += 6.4) {
          for (const side of [1, -1]) {
            if (dice.roll() > 0.3) continue;
            // With its outside wheels on the grass if the street is a narrow one.
            const off = side * (half - (half > 4 ? 1.05 : 0.1));
            const [x, y] = [ax + Math.cos(along) * d - Math.sin(along) * off, ay + Math.sin(along) * d + Math.cos(along) * off];
            const { gap } = site.gap(x, y);
            if (gap > 6 && gap < 120) park(x, y, along + (side > 0 ? 0 : Math.PI));
          }
        }
      }
    }
  }
}
