import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import "./style.css";
import { Input, type Controls } from "./controls";
import { chipVanBend } from "./courses";
import { Hud, showTime } from "./hud";
import { roadMap } from "./map";
import { Menu } from "./menu";
import { TICK_HZ, type RaceSource } from "./race/source";
import { StandinRace, followRoad } from "./race/standin";
import { Road, wrapAngle } from "./road";
import { buildBend } from "./scene/bend";
import { ChaseCamera } from "./scene/camera";
import { KartModel } from "./scene/kart";
import { PAINT, toWorld } from "./scene/kit";
import { Puffs } from "./scene/puffs";
import { ScentTrail } from "./scene/scent";
import { Sound } from "./sound";

const DT = 1 / TICK_HZ;
const BEST_KEY = `beagle-kart:best:${chipVanBend.fingerprint}`;

const course = chipVanBend;
const road = new Road(course);
const finishLine = course.gates[course.gates.length - 1]!;
const hud = new Hud();
const input = new Input(hud.pad);
const sound = new Sound();
const menu = new Menu(hud.title, () => sound.blip(false));
let cover = menu.cover();

// The one line to change when the real kart, and later a live room, are ready.
const newRace = (): RaceSource => new StandinRace(course);

if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(PAINT.haze, 120, 760);
const light = new THREE.HemisphereLight("#eef6ff", "#f2e4cf", 2.35);
const sun = new THREE.DirectionalLight(PAINT.sun, 2.4);
sun.position.set(10, 90, 150);
sun.target.position.set(80, 0, 60);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -125, right: 125, top: 110, bottom: -110, near: 10, far: 320 });
scene.add(light, sun, sun.target);

const chase = new ChaseCamera();
const otto = new KartModel();
const puffs = new Puffs();
const scent = course.scentLines.map((line) => new ScentTrail(line));
scene.add(otto.root, puffs.points, ...scent.map((s) => s.root));

let race = newRace();
let before: KartState = { ...me() };
let controls: Controls = { steer: 0, brake: false, drift: false, item: false };
let mode: "title" | "race" | "done" = "title";
let autopilot = false;
let frozen = false;
let owed = 0;
let smoke = 0;

function me(): KartState {
  return race.state.karts.find((k) => k.id === race.myId)!;
}

function start(): void {
  sound.wake();
  sound.blip(true);
  race = newRace();
  before = { ...me() };
  owed = 0;
  mode = "race";
  hud.title.hidden = hud.result.hidden = true;
  hud.root.hidden = hud.pad.hidden = false;
  hud.hush();
  input.release();
  chase.cut();
}

/** Where the scent runs across the road just ahead, for the autopilot. */
function scentLane(s: number): number {
  const spots = course.scentLines.flatMap((line) => line.path.map(([x, y]) => road.locate(x, y)));
  const ahead = spots.filter((spot) => Math.abs(spot.s - s - 9) < 2);
  return ahead[0]?.lateral ?? 0;
}

/** One tick of the race, then react to whatever changed. */
function tick(): void {
  const state = race.state;
  before = { ...me() };
  const wait = state.greenTick - state.tick;
  const scents = state.hotScents.length;
  controls = autopilot ? followRoad(road, me(), scentLane(me().s)) : input.read(DT);
  race.step(controls);
  const kart = me();
  const nowWait = race.state.greenTick - race.state.tick;

  for (const second of [3, 2, 1, 0]) {
    if (wait > second * TICK_HZ && nowWait <= second * TICK_HZ) sound.light(second === 0);
  }
  if (wait > 0 && nowWait <= 0) hud.shout("Go!");
  if (kart.boostLeft > before.boostLeft + 0.01) {
    sound.whoosh();
    if (race.state.hotScents.length > scents) {
      sound.yip();
      hud.shout("Good sniff!");
    }
  }
  if (before.speed - kart.speed > 1) sound.thud();
  if (kart.finishTick >= 0 && before.finishTick < 0) finished((kart.finishTick - race.state.greenTick) / TICK_HZ);
}

