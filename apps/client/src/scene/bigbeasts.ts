// Big animals: the farm, the bush and a few that are neither. See clay.ts.

import { TAU, type Clay, type Shape, type Spot } from "./clay";

const pick = <T>(list: readonly T[], look: number): T => list[look % list.length]!;
const LEAN = -0.6; // turns the front end of anything on four legs round to the road

/** A smile under a nose. */
const grin = (c: Clay, y: number, z: number, r: number, paint = "#4a2430") => c.hoop(paint, [0, y, z], r, r * 0.16, [0, 0, Math.PI], Math.PI);

interface Four {
  coat: string;
  feet?: string;
  long: number; // of the body, nose end at +x
  high: number; // middle of the body
  fat: number;
  leg?: number; // how thick
  head: Spot;
  neck?: number;
  tail?: (c: Clay) => void;
  face: (c: Clay) => void; // looking the way +z goes, with its middle at 0, 0, 0
  wool?: (c: Clay) => void;
}

/** Anything that stands on four legs. */
function four(c: Clay, { coat, feet = "#4a3a36", long, high, fat, leg = 0.55, head, neck = fat * 0.6, tail, face, wool }: Four): void {
  c.within({ turn: [0, LEAN, 0] }, () => {
    c.hose(coat, [[-long / 2, high, 0], [0, high - 0.1, 0], [long / 2, high + 0.1, 0]], [fat * 0.55, fat * 0.95, fat, fat * 0.95, fat * 0.6], 8, 10);
    for (const x of [-long * 0.34, long * 0.36]) c.both((s) => {
      c.limb(coat, [x, high, s * fat * 0.55], [x, 0.9, s * fat * 0.6], leg * 1.4, leg);
      c.drum(feet, [x + 0.1, 0.45, s * fat * 0.6], leg * 1.02, leg * 1.2, 0.9, undefined, 8);
    });
    c.limb(coat, [long * 0.38, high + fat * 0.2, 0], [head[0], head[1], head[2]], neck * 1.15, neck * 0.85);
    tail?.(c);
    wool?.(c);
    c.within({ at: head, turn: [0, 0.75, 0] }, () => face(c));
  });
}

const cow: Shape = (c, look) => {
  const [coat, spots] = pick([["#ffffff", "#2b2f3a"], ["#fff3dd", "#a4562a"], ["#c98a4a", "#fff3dd"]] as const, look);
  four(c, {
    coat, long: 6.6, high: 4.2, fat: 2.1, head: [4.2, 6.2, 0],
    tail: () => c.hose(coat, [[-3.4, 4.9, 0], [-4.3, 4, 0], [-4.2, 2.2, 0]], 0.17).ball(spots, [-4.2, 2, 0], [0.4, 0.6, 0.4]),
    wool: () => {
      for (const [x, y, z, r] of [[-1.4, 4.7, 1.75, 1.05], [1.3, 3.8, 1.9, 0.8], [-0.4, 6, 0.4, 1.2], [-2.7, 3.7, 1.5, 0.6], [0.4, 4.4, -1.95, 1.2]] as const) c.ball(spots, [x, y, z], [r, r * 0.9, 0.42]);
      c.ball("#ffa6b8", [-1.6, 2.3, 0], [0.95, 0.7, 0.85]);
    },
    face: () => {
      c.ball(coat, [0, 0, 0], [1.45, 1.65, 1.35]).ball(spots, [-0.75, 0.6, 0.5], [0.85, 0.95, 0.9]);
      c.ball("#ffa6b8", [0, -0.95, 0.95], [1.2, 0.85, 0.95]);
      c.both((s) => c.ball("#a34a62", [s * 0.45, -0.85, 1.82], 0.17).ball(coat, [s * 1.85, 0.5, -0.1], [0.75, 0.38, 0.25], [0, 0, s * -0.3]).cone("#fff3cf", [s * 0.85, 1.75, 0], 0.25, 0.9, [0, 0, -s * 0.4]));
      c.eyes([0, 0.45, 1.15], 0.62, 0.45);
      grin(c, -1.05, 1.72, 0.5);
    },
  });
  return [3.5, 7.7, 2.35, 1.4];
};

const bull: Shape = (c, look) => {
  const coat = pick(["#8a3f26", "#3d3a44", "#d9c8ac"], look);
  four(c, {
    coat, long: 7, high: 4.5, fat: 2.5, leg: 0.68, head: [4.3, 5.6, 0],
    tail: () => c.hose(coat, [[-3.6, 5.2, 0], [-4.6, 4.6, 0], [-4.4, 2.6, 0]], 0.18).ball("#2b2430", [-4.4, 2.4, 0], [0.42, 0.65, 0.42]),
    wool: () => c.ball(coat, [1.9, 6.5, 0], [1.7, 1.5, 1.5]), // the hump
    face: () => {
      c.ball(coat, [0, 0, 0], [1.6, 1.7, 1.4]).ball("#e6bfa0", [0, -1, 0.95], [1.2, 0.85, 0.95]);
      c.hoop("#ffd34a", [0, -1.55, 1.7], 0.5, 0.11);
      c.both((s) => c.ball("#5a2a22", [s * 0.45, -0.9, 1.85], 0.19).hose("#fff3cf", [[s * 1.1, 1, 0], [s * 2.6, 1.2, 0], [s * 3, 2.6, 0.2]], [0.42, 0.32, 0.06], 7).ball(coat, [s * 1.8, 0.4, -0.1], [0.65, 0.32, 0.25], [0, 0, s * 0.35]));
      c.eyes([0, 0.35, 1.2], 0.66, 0.42);
      c.both((s) => c.box("#2b2430", [s * 0.7, 0.92, 1.45], [0.85, 0.2, 0.2], [0, 0, s * 0.35]));
    },
  });
  return [3.5, 7.2, 2.4, 1.5];
};

