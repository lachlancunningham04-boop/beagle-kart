import { DT, Road, STEP_HZ, dogDrives, lineUp, placings, progress, wrapAngle, type Controls } from "@beagle/kart";
import type { KartState, RaceState } from "@beagle/protocol";
import type { TownFile } from "@beagle/town";
import * as THREE from "three";
import "./style.css";
import { Input } from "./controls";
import { nelsonBay, surroundings } from "./courses";
import { Hud, ordinal, showTime } from "./hud";
import { roadMap } from "./map";
import { Mates, invitation, upNext } from "./mates";
import { Menu } from "./menu";
import { NextTown } from "./next";
import { canRaceMates } from "./race/link";
import { LiveRace } from "./race/live";
import { SoloRace } from "./race/solo";
import type { RaceSource } from "./race/source";
import { fetchTown, findRace, isKey } from "./race/towns";
import { Boxes } from "./scene/boxes";
import { buildBay, sunlight, type Scenery } from "./scene/bay";
import { ChaseCamera } from "./scene/camera";
import { falling } from "./scene/falling";
import { Field, type Driver } from "./scene/field";
import { lighting, nextHours, savedHours, timeOf, type Light } from "./scene/hours";
import { PAINT, seeded, toWorld } from "./scene/kit";
import { lookOf } from "./scene/looks";
import { loadKit, loadModels } from "./scene/models";
import { Picture, nextGrain, savedGrain } from "./scene/picture";
import { Puffs } from "./scene/puffs";
import { layOut, under } from "./scene/relief";
import { ScentTrail } from "./scene/scent";
import { air, forecast, nextWeather, savedWeather, weather, type Weather } from "./scene/weather";
import { keep, take } from "./shelf";
import { Sound } from "./sound";

const made = await whichTown();
const course = made?.course ?? nelsonBay;
const canBuild = import.meta.env.MODE !== "single";
const BEST_KEY = `beagle-kart:best:${course.fingerprint}`;

const road = new Road(course);
if (made) layOut(road, made);
const hud = new Hud();
const input = new Input(hud.pad);
const sound = new Sound();
const menu = new Menu(hud.title, () => sound.blip(false));
let cover = menu.cover();
const mates = new Mates(course, made, {
  crew: gather,
  state: heard,
  moving: (town) => hud.tell(`Off to ${town}`),
  signal: (ok) => hud.tell(ok ? "" : "Signal dropped. Your dog's driving."),
  gone: () => {
    hud.tell("");
    if (live) toTitle("[data-lobby]");
  },
});

let onward: TownFile | null = null; // built while we raced alone
const next = new NextTown(async (town) => {
  if (mates.link) {
    await mates.lineUp(town);
    return `${town.course.name} is in the queue.`;
  }
  await keep(town);
  onward = town;
  if (mode === "done") hud.onward(town.course.name);
  return `${town.course.name} is ready.`;
});

if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const look = lookOf(made ?? {});
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(look.haze, 70, 700);
const picture = new Picture(renderer, look.cold);
let grain = savedGrain();
let hours = savedHours();
let skies = savedWeather(look);
let held: Light | null = null; // for checking the game from a script
const light = new THREE.HemisphereLight();
const sun = new THREE.DirectionalLight();
const daylight = lighting(scene.fog as THREE.Fog, light, sun, look);
sun.castShadow = true;
sunlight(road, sun);
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.06;
scene.add(light, sun, sun.target);

const chase = new ChaseCamera();
const puffs = new Puffs();
const field = new Field((from, id) => {
  const kart = shown.find((k) => k.id === id);
  if (!kart) return;
  // Slower than the van, so it is left hanging behind.
  push.copy(toWorld(Math.cos(kart.heading), Math.sin(kart.heading))).multiplyScalar(kart.speed * 0.75);
  push.x += (Math.random() - 0.5) * 2;
  push.z += (Math.random() - 0.5) * 2;
  push.y = 1 + Math.random() * 1.6;
  puffs.puff(from, push, DROP, 0.3, 0.1, 0.5, 0.85);
});
const boxes = new Boxes(road, (spot, speed, id) => {
  if (id === race.myId) sound.thud();
  for (let i = 0; i < 6; i++) {
    push.set((Math.random() - 0.5) * 6, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 6);
    puffs.puff(spot, push, DUST, 0.4, 1.3 + speed * 0.02, 0.5, 0.5);
  }
});
const above = weather((away) => mode !== "title" && sound.thunder(away));
const drops = falling();
const scent = course.scentLines.map((line) => new ScentTrail(line));
scene.add(field.root, boxes.mesh, puffs.points, drops.root, ...scent.map((s) => s.root));