function finished(seconds: number): void {
  mode = "done";
  sound.fanfare();
  let best: number | null = null;
  try {
    best = Number(localStorage.getItem(BEST_KEY)) || null;
    if (best === null || seconds < best) localStorage.setItem(BEST_KEY, String(seconds));
  } catch {
    // Private window: no best time kept.
  }
  const mine = race;
  setTimeout(() => {
    if (mode !== "done" || race !== mine) return;
    hud.pad.hidden = true;
    hud.finish(seconds, best);
  }, 900);
}

/** The kart part way between the last two ticks, so it is smooth on any screen. */
function blend(a: KartState, b: KartState, t: number): KartState {
  const mix = (p: number, q: number) => p + (q - p) * t;
  return {
    ...b,
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    heading: a.heading + wrapAngle(b.heading - a.heading) * t,
    slip: mix(a.slip, b.slip),
    speed: mix(a.speed, b.speed),
  };
}

const SMOKE = new THREE.Color("#ffffff");
const DUST = new THREE.Color("#ffe3a6");
const FLAME = new THREE.Color("#ff9d2e");
const at = new THREE.Vector3();
const push = new THREE.Vector3();

function trails(kart: KartState, dt: number): void {
  const spot = road.locate(kart.x, kart.y, kart.s);
  const onVerge = Math.abs(spot.lateral) > road.at(spot.s).width / 2 && kart.speed > 4;
  const boosting = kart.boostLeft > 0;
  if (kart.driftDir === 0 && !onVerge && !boosting) return;
  smoke += dt * 42;
  const facing = kart.heading + kart.slip;
  for (; smoke > 1; smoke--) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = kart.x - Math.cos(facing) * 1 - Math.sin(facing) * side * 0.7;
    const y = kart.y - Math.sin(facing) * 1 + Math.cos(facing) * side * 0.7;
    at.copy(toWorld(x, y, 0.2));
    push.copy(toWorld(Math.cos(kart.heading), Math.sin(kart.heading)).multiplyScalar(kart.speed * 0.3));
    push.x += Math.random() - 0.5;
    push.z += Math.random() - 0.5;
    push.y = 0.6 + Math.random() * 0.8;
    if (kart.driftDir !== 0) puffs.puff(at, push, SMOKE, 0.35, 1.7, 0.7, 0.42);
    else if (onVerge) puffs.puff(at, push, DUST, 0.3, 1.5, 0.6, 0.5);
    if (boosting) {
      at.y = 0.4;
      push.multiplyScalar(1.8).setY(0.3);
      puffs.puff(at, push, FLAME, 0.75, 0.15, 0.34, 0.9);
    }
  }
}

// Sharpness: start crisp, and give some up if the phone cannot keep pace.
let sharpness = Math.min(devicePixelRatio, 2);
let frames = 0;
let measured = 0;
let slowSpells = 0;

function resize(): void {
  const { innerWidth: w, innerHeight: h } = window;
  if (!w || !h) return;
  renderer.setPixelRatio(sharpness);
  renderer.setSize(w, h, false);
  chase.resize(w / h);
  cover = menu.cover();
}

function pace(dt: number): void {
  frames++;
  measured += dt;
  if (measured < 1) return;
  const fps = frames / measured;
  frames = measured = 0;
  slowSpells = fps < 50 ? slowSpells + 1 : 0;
  if (slowSpells >= 2 && sharpness > 0.8) {
    sharpness = Math.max(0.8, sharpness * 0.82);
    slowSpells = 0;
    resize();
  }
  if (!hud.perf.hidden) {
    const { render } = renderer.info;
    hud.perf.textContent = `${fps.toFixed(0)} fps\nsharpness ${sharpness.toFixed(2)}\n${render.calls} draws\n${Math.round(render.triangles / 1000)}k triangles`;
  }
}

let last = 0;
let clock = 0;
let scenery: ReturnType<typeof buildBend>;