const sheep: Shape = (c, look) => {
  const [wool, skin] = pick([["#fff8e8", "#3a3442"], ["#ffffff", "#f2d3b0"], ["#4a4450", "#e8dccb"]] as const, look);
  four(c, {
    coat: wool, feet: skin, long: 5.6, high: 4.3, fat: 2, leg: 0.42, head: [3.6, 6, 0],
    wool: () => {
      for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) {
        const a = ((k + (i % 2) / 2) / 7) * TAU;
        c.ball(wool, [-2.6 + i * 1.7, 4.5 + 1.75 * Math.cos(a), 1.75 * Math.sin(a)], 1.15);
      }
      c.ball(wool, [-3.9, 5, 0], 0.75);
    },
    face: () => {
      c.ball(skin, [0, -0.2, 0.3], [1.15, 1.5, 1.2]);
      for (const [x, y] of [[-0.8, 1], [0, 1.4], [0.8, 1], [-1.2, 0.4], [1.2, 0.4]] as const) c.ball(wool, [x, y, -0.1], 0.85);
      c.both((s) => {
        c.ball(skin, [s * 1.75, 0.1, 0], [0.75, 0.32, 0.25], [0, 0, -s * 0.4]);
        c.hose("#d9b483", Array.from({ length: 9 }, (_, i): Spot => { const a = -0.6 + i * 0.85; const r = 1.15 - i * 0.09; return [s * (1.45 + i * 0.11), 0.4 + r * Math.cos(a), -0.2 - r * Math.sin(a) * -1]; }), [0.46, 0.42, 0.3, 0.12], 16);
      });
      c.eyes([0, 0.1, 1.15], 0.5, 0.4);
      c.ball("#f0909c", [0, -0.9, 1.4], [0.35, 0.22, 0.2]);
      grin(c, -1.05, 1.35, 0.34, skin === "#3a3442" ? "#ffffff" : "#4a2430");
    },
  });
  return [2.95, 7.7, 2.0, 1.5];
};

const horse: Shape = (c, look) => {
  const [coat, mane] = pick([["#a4562a", "#3a2a26"], ["#e8dccb", "#ffffff"], ["#5a3a2e", "#1f1a22"], ["#e0a468", "#fff3cf"]] as const, look);
  four(c, {
    coat, long: 5.8, high: 4.9, fat: 1.65, leg: 0.42, neck: 1.05, head: [4, 8.4, 0],
    tail: () => c.hose(mane, [[-3, 5.6, 0], [-4.2, 5.4, 0], [-4.5, 3.6, 0], [-4.1, 2.2, 0]], [0.3, 0.6, 0.55, 0.1]),
    wool: () => c.hose(mane, [[1.6, 6.6, 0], [2.4, 7.6, 0], [3, 8.8, 0], [3.4, 9.6, 0]], [0.3, 0.6, 0.6, 0.3], 9, 7, 0.6),
    face: () => {
      c.ball(coat, [0, 0.2, 0], [1.1, 1.3, 1.15]).ball(coat, [0, -0.95, 1.15], [0.85, 0.8, 1.25], [0.5, 0, 0]);
      c.ball(mane, [0, 1.15, 0.5], [0.5, 0.7, 0.75]);
      c.both((s) => c.cone(coat, [s * 0.6, 1.65, -0.1], 0.32, 1.1, [0, 0, -s * 0.2]).ball("#3a2430", [s * 0.36, -1.1, 2.25], 0.13));
      c.eyes([0, 0.35, 0.95], 0.62, 0.42);
      grin(c, -1.4, 2.12, 0.36);
    },
  });
  return [3.3, 9.6, 2.25, 1.1];
};

const camel: Shape = (c, look) => {
  const coat = pick(["#d9a45e", "#c98a4a"], look);
  four(c, {
    coat, feet: "#a86f45", long: 5.6, high: 5, fat: 1.7, leg: 0.4, neck: 0.75, head: [4.9, 8.4, 0],
    tail: () => c.hose(coat, [[-2.9, 5.4, 0], [-3.7, 4.6, 0], [-3.6, 3.4, 0]], 0.17),
    wool: () => {
      for (const x of look % 2 ? [0] : [-1.5, 1.2]) c.cone("#b8803f", [x, 7.2, 0], 1.35, 2.6).ball("#b8803f", [x, 6.8, 0], [1.4, 1.2, 1.2]);
      c.box(pick(["#f4483f", "#19b8ac"], look), [-0.15, 5.9, 0], [1.4, 1.6, 3.5]);
    },
    face: () => {
      c.ball(coat, [0, 0, 0.2], [0.95, 1, 1.1]).ball("#e6bf82", [0, -0.45, 1.3], [0.85, 0.65, 0.8]);
      c.both((s) => c.ball(coat, [s * 0.95, 0.75, -0.2], [0.26, 0.42, 0.2]).ball("#3a2430", [s * 0.26, -0.2, 2.02], 0.1));
      c.eyes([0, 0.5, 0.85], 0.5, 0.42, "#fff6e0");
      grin(c, -0.6, 1.98, 0.35);
    },
  });
  return [4.0, 9.4, 2.8, 1];
};

const wombat: Shape = (c, look) => {
  const coat = pick(["#8a6a50", "#6f5a50"], look);
  four(c, {
    coat, long: 5.2, high: 3, fat: 2.6, leg: 0.85, head: [3, 4, 0], neck: 2,
    face: () => {
      c.ball(coat, [0, 0.3, 0.2], [2.1, 1.9, 1.9]);
      c.ball("#3a2f34", [0, 0.1, 2.05], [0.75, 0.55, 0.4]);
      c.both((s) => c.ball(coat, [s * 1.45, 1.95, 0], [0.6, 0.7, 0.35], [0, 0, -s * 0.4]).ball("#e6b8a8", [s * 1.45, 1.95, 0.25], [0.35, 0.45, 0.2]).limb("#ffffff", [s * 0.5, -0.3, 2], [s * 2, -0.1, 1.9], 0.05));
      c.eyes([0, 0.85, 1.7], 0.85, 0.4);
      grin(c, -0.5, 1.98, 0.5);
    },
  });
  return [2.6, 6.1, 1.8, 2];
};