const alone: Driver[] = [{ id: "me", name: "Otto", slot: 0 }];
let race: RaceSource = new SoloRace(road);
let live: LiveRace | null = null; // the same race, when it is against mates
let before: KartState[] = race.state.karts;
let shown: KartState[] = before; // part way between the last two ticks
let controls: Controls = { steer: 0, brake: false, drift: false, item: false };
let mode: "title" | "race" | "done" = "title";
let autopilot = false;
let frozen = false;
let owed = 0;
let astray = 0; // ticks spent driving the wrong way
const smoke = new Map<string, number>();
let coming: [Weather, Weather] = ["sunny", "sunny"];

function mine(karts: KartState[]): KartState {
  return karts.find((k) => k.id === race.myId)!;
}

/** Put a race on the road, with everyone in it. */
function show(next: RaceSource, drivers: Driver[]): void {
  race = next;
  before = shown = race.state.karts;
  owed = 0;
  field.cast(drivers, race.myId);
  hud.cast(drivers, race.myId);
}

function begin(next: RaceSource, drivers: Driver[]): void {
  show(next, drivers);
  mode = "race";
  hud.title.hidden = hud.result.hidden = true;
  hud.root.hidden = hud.pad.hidden = false;
  document.body.classList.toggle("mates", live !== null);
  // Everyone in a race knows when its green light is, so they all get the same weather.
  coming = forecast(look, live ? seeded(next.state.greenTick) : Math.random);
  hud.hush();
  input.release();
  chase.cut();
}

function drive(): void {
  sound.wake();
  sound.blip(true);
  live = null;
  begin(new SoloRace(road), alone);
}

/** Go again: straight away alone, or once everyone is ready. */
function rematch(): void {
  if (!live && onward) return void (location.href = `./?town=${onward.course.id}`);
  if (!live) return drive();
  sound.blip(true);
  mates.ready(!mates.me?.ready);
}

function toTitle(deck: "[data-home]" | "[data-lobby]"): void {
  live = null;
  mode = "title";
  hud.root.hidden = hud.pad.hidden = hud.result.hidden = true;
  hud.title.hidden = false;
  menu.show(deck);
  cover = menu.cover();
  gather();
}

/** Back to the menu from anywhere, giving up our seat. */
function quit(): void {
  sound.wake();
  sound.blip(true);
  mates.leave();
  hud.tell("");
  toTitle("[data-home]");
}

/** While we wait, everyone in the room pulls up on the grid. */
function gather(): void {
  if (mode !== "title") {
    if (mode === "done" && live) standings();
    return;
  }
  const crew = mates.info?.players ?? [];
  if (canBuild && mates.link) next.put(document.querySelector<HTMLElement>("[data-lobby]")!, document.querySelector("[data-lobby] > .row"));
  else next.hide();
  const me = mates.link?.myId;
  if (!me || !crew.length) return show(new SoloRace(road), alone);
  // Us at the front, so the camera has us, and whoever turned up behind.
  const grid = [me, ...crew.map((p) => p.id).filter((id) => id !== me)];
  const state = lineUp(road, grid);
  show({ state, myId: me, pace: 1, step: () => state }, crew);
  cover = menu.cover();
}

/** News from the server, 20 times a second. */
function heard(state: RaceState): void {
  const { link } = mates;
  if (!link) return;
  const on = state.phase === "countdown" || state.phase === "racing";
  const driving = state.karts.some((k) => k.id === link.myId);
  mates.setRacing(on && !driving);
  if (live?.state.greenTick === state.greenTick) {
    live.hear(state);
    if (mode === "race" && state.phase === "finished") finished(); // they gave up waiting for us
    if (mode === "done") standings();
  } else if (on && driving) {
    live = new LiveRace(road, link.myId, state, (packet) => link.send("input", packet));
    const drivers = state.karts.map(({ id }) => mates.met.get(id) ?? { id, name: "Mate", slot: 7 });
    begin(live, drivers);
    if (mine(state.karts).finishTick >= 0) finished(); // a refresh after crossing the line
  }
}