function frame(now: number): void {
  const elapsed = Math.min(1, (now - last) / 1000);
  last = now;
  const dt = Math.min(0.1, Math.max(0, elapsed));
  clock += dt;
  if (mode !== "title" && !frozen) {
    owed += dt;
    for (; owed >= DT; owed -= DT) tick();
  }
  const kart = mode === "title" ? me() : blend(before, me(), owed / DT);
  otto.update(kart, controls.steer, clock, dt);
  if (mode === "title") {
    chase.showOff(kart, clock, cover);
    sound.rest();
  } else {
    chase.update(kart, clock, dt);
    sound.drive(kart, clock);
    trails(kart, dt);
    hud.update(race.state, kart, finishLine - kart.s);
  }
  puffs.update(dt);
  puffs.setScale(renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(chase.camera.fov / 2)));
  scent.forEach((trail, i) => {
    const until = Math.max(0, ...race.state.hotScents.filter((h) => h.line === i).map((h) => h.untilTick));
    trail.update(Math.min(1, Math.max(0, (until - race.state.tick) / TICK_HZ)), clock, dt);
  });
  scenery.update(clock);
  renderer.render(scene, chase.camera);
  pace(elapsed);
}

function listen(): void {
  const click = (selector: string, action: () => void) =>
    document.querySelector(selector)!.addEventListener("click", action);
  click("[data-drive]", start);
  click("[data-rematch]", start);
  click("[data-again]", start);
  click("[data-controls]", () => {
    sound.wake();
    sound.blip(true);
    cover = menu.cover();
  });
  const mutes = document.querySelectorAll<HTMLElement>("[data-mute]");
  for (const mute of mutes) {
    mute.addEventListener("click", () => {
      const on = mute.getAttribute("aria-pressed") !== "true";
      for (const each of mutes) each.setAttribute("aria-pressed", String(on));
      sound.wake();
      sound.mute(!on);
      if (on) sound.blip(true);
    });
  }
  // Buttons keep focus after a click, and then Space would press them instead of drifting.
  document.addEventListener("click", (e) => (e.target as HTMLElement).closest<HTMLElement>("#hud button")?.blur());
  let taps: number[] = [];
  const togglePerf = () => (hud.perf.hidden = !hud.perf.hidden);
  click("[data-clock]", () => {
    taps = [...taps.filter((t) => performance.now() - t < 900), performance.now()];
    if (taps.length < 3) return;
    taps = [];
    togglePerf();
  });
  hud.pad.querySelector("[data-steer]")!.addEventListener("pointerdown", () => document.body.classList.add("steered"));
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "KeyP") togglePerf();
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.code === "KeyR" && mode !== "title") start();
    if (e.code === "Enter" && !onButton && mode !== "race") start();
  });
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => document.hidden && sound.rest());
}

/** The course card and the race map, both from the course file. */
function describe(): void {
  const startLine = me().s;
  document.querySelector("[data-view]")!.innerHTML = roadMap(road, startLine, finishLine, true);
  document.querySelector("[data-length]")!.textContent = `${Math.round(finishLine - startLine)} m by the water`;
  hud.drawMap(roadMap(road, startLine, finishLine, false));
  try {
    const best = Number(localStorage.getItem(BEST_KEY));
    if (best) document.querySelector("[data-record]")!.textContent = showTime(best);
  } catch {
    // Private window: no best time kept.
  }
}

async function open(): Promise<void> {
  describe();
  // Signs are painted onto textures, so the lettering has to be here first.
  await Promise.race([
    Promise.all([document.fonts.load("64px 'Titan One'"), document.fonts.load("16px DotGothic16")]),
    new Promise((done) => setTimeout(done, 2500)),
  ]).catch(() => undefined);
  scenery = buildBend(road);
  scene.add(scenery.root);
  resize();
  renderer.shadowMap.autoUpdate = false; // the town never moves, so its shadows are drawn once
  renderer.shadowMap.needsUpdate = true;
  listen();
  if (new URLSearchParams(location.search).has("perf")) hud.perf.hidden = false;
  last = performance.now();
  renderer.setAnimationLoop(frame);
}

void open();

// For checking the game from a script.
Object.assign(window, {
  __bk: {
    state: () => race.state,
    mode: () => mode,
    autopilot: (on: boolean) => (autopilot = on),
    freeze: (on: boolean) => (frozen = on),
    scene,
    draws: () => ({ ...renderer.info.render }),
  },
});