const devil: Shape = (c, look) => {
  const coat = pick(["#2f2c38", "#3f3540"], look);
  four(c, {
    coat, feet: "#1f1c26", long: 5, high: 3.1, fat: 1.7, leg: 0.6, head: [3.2, 4.8, 0], neck: 1.4,
    tail: () => c.hose(coat, [[-2.6, 3.4, 0], [-4, 3.8, 0], [-5, 3, 0]], [0.6, 0.45, 0.1]),
    wool: () => c.ball("#ffffff", [2.7, 3.2, 0], [0.6, 0.9, 1.5]),
    face: () => {
      c.ball(coat, [0, 0.35, 0], [1.7, 1.45, 1.4]);
      c.ball("#b8303f", [0, -0.75, 0.95], [1.2, 0.85, 0.9]);
      c.ball(coat, [0, 0.1, 1.05], [1.15, 0.7, 1.05]).ball(coat, [0, -1.35, 0.85], [1.1, 0.42, 1]);
      c.ball("#ff8fa0", [0, 0.35, 2.05], [0.35, 0.28, 0.25]);
      for (const x of [-0.75, -0.3, 0.3, 0.75]) c.cone("#ffffff", [x, -0.6, 1.75 - Math.abs(x) * 0.4], 0.14, 0.5, [Math.PI, 0, 0]).cone("#ffffff", [x, -1, 1.65 - Math.abs(x) * 0.4], 0.12, 0.4);
      c.both((s) => c.ball("#ff9aa0", [s * 1.35, 1.7, -0.1], [0.62, 0.72, 0.25], [0, 0, -s * 0.4]));
      c.eyes([0, 0.95, 1.05], 0.7, 0.4);
    },
  });
  return [2.6, 6.1, 1.8, 1.7];
};

const crocodile: Shape = (c, look) => {
  const [coat, belly] = pick([["#5f9a3f", "#e6e6a0"], ["#3f8a6a", "#f0e6b0"], ["#8a9a3f", "#fff3cf"]] as const, look);
  // Up on its tail with its mouth open, because lying down it's only a log.
  c.hose(coat, [[-5, 0.7, -1.4], [-3, 0.8, -1.6], [-0.8, 1.6, -0.6], [0, 4, 0], [0, 6.6, 0]], [0.15, 0.8, 1.7, 2, 1.7, 1.3], 16, 10);
  c.ball(belly, [0, 3.9, 0.75], [1.5, 2.9, 1.45]);
  c.both((s) => {
    c.limb(coat, [s * 1.2, 1.7, 0.4], [s * 2, 0.4, 1.4], 0.95, 0.6).ball(coat, [s * 2, 0.35, 2], [0.75, 0.35, 1.1]);
    c.hose(coat, [[s * 1.4, 5.6, 0.2], [s * 2.9, 5, 0.8], [s * 3.2, 6.4 + s * 0.4, 1.4]], [0.55, 0.42, 0.4]);
  });
  for (let i = 0; i < 5; i++) c.cone("#3f6f2f", [0, 2.4 + i * 1.1, -1.95 + i * 0.12], 0.42, 0.9, [-1.3, 0, 0]);
  c.ball(coat, [0, 7.4, 0], [1.45, 1.2, 1.4]);
  c.within({ at: [0, 7.6, 0.6], turn: [-0.42, 0, 0] }, () => {
    c.soft(coat, [0, 0.3, 1.9], [1.8, 0.75, 4], 0.3).ball(coat, [0, 0.75, 3.6], [0.6, 0.4, 0.45]);
    for (let i = 0; i < 5; i++) c.both((s) => c.cone("#ffffff", [s * 0.75, -0.25, 0.9 + i * 0.68], 0.17, 0.55, [Math.PI, 0, 0]));
  });
  c.within({ at: [0, 7, 0.6], turn: [0.3, 0, 0] }, () => {
    c.soft(coat, [0, 0, 1.7], [1.7, 0.55, 3.6], 0.25).box("#e8606a", [0, 0.3, 1.7], [1.3, 0.1, 3.1]);
    for (let i = 0; i < 4; i++) c.both((s) => c.cone("#ffffff", [s * 0.7, 0.5, 1.1 + i * 0.68], 0.16, 0.45));
  });
  c.both((s) => c.ball(coat, [s * 0.72, 8.55, 0.35], 0.62));
  c.eyes([0, 8.75, 0.7], 0.72, 0.5);
  return [0, 8.7, -0.4, 1.3];
};

const frog: Shape = (c, look) => {
  const [coat, belly] = pick([["#5fce3a", "#f0ffd0"], ["#2fb58a", "#fff3cf"], ["#ffb02e", "#fff3cf"]] as const, look);
  c.ball(coat, [0, 3.2, -0.3], [3, 3.1, 2.6]).ball(belly, [0, 2.7, 0.7], [2.3, 2.4, 2]);
  c.ball(coat, [0, 5.8, 0.3], [2.9, 1.9, 2.1]);
  c.both((s) => {
    c.ball(coat, [s * 2.7, 1.6, -0.3], [1.5, 1.7, 2.2], [0, s * 0.4, s * 0.3]);
    c.ball(coat, [s * 1.7, 7.5, 0.4], 1.05);
    c.limb(coat, [s * 1.8, 3.6, 1.2], [s * 1.9, 0.6, 2.4], 0.6, 0.42);
    for (const d of [-0.6, 0, 0.6]) c.ball("#ff8b2b", [s * 1.9 + d, 0.28, 2.9 - Math.abs(d) * 0.4], 0.32).ball("#ff8b2b", [s * 3.2 + d * 1.1, 0.28, 1.9 - Math.abs(d) * 0.3], 0.36);
  });
  c.eyes([0, 7.7, 0.9], 1.7, 0.85);
  c.hoop("#2f6a2a", [0, 6.6, 1.75], 1.7, 0.11, [0.35, 0, Math.PI + 0.5], Math.PI - 1);
  return [0, 7.5, 0, 1.5];
};