function standings(): void {
  if (!live || hud.pad.hidden === false) return; // still rolling over the line
  const { official } = live;
  const over = official.phase === "finished";
  const order = placings(road, official);
  const place = order.findIndex((k) => k.id === live!.myId);
  const results = order.map(({ id, finishTick }) => {
    const { name, slot } = mates.met.get(id) ?? { name: "Mate", slot: 7 };
    return { name, slot, me: id === live!.myId, seconds: finishTick < 0 ? null : (finishTick - official.greenTick) / STEP_HZ };
  });
  const verdict = place === 0 ? "You won" : results[place]?.seconds == null ? "Out of time" : `You came ${ordinal(place + 1)}`;
  const ready = mates.me?.ready ?? false;
  const info = mates.info;
  const [then] = info?.next ?? [];
  hud.queue(info && then ? `Next up: ${upNext(info)}` : "");
  const go = !ready ? (then ? `Next town: ${then.name}` : "Go again") : over ? `Waiting for ${mates.waitingFor ?? "the lights"}` : "Waiting for the finish";
  hud.standings(verdict, results, go, ready);
}

/** One tick of the race, then react to whatever changed. */
function tick(): void {
  const state = race.state;
  before = state.karts;
  const was = mine(before);
  const wait = state.greenTick - state.tick;
  const sniffed = state.hotScents.filter((h) => h.by === race.myId).length;
  controls = autopilot ? dogDrives(road, was) : input.read(DT);
  race.step(controls);
  const kart = mine(race.state.karts);
  const nowWait = race.state.greenTick - race.state.tick;

  for (const second of [3, 2, 1, 0]) {
    if (wait > second * STEP_HZ && nowWait <= second * STEP_HZ) sound.light(second === 0);
  }
  if (wait > 0 && nowWait <= 0) hud.shout("Go!");
  if (kart.boostLeft > was.boostLeft + 0.01) {
    sound.whoosh();
    if (race.state.hotScents.filter((h) => h.by === race.myId).length > sniffed) {
      sound.yip();
      hud.shout("Good sniff!");
    }
  }
  if (was.speed - kart.speed > 1) sound.thud();
  if (kart.lap > Math.max(1, was.lap) && kart.finishTick < 0) {
    sound.bell(kart.lap === course.laps);
    hud.shout(kart.lap === course.laps ? "Final lap!" : `Lap ${kart.lap}`);
  }
  const backwards = kart.speed > 2 && Math.cos(kart.heading - road.facing(kart.x, kart.y, kart.s)) < -0.3;
  astray = backwards ? astray + 1 : 0;
  if (astray % (2 * STEP_HZ) === STEP_HZ) hud.shout("Wrong way!");
  if (mode === "race" && kart.finishTick >= 0) finished();
}

function finished(): void {
  mode = "done";
  const { finishTick } = mine(race.state.karts);
  if (finishTick >= 0) sound.fanfare();
  const over = race;
  const seconds = (finishTick - race.state.greenTick) / STEP_HZ;
  const best = live ? null : keepBest(seconds);
  setTimeout(() => {
    if (mode !== "done" || race !== over) return;
    hud.pad.hidden = true;
    if (canBuild) next.put(hud.result, hud.result.querySelector(".small"));
    if (live) standings();
    else hud.finish(seconds, best);
    if (!live && onward) hud.onward(onward.course.name);
  }, 900);
}

