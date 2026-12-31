// Getting dressed. Your dog goes round on a turntable next to everything there is to wear, and
// whatever you press goes straight on. Which dog it is isn't up to you.

import { CARS, HATS, NECKS, PATTERNS, TOPS, DYES, type Getup, type KartState } from "@beagle/protocol";
import * as THREE from "three";
import { type Canvas, called, drawing, getup, keepDrawing, wear } from "./me";
import { type Painter, openPainter, paw } from "./painter";
import { coatOf } from "./scene/coat";
import { KartModel } from "./scene/kart";
import { COLOURS, liveryOf } from "./scene/livery";
import { stand } from "./scene/relief";

type Rail = "hat" | "top" | "neck" | "car" | "pattern";

const RAILS = { hat: HATS, top: TOPS, neck: NECKS, car: CARS, pattern: PATTERNS } as const;
const LABELS: Record<Rail, Record<string, string>> = {
  hat: { none: "No hat", cap: "Cap", bucket: "Bucket hat", bushie: "Bush hat", beanie: "Beanie", goggles: "Goggles", sunnies: "Sunnies", snorkel: "Snorkel", party: "Party hat", crown: "Crown", snag: "Snag" },
  top: { none: "Just fur", footy: "Footy jumper", hivis: "Hi-vis", hawaiian: "Loud shirt", singlet: "Singlet", raincoat: "Raincoat", flanno: "Flanno", suit: "Suit", own: "Paint your own" },
  neck: { scarf: "Scarf", bandana: "Bandana", bowtie: "Bow tie", lei: "Flowers", medal: "Medal", none: "Nothing" },
  car: { ute: "Ute", banger: "Old banger", buggy: "Beach buggy", hotrod: "Hot rod", tinny: "Tinny" },
  pattern: { plain: "Plain", stripes: "Stripes", flames: "Flames", checks: "Checks", spots: "Spots", twotone: "Two tone", sunset: "Sunset", rust: "Rust bucket", own: "Paint your own" },
};
const COLOUR_NAMES = ["Red", "Orange", "Yellow", "Lime", "Green", "Teal", "Sky", "Blue", "Purple", "Pink", "Cream", "Black"];
/** Where to look from for each: a height, how far along, how much to fit in, and which way round. 0 is head on. */
const LOOKS: Record<Rail | "sleeve", { y: number; x: number; span: number; turn: number }> = {
  hat: { y: 2.3, x: -0.42, span: 2, turn: 0.75 },
  top: { y: 1.5, x: -0.55, span: 1.8, turn: 2.35 },
  neck: { y: 1.7, x: -0.45, span: 1.6, turn: 0.75 },
  car: { y: 1.3, x: 0, span: 3.5, turn: 0.85 },
  pattern: { y: 0.95, x: 0, span: 2.5, turn: 1.0 },
  sleeve: { y: 1.5, x: -0.55, span: 1.8, turn: Math.PI },
};
const TILE = [192, 144] as const;
const OUT = 6000; // well clear of the town, or its shade falls on them
const SIDE = [-1.42, 1.56, 0.4, 1.26] as const; // the bit of the car a painting covers, as in paintjob.ts

const still: KartState = { id: "", x: 0, y: 0, s: 0, heading: 0, slip: 0, speed: 0, driftDir: 0, boostLeft: 0, dizzy: 0, cone: 0, tail: 0, rev: 0, turbo: 0 } as never;

/** The turntable and the light over it. It's kept from one visit to the next. */
function studio() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setScissorTest(true);
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight("#fff1d6", 2.6);
  light.position.set(OUT + 6, 9, 7);
  light.target.position.set(OUT, 0, 0);
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.5, 0.16, 40).translate(0, -0.085, 0),
    [new THREE.MeshLambertMaterial({ color: "#8fb0d6" }), new THREE.MeshLambertMaterial({ color: "#e9f1fa" }), new THREE.MeshLambertMaterial({ color: "#8fb0d6" })],
  );
  plate.position.x = OUT;
  scene.add(new THREE.HemisphereLight("#e8f4ff", "#b7b48c", 2.1), light, light.target, plate);
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 200);

  /** Draws one dog in the bottom left corner, this many pixels each way. */
  const shoot = (model: KartModel, [w, h]: readonly [number, number], { y, x, span }: { y: number; x: number; span: number }, turn: number, tip = 0.2, floor = true) => {
    camera.aspect = w / h;
    const away = (span / Math.min(1, camera.aspect) / 2 / Math.tan((10 * Math.PI) / 180)) * 1.06;
    const at = new THREE.Vector3(OUT + x, y, 0);
    camera.position.set(Math.cos(turn) * Math.cos(tip), Math.sin(tip), Math.sin(turn) * Math.cos(tip)).multiplyScalar(away).add(at);
    camera.lookAt(at);
    camera.updateProjectionMatrix();
    light.position.set(OUT + Math.cos(turn - 0.7) * 9, 9, Math.sin(turn - 0.7) * 9); // over your shoulder, wherever you are
    snap(model, [w, h], camera, floor);
  };
  const snap = (model: KartModel, [w, h]: readonly [number, number], from: THREE.Camera, floor: boolean) => {
    plate.visible = floor;
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    scene.add(model.root);
    renderer.render(scene, from);
    scene.remove(model.root);
  };
  return { renderer, shoot, snap };
}