const kangaroo: Shape = (c, look) => {
  const [coat, belly] = pick([["#c98a5a", "#f7e2c4"], ["#a4705a", "#f2dcc8"], ["#9a9aa6", "#ececf0"]] as const, look);
  c.hose(coat, [[-0.3, 1.8, -0.4], [0, 4, -0.2], [0, 6.2, 0.2], [0, 7.2, 0.4]], [1.7, 2.1, 1.3, 0.8], 10, 10);
  c.ball(belly, [0, 3.6, 0.75], [1.5, 2.1, 1.3]);
  c.hose(coat, [[-0.4, 1.8, -1.2], [-2.6, 0.7, -2], [-5, 0.5, -1.6]], [1, 0.65, 0.25], 9);
  c.both((s) => {
    c.ball(coat, [s * 1.7, 2, 0.1], [0.95, 1.9, 1.6]).ball(coat, [s * 1.9, 0.4, 1.4], [0.6, 0.42, 1.9]);
    if (look % 2) c.hose(coat, [[s * 1.1, 5.9, 0.4], [s * 2.3, 5.2, 1], [s * 2.2, 6.6, 1.9]], [0.42, 0.36]).ball(pick(["#f4483f", "#3aa0f2"], look >> 1), [s * 2.2, 6.9, 2.1], [0.85, 0.9, 0.85]);
    else c.hose(coat, [[s * 1, 5.8, 0.6], [s * 1.7, 4.9, 1.4], [s * 0.8, 4.8, 2]], [0.4, 0.3]);
    c.ball(coat, [s * 0.75, 9.9, 0], [0.36, 1.15, 0.26], [0, 0, -s * 0.3]).ball("#f0a8a0", [s * 0.75, 9.9, 0.17], [0.2, 0.85, 0.18], [0, 0, -s * 0.3]);
  });
  // Somebody's in the pouch.
  c.hose("#e6c8a4", [[-1.2, 3.8, 1.75], [0, 3.4, 2.15], [1.2, 3.8, 1.75]], 0.22);
  if (!(look % 2)) c.ball(coat, [0, 4.4, 1.9], 0.72).eyes([0, 4.55, 2.4], 0.3, 0.24).both((s) => c.ball(coat, [s * 0.45, 5.2, 1.8], [0.18, 0.5, 0.14], [0, 0, -s * 0.3]));
  c.ball(coat, [0, 8, 0.6], [1.15, 1.2, 1.2]).ball(belly, [0, 7.6, 1.6], [0.75, 0.6, 0.9]).ball("#3a2a2e", [0, 7.95, 2.35], [0.4, 0.28, 0.25]);
  c.eyes([0, 8.4, 1.3], 0.6, 0.44);
  grin(c, 7.5, 2.3, 0.32);
  return [0, 9.1, 0.5, 1.1];
};

const koala: Shape = (c, look) => {
  const coat = pick(["#9aa3b5", "#8a8f9f", "#b0a8a4"], look);
  c.ball(coat, [0, 2.9, 0], [2.5, 2.8, 2.2]).ball("#f4f2f0", [0, 3, 0.9], [1.6, 2, 1.5]);
  c.ball(coat, [0, 6.9, 0.2], [2.4, 2.1, 2]);
  c.both((s) => {
    for (const [x, y, r] of [[2.7, 8, 1.15], [3.2, 7.3, 0.8], [2.3, 8.6, 0.75]] as const) c.ball(coat, [s * x, y, 0], [r, r, 0.75]);
    c.ball("#f7e4e6", [s * 2.7, 7.9, 0.45], [0.75, 0.8, 0.5]);
    c.ball(coat, [s * 1.7, 0.9, 1.1], [1.1, 0.9, 1.7]).ball("#4a4450", [s * 1.7, 0.9, 2.6], [0.62, 0.6, 0.25]);
    c.hose(coat, [[s * 1.8, 4.6, 0.4], [s * 2.6, 3.4, 1.3], [s * 1.3, 3.2, 2.2]], [0.75, 0.62]);
  });
  c.ball("#2b2832", [0, 6.6, 2.15], [0.62, 0.95, 0.42]);
  c.eyes([0, 7.3, 1.8], 1.05, 0.5);
  grin(c, 5.75, 1.95, 0.5);
  c.hose("#4f9a3f", [[0.9, 2.6, 2.5], [0.6, 4.2, 2.6], [1, 5.4, 2.6]], 0.13);
  for (const [x, y, a] of [[0.5, 4, 0.9], [0.9, 4.6, -0.9], [1.1, 5.5, -0.2]] as const) c.ball("#5fbf5a", [x, y, 2.6], [0.22, 0.75, 0.1], [0, 0, a]);
  return [0, 8.8, 0.1, 2.1];
};

const platypus: Shape = (c, look) => {
  const coat = pick(["#7a5236", "#5f4a48"], look);
  c.hose(coat, [[-0.6, 1.2, -0.6], [0, 3.4, 0], [0, 5.8, 0.2], [0, 7, 0.4]], [1.4, 2.3, 1.9, 1.4], 10, 10);
  c.ball("#e0b98a", [0, 3.7, 0.95], [1.5, 2.3, 1.45]);
  c.ball("#5a3a28", [-3, 1.1, -0.9], [2.5, 0.6, 1.4], [0, 0.2, 0.15]);
  c.ball(coat, [0, 7, 0.5], [1.7, 1.5, 1.6]);
  c.soft("#ff9a2e", [0, 6.6, 2.5], [2.7, 0.42, 2.6], 0.5).soft("#e87a1f", [0, 6.2, 2.35], [2.3, 0.35, 2.2], 0.4);
  c.both((s) => {
    c.ball("#a85a1a", [s * 0.4, 6.85, 3], [0.13, 0.08, 0.18]);
    c.ball("#ff9a2e", [s * 1.6, 0.35, 1.5], [1.1, 0.32, 1.5], [0, s * 0.3, 0]);
    c.hose(coat, [[s * 1.6, 4.9, 0.4], [s * 3, 4.4, 1], [s * 3.4, 5.4, 1.4]], [0.55, 0.42]).ball("#ff9a2e", [s * 3.5, 5.7, 1.5], [0.75, 0.7, 0.28]);
  });
  c.eyes([0, 7.6, 1.6], 0.8, 0.48);
  return [0, 8.3, 0.4, 1.5];
};