/** Saves a new best time, and gives back the one before it. */
function keepBest(seconds: number): number | null {
  try {
    const best = Number(localStorage.getItem(BEST_KEY)) || null;
    if (best === null || seconds < best) localStorage.setItem(BEST_KEY, String(seconds));
    return best;
  } catch {
    return null; // Private window: no best time kept.
  }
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
const DROP = new THREE.Color("#8fe0f5");
const SPRAY = new THREE.Color("#c3d6e6");
const FLAME = new THREE.Color("#ff9d2e");
const at = new THREE.Vector3();
const push = new THREE.Vector3();

function trails(kart: KartState, dt: number): void {
  const onVerge = road.gap(kart.x, kart.y, kart.s) > 0 && kart.speed > 4;
  const boosting = kart.boostLeft > 0;
  const splashing = air.wet.value > 0.5 && kart.speed > 8;
  if (kart.driftDir === 0 && !onVerge && !boosting && !splashing) return;
  let due = (smoke.get(kart.id) ?? 0) + dt * (kart.id === race.myId ? 42 : 24);
  const facing = kart.heading + kart.slip;
  const floor = under(kart.x, kart.y, kart.s);
  for (; due > 1; due--) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = kart.x - Math.cos(facing) * 1 - Math.sin(facing) * side * 0.7;
    const y = kart.y - Math.sin(facing) * 1 + Math.cos(facing) * side * 0.7;
    at.copy(toWorld(x, y, floor + 0.2));
    push.copy(toWorld(Math.cos(kart.heading), Math.sin(kart.heading)).multiplyScalar(kart.speed * 0.3));
    push.x += Math.random() - 0.5;
    push.z += Math.random() - 0.5;
    push.y = 0.6 + Math.random() * 0.8;
    if (kart.driftDir !== 0) puffs.puff(at, push, SMOKE, 0.35, 1.7, 0.7, 0.42);
    else if (splashing) puffs.puff(at, push, SPRAY, 0.2, 0.9, 0.45, 0.3);
    else if (onVerge) puffs.puff(at, push, DUST, 0.3, 1.5, 0.6, 0.5);
    if (boosting) {
      at.y = floor + 0.4;
      push.multiplyScalar(1.8).setY(0.3);
      puffs.puff(at, push, FLAME, 0.75, 0.15, 0.34, 0.9);
    }
  }
  smoke.set(kart.id, due);
}

// Sharpness: start crisp, and give some up if the phone cannot keep pace.
let sharpness = Math.min(devicePixelRatio, 2);
let frames = 0;
let measured = 0;
let slowSpells = 0;

function resize(): void {
  const { innerWidth: w, innerHeight: h } = window;
  if (!w || !h) return;
  picture.resize(w, h, grain, sharpness);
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
  if (slowSpells >= 2 && grain === "smooth" && sharpness > 0.8) {
    sharpness = Math.max(0.8, sharpness * 0.82);
    slowSpells = 0;
    resize();
  }
  if (!hud.perf.hidden) {
    const { render } = renderer.info;
    hud.perf.textContent = `${fps.toFixed(0)} fps\n${grain}, ${renderer.domElement.height} rows\n${render.calls} draws\n${Math.round(render.triangles / 1000)}k triangles${live && mates.link ? `\n${live.stats.lead} ahead, ${live.stats.spare} spare\n${live.stats.fix.toFixed(2)} m fix\n${mates.link.delay} ms added` : ""}`;
  }
}

let last = 0;
let clock = 0;
let scenery: Scenery;

