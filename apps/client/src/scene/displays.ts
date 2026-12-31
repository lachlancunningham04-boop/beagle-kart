// What's in a shop's window. One tile is one window, 64 across and 64 up, drawn flat like the other
// skins: glass with something behind it that you can pick out at speed. What stands on the footpath
// outside is in wares.ts.

import type { Trade } from "@beagle/town";

type G = CanvasRenderingContext2D;
type Random = () => number;

const [LEFT, TOP, RIGHT, FOOT] = [3, 4, 61, 61]; // of the glass

const rect = (g: G, paint: string, x: number, y: number, w: number, h: number, r = 0) => {
  g.fillStyle = paint;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const dot = (g: G, paint: string, x: number, y: number, rx: number, ry = rx) => {
  g.fillStyle = paint;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.fill();
};
const shape = (g: G, paint: string, ...points: Array<readonly [number, number]>) => {
  g.fillStyle = paint;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.fill();
};
const bar = (g: G, paint: string, thick: number, ...points: Array<readonly [number, number]>) => {
  g.strokeStyle = paint;
  g.lineWidth = thick;
  g.lineCap = g.lineJoin = "round";
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.stroke();
};
const any = <T>(random: Random, list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

/** A shelf with things along it, which stand on `y`. */
const shelf = (g: G, y: number, wood: string, every: number, put: (x: number, i: number) => void) => {
  for (let x = LEFT + every / 2, i = 0; x < RIGHT - every / 4; x += every, i++) put(x, i);
  rect(g, wood, LEFT, y, RIGHT - LEFT, 2);
  rect(g, "rgba(0,0,0,.22)", LEFT, y + 2, RIGHT - LEFT, 1.5);
};
const lamps = (g: G, paint: string, ...across: number[]) => {
  for (const x of across) {
    bar(g, "#3a3d4d", 0.8, [x, TOP], [x, TOP + 6]);
    shape(g, paint, [x - 1.5, TOP + 5], [x + 1.5, TOP + 5], [x + 5, TOP + 10], [x - 5, TOP + 10]);
    dot(g, "#fff6c8", x, TOP + 10.5, 2.4, 1.6);
  }
};
const JARS = ["#f4483f", "#ffbf2e", "#8b6cf0", "#19b8ac", "#f56ba0", "#6fc24a", "#3aa0f2"];

/** Somebody in the window with nothing on their mind: a dressmaker's dummy, with a dog's head. */
const dummy = (g: G, x: number, coat: string, skirt: boolean) => {
  bar(g, "#5a4a44", 1.2, [x, 48], [x, FOOT - 2]);
  shape(g, coat, [x - 6, 26], [x + 6, 26], [x + 4.5, 38], [x + (skirt ? 8 : 5), 51], [x - (skirt ? 8 : 5), 51], [x - 4.5, 38]);
  bar(g, coat, 3, [x - 5.5, 28], [x - 8.5, 38]);
  bar(g, coat, 3, [x + 5.5, 28], [x + 8.5, 38]);
  dot(g, "#e6c39c", x, 19, 4.4, 5);
  dot(g, "#a8743c", x - 4.5, 19.5, 1.8, 4.4);
  dot(g, "#a8743c", x + 4.5, 19.5, 1.8, 4.4);
  dot(g, "#3a3d4d", x, 21, 1.3, 1);
};

/** How dark it is at the back, then what's in front of that. */
const INSIDE: Record<Trade, [back: string, draw: (g: G, random: Random) => void]> = {
  bread: ["#c98a4a", (g, random) => {
    lamps(g, "#ff8b2b", 17, 47);
    shelf(g, 29, "#f3dcae", 9.5, (x) => {
      dot(g, "#e8a552", x, 26, 4.6, 3.6);
      for (const k of [-2, 0, 2]) bar(g, "#fbe0ae", 0.9, [x + k - 0.8, 24.4], [x + k + 0.8, 26.4]);
    });
    shelf(g, 43, "#f3dcae", 7.4, (x, i) => (i % 2 ? dot(g, "#f7d08a", x, 40.4, 3.2, 2.6) : rect(g, "#b9702f", x - 3.4, 37, 6.8, 6, 2)));
    for (let x = 8; x < 60; x += 9.6) { // pies, with sauce on
      shape(g, "#d99a4a", [x - 4.4, 52], [x + 4.4, 52], [x + 3.4, 57], [x - 3.4, 57]);
      dot(g, "#f2c274", x, 52, 4.6, 1.8);
      dot(g, "#e2352b", x + random() - 0.5, 51.4, 2, 0.9);
    }
    rect(g, "#fff3cf", LEFT, 57, RIGHT - LEFT, 5);
  }],
  meat: ["#f1f6fa", (g) => {
    for (let y = TOP; y < FOOT; y += 6) for (let x = LEFT + ((y / 6) % 2) * 3; x < RIGHT; x += 6) rect(g, "rgba(120,160,190,.16)", x, y, 5.4, 0.7);
    rect(g, "#8a94a4", LEFT, 10, RIGHT - LEFT, 1.6);
    for (const [x, long] of [[10, 5], [17, 6], [38, 6], [45, 4]] as const) for (let i = 0; i < long; i++) dot(g, i % 2 ? "#d9584a" : "#c6463c", x + (i % 2) * 1.4, 14 + i * 4.4, 2, 2.7);
    dot(g, "#c4453e", 28, 24, 5.6, 9); // a leg of something
    dot(g, "#f7dcd0", 28, 31, 3.2, 3.4);
    bar(g, "#fff8ee", 2.4, [28, 12], [28, 17]);
    dot(g, "#e8877c", 54, 22, 4, 8);
    for (let x = 8, i = 0; x < 60; x += 12, i++) {
      rect(g, "#ffffff", x - 5.5, 50, 11, 6, 1);
      for (const k of [-3, 0, 3]) dot(g, ["#d94a40", "#b93a36", "#ef8f84"][i % 3]!, x + k, 50, 2, 1.8);
    }
    for (let x = 14; x < 60; x += 12) shape(g, "#3f9a48", [x - 1.4, 53], [x, 47], [x + 1.4, 53]);
    rect(g, "#dfe7ee", LEFT, 55, RIGHT - LEFT, 7);
  }],
  coffee: ["#8a5a3c", (g, random) => {
    lamps(g, "#19b8ac", 12, 32, 52);
    rect(g, "#5a3a28", LEFT, 32, RIGHT - LEFT, 2);
    for (let x = 7; x < 34; x += 5) rect(g, any(random, ["#fff3cf", "#ffffff", "#ff8b2b"]), x, 28, 3.4, 4, 1);
    rect(g, "#c3ccd6", 38, 21, 18, 11, 2); // the machine
    rect(g, "#6c788c", 41, 26, 12, 3);
    dot(g, "#f4483f", 43, 23.4, 1);
    for (const x of [16, 46]) { // two regulars and their dogs
      dot(g, "#3f7d8a", x - 8, 47, 4, 7);
      dot(g, "#f0c29a", x - 8, 38.5, 3, 3.3);
      dot(g, "#e9a85c", x + 8, 48, 3.8, 6);
      dot(g, "#f7e6d0", x + 8, 41, 3.2, 3);
      dot(g, "#8a5a2c", x + 11, 41.5, 1.4, 3);
      rect(g, "#f3dcae", x - 6, 49, 12, 1.8, 0.8);
      rect(g, "#5a4a44", x - 0.7, 50, 1.4, 10);
      rect(g, "#ffffff", x - 2.6, 46, 3, 3, 0.8);
    }
  }],
  dinner: ["#7a3b46", (g) => {
    for (const x of [LEFT, RIGHT - 12]) for (let k = 0; k < 4; k++) rect(g, k % 2 ? "#c9353a" : "#e2554e", x + k * 3, TOP, 3, 34);
    lamps(g, "#ffbf2e", 24, 40);
    for (const x of [19, 45]) {
      shape(g, "#ffffff", [x - 9, 45], [x + 9, 45], [x + 11, 58], [x - 11, 58]);
      for (const k of [-6, 0, 6]) shape(g, "#f4483f", [x + k - 1.4, 45], [x + k + 1.4, 45], [x + k * 1.2 + 1.8, 58], [x + k * 1.2 - 1.8, 58]);
      rect(g, "#2f7a4a", x - 1.6, 37, 3.2, 8, 1.4); // a candle in a bottle
      rect(g, "#fff8e4", x - 0.8, 32, 1.6, 5);
      dot(g, "#ffd45e", x, 30.6, 1.3, 2);
      dot(g, "#dfe6ee", x - 5.6, 44.4, 3, 1);
      dot(g, "#dfe6ee", x + 5.6, 44.4, 3, 1);
    }
  }],
  chips: ["#dff1fb", (g, random) => {
    rect(g, "#27408c", 6, 8, 52, 17, 1); // the menu, with a picture of everything
    for (let i = 0; i < 4; i++) {
      const x = 9 + i * 12.5;
      rect(g, "#ffffff", x, 10, 10, 13, 1);
      if (i === 0) dot(g, "#e8a552", x + 5, 16, 4, 2), shape(g, "#e8a552", [x + 8, 16], [x + 9.6, 13.6], [x + 9.6, 18.4]);
      if (i === 1) dot(g, "#e39a45", x + 5, 14.6, 3.8, 2.4), rect(g, "#6fc24a", x + 1.4, 15.6, 7.2, 1.3), rect(g, "#8a4a2c", x + 1.4, 17, 7.2, 1.8), dot(g, "#e39a45", x + 5, 19.6, 3.8, 1.2);
      if (i === 2) for (let k = 0; k < 5; k++) rect(g, "#ffcf4a", x + 1.6 + k * 1.4, 12 + (k % 2), 1, 6);
      if (i === 2) rect(g, "#f4483f", x + 1.4, 16.6, 7.4, 5, 0.6);
      if (i === 3) dot(g, "#ffd45e", x + 5, 16.4, 3.6), dot(g, "#ffffff", x + 5, 16.4, 1.3);
    }
    rect(g, "#c3ccd6", LEFT, 34, RIGHT - LEFT, 3); // and it all kept warm in the glass box
    rect(g, "#ffdf9a", LEFT, 37, RIGHT - LEFT, 11);
    for (let i = 0; i < 30; i++) {
      const x = 5 + random() * 30;
      bar(g, any(random, ["#ffbf2e", "#f2a83a", "#ffd97a"]), 1.4, [x, 47 - random() * 5], [x + 3 - random() * 6, 44 - random() * 4]);
    }
    for (const x of [40, 47, 54]) dot(g, "#d9883a", x, 45, 3.4, 2.4);
    rect(g, "#c3ccd6", LEFT, 48, RIGHT - LEFT, 2.4);
    for (let y = 50.4, row = 0; y < 62; y += 4, row++) for (let x = LEFT, i = 0; x < RIGHT; x += 4.14, i++) rect(g, (i + row) % 2 ? "#ffffff" : "#3aa0f2", x, y, 4.2, 4);
  }],
  sweets: ["#ffd9ea", (g, random) => {
    for (let x = LEFT; x < RIGHT; x += 8) rect(g, "#fff3f8", x, TOP, 4, FOOT - TOP);
    for (const y of [21, 34]) {
      shelf(g, y, "#ffffff", 8.2, () => 0);
      for (let x = 8, i = 0; x < 60; x += 8.2, i++) {
        rect(g, "rgba(255,255,255,.85)", x - 3, y - 8, 6, 8, 1.4);
        for (let k = 0; k < 9; k++) dot(g, JARS[(i + (y > 30 ? 3 : 0)) % JARS.length]!, x - 2 + random() * 4, y - 1.2 - random() * 5, 0.9);
        rect(g, "#f4483f", x - 2.4, y - 9.4, 4.8, 1.8, 0.6);
      }
    }
    rect(g, "#e4edf4", LEFT, 45, RIGHT - LEFT, 17); // tubs, behind glass
    for (let x = 8.6, i = 0; x < 60; x += 9.3, i++) {
      rect(g, "#aab7c6", x - 4, 48, 8, 9, 1);
      dot(g, ["#ffa6b8", "#fff3cf", "#8a5a3c", "#a4efd2", "#ffd45e", "#b795ff"][i % 6]!, x, 48, 4, 3);
    }
  }],
  pub: ["#4a3426", (g) => {
    // Tiled up to the sill, then frosted halfway so nobody can see who's in there.
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 15;
      dot(g, "#ffc861", x, 13, 3, 3.4);
      rect(g, "#7a5238", x - 7, 19, 14, 1.6);
      for (let k = 0; k < 4; k++) rect(g, ["#7ec46a", "#e8a24a", "#c8553d", "#f0e2b4"][(i + k) % 4]!, x - 5.6 + k * 3.2, 13.6, 1.8, 5.4, 0.7);
    }
    rect(g, "#d3e8ea", LEFT, 24, RIGHT - LEFT, 20);
    bar(g, "#c9973a", 1.2, [6, 27], [58, 27]);
    bar(g, "#c9973a", 1.2, [6, 41], [58, 41]);
    g.fillStyle = "#b5802a";
    g.font = "bold 9px 'Titan One', Georgia, serif";
    g.textAlign = "center";
    g.fillText("SALOON", 32, 37.4, 46);
    for (let y = 44, row = 0; y < 64; y += 5, row++) for (let x = -4; x < 64; x += 8) rect(g, row === 0 ? "#e9cf8a" : (x + row * 3) % 5 ? "#2f8a5c" : "#26744c", x + (row % 2) * 4 + 0.4, y + 0.4, 7.2, 4.2, 0.6);
  }],
  bottles: ["#2b3558", (g, random) => {
    for (const y of [19, 33, 47]) shelf(g, y, "#c79a5e", 4.4, (x) => {
      const paint = any(random, ["#3f9a5c", "#8a4a2c", "#d9483b", "#e8c25a", "#cfe6ee", "#7a2f4a"]);
      rect(g, paint, x - 1.5, y - 7, 3, 7, 0.8);
      rect(g, paint, x - 0.6, y - 10, 1.2, 3.4);
      rect(g, "#fff8e4", x - 1.5, y - 5, 3, 2.4);
    });
    for (let x = 5; x < 56; x += 11) {
      rect(g, "#d9a566", x, 52, 10, 9, 0.6);
      rect(g, any(random, ["#f4483f", "#3aa0f2", "#ffbf2e"]), x, 54.4, 10, 3.6);
    }
  }],
  corner: ["#fff0c8", (g, random) => {
    for (const y of [18, 29]) shelf(g, y, "#c79a5e", 5, (x) => {
      const paint = any(random, JARS);
      if (random() < 0.5) rect(g, paint, x - 2, y - 6, 4, 6, 0.6), rect(g, "#ffffff", x - 2, y - 4.2, 4, 1.8);
      else rect(g, paint, x - 1.7, y - 8, 3.6, 8, 0.4);
    });
    rect(g, "#f4483f", 5, 34, 24, 27, 1); // the drinks fridge
    rect(g, "#d8f0fb", 7, 37, 20, 22);
    for (const y of [43, 50.4, 58]) for (let x = 9; x < 27; x += 3.6) rect(g, any(random, ["#f4483f", "#ff8b2b", "#6fc24a", "#3a3d4d", "#ffd45e"]), x - 1.1, y - 5, 2.4, 5, 0.8);
    for (const [x, head] of [[33, "#ffd45e"], [47, "#ffffff"]] as const) { // what's in the paper
      rect(g, "#d9dde4", x, 36, 12, 16);
      rect(g, head, x + 1, 37, 10, 14);
      for (const [y, w] of [[38.6, 8], [42.4, 6], [46.2, 8]] as const) rect(g, "#23262f", x + 2, y, w, 2.6);
    }
    rect(g, "#7a5238", 32, 54, 28, 8);
  }],
  fish: ["#7fc7dd", (g) => {
    bar(g, "#d8c79a", 0.7, ...Array.from({ length: 13 }, (_, i): [number, number] => [LEFT + i * 4.9, i % 2 ? 9 : 16]));
    bar(g, "#d8c79a", 0.7, ...Array.from({ length: 13 }, (_, i): [number, number] => [LEFT + i * 4.9, i % 2 ? 16 : 9]));
    for (const [x, paint] of [[14, "#ff8b2b"], [32, "#f4483f"], [50, "#ffd45e"]] as const) dot(g, paint, x, 19, 3), dot(g, "#ffffff", x, 18, 3, 0.9);
    rect(g, "#eefaff", LEFT, 38, RIGHT - LEFT, 13);
    for (let i = 0; i < 34; i++) dot(g, i % 2 ? "#ffffff" : "#c5e6f2", 5 + ((i * 7.7) % 54), 38 + ((i * 3.1) % 10), 2);
    for (const [x, y, paint] of [[14, 41, "#8fa3b8"], [33, 44, "#f2917a"], [50, 40, "#8fa3b8"]] as const) {
      dot(g, paint, x, y, 6.5, 2.8);
      shape(g, paint, [x + 5, y], [x + 10, y - 3.4], [x + 10, y + 3.4]);
      dot(g, "#ffffff", x - 4, y - 0.6, 1.1);
      dot(g, "#23262f", x - 4.2, y - 0.6, 0.5);
    }
    for (const x of [22, 25, 42, 45]) bar(g, "#ff8f5e", 1.8, [x, 46], [x + 2.6, 44.6], [x + 3, 48]);
    rect(g, "#2c7fae", LEFT, 51, RIGHT - LEFT, 11);
    for (let x = LEFT; x < RIGHT; x += 7.3) dot(g, "#5fb0d6", x + 3.6, 62, 3.6, 5);
  }],
  chemist: ["#f2fbf6", (g, random) => {
    for (const y of [20, 32, 44]) shelf(g, y, "#cfe0d8", 4.8, (x) => {
      const paint = any(random, ["#ffffff", "#8fd6b4", "#3aa0f2", "#ffb3c4", "#ffe08a"]);
      rect(g, paint, x - 1.9, y - 7, 3.8, 7, 0.7);
      rect(g, "#1f9a5b", x - 1.9, y - 4, 3.8, 1.3);
    });
    for (const [x, paint] of [[15, "#3aa0f2"], [32, "#f4483f"], [49, "#6fc24a"]] as const) { // the big jars nobody has opened since 1920
      dot(g, paint, x, 54, 5, 5.6);
      dot(g, "rgba(255,255,255,.6)", x - 1.8, 52, 1, 2);
      rect(g, "#e8a200", x - 1.6, 46.4, 3.2, 3, 0.6);
    }
  }],
  hair: ["#ffe3ee", (g) => {
    for (const x of [16, 46]) {
      dot(g, "#8b6cf0", x, 20, 10, 11);
      dot(g, "#d9f1fb", x, 20, 8.4, 9.4); // the mirror
      bar(g, "rgba(255,255,255,.9)", 1.6, [x - 4, 24], [x + 2, 14]);
      rect(g, "#c3ccd6", x - 1.2, 52, 2.4, 9);
      rect(g, "#e2414f", x - 7, 34, 14, 13, 3);
      rect(g, "#f2606c", x - 9, 44, 18, 7, 2);
      dot(g, "#e9a85c", x, 34, 5, 4.4); // somebody shaggy
      for (let k = -4; k <= 4; k += 2) bar(g, "#c4813a", 1.8, [x + k, 31], [x + k * 1.7, 38]);
      dot(g, "#3a3d4d", x, 35, 1.1, 0.8);
    }
  }],
  secondhand: ["#a98aa0", (g, random) => {
    bar(g, "#d3dae6", 1.4, [6, 12], [34, 12]);
    for (let x = 8; x < 34; x += 3.4) rect(g, any(random, ["#f4a03c", "#7a9a4a", "#c8553d", "#f0d9a0", "#5f8fb8", "#d97aa0"]), x - 1.4, 13, 3, 14 + random() * 6, 0.8);
    rect(g, "#8a5a3c", 38, 28, 20, 2);
    dot(g, "#f2f6ff", 45, 23, 4.6, 4); // a teapot
    bar(g, "#f2f6ff", 1.6, [49, 24], [52, 20]);
    dot(g, "#f56ba0", 45, 23, 1.6);
    rect(g, "#e8c25a", 53.6, 19, 3.6, 9, 1.6);
    shape(g, "#ff8b2b", [42, 34], [54, 34], [57, 43], [39, 43]); // a lamp
    rect(g, "#6fae9a", 46.4, 43, 3.4, 14, 1);
    rect(g, "#7a8a4a", 6, 42, 24, 11, 3); // the armchair
    rect(g, "#95a65c", 4, 48, 28, 10, 2.4);
    dot(g, "#fff3cf", 18, 47, 4.4, 3); // which is taken
    dot(g, "#a8743c", 14.4, 46.6, 2.6, 2.4);
    rect(g, "#ffffff", 34, 52, 9, 8, 0.6);
    rect(g, "#3a3d4d", 35.2, 53.2, 6.6, 5.2, 0.8);
  }],
  books: ["#5c4030", (g, random) => {
    for (const y of [18, 30, 42]) shelf(g, y, "#c79a5e", 60, () => {
      for (let x = LEFT + 1; x < RIGHT - 3;) {
        const [w, h] = [1.8 + random() * 1.8, 7 + random() * 3];
        rect(g, any(random, ["#c8453d", "#2f6fb0", "#e8b23a", "#3f8a5c", "#f3e3c0", "#8a5aa0", "#e27a3a"]), x, y - h, w, h, 0.3);
        rect(g, "rgba(255,255,255,.55)", x, y - h + 1.8, w, 0.8);
        x += w + 0.3 + (random() < 0.08 ? 3 : 0);
      }
    });
    for (let x = 11, i = 0; x < 60; x += 14, i++) {
      rect(g, ["#f4483f", "#19b8ac", "#ffbf2e", "#8b6cf0"][i]!, x - 4.6, 47, 9.4, 12.6, 0.6);
      dot(g, "#fff8ee", x, 52, 2.7, 2.4);
      rect(g, "#fff8ee", x - 3, 56, 6, 1);
    }
  }],
  records: ["#3a3358", (g) => {
    for (let i = 0; i < 6; i++) {
      const [x, y] = [12 + (i % 3) * 20, 15 + Math.floor(i / 3) * 18];
      rect(g, ["#ffbf2e", "#f56ba0", "#19b8ac", "#ff8b2b", "#a4efd2", "#f4483f"][i]!, x - 8, y - 8, 14, 15);
      dot(g, "#1d1f2b", x + 3, y, 6.6);
      dot(g, "#5a5f78", x + 3, y, 4.6);
      dot(g, "#1d1f2b", x + 3, y, 3.8);
      dot(g, "#fff3cf", x + 3, y, 1.8);
    }
    for (let x = 5, i = 0; x < 60; x += 19, i++) {
      rect(g, "#b98154", x, 48, 17, 13);
      for (let k = 0; k < 7; k++) rect(g, JARS[(k + i) % 7]!, x + 1 + k * 2.2, 45, 1.8, 7);
    }
  }],
  toys: ["#bfe6ff", (g) => {
    for (const [x, paint] of [[13, "#c98a4a"], [50, "#f7e6d0"]] as const) { // two bears
      for (const k of [-4, 4]) dot(g, paint, x + k, 26, 2.4), dot(g, paint, x + k * 1.5, 40, 2.6, 3.6), dot(g, paint, x + k, 50, 3.2);
      dot(g, paint, x, 43, 6.6, 7.6);
      dot(g, paint, x, 31, 6);
      dot(g, "#fff3cf", x, 33, 2.8, 2.2);
      for (const k of [-2.2, 2.2, 0]) dot(g, "#23262f", x + k, k ? 29.6 : 32.2, 0.8);
      shape(g, "#f4483f", [x - 4, 36], [x, 37.6], [x - 4, 39.6]);
      shape(g, "#f4483f", [x + 4, 36], [x, 37.6], [x + 4, 39.6]);
    }
    for (const [x, y, paint] of [[24, 48, "#f4483f"], [33, 48, "#3aa0f2"], [28.5, 39, "#ffbf2e"], [37, 39.4, "#6fc24a"]] as const) rect(g, paint, x, y, 8.6, 8.6, 0.8), rect(g, "rgba(255,255,255,.7)", x + 2, y + 2, 4.6, 4.6, 0.6);
    shape(g, "#ffffff", [32, 8], [36, 17], [28, 17]); // a rocket
    rect(g, "#ffffff", 28, 16, 8, 13);
    dot(g, "#3aa0f2", 32, 20.6, 2.2);
    shape(g, "#f4483f", [28, 23], [24, 31], [28, 29]);
    shape(g, "#f4483f", [36, 23], [40, 31], [36, 29]);
    rect(g, "#fff3cf", LEFT, 57, RIGHT - LEFT, 5);
  }],
  clothes: ["#f7ead9", (g) => {
    dummy(g, 14, "#f56ba0", true);
    dummy(g, 32, "#27408c", false);
    dummy(g, 50, "#ffbf2e", true);
    for (const x of [14, 32, 50]) rect(g, "#f4483f", x - 3, 23.6, 6, 1.8, 0.6), dot(g, "#ffd45e", x, 26, 1);
  }],
  hardware: ["#c9b48e", (g) => {
    for (let y = 8; y < 34; y += 4) for (let x = 6; x < 60; x += 4) dot(g, "rgba(70,50,30,.35)", x, y, 0.5); // pegboard
    for (const [x, paint] of [[9, "#f4483f"], [18, "#3aa0f2"]] as const) bar(g, "#b98154", 2, [x, 14], [x, 30]), rect(g, "#7c8798", x - 4, 11, 8, 4, 0.8), rect(g, paint, x - 1.2, 23, 2.4, 7, 1);
    shape(g, "#c3ccd6", [25, 12], [42, 15], [42, 18], [25, 21]); // a saw
    rect(g, "#ff8b2b", 41, 12, 6, 9, 2);
    dot(g, "#c3ccd6", 53, 14, 3.4);
    dot(g, "#c9b48e", 53, 11.6, 1.7);
    bar(g, "#c3ccd6", 2.4, [53, 16], [53, 30]);
    for (let x = 9, i = 0; x < 60; x += 9.4, i++) { // paint
      rect(g, "#dfe6ee", x - 3.8, 38, 7.6, 8, 0.8);
      rect(g, JARS[i % 7]!, x - 3.8, 40, 7.6, 4);
    }
    rect(g, "#a86f45", LEFT, 46, RIGHT - LEFT, 2.4);
    for (let x = 8, i = 0; x < 60; x += 12, i++) rect(g, i % 2 ? "#e8d2a0" : "#d9b06a", x - 5, 51, 11, 10, 2.4), rect(g, i % 2 ? "#3f8a5c" : "#c8553d", x - 3, 54, 7, 3.4);
  }],
  sports: ["#9fe0ee", (g) => {
    for (const [x, paint, stripe] of [[10, "#ffd45e", "#f4483f"], [21, "#ffffff", "#19b8ac"], [32, "#f56ba0", "#ffffff"]] as const) {
      dot(g, paint, x, 34, 4.6, 26);
      rect(g, stripe, x - 0.8, 9, 1.6, 50);
      rect(g, stripe, x - 4.4, 40, 8.8, 3);
    }
    rect(g, "#23262f", 41, 14, 12, 17, 3); // a wetsuit
    for (const x of [41, 48.4]) rect(g, "#23262f", x, 28, 4.8, 18, 1.4);
    for (const [x, way] of [[41, -1], [53, 1]] as const) bar(g, "#23262f", 3.6, [x, 17], [x + way * 4, 28]);
    rect(g, "#ff8b2b", 41, 21, 12, 2.6);
    for (const [x, paint] of [[43, "#c8f04a"], [51, "#ff8b2b"], [57, "#ffffff"]] as const) dot(g, paint, x, 56, 4);
    bar(g, "#ffffff", 0.8, [40, 54], [43, 56.4], [46, 54.4]);
  }],
  home: ["#e8d3f0", (g) => {
    shape(g, "#ffd45e", [9, 18], [17, 18], [20, 27], [6, 27]);
    bar(g, "#5a4a44", 1.4, [13, 27], [13, 58]);
    rect(g, "#23262f", 32, 10, 26, 16, 1.4); // the telly, with a dog on it
    rect(g, "#7fd0f2", 33.6, 11.6, 22.8, 12.8);
    rect(g, "#6fc24a", 33.6, 20, 22.8, 4.4);
    dot(g, "#fff8ee", 45, 18.6, 3.4, 2.8);
    dot(g, "#a8743c", 48, 16.4, 2, 1.8);
    rect(g, "#ff7a5c", 22, 36, 36, 13, 3.6);
    rect(g, "#ff9276", 19, 44, 42, 11, 3);
    for (const x of [27, 40]) rect(g, "#ffb29c", x, 41, 12, 6, 2);
    rect(g, "#ffffff", 50, 33, 9, 6, 0.6);
    rect(g, "#f4483f", 51.4, 35, 6.2, 2);
    rect(g, "#b98154", LEFT, 57, RIGHT - LEFT, 5);
  }],
  cars: ["#8c97a8", (g) => {
    for (let y = 12, row = 0; y < 34; y += 12, row++) for (let x = 11 + row * 4; x < 60; x += 14) dot(g, "#23262f", x, y + 2, 6), dot(g, "#d3dae6", x, y + 2, 3.2), dot(g, "#6c788c", x, y + 2, 1.2);
    rect(g, "#f4483f", 6, 43, 26, 18, 1.2); // a chest of spanners
    for (const y of [45, 50.4, 55.8]) rect(g, "#c4342c", 8, y, 22, 4, 0.6), rect(g, "#ffffff", 16, y + 1.4, 6, 1.1);
    for (const [x, paint] of [[38, "#ffbf2e"], [45, "#3aa0f2"], [52, "#6fc24a"]] as const) rect(g, paint, x, 47, 5.6, 14, 1), rect(g, "#ffffff", x, 52, 5.6, 4), rect(g, paint, x + 1.6, 44.6, 2.4, 3);
  }],
  office: ["#dfe8f2", (g) => {
    for (let y = 7; y < 27; y += 2.6) rect(g, "#ffffff", LEFT, y, RIGHT - LEFT, 1.7); // blinds, nearly down
    dot(g, "#3f9a48", 12, 40, 5.4, 9);
    dot(g, "#6fc24a", 9, 36, 3, 5);
    rect(g, "#e07a4a", 8, 48, 8, 12, 1);
    rect(g, "#a86f45", 24, 46, 36, 3);
    rect(g, "#8a5a3c", 27, 49, 30, 12);
    rect(g, "#3a3d4d", 34, 35, 13, 9, 1);
    rect(g, "#7fd0f2", 35.2, 36.2, 10.6, 6.6);
    dot(g, "#e9a85c", 54, 38, 4, 4.4); // nobody told him it was the holidays
    dot(g, "#8a5a2c", 57.6, 38.6, 1.6, 3.8);
    rect(g, "#f4483f", 53.2, 42.4, 1.8, 4);
  }],
  pets: ["#c9f0e2", (g) => {
    rect(g, "#3a3d4d", 6, 10, 24, 17, 1.4);
    rect(g, "#5fc4ee", 7.6, 11.6, 20.8, 13.8); // fish
    for (const [x, y] of [[13, 16], [22, 20], [24, 14]] as const) dot(g, "#ff8b2b", x, y, 2.4, 1.4), shape(g, "#ff8b2b", [x + 2, y], [x + 4, y - 1.6], [x + 4, y + 1.6]);
    for (const x of [36, 43, 50]) bar(g, any(() => 0.3, ["#c3ccd6"]), 0.9, [x, 12], [x, 27]);
    dot(g, "#ffd45e", 45, 20, 3, 3.6);
    bar(g, "#8a94a4", 1.2, [34, 27], [34, 13], [43, 8], [54, 13], [54, 27], [34, 27]);
    for (const [x, paint, ear] of [[15, "#fff8ee", "#a8743c"], [33, "#c4813a", "#7a4a24"], [50, "#4a4650", "#2c2a33"]] as const) { // take us home
      dot(g, paint, x, 54, 6.4, 7);
      dot(g, paint, x, 43, 5.6, 5);
      dot(g, ear, x - 5.6, 43.6, 2, 4.6);
      dot(g, ear, x + 5.6, 43.6, 2, 4.6);
      dot(g, "#fff8ee", x, 45.4, 2.8, 2.2);
      dot(g, "#23262f", x, 44.2, 1.2, 0.9);
      for (const k of [-2, 2]) dot(g, "#23262f", x + k, 41.8, 0.8);
    }
  }],
  post: ["#fbe7d4", (g, random) => {
    for (let y = 9; y < 36; y += 6.6) for (let x = 6; x < 56; x += 7.4) { // pigeonholes
      rect(g, "#a86f45", x, y, 6.6, 5.8, 0.5);
      if (random() < 0.7) rect(g, any(random, ["#ffffff", "#fff3cf", "#ffd9e2"]), x + 0.9, y + 1.8, 4.8, 3.4);
    }
    rect(g, "#f4483f", LEFT, 42, RIGHT - LEFT, 3);
    for (const [x, w, h] of [[8, 12, 11], [22, 9, 7], [33, 14, 9], [49, 9, 13]] as const) {
      rect(g, "#d9a566", x, FOOT - h, w, h, 0.5);
      rect(g, "#f3d9a4", x + w / 2 - 1, FOOT - h, 2, h);
    }
  }],
  flowers: ["#5f9a72", (g, random) => {
    for (const [y, big] of [[24, 3.2], [40, 3.6], [55, 4]] as const) {
      for (let x = 9; x < 60; x += 11.6) {
        const paint = any(random, ["#f56ba0", "#ffbf2e", "#f4483f", "#ffffff", "#b795ff", "#ff8b2b"]);
        shape(g, "#c3ccd6", [x - 4, y], [x + 4, y], [x + 3, y + 7], [x - 3, y + 7]);
        for (let k = 0; k < 6; k++) {
          const [px, py] = [x - 4.4 + random() * 8.8, y - 2 - random() * 7];
          bar(g, "#2f7a3c", 0.8, [x, y], [px, py]);
          dot(g, paint, px, py, big * 0.62);
          dot(g, "#fff3cf", px, py, big * 0.2);
        }
      }
    }
  }],
};

const DISPLAYS = Object.entries(INSIDE) as Array<[Trade, (typeof INSIDE)[Trade]]>;

/** The frame round it, what's inside, and the light on the glass. */
const pane = ([back, draw]: (typeof INSIDE)[Trade]) => (g: G, random: Random): void => {
  rect(g, "#ffffff", 0, 0, 64, 64);
  g.save();
  g.beginPath();
  g.rect(LEFT, TOP, RIGHT - LEFT, FOOT - TOP + (draw === INSIDE.pub[1] ? 3 : 0));
  g.clip();
  rect(g, back, 0, 0, 64, 64);
  const deep = g.createLinearGradient(0, TOP, 0, FOOT);
  deep.addColorStop(0, "rgba(24,26,60,.4)");
  deep.addColorStop(0.5, "rgba(24,26,60,.06)");
  deep.addColorStop(1, "rgba(24,26,60,0)");
  g.fillStyle = deep;
  g.fillRect(0, 0, 64, 64);
  draw(g, random);
  // The wall's own shadow, then two streaks of sky.
  for (const [w, h, dark] of [[64, 7, 0.42], [5, 64, 0.26]] as const) {
    const shade = g.createLinearGradient(LEFT, TOP, LEFT + (h > w ? w : 0), TOP + (h > w ? 0 : h));
    shade.addColorStop(0, `rgba(14,20,60,${dark})`);
    shade.addColorStop(1, "rgba(14,20,60,0)");
    g.fillStyle = shade;
    g.fillRect(LEFT, TOP, w, h);
  }
  shape(g, "rgba(225,245,255,.2)", [LEFT, 40], [30, TOP], [38, TOP], [LEFT, 54]);
  shape(g, "rgba(225,245,255,.14)", [LEFT, 60], [44, TOP], [47, TOP], [LEFT + 2, 64]);
  g.restore();
};

export type Display = `show-${Trade}`;
export const WINDOWS = Object.fromEntries(DISPLAYS.map(([trade, inside]) => [`show-${trade}`, { metres: 3, draw: pane(inside) }])) as Record<Display, { metres: number; draw: (g: G, random: Random) => void }>;