const butterfly: Shape = (c, look) => {
  const [wing, spot] = pick([["#2f7ff0", "#1f2f5a"], ["#ff8b2b", "#3a2a2e"], ["#ff6fa8", "#ffe682"], ["#62cf45", "#1f4a3a"]] as const, look);
  c.both((s) => c.within({ at: [s * 0.35, 5, 0], turn: [0, -s * 0.35, 0] }, () => {
    const cut = (k: number, dx = 0): Array<[number, number]> => [[0.2, 0.4], [1.8, 3.6], [3.8, 4.6], [5, 3.6], [4.6, 1.2], [3, -0.2], [4.2, -1.6], [3.8, -3.6], [2.2, -4], [0.8, -2.4], [0.2, -0.6]].map(([x, y]) => [s * (2.6 + (x! - 2.6) * k + dx), 0.2 + (y! - 0.2) * k]);
    c.sheet(spot, s > 0 ? cut(1) : cut(1).reverse(), 0.3).sheet(wing, s > 0 ? cut(0.84) : cut(0.84).reverse(), 0.5);
    for (const [x, y, r] of [[4, 3.1, 0.55], [3.2, -2.5, 0.5], [2.5, 1.7, 0.4]] as const) c.ball(pick(["#ffffff", "#fff3cf"], look), [s * x, y, 0.2], [r, r, 0.14]);
  }));
  c.hose("#3a3442", [[0, 1.4, 0], [0, 4, 0], [0, 6.6, 0]], [0.3, 0.75, 0.62], 8);
  c.ball("#3a3442", [0, 7.4, 0.1], 1.05).eyes([0, 7.55, 0.85], 0.5, 0.46);
  c.both((s) => c.hose("#3a3442", [[s * 0.4, 8.2, 0], [s * 1, 9.4, 0], [s * 1.8, 9.8, 0]], 0.1).ball(wing, [s * 1.8, 9.8, 0], 0.26));
  c.limb("#8d97ad", [0, -0.2, -0.3], [0, 2, -0.3], 0.3);
  return [0, 8.2, 0, 1];
};

const worm: Shape = (c, look) => {
  const coat = pick(["#ff8fa0", "#e8788a", "#c98aa8"], look);
  const line: Spot[] = [[4.6, -0.6, -0.6], [3.6, 2.2, -0.4], [2, 3.2, 0], [0.8, 1, 0.3], [-0.6, 0.9, 0.4], [-2, 3, 0.2], [-1.8, 6.2, 0], [-0.6, 7.9, 0.5]];
  c.hose((t) => (Math.floor(t * 18) % 2 ? coat : "#ffb0b8"), line, [0.7, 1, 1.1, 1.15, 1.2, 1.2], 36, 9);
  c.hose("#d9546e", [[-2.05, 4.1, 0.15], [-1.98, 5, 0.1]], 1.36, 2, 9);
  c.ball(coat, [-0.5, 8, 0.6], 1.4).eyes([-0.4, 8.5, 1.6], 0.62, 0.55);
  c.within({ at: [-0.4, 0, 0] }, () => grin(c, 7.6, 1.9, 0.5));
  return [-0.6, 9.2, 0.5, 1.2];
};

const bee: Shape = (c, look) => {
  c.hose((t) => (t > 0.18 && Math.floor(t * 6) % 2 ? "#2f2a38" : "#ffc72e"), [[-3.8, 4.6, -0.4], [-1.6, 5, 0], [1.2, 5.2, 0.3]], [0.4, 1.9, 2.3, 2.2, 1.6], 12, 10);
  c.cone("#2f2a38", [-4.3, 4.5, -0.5], 0.36, 1.3, [0, 0, 1.45]);
  c.ball("#ffc72e", [2.6, 5.5, 0.9], 1.75).eyes([2.7, 5.9, 2.2], 0.75, 0.66);
  c.within({ at: [2.7, 5, 2.35] }, () => grin(c, 0, 0.1, 0.5));
  c.both((s) => c.hose("#2f2a38", [[2.6 + s * 0.6, 6.9, 0.9], [2.6 + s, 8.2, 1.2], [2.6 + s * 1.8, 8.6, 1.4]], 0.12).ball("#2f2a38", [2.6 + s * 1.8, 8.6, 1.4], 0.26));
  for (const [x, z, a] of [[-0.8, 1.2, 0.5], [-0.8, -1.2, -0.5], [-2.2, 1, 0.8], [-2.2, -1, -0.8]] as const) c.ball(pick(["#e4f6ff", "#d4f0ff"], look), [x - 0.4, 8, z], [0.95, 2.1, 0.22], [a, 0, 0.45]);
  for (const x of [-0.6, 0.5, 1.5]) c.limb("#2f2a38", [x, 3.4, 0.8], [x + 0.2, 2.3, 1.2], 0.15);
  c.limb("#8d97ad", [-0.6, -0.2, -0.2], [-0.6, 3.4, -0.2], 0.32);
  return [2.6, 6.9, 0.9, 1.4];
};

const termite: Shape = (c, look) => {
  // A mound, with one of the owners on top.
  const dirt = pick(["#c9683a", "#b8582f", "#d98a4a"], look);
  for (const [x, z, h, r] of [[0, 0, 7, 1.9], [-1.8, 0.3, 4.8, 1.4], [1.8, 0.2, 5.6, 1.4], [0.6, 1.4, 3.6, 1.2], [-0.8, 1.2, 2.8, 1.1]] as const) c.drum(dirt, [x, h / 2, z], r * 0.35, r, h, [0, x, 0], 7);
  c.ball("#fff0c8", [-1.7, 7.4, 0], [1.4, 0.95, 0.95]).ball("#fff0c8", [0, 7.6, 0.2], 0.95).ball("#ffb02e", [1.5, 8, 0.4], 1.25);
  c.eyes([1.6, 8.3, 1.3], 0.5, 0.46);
  c.both((s) => c.hose("#a8602a", [[1.5 + s * 0.4, 9, 0.5], [1.5 + s * 1.1, 10, 0.7]], 0.1).limb("#e0a050", [s, 7, 0.6], [s * 1.4, 5.9, 1.2], 0.14));
  return [1.5, 9.1, 0.4, 1.1];
};