function frame(now: number): void {
  const elapsed = Math.min(1, (now - last) / 1000);
  last = now;
  const dt = Math.min(0.1, Math.max(0, elapsed));
  clock += dt;
  if (mode !== "title" && !frozen) {
    owed += Math.min(live ? 0.5 : 0.1, elapsed) * race.pace; // the server won't wait for a slow frame
    for (; owed >= DT; owed -= DT) tick();
  }
  shown = race.state.karts.map((kart) => {
    const was = before.find((k) => k.id === kart.id);
    return was ? blend(was, kart, owed / DT) : kart;
  });
  const kart = mine(shown);
  if (mode === "title") {
    chase.showOff(kart, shown.find((k) => k !== kart) ?? null, clock, cover);
    sound.rest();
  } else {
    chase.update(kart, clock, dt);
    sound.drive(kart, clock);
    sound.weather(air.rain.value, air.gale.value, clock);
    for (const each of shown) trails(each, dt);
    const place = shown.length > 1 ? placings(road, race.state).findIndex((k) => k.id === race.myId) + 1 : 0;
    hud.update({ ...race.state, karts: shown }, kart, course.laps, place, road.raceLength - progress(road, kart));
  }
  field.update(shown, race.myId, controls.steer, chase.camera.position, clock, dt);
  pace(elapsed); // before drawing, because a change of sharpness wipes the canvas
  boxes.update(shown, chase.camera.position, dt);
  puffs.update(dt);
  puffs.setScale(renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(chase.camera.fov / 2)));
  scent.forEach((trail, i) => {
    const until = Math.max(0, ...race.state.hotScents.filter((h) => h.line === i).map((h) => h.untilTick));
    trail.update(Math.min(1, Math.max(0, (until - race.state.tick) / STEP_HZ)), clock, dt);
  });
  scenery.update(clock, chase.camera.position);
  const done = mode === "title" ? 0 : progress(road, kart) / road.raceLength;
  if (!held) {
    // It changes gently on the way round, and straight away for a new race or a press of the button.
    const turned = done > 0.42;
    if (skies !== "as it comes") above.drift(skies, dt, 1.5);
    else above.drift(coming[turned ? 1 : 0], dt, turned ? 0.3 : 1.5);
  }
  above.update(clock, dt, chase.camera);
  drops.update(dt, chase.camera.position);
  daylight.drift(held ?? timeOf(done, hours), held ? Infinity : dt);
  picture.draw(scene, chase.camera);
}