let room: ReturnType<typeof studio> | null = null;
const pictures = new Map<string, HTMLCanvasElement>();

/** Sat still, with its ears and scarf settled. */
function posed(look: Getup, slot: number): KartModel {
  const model = new KartModel(look, slot, called, () => undefined);
  for (let t = 0; t < 40; t++) model.update(still, 0, 1 + t / 30, 1 / 30);
  model.root.position.set(OUT, 0, 0);
  return model;
}

export interface Wardrobe {
  shut: () => void;
}

/** `slot` is our spot on the grid. `done` is told when they're out of here. */
export function openWardrobe(slot: number, sound: { blip: (chosen: boolean) => void; yip: () => void }, done: () => void): Wardrobe {
  const dialog = document.querySelector<HTMLDialogElement>("#wardrobe")!;
  const find = <T extends HTMLElement = HTMLElement>(name: string) => dialog.querySelector<T>(`[data-${name}]`)!;
  const { renderer, shoot, snap } = (room ??= studio());
  const [mirror, tiles, easel, dyes] = [find("mirror"), find("tiles"), find("easel"), find("dyes")];
  const tabs = [...dialog.querySelectorAll<HTMLButtonElement>("[data-rail]")];
  mirror.prepend(renderer.domElement);
  find("who").textContent = called;
  find("coat").textContent = coatOf(getup().dog).called;

  stand(() => 0);
  let rail: Rail = "hat";
  let model = posed(getup(), slot);
  let queue: { into: HTMLCanvasElement; look: Getup; rail: Rail }[] = [];
  let painter: Painter | null = null;
  let turn = 0.75;
  let aim = { ...LOOKS.car };
  let held: number | null = null; // where the finger was
  let handled = -9; // when they last turned it themselves
  let pleased = 0; // seconds of wagging left

  const drawn = (what: Canvas): string => {
    const { dye, paint: car } = getup();
    return drawing(what) ?? paw(what, what === "top" ? COLOURS[dye]! : car < 0 ? liveryOf(slot).van : COLOURS[car]!);
  };

  /** Tries something on, and it's saved there and then. */
  const change = (what: Partial<Getup>, happy = true) => {
    const next = { ...getup(), ...what };
    if (next.top === "own") next.ownTop = drawn("top");
    if (next.pattern === "own") next.ownCar = drawn("car");
    wear(next);
    model.dispose();
    model = posed(getup(), slot);
    if (happy) pleased = 0.7;
  };

  /** What a tile shows: just that one thing, so it can be told from the others. */
  const plainly = (which: Rail, value: string): Getup => {
    const now = getup();
    const bare = { ...now, hat: "none", top: "none", neck: "none", [which]: value } as Getup;
    delete bare.ownTop;
    delete bare.ownCar;
    if (which === "car" || which === "pattern") {
      if ((which === "pattern" ? value : now.pattern) === "own") bare.ownCar = drawn("car");
      return { ...bare, dye: 0 };
    }
    if (value === "own") bare.ownTop = drawn("top");
    return { ...bare, car: "ute", pattern: "plain", paint: -1, mark: 1 };
  };

  const picture = (which: Rail, value: string): HTMLCanvasElement => {
    const look = plainly(which, value);
    const key = JSON.stringify([which, look, slot]);
    let into = pictures.get(key);
    if (!into) {
      into = document.createElement("canvas");
      [into.width, into.height] = TILE;
      pictures.set(key, into);
      for (const old of pictures.keys()) {
        if (pictures.size <= 120) break;
        pictures.delete(old);
      }
      queue.push({ into, look, rail: which });
    }
    return into;
  };

  const swatches = (name: string, chosen: number, from: number, pick: (i: number) => void): HTMLElement => {
    const row = document.createElement("div");
    row.className = "swatches";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", name);
    const label = document.createElement("span");
    label.textContent = name;
    row.append(label);
    for (let i = from; i < DYES; i++) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = i < 0 ? "dab team" : "dab";
      const { van, trim } = liveryOf(slot);
      button.style.setProperty("--dab", i < 0 ? van : COLOURS[i]!);
      if (i < 0) button.style.setProperty("--trim", trim);
      button.setAttribute("aria-label", i < 0 ? "Whatever colour you're given" : COLOUR_NAMES[i]!);
      button.setAttribute("aria-pressed", String(i === chosen));
      button.onclick = () => {
        sound.blip(false);
        pick(i);
        lay();
        [...dyes.querySelectorAll<HTMLElement>(`[aria-label="${name}"] .dab`)][i - from]?.focus();
      };
      row.append(button);
    }
    return row;
  };

  /** Puts out everything on this rail. */
  const lay = () => {
    const now = getup();
    for (const tab of tabs) {
      const on = tab.dataset.rail === rail;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    }
    // Whatever was waiting for its picture still wants one next time, so forget it was asked for.
    for (const [key, into] of pictures) if (queue.some((q) => q.into === into)) pictures.delete(key);
    queue = [];
    tiles.setAttribute("aria-label", tabs.find((tab) => tab.dataset.rail === rail)!.textContent!);
    tiles.replaceChildren(
      ...RAILS[rail].map((value) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "peg";
        button.dataset.value = value;
        button.setAttribute("aria-pressed", String(now[rail] === value));
        const words = document.createElement("span");
        words.textContent = LABELS[rail][value]!;
        button.append(picture(rail, value), words);
        button.onclick = () => {
          sound.blip(true);
          const again = getup()[rail] === value;
          if (!again) change({ [rail]: value });
          if (value === "own") return paint(rail === "top" ? "top" : "car");
          for (const each of tiles.children) each.setAttribute("aria-pressed", String(each === button));
          colours();
        };
        return button;
      }),
    );
    colours();
  };

  const colours = () => {
    const now = getup();
    if (rail === "car" || rail === "pattern") {
      dyes.replaceChildren(swatches("Car", now.paint, -1, (paint) => change({ paint }, false)));
      if (now.pattern !== "plain" && now.pattern !== "own") dyes.append(swatches("Pattern", now.mark, 0, (mark) => change({ mark }, false)));
    } else dyes.replaceChildren(swatches("Colour", now.dye, 0, (dye) => change({ dye }, false)));
  };

  /** What they're painting on: the side of the car, or the back of the shirt laid out flat. */
  const blank = (what: Canvas): HTMLCanvasElement => {
    const { ownCar, ...now } = getup();
    const out = document.createElement("canvas");
    const pen = out.getContext("2d")!;
    if (what === "top") {
      [out.width, out.height] = [240, 200];
      const round = pen.createLinearGradient(0, 0, 240, 0);
      for (const [at, dark] of [[0, 0.28], [0.25, 0.06], [0.5, 0], [0.75, 0.06], [1, 0.28]] as const) round.addColorStop(at, `rgb(20 24 60 / ${dark})`);
      pen.fillStyle = COLOURS[now.dye]!;
      pen.fillRect(0, 0, 240, 200);
      pen.fillStyle = round;
      pen.fillRect(0, 0, 240, 200);
      return out;
    }
    [out.width, out.height] = [480, 200];
    const bare = posed({ ...now, pattern: "plain" }, slot);
    const [left, right, low, high] = SIDE;
    const camera = new THREE.OrthographicCamera((left - right) / 2, (right - left) / 2, high, low, 0.1, 40);
    camera.position.set(OUT + (left + right) / 2, 0, 12);
    camera.updateMatrixWorld();
    fit(Math.max(renderer.domElement.width, 480), Math.max(renderer.domElement.height, 200));
    snap(bare, [480, 200], camera, false);
    pen.drawImage(renderer.domElement, 0, renderer.domElement.height - 200, 480, 200, 0, 0, 480, 200);
    bare.dispose();
    return out;
  };

  const paint = (what: Canvas) => {
    dialog.classList.add("painting");
    easel.hidden = false;
    find("easel-of").textContent = what === "car" ? "Both sides of the car. The front's on the right." : "Goes on the back, and again on the chest.";
    painter?.shut();
    painter = openPainter(easel, what, drawn(what), blank(what), () => sound.blip(false), (next) => {
      keepDrawing(what, next);
      change({}, false);
    });
    find("painted").focus();
  };
  const putAway = () => {
    painter?.shut();
    painter = null;
    easel.hidden = true;
    dialog.classList.remove("painting");
    lay();
    tiles.querySelector<HTMLElement>('[data-value="own"]')?.focus();
  };

  const surprise = () => {
    const one = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
    change({
      hat: one(HATS),
      top: one(TOPS.filter((t) => t !== "own" || drawing("top"))),
      neck: one(NECKS),
      dye: Math.floor(Math.random() * DYES),
      car: one(CARS),
      pattern: one(PATTERNS.filter((p) => p !== "own" || drawing("car"))),
      paint: Math.floor(Math.random() * DYES),
      mark: Math.floor(Math.random() * DYES),
    });
    sound.yip();
    pleased = 1.4;
    lay();
  };

  const fit = (w: number, h: number) => {
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false);
  };

  let last = performance.now();
  let clock = 0;
  let going = requestAnimationFrame(function tick(now) {
    going = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    clock += dt;
    const sharp = Math.min(2, devicePixelRatio);
    const [w, h] = [Math.max(TILE[0], Math.round(mirror.clientWidth * sharp)), Math.max(TILE[1], Math.round(mirror.clientHeight * sharp))];
    fit(w, h);

    const next = queue.shift();
    if (next) {
      const dummy = posed(next.look, slot);
      shoot(dummy, TILE, LOOKS[next.rail], LOOKS[next.rail].turn, 0.2, false);
      next.into.getContext("2d")!.drawImage(renderer.domElement, 0, h - TILE[1], ...TILE, 0, 0, ...TILE);
      dummy.dispose();
    }

    const own = painter !== null;
    const wanted = LOOKS[own && rail === "top" ? "sleeve" : rail];
    const ease = 1 - Math.exp(-dt * 7);
    // Further back than the tiles, so there's always some car or some ears in it.
    const wide = wanted.span < 2.2 ? { ...wanted, span: wanted.span * 1.4 } : LOOKS.car;
    for (const k of ["x", "y", "span"] as const) aim[k] += (wide[k] - aim[k]) * ease;
    if (held === null && clock - handled > 2.5) {
      const sway = wanted.turn + Math.sin(clock * 0.5) * (own ? 0.15 : 0.55);
      turn += Math.atan2(Math.sin(sway - turn), Math.cos(sway - turn)) * (1 - Math.exp(-dt * 3));
    }
    pleased = Math.max(0, pleased - dt);
    model.update({ ...still, turbo: pleased } as KartState, 0, clock + 3, dt);
    model.root.position.set(OUT, 0, 0);
    shoot(model, [w, h], aim, turn);
  });

  mirror.onpointerdown = (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    held = e.clientX;
    mirror.setPointerCapture(e.pointerId);
  };
  mirror.onpointermove = (e) => {
    if (held === null) return;
    turn -= (held - e.clientX) * -0.011;
    held = e.clientX;
    handled = clock;
  };
  mirror.onpointerup = mirror.onpointercancel = () => (held = null);

  for (const tab of tabs)
    tab.onclick = () => {
      sound.blip(false);
      rail = tab.dataset.rail as Rail;
      handled = -9;
      lay();
      tiles.scrollTop = 0;
    };
  find("surprise").onclick = surprise;
  find("painted").onclick = () => {
    sound.blip(true);
    putAway();
  };

  const shut = () => {
    if (dialog.open) dialog.close();
  };
  const back = () => {
    sound.blip(true);
    if (painter) putAway();
    else shut();
  };
  find("shut").onclick = back;
  dialog.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  dialog.onkeydown = (e) => {
    e.stopPropagation(); // the menu underneath uses the same keys
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const at = tabs.indexOf(e.target as HTMLButtonElement);
    if (!way || at < 0) return;
    e.preventDefault();
    const to = tabs[(at + way + tabs.length) % tabs.length]!;
    to.click();
    to.focus();
  };
  dialog.onclose = () => {
    cancelAnimationFrame(going);
    if (painter) {
      painter.shut();
      easel.hidden = true;
      dialog.classList.remove("painting");
    }
    for (const [key, into] of pictures) if (queue.some((q) => q.into === into)) pictures.delete(key);
    model.dispose();
    renderer.setSize(1, 1, false); // hands the memory back
    done();
  };
  lay();
  if (!dialog.open) dialog.showModal();
  tabs[0]!.focus({ preventScroll: true });
  return { shut };
}