const dinosaur: Shape = (c, look) => {
  const [coat, belly, plate] = pick([["#62b84a", "#f0f0b0", "#ff8b2b"], ["#8a6fd0", "#ffd9ea", "#ffbf2e"], ["#ff7a4a", "#ffe9b4", "#3aa0f2"]] as const, look);
  c.hose(coat, [[-5, 1.4, -1.2], [-3, 1.6, -0.9], [-1, 3, -0.3], [0.2, 5.4, 0], [0.4, 7.4, 0.3]], [0.15, 0.8, 1.8, 1.7, 1.05], 14, 10);
  c.ball(belly, [0, 4, 0.8], [1.25, 2, 1.1]);
  c.both((s) => {
    c.limb(coat, [s * 0.9 - 0.4, 2.9, 0.1], [s * 1.2 - 0.2, 0.7, 0.5], 1.15, 0.6).ball(coat, [s * 1.2 - 0.2, 0.4, 1], [0.75, 0.42, 1.2]);
    c.hose(coat, [[s * 1.2 + 0.2, 5.4, 0.6], [s * 1.7 + 0.2, 4.9, 1.4], [s * 1.5 + 0.2, 5.4, 2]], [0.35, 0.22]);
  });
  c.soft(coat, [0.5, 8.6, 1.1], [2.3, 1.5, 3.4], 0.6).soft(coat, [0.5, 7.5, 1.2], [1.9, 0.55, 2.7], 0.25, [0.2, 0, 0]);
  for (let i = 0; i < 4; i++) c.both((s) => c.cone("#ffffff", [0.5 + s * 0.85, 7.8, 1 + i * 0.52], 0.16, 0.5, [Math.PI, 0, 0]));
  c.both((s) => c.ball("#3a4a2a", [0.5 + s * 0.4, 9.1, 2.8], 0.13));
  c.eyes([0.5, 9.2, 1.4], 0.95, 0.55);
  for (const [x, y, z, r] of [[-3.4, 2.2, -1.1, 0.4], [-2.2, 3.1, -1.1, 0.6], [-1.3, 4.6, -1.3, 0.75], [-0.6, 6.1, -1.2, 0.7], [-0.2, 7.6, -0.8, 0.55]] as const) c.sheet(plate, [[-r, -r], [r, -r * 0.3], [0, r * 1.5]], 0.25, [x, y, z], [0, 0, 0.7]);
  return [0.5, 9.3, 0.4, 1.4];
};

const chicken: Shape = (c, look) => {
  const coat = pick(["#ffffff", "#c9683a", "#ffd95a"], look);
  c.ball(coat, [-0.4, 4.2, 0], [3, 2.6, 2.3], [0, 0, 0.2]).hose(coat, [[1.2, 5, 0.3], [1.9, 7, 0.5], [2, 8, 0.6]], [1.7, 1.1, 1.05], 6, 9);
  for (const [a, k] of [[0.5, 0], [0.9, 1], [1.3, 0]] as const) c.ball(k ? coat : "#3a7a5a", [-3 - Math.cos(a) * 0.6, 5.2 + a, 0], [0.55, 1.9, 0.5], [0, 0, a + 0.1]);
  c.ball(coat, [-0.5, 4.3, 2.1], [1.7, 1.2, 0.5], [0, 0, 0.3]);
  for (const [x, y, r] of [[1.3, 9.2, 0.5], [2, 9.5, 0.62], [2.7, 9.2, 0.5]] as const) c.ball("#e8303a", [x, y, 0.6], [r, r * 1.3, 0.3]);
  c.within({ at: [2, 8.2, 0.6], turn: [0, 0.3, 0] }, () => c.eyes([0, 0.2, 0.85], 0.5, 0.42).cone("#ffb02e", [0, -0.35, 1.5], 0.42, 1.1, [Math.PI / 2, 0, 0]).ball("#e8303a", [0, -1.05, 1.1], [0.3, 0.6, 0.22]));
  c.both((s) => {
    c.limb("#ffb02e", [s * 0.9 - 0.2, 2.2, 0.3], [s * 0.9 - 0.1, 0.2, 0.5], 0.24);
    for (const a of [-0.6, 0, 0.6]) c.limb("#ffb02e", [s * 0.9 - 0.1, 0.18, 0.5], [s * 0.9 - 0.1 + Math.sin(a), 0.14, 0.5 + Math.cos(a) * 1.1], 0.17);
  });
  return [2, 8.9, 0.6, 1.1];
};

/** Tall ones on long legs. */
const wader = (o: { coat: string[]; wing: string; neck: (l: number) => string; head: (c: Clay, look: number) => void; legs: string; bend: Spot[]; fat?: number; tail?: (c: Clay) => void }): Shape => (c, look) => {
  const coat = pick(o.coat, look);
  const fat = o.fat ?? 1;
  c.within({ turn: [0, LEAN * 0.8, 0] }, () => {
    c.ball(coat, [-0.6, 5, 0], [2.7 * fat, 1.8 * fat, 1.7 * fat], [0, 0, 0.12]).ball(o.wing, [-1, 5.2, 0], [2.4 * fat, 1.3 * fat, 1.8 * fat], [0, 0, 0.05]);
    o.tail?.(c);
    c.hose(o.neck(look), o.bend, [0.62, 0.4, 0.36, 0.4], 12);
    c.both((s) => {
      c.limb(o.legs, [-0.4, 3.8, s * 0.7], [-0.1 + s * 0.3, 0.2, s * 0.8], 0.28, 0.2);
      for (const a of [-0.55, 0, 0.55]) c.limb(o.legs, [-0.1 + s * 0.3, 0.18, s * 0.8], [0.9 + s * 0.3, 0.12, s * 0.8 + a], 0.17);
    });
    c.within({ at: o.bend[o.bend.length - 1]!, turn: [0, 0.9, 0] }, () => o.head(c, look));
  });
  const [x, y] = o.bend[o.bend.length - 1]!;
  return [x * 0.89, y + 0.7, x * 0.46, 0.9];
};