function listen(): void {
  const click = (selector: string, action: () => void) =>
    document.querySelector(selector)!.addEventListener("click", action);
  click("[data-drive]", drive);
  click("[data-rematch]", rematch);
  click("[data-again]", drive);
  click("[data-again-here]", drive);
  click("[data-leave]", quit);
  for (const button of document.querySelectorAll("[data-quit]")) button.addEventListener("click", quit);
  click("[data-mates]", () => {
    sound.wake();
    sound.blip(true);
    toTitle("[data-lobby]");
    void mates.make();
  });
  click("[data-ready]", () => {
    sound.wake();
    sound.blip(true);
  });
  click("[data-controls]", () => {
    sound.wake();
    sound.blip(true);
    cover = menu.cover();
  });
  const views = document.querySelector<HTMLElement>("[data-picture]")!;
  views.textContent = `Picture: ${grain}`;
  views.addEventListener("click", () => {
    sound.wake();
    sound.blip(true);
    grain = nextGrain(grain);
    views.textContent = `Picture: ${grain}`;
    resize();
  });
  const clocks = document.querySelector<HTMLElement>("[data-hours]")!;
  clocks.textContent = `Time: ${hours}`;
  clocks.addEventListener("click", () => {
    sound.wake();
    sound.blip(true);
    hours = nextHours(hours);
    clocks.textContent = `Time: ${hours}`;
  });
  const vane = document.querySelector<HTMLElement>("[data-weather]")!;
  vane.textContent = `Weather: ${skies}`;
  vane.addEventListener("click", () => {
    sound.wake();
    sound.blip(true);
    skies = nextWeather(skies, look);
    vane.textContent = `Weather: ${skies}`;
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
  hud.perf.addEventListener("click", () => mates.nextDelay());
  addEventListener("keydown", (e) => {
    if (e.repeat || e.target instanceof HTMLInputElement) return;
    if (e.code === "KeyP") togglePerf();
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.code === "KeyL") mates.nextDelay();
    if (e.code === "KeyR" && mode !== "title" && !live) drive();
    if (e.code !== "Enter" || onButton || mode === "race") return;
    if (mode === "done") rematch();
    else document.querySelector<HTMLElement>(".deck:not([hidden]) [data-first]")!.click();
  });
  addEventListener("resize", resize);
  addEventListener("hashchange", () => invitation() && location.reload()); // someone pasted a mate's link over ours
  document.addEventListener("visibilitychange", () => document.hidden && sound.rest());
}

/** The town to load, or null for Nelson Bay: the one our mates are racing in, or else the one in `?town=`. */
async function whichTown(): Promise<TownFile | null> {
  const asked = canRaceMates ? invitation() : null;
  if (!asked) return builtHere();
  try {
    const { town } = await findRace(asked);
    return town === null ? null : await fetchTown(town);
  } catch {
    return builtHere(); // the lobby says what went wrong
  }
}

/** The town in `?town=`: one built on this device, or one the server has. A lone page only has Nelson Bay. */
async function builtHere(): Promise<TownFile | null> {
  const id = new URLSearchParams(location.search).get("town");
  if (!id || import.meta.env.MODE === "single") return null;
  const file = await (isKey(id) ? fetchTown(id) : take(id)).catch(() => null);
  if (!file) location.replace("./maker.html");
  return file;
}

async function scene3d(): Promise<Scenery> {
  if (!made || import.meta.env.MODE === "single") {
    const models = loadModels();
    await lettering();
    return buildBay(road, surroundings, await models);
  }
  const [{ buildTown }, kit] = await Promise.all([import("./scene/anywhere"), loadKit(), lettering()]);
  return buildTown(road, made, kit);
}

/** Signs are painted onto textures, so the lettering has to be here first. */
async function lettering(): Promise<void> {
  await Promise.race([
    Promise.all([document.fonts.load("64px 'Titan One'"), document.fonts.load("16px DotGothic16")]),
    new Promise((done) => setTimeout(done, 2500)),
  ]).catch(() => undefined);
}

/** The course card and the race map, both from the course file. */
function describe(): void {
  document.querySelector("[data-view]")!.innerHTML = roadMap(road, made ? undefined : surroundings.coast[0]);
  if (made) {
    document.querySelector("[data-town]")!.textContent = course.name;
    const credit = document.querySelector("[data-credit]")!;
    credit.textContent = made.credits.join(", ");
    document.querySelector("[data-course]")!.append(credit); // a longer one, so it gets its own line
    document.body.classList.add("made");
  }
  document.querySelector("[data-length]")!.textContent = course.closed ? `${course.laps} laps, ${(road.length / 1000).toFixed(1)} km each` : `One way, ${(road.raceLength / 1000).toFixed(1)} km`;
  hud.drawMap(roadMap(road));
  try {
    const best = Number(localStorage.getItem(BEST_KEY));
    if (best) document.querySelector("[data-record]")!.textContent = showTime(best);
  } catch {
    // Private window: no best time kept.
  }
}

async function open(): Promise<void> {
  describe();
  document.querySelector<HTMLElement>("[data-mates]")!.hidden = !canRaceMates;
  document.querySelector<HTMLElement>("[data-maker]")!.hidden = import.meta.env.MODE === "single";
  gather();
  scenery = await scene3d();
  scene.add(scenery.root);
  resize();
  renderer.shadowMap.autoUpdate = false; // the town never moves, so its shadows are drawn once
  renderer.shadowMap.needsUpdate = true;
  listen();
  if (new URLSearchParams(location.search).has("perf")) hud.perf.hidden = false;
  last = performance.now();
  renderer.setAnimationLoop(frame);
  const asked = canRaceMates ? invitation() : null;
  if (!asked) return canBuild ? next.resume() : undefined;
  toTitle("[data-lobby]");
  void mates.invited(asked).then(() => next.resume()); // once we're in, so the town goes to the room
  // A page the room moved here hasn't been touched yet, and sound has to wait for that.
  addEventListener("pointerdown", () => sound.wake(), { once: true });
  addEventListener("keydown", () => sound.wake(), { once: true });
}

void open();

// For checking the game from a script.
Object.assign(window, {
  __bk: {
    state: () => race.state,
    myId: () => race.myId,
    net: () => live && { ...live.stats, pace: live.pace, delay: mates.link?.delay },
    mode: () => mode,
    autopilot: (on: boolean) => (autopilot = on),
    freeze: (on: boolean) => (frozen = on),
    scene,
    road,
    chase,
    boxes,
    air,
    hour: (gold: number, dusk: number, dawn = 0) => void (held = { gold, dusk, dawn }),
    weather: (kind: Weather, flash = false) => {
      held ??= timeOf(0, "daytime");
      above.drift(kind, 0, Infinity);
      above.hold(flash);
    },
    draws: () => ({ ...renderer.info.render }),
  },
});