const cassowary = wader({
  coat: ["#2b2a38", "#3a3040"], wing: "#22222e", legs: "#8a8f7a", fat: 1.1, neck: () => "#2f8ff0",
  bend: [[1.4, 5.6, 0], [2.4, 6.6, 0], [2.4, 7.9, 0], [2.7, 8.7, 0]],
  tail: (c) => c.ball("#2b2a38", [-3.2, 4.4, 0], [1.2, 1, 1.1]),
  head: (c) => {
    c.ball("#3aa0f2", [0, 0, 0], 0.85).eyes([0, 0.15, 0.62], 0.42, 0.36).cone("#4a4450", [0, -0.2, 1.25], 0.32, 1.3, [Math.PI / 2, 0, 0]);
    c.ball("#a4703a", [0, 1, -0.15], [0.26, 0.95, 0.75]);
    c.both((s) => c.ball("#f4303c", [s * 0.2, -1.4, 0.55], [0.2, 0.7, 0.2]));
  },
});
const emu = wader({
  coat: ["#6f5a4a", "#5a4a42"], wing: "#5a483c", legs: "#5a5550", fat: 1.12, neck: (l) => (l % 2 ? "#6f8fb0" : "#8a7a70"),
  bend: [[1.4, 5.6, 0], [2.2, 6.8, 0], [2.1, 8.2, 0], [2.4, 9, 0]],
  tail: (c) => c.ball("#5a483c", [-3.2, 4.2, 0], [1.1, 1.2, 1.2]),
  head: (c) => {
    c.ball("#4a4048", [0, 0, 0], 0.8).eyes([0, 0.15, 0.55], 0.42, 0.4, "#ffe9b4").cone("#3a3438", [0, -0.2, 1.1], 0.34, 1.1, [Math.PI / 2, 0, 0]);
    for (const x of [-0.35, 0, 0.35]) c.limb("#3a3438", [x * 0.6, 0.6, -0.1], [x * 1.4, 1.35, -0.2], 0.08);
  },
});
const ibis = wader({
  coat: ["#ffffff", "#f4f0e8"], wing: "#f4f4f8", legs: "#3a3442", neck: () => "#2f2c38",
  bend: [[1.4, 5.6, 0], [2.5, 6.4, 0], [2.2, 7.6, 0], [2.7, 8.4, 0]],
  tail: (c) => { for (const a of [-0.3, 0, 0.3]) c.ball("#2f2c38", [-3.2, 4.7, a], [1, 0.26, 0.26], [0, 0, 0.3]); },
  head: (c) => {
    c.ball("#2f2c38", [0, 0, 0], 0.72).eyes([0, 0.2, 0.5], 0.36, 0.32);
    c.hose("#3a3442", [[0, -0.1, 0.5], [0, -0.3, 1.8], [0, -1.6, 2.7]], [0.28, 0.2, 0.08], 8);
    c.box("#ffb02e", [0, -1.7, 2.8], [0.9, 0.12, 0.34], [0, 0, 0.3]); // found a chip
  },
});
const flamingo = wader({
  coat: ["#ff8fb8", "#ff7a9a", "#ffa6c8"], wing: "#ff6f9f", legs: "#ff7a8a", fat: 0.95, neck: (l) => pick(["#ff8fb8", "#ff7a9a", "#ffa6c8"], l),
  bend: [[1.2, 5.3, 0], [2.6, 5.4, 0], [2.7, 6.8, 0], [1.6, 7.9, 0], [2, 9.2, 0], [2.7, 9.2, 0]],
  tail: (c) => c.ball("#ff6f9f", [-3, 4.9, 0], [1, 0.6, 0.8]),
  head: (c, look) => {
    c.ball(pick(["#ff8fb8", "#ff7a9a", "#ffa6c8"], look), [0, 0, 0], 0.72).eyes([0, 0.2, 0.5], 0.38, 0.34);
    c.hose((t) => (t > 0.55 ? "#2f2c38" : "#fff3cf"), [[0, -0.1, 0.5], [0, -0.15, 1.3], [0, -0.9, 1.7]], [0.36, 0.34, 0.12], 7);
  },
});

const parrot: Shape = (c, look) => {
  const [coat, wing, chest] = pick([["#2f6ff0", "#4fc84a", "#ff8b2b"], ["#f4303c", "#3aa0f2", "#ffbf2e"], ["#ffffff", "#f4f4f0", "#ffffff"], ["#ffa6b8", "#a8a8b8", "#ff8fa8"]] as const, look);
  const white = coat === "#ffffff";
  c.hose(wing, [[-0.6, -0.4, -1.6], [-0.3, 1.6, -1.2], [0, 3, -0.4]], [0.3, 0.75, 1], 6, 8);
  c.ball(chest, [0, 4.3, 0.1], [2, 2.8, 1.8]).ball(coat, [0, 7.4, 0.2], [1.75, 1.7, 1.6]);
  c.both((s) => {
    c.ball(wing, [s * 1.9, 4.2, -0.3], [0.65, 2.6, 1.4], [0.15, 0, s * 0.16]).ball(coat, [s * 1.95, 5.4, -0.1], [0.65, 1.1, 1.2]);
    for (const d of [-0.3, 0.3]) c.ball("#6a6470", [s * 0.8 + d, 1.45, 1], [0.24, 0.42, 0.5]);
  });
  c.limb("#a86f45", [-3.4, 1, 0.6], [3.4, 1.2, 0.6], 0.42).limb("#a86f45", [-2.6, -0.4, 0.4], [-2.4, 1.1, 0.6], 0.34).limb("#a86f45", [2.6, -0.4, 0.4], [2.4, 1.2, 0.6], 0.34);
  c.hose(white ? "#4a4450" : "#ffb02e", [[0, 7.5, 1.6], [0, 7.4, 2.5], [0, 6.5, 2.5]], [0.75, 0.6, 0.1], 7);
  c.eyes([0, 7.9, 1.25], 0.85, 0.5);
  if (white || coat === "#ffa6b8") for (const a of [-0.5, -0.15, 0.2, 0.5]) c.ball(white ? "#ffe03a" : "#ffd0d8", [0, 9.1 - Math.abs(a) * 0.6, -a * 1.8], [0.22, 1.2, 0.35], [-a * 1.4, 0, 0]);
  return [0, 8.9, 0.2, 1.5];
};

const magpie: Shape = (c, look) => {
  const back = pick(["#ffffff", "#f4f4f8"], look);
  c.within({ turn: [0, LEAN, 0] }, () => {
    c.ball("#2a2834", [-0.3, 4.3, 0], [2.9, 1.9, 1.8], [0, 0, 0.5]).ball(back, [-0.4, 5.4, 0], [1.9, 1.1, 1.4], [0, 0, 0.6]);
    c.soft("#2a2834", [-3.6, 2.4, 0], [3.4, 0.4, 1.3], 0.15, [0, 0, 0.55]).soft("#ffffff", [-3, 2.85, 0], [1.6, 0.3, 1.35], 0.1, [0, 0, 0.55]);
    c.both((s) => {
      c.ball("#2a2834", [-0.8, 4.1, s * 1.5], [2.3, 1.1, 0.45], [0, 0, 0.55]).ball("#ffffff", [-0.2, 4.7, s * 1.72], [1.2, 0.35, 0.3], [0, 0, 0.55]);
      c.limb("#2a2834", [0, 2.8, s * 0.7], [0.4, 0.2, s * 0.8], 0.22);
      for (const a of [-0.5, 0, 0.5]) c.limb("#2a2834", [0.4, 0.16, s * 0.8], [1.5, 0.1, s * 0.8 + a], 0.15);
    });
    c.ball("#2a2834", [1.7, 6.9, 0], [1.45, 1.4, 1.35]).ball(back, [0.8, 6.9, 0], [0.9, 1.1, 1.1]);
    c.within({ at: [1.9, 7, 0], turn: [0, 0.8, 0] }, () => c.eyes([0, 0.3, 1.1], 0.6, 0.44, "#ffb060").cone("#d3dae6", [0, -0.2, 2.1], 0.42, 2.2, [Math.PI / 2, 0, 0]));
  });
  return [1.4, 8.1, 0.95, 1.2];
};

const pelican: Shape = (c, look) => {
  c.ball("#ffffff", [-0.3, 3.7, -0.3], [2.4, 2.3, 2]).ball("#2f2c38", [-0.3, 3.5, -1.2], [2.3, 1.8, 1.6]);
  c.both((s) => c.ball("#2f2c38", [s * 2.1 - 0.2, 3.7, -0.5], [0.6, 1.8, 1.5]).ball("#ffffff", [s * 2.25 - 0.2, 4.6, -0.2], [0.5, 0.9, 1]).limb("#8d97ad", [s * 0.9, 1.7, 0], [s * 1, 0.3, 0.3], 0.26).ball("#8d97ad", [s * 1.1, 0.2, 0.9], [0.85, 0.2, 1]));
  c.hose("#ffffff", [[0, 5, 0.6], [0, 6.4, 0.9], [0, 7.6, 0.2], [0, 8.9, 0.5]], [1.1, 0.7, 0.65, 0.8], 10);
  c.ball("#ffffff", [0, 9, 0.6], 1.12).eyes([0, 9.3, 1.25], 0.6, 0.46, "#ffe9a0");
  c.within({ at: [0, 8.7, 1.3], turn: [0.62, 0, 0] }, () => {
    c.soft("#ffb8a0", [0, 0, 2], [0.95, 0.3, 4.4], 0.15).ball(pick(["#ff9a5a", "#ffb02e"], look), [0, -0.75, 1.6], [0.75, 0.95, 1.9]);
    if (look % 3 === 0) c.ball("#8fc8f0", [0, -0.1, 3.9], [1.5, 0.45, 0.3]).sheet("#8fc8f0", [[0, 0], [0.8, 0.6], [0.8, -0.6]], 0.2, [1.3, -0.1, 3.9]); // caught one
  });
  return [0, 9.9, 0.5, 1.1];
};

const penguin: Shape = (c, look) => {
  const [coat, extra] = pick([["#3f6fb0", "#ff8fa0"], ["#2f3a5a", "#ffb02e"], ["#4a90d0", "#ff8b2b"]] as const, look);
  c.pot(coat, [[0, 0.3], [2, 0.6], [2.8, 2.4], [2.7, 4.8], [2.1, 6.8], [1.9, 8], [1.1, 9.2], [0, 9.6]], undefined, undefined, 16);
  c.ball("#ffffff", [0, 3.8, 0.9], [2.1, 3.3, 2.05]).ball("#ffffff", [0, 7.4, 0.75], [1.55, 1.2, 1.3]);
  c.both((s) => c.hose(coat, [[s * 2, 6.2, 0], [s * 3.4, 4.8, 0.3], [s * (look % 2 && s > 0 ? 4.4 : 3.5), look % 2 && s > 0 ? 6.4 : 3.2, 0.4]], [0.5, 0.62, 0.2], 8, 8).ball(extra, [s * 1.15, 0.3, 1.6], [1, 0.32, 1.5], [0, s * 0.25, 0]));
  c.cone(extra, [0, 7.3, 2.35], 0.55, 1.2, [Math.PI / 2, 0, 0]);
  c.eyes([0, 8, 1.6], 0.72, 0.52);
  c.hose(pick(["#f4483f", "#ffbf2e", "#19b8ac"], look >> 1), [[-1.9, 6.2, 0.9], [0, 5.7, 2.3], [1.9, 6.2, 0.9]], 0.34).limb(pick(["#f4483f", "#ffbf2e", "#19b8ac"], look >> 1), [1, 5.8, 2], [1.3, 4.2, 2.4], 0.36, 0.44);
  return [0, 9.3, 0, 1.5];
};

export const BEASTS = {
  cow, bull, sheep, horse, camel, wombat, devil, crocodile, frog, kangaroo, koala, platypus, butterfly, worm, bee, termite, dinosaur, chicken,
  cassowary, emu, ibis, flamingo, parrot, magpie, pelican, penguin,
} satisfies Record<string, Shape>;
