import { BOTS, DT, Road, STEP_HZ, aside, botId, dogDrives, extras, height, hopping, lineUp, nextCut, placings, progress, wrapAngle, type Controls } from "@beagle/kart";
import { HOWLS, PLAIN, dressUp, type FromServer, type KartState, type RaceState, type Yard } from "@beagle/protocol";
import type { TownFile } from "@beagle/town";
import * as THREE from "three";
import "./style.css";
import { Cards, proper } from "./cards";
import { Input } from "./controls";
import { nelsonBay, surroundings } from "./courses";
import { Hud, ordinal, showTime } from "./hud";
import { roadMap } from "./map";
import { Lens, type Muck } from "./muck";
import { Mates, invitation, upNext } from "./mates";
import { called, getup } from "./me";
import { Menu } from "./menu";
import { NextTown } from "./next";
import { canRaceMates } from "./race/link";
import { brought } from "./place/bring";
import { LiveRace } from "./race/live";
import { ShowRace } from "./race/show";
import { SoloRace } from "./race/solo";
import type { RaceSource } from "./race/source";
import { fetchTown, findRace, isKey } from "./race/towns";
import { Boxes } from "./scene/boxes";
import { buildBay, lapBox, sunlight, type Scenery } from "./scene/bay";
import { ChaseCamera } from "./scene/camera";
import { falling } from "./scene/falling";
import { Field, type Driver } from "./scene/field";
import { occasion, weathers } from "./scene/events";
import { lighting, nextHours, savedHours, timeOf, type Light } from "./scene/hours";
import { PAINT, seeded, toWorld } from "./scene/kit";
import { lookOf } from "./scene/looks";
import { loadKit, loadModels } from "./scene/models";
import { Park, YARD_BOX, strays } from "./scene/park";
import { Party, facing } from "./scene/party";
import { bake, shadeWith, type Shade } from "./scene/shade";
import { Space } from "./scene/space";
import { aim, turnSun } from "./scene/sun";
import { Picture, nextGrain, savedGrain } from "./scene/picture";
import { spinningUp } from "./scene/kart";
import { Puffs } from "./scene/puffs";
import { Skids } from "./scene/skids";
import { Reel } from "./scene/reel";
import { portrait, type Sight, type View } from "./scene/portrait";
import { beneath, ground, layOut, rise, stand } from "./scene/relief";
import { ScentTrail } from "./scene/scent";
import { Spotter, watching } from "./scene/spotting";
import { air, forecast, nextWeather, savedWeather, weather, type Weather } from "./scene/weather";
import { keep, take } from "./shelf";
import { SORTS } from "./sorts";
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
  inside: (ours) => {
    if (mode !== "title") return;
    play(true);
    drop(ours); // the code's what matters first
  },
  crew: gather,
  state: heard,
  yard: (yard: Yard) => park?.hear(yard),
  howl: howled,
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

const howls = document.querySelector<HTMLElement>("#howls")!;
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
const usual = occasion(made ?? {})?.hours;
let skies = savedWeather(look);
let held: Light | null = null; // for checking the game from a script
const light = new THREE.HemisphereLight();
const sun = new THREE.DirectionalLight();
const daylight = lighting(scene.fog as THREE.Fog, light, sun, look);
sun.castShadow = true;
sunlight(road, sun);
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.1;
sun.shadow.radius = 1.7; // soft edges, and never black
sun.shadow.intensity = 0.78;
scene.add(light, sun, sun.target);

const chase = new ChaseCamera();
const cards = new Cards((view) => portrait(renderer, view), {
  tap: (times) => sound.pop(times),
  won: () => sound.ding(),
});
const puffs = new Puffs();
const skids = new Skids();
const lens = new Lens();
document.querySelector("#scene")!.after(lens.root);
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
const above = weather((away) => mode !== "title" && mode !== "intro" && sound.thunder(away));
const drops = falling();
const scent = course.scentLines.map((line) => new ScentTrail(line));
const party = new Party(road, (spot) => {
  for (let i = 0; i < 8; i++) {
    push.set((Math.random() - 0.5) * 7, 1.5 + Math.random() * 3.5, (Math.random() - 0.5) * 7);
    puffs.puff(spot, push, CRUMBS[i % CRUMBS.length]!, 0.35, 0.1, 0.55, 1);
  }
});
scene.add(field.root, boxes.mesh, party.root, puffs.points, skids.mesh, drops.root, ...scent.map((s) => s.root));

const alone: Driver[] = [{ id: "me", name: called, slot: 0, getup: getup() }];
let race: RaceSource = new SoloRace(road);
let live: LiveRace | null = null; // the same race, when it is against mates
let before: KartState[] = race.state.karts;
let shown: KartState[] = before; // part way between the last two ticks
let controls: Controls = { steer: 0, brake: false, drift: false, item: false };
let mode: "intro" | "title" | "race" | "done" = "title";
let autopilot = false;
let frozen = false;
let owed = 0;
let astray = 0; // ticks spent driving the wrong way
const smoke = new Map<string, number>();
let coming: [Weather, Weather] = ["sunny", "sunny"];
let park: Park | null = null; // where everyone waits
let lobby = false; // rather than the home screen
let playing = false; // driving round the park, with the lobby folded away
let greeted = false; // so we only get shown what the place is known for once
let lookout: [view: View, from: THREE.Vector3] | null = null; // the best thing to look at before a race, and where it's in plain view from
const trophies: string[] = []; // gold, silver and bronze, once somebody has won one
let left = -1; // the green light of a race we've walked away from, so it doesn't pull us back in
let changing: (() => void) | null = null; // shuts the wardrobe, while it's open
let told = 0; // seconds since the others heard where our dog is
let freshly: "town" | "park" | null = null; // whichever was drawn last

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
  changing?.();
  show(next, drivers);
  mode = "race";
  hud.title.hidden = hud.result.hidden = true;
  hud.root.hidden = hud.pad.hidden = false;
  document.body.classList.toggle("mates", live !== null);
  play(false);
  hud.pad.hidden = false;
  // Everyone in a race knows when its green light is, so they all get the same weather.
  coming = forecast({ weather: weathers(look.weather, made ?? {}) }, live ? seeded(next.state.greenTick) : Math.random);
  hud.hush();
  lens.wipe();
  input.release();
  chase.cut();
  if (lookout && !greeted) {
    greeted = true;
    const [{ name, at, reach }, from] = lookout;
    chase.open(at, reach, from);
    hud.shout(name || course.name);
  }
}

function drive(): void {
  sound.wake();
  sound.blip(true);
  if (!scenery) {
    const button = document.querySelector<HTMLElement>("[data-drive]")!;
    const hint = button.dataset.hint;
    button.dataset.hint = "Loading";
    menu.name();
    return void loaded.then(() => {
      button.dataset.hint = hint;
      menu.name();
      if (mode === "title" && !lobby) drive();
    });
  }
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
  lens.wipe();
  live = null;
  mode = "title";
  lobby = deck === "[data-lobby]";
  hud.root.hidden = hud.pad.hidden = hud.result.hidden = true;
  hud.title.hidden = false;
  menu.show(deck);
  play(false);
  chase.cut();
  cover = menu.cover();
  gather();
}

/** Folds the lobby away to drive round the park, or brings it back. */
function play(on: boolean): void {
  playing = on;
  document.body.classList.toggle("yard", on);
  menu.fold(on);
  hud.pad.hidden = !on;
  input.release();
  if (mode === "title") chase.cut();
  cover = menu.cover();
}

/** Lets the code and who's here down from the top of the park, or puts them away. */
function drop(down: boolean): void {
  document.querySelector("[data-strip]")!.classList.toggle("open", down);
  document.querySelector("[data-drop]")!.setAttribute("aria-expanded", String(down));
}

/** From the results to the park, while we wait for the next race. */
function stroll(): void {
  sound.blip(true);
  left = race.state.greenTick;
  toTitle("[data-lobby]");
  play(true);
}

/** Somebody howled: everyone hears it, and the dogs close by turn to look. */
function howled({ id, howl }: FromServer["howl"]): void {
  const words = HOWLS[howl];
  if (!words) return;
  if (mode === "title") {
    park?.say(id, words);
    return sound.howl(howl, id === race.myId ? 0 : (park?.away(id) ?? 20));
  }
  field.say(id, words);
  const [a, b] = [shown.find((k) => k.id === id), mine(shown)];
  sound.howl(howl, a && a !== b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);
}

function howl(which: number): void {
  sound.wake();
  mates.link?.send("howl", which);
}

/** Back to the menu from anywhere, giving up our seat. */
function quit(): void {
  sound.wake();
  sound.blip(true);
  mates.leave();
  hud.tell("");
  toTitle("[data-home]");
}

/** While we wait, everyone in the room is in the park. */
function gather(): void {
  if (mode !== "title") {
    if (mode === "done" && live) standings();
    return;
  }
  const { info } = mates;
  const crew = info?.players.filter((p) => !p.bot) ?? [];
  next.hide();
  const me = mates.link?.myId;
  if (me && crew.some((p) => p.id === me)) {
    const state = lineUp(road, [me]);
    show({ state, myId: me, pace: 1, step: () => state }, crew.filter((p) => p.id === me));
    park?.cast([...crew, ...strays(BOTS.slice(0, info!.rules.bots), crew.map((p) => p.slot))], me);
  } else {
    show(new SoloRace(road), alone);
    park?.cast([...alone, ...strays(BOTS.filter((b) => b.name !== called).slice(0, 3), [0])], "me");
  }
  const then = info?.cup && !info.cup.over ? info.cup.towns[Math.max(0, info.cup.round - 1)]?.name : (info?.next[0]?.name ?? (info ? course.name : ""));
  park?.welcome(then ? `Next race: ${then}` : "");
  cover = menu.cover();
}

/** News from the server, 20 times a second. */
function heard(state: RaceState): void {
  const { link } = mates;
  if (!link) return;
  const on = state.phase === "countdown" || state.phase === "racing";
  const driving = state.karts.some((k) => k.id === link.myId);
  mates.heard(state, on && !driving);
  if (live?.state.greenTick === state.greenTick) {
    live.hear(state);
    if (mode === "race" && state.phase === "finished") finished(); // they gave up waiting for us
    if (mode === "done") standings();
  } else if (on && driving && scenery && state.greenTick !== left) {
    // Until the town's here, our dog has the wheel.
    live = new LiveRace(road, link.myId, state, (packet) => link.send("input", packet));
    const drivers = state.karts.map(({ id }) => mates.met.get(id) ?? { id, name: "Mate", slot: 7, getup: PLAIN });
    begin(live, drivers);
    const { finishTick, outTick } = mine(state.karts);
    if (finishTick >= 0 || outTick >= 0) finished(); // a refresh after crossing the line
  }
}

function standings(): void {
  if (!live || hud.pad.hidden === false) return; // still rolling over the line
  const { official } = live;
  const over = official.phase === "finished";
  const order = placings(road, official);
  const place = order.findIndex((k) => k.id === live!.myId);
  const info = mates.info;
  const cup = over ? info?.cup : null;
  const results = order.map(({ id, finishTick, outTick }) => {
    const { name, slot, points, won } = mates.met.get(id) ?? { name: "Mate", slot: 7, points: 0, won: 0 };
    const seconds = finishTick < 0 ? null : (finishTick - official.greenTick) / STEP_HZ;
    return { name, slot, me: id === live!.myId, seconds, out: outTick >= 0, cup: cup ? { won, total: points } : null };
  });
  if (cup) results.sort((a, b) => b.cup!.total - a.cup!.total); // it's the cup that counts now
  const mine = results.findIndex((r) => r.me);
  const verdict = cup?.over
    ? mine === 0
      ? "You won the cup"
      : `${ordinal(mine + 1)} in the cup`
    : place === 0 && results[mine]?.seconds != null
      ? "You won"
      : results[mine]?.out
        ? "Knocked out"
        : results[mine]?.seconds == null
          ? "Out of time"
          : `You came ${ordinal(place + 1)}`;
  const ready = mates.me?.ready ?? false;
  const [then] = info?.next ?? [];
  const wait = mates.countdown;
  const soon = wait === null || !over ? "" : wait > 0 ? ` in ${wait}\u00a0s` : " now";
  hud.queue(
    info?.cup
      ? info.cup.over
        ? "That's the road trip."
        : `Race ${info.cup.round} of ${info.cup.towns.length}. ${then ? `Next stop ${then.name}${soon}.` : ""}`
      : info?.mode === "quick"
        ? over ? `Next race${soon}${then ? ` in ${then.name}` : ""}.` : ""
        : [info && then ? `Next up: ${upNext(info)}.` : "", soon && `Next race${soon}.`].filter(Boolean).join(" "),
  );
  const go = ready
    ? over ? `Waiting for ${mates.waitingFor ?? "the lights"}` : "Waiting for the finish"
    : info?.cup?.over ? "Another road trip" : then ? `Next town: ${then.name}` : "Go again";
  hud.standings(verdict, results, go, ready);
  const at = cup ? mine : place;
  trophy(cup || (results[mine]?.seconds != null && !results[mine].out) ? at : -1);
}

/** Whatever the place is known for in gold, silver or bronze. Any further back and there isn't one. */
function trophy(place: number): void {
  const sight = scenery?.sight;
  hud.trophy(sight && place >= 0 && place < 3 ? (trophies[place] ??= portrait(renderer, sight, place)) : null);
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
    if (nowWait > -3 && was.rev > 0) hud.shout("Rocket start!");
    else if (was.tail >= 1 && kart.tail === 0) hud.shout("Slingshot!");
    if (race.state.hotScents.filter((h) => h.by === race.myId).length > sniffed) {
      sound.yip();
      hud.shout("Good sniff!");
    }
  }
  if (kart.rev < 0 && was.rev > 0) hud.shout("Too early!");
  if (kart.item && !was.item) sound.rustle();
  if (was.item && !kart.item && kart.outTick < 0) sound.toss();
  if (kart.dizzy > was.dizzy) {
    sound.dizzy();
    hud.shout("Dizzy!");
  } else if (was.speed - kart.speed > 1) sound.thud();
  if (was.cone > 0.1 && kart.cone <= 0) {
    sound.thud();
    hud.shout("Bonk!");
  }
  if (kart.lap > Math.max(1, was.lap) && kart.finishTick < 0) {
    sound.bell(kart.lap === course.laps);
    hud.shout(kart.lap === course.laps ? "Final lap!" : `Lap ${kart.lap}`);
  }
  if (kart.air > was.air) {
    if (hopping(kart)) hud.shout("Leapfrog!");
    sound.boing(hopping(kart) ? 14 : kart.speed / 4);
  } else if (was.air > 0 && kart.air <= 0) landed(kart);
  if (kart.turbo > was.turbo + 0.5) {
    sound.turbo();
    sound.yip();
    hud.shout("All the way round!");
  }
  const overhead = race.state.karts.find((k) => k.id !== kart.id && hopping(k) && Math.hypot(k.x - kart.x, k.y - kart.y) < 1.6);
  if (overhead && !squashed) hud.shout("Mind your head!");
  squashed = overhead !== undefined;
  const backwards = !road.detourAt(kart.x, kart.y, kart.s) && kart.speed > 2 && Math.cos(kart.heading - facing(road, kart)) < -0.3;
  astray = backwards ? astray + 1 : 0;
  if (astray % (2 * STEP_HZ) === STEP_HZ) hud.shout("Wrong way!");
  if (mode === "race" && kart.outTick >= 0) hud.shout("Knocked out!");
  if (mode === "race" && (kart.finishTick >= 0 || kart.outTick >= 0)) finished();
}

let squashed = false; // somebody's going over the top of us

/** Down off a jump, and whatever was on the ground is up in the air. */
function landed(kart: KartState): void {
  sound.thud();
  chase.jolt(0.6);
  const muck = underfoot(kart);
  if (muck) lens.hit(muck, 2);
}

/** Out past the edge of whichever road it's on. */
function offRoad(kart: KartState): boolean {
  const k = { ...kart };
  return aside(k, road, (on) => on.gap(k.x, k.y, k.s)) > 0;
}

/** What the wheels are throwing about here, if it's anything. */
function underfoot(kart: KartState): Muck | null {
  const off = offRoad(kart);
  const way = road.forks[kart.fork - 1];
  const on = way ? null : made?.surfaces?.find(([from, to]) => kart.s >= from && kart.s < to)?.[2];
  if (on === "sand") return "sand";
  const dirt = way ? way.kind === "mine" : on === "dirt";
  if (!dirt && !(off && road.isSoft(kart.s))) return null;
  if (air.wet.value > 0.5) return "mud";
  return dirt || look.grassy.length < 3 ? "sand" : "leaves";
}

/** What gets on the lens: some from our own wheels out in the rough, and a lot more from whoever's in front. */
function spatter(kart: KartState, dt: number): void {
  if (kart.air > 0 || kart.speed < 9 || kart.outTick >= 0) return;
  const muck = underfoot(kart);
  if (!muck) return;
  const [c, s] = [Math.cos(kart.heading), Math.sin(kart.heading)];
  const ahead = shown.some((k) => {
    const [dx, dy] = [k.x - kart.x, k.y - kart.y];
    const far = dx * c + dy * s;
    return k !== kart && k.speed > 9 && far > 1 && far < 11 && Math.abs(dy * c - dx * s) < 2.6;
  });
  const off = offRoad(kart);
  lens.drip(muck, (off ? 1.1 : 0.12) + (ahead ? 1.7 : 0) + (kart.driftDir !== 0 ? 0.3 : 0), dt);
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
    hud.result.dataset.mode = live ? (mates.info?.mode ?? "mates") : "alone";
    if (canBuild) next.put(hud.result, hud.result.querySelector(".small"));
    if (live) standings();
    else hud.finish(seconds, best);
    if (!live) trophy(best === null || seconds < best ? 0 : -1);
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
    // It counts down to nothing, so it starts from the full length of the jump.
    air: b.air > 0 ? mix(a.air > b.air ? a.air : b.leap, b.air) : a.air * (1 - t),
    leap: b.air > 0 ? b.leap : a.leap,
  };
}

const SMOKE = new THREE.Color("#ffffff");
const CRUMBS = ["#f4483f", "#ffbf2e", "#ffffff"].map((paint) => new THREE.Color(paint));
const DUST = new THREE.Color("#ffe3a6");
const DROP = new THREE.Color("#8fe0f5");
const FOAM = new THREE.Color("#ffffff");
const SPRAY = new THREE.Color("#c3d6e6");
const FLAME = new THREE.Color("#ff9d2e");
const HOT = ["#ff5a2e", "#ffd23c", "#ffffff"].map((paint) => new THREE.Color(paint));
const EARTH = new THREE.Color("#b98a55");
const flying = new Set<string>();
const at = new THREE.Vector3();
const push = new THREE.Vector3();

/** Otto comes down on all four wheels. */
function thump(kart: KartState): void {
  sound.thud();
  sound.boing(12);
  sound.yip();
  for (let i = 0; i < 26; i++) {
    const way = (i / 26) * Math.PI * 2;
    at.copy(toWorld(kart.x, kart.y, beneath(kart) + 0.3));
    push.set(Math.cos(way) * 9, 1 + Math.random() * 1.5, Math.sin(way) * 9);
    puffs.puff(at, push, i % 3 ? SMOKE : DUST, 0.6, 2.4, 0.9, 0.6);
  }
}

/** A ring of dust from under all four wheels. */
function puffUp(kart: KartState): void {
  const paint = underfoot(kart) ? DUST : SMOKE;
  for (let i = 0; i < 10; i++) {
    const way = (i / 10) * Math.PI * 2;
    at.copy(toWorld(kart.x, kart.y, beneath(kart) + 0.2));
    push.copy(toWorld(Math.cos(kart.heading), Math.sin(kart.heading))).multiplyScalar(kart.speed * 0.5);
    push.x += Math.cos(way) * 4;
    push.y = 0.7;
    push.z += Math.sin(way) * 4;
    puffs.puff(at, push, paint, 0.4, 1.5, 0.5, 0.5);
  }
}

function trails(kart: KartState, dt: number): void {
  const onVerge = offRoad(kart) && kart.speed > 4;
  const turbo = kart.turbo > 0;
  const boosting = turbo || kart.boostLeft > 0;
  const wading = kart.speed > 5 && kart.fork === 0 && (scenery?.surf?.over(kart.x, kart.y, kart.s) ?? false);
  const splashing = air.wet.value > 0.5 && kart.speed > 8;
  const revving = kart.rev !== 0 || (mode !== "title" && spinningUp(kart));
  const up = height(kart);
  if (up > 0) flying.add(kart.id);
  else if (flying.delete(kart.id)) puffUp(kart);
  if (up > 0 && !boosting) return;
  const dirty = underfoot(kart) !== null && kart.speed > 6;
  if (kart.driftDir === 0 && !onVerge && !boosting && !splashing && !revving && !dirty && !wading) return;
  let due = (smoke.get(kart.id) ?? 0) + dt * (kart.id === race.myId ? 42 : 24);
  const facing = kart.heading + kart.slip;
  const floor = beneath(kart) + up;
  for (; due > 1; due--) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = kart.x - Math.cos(facing) * 1 - Math.sin(facing) * side * 0.7;
    const y = kart.y - Math.sin(facing) * 1 + Math.cos(facing) * side * 0.7;
    at.copy(toWorld(x, y, floor + 0.2));
    push.copy(toWorld(Math.cos(kart.heading), Math.sin(kart.heading)).multiplyScalar(kart.speed * 0.3));
    push.x += Math.random() - 0.5;
    push.z += Math.random() - 0.5;
    push.y = 0.6 + Math.random() * 0.8;
    if (up > 0) push.y = 0;
    else if (wading) puffs.puff(at, push.setY(2 + Math.random() * 2.5), Math.random() < 0.3 ? SPRAY : FOAM, 0.5, 1.5, 0.5, 0.75);
    else if (dirty) puffs.puff(at, push, splashing ? EARTH : DUST, 0.35, kart.driftDir !== 0 || revving ? 2.3 : 1.6, 0.75, 0.5);
    else if (kart.driftDir !== 0 || revving) puffs.puff(at, push, SMOKE, 0.35, 1.7, 0.7, 0.42);
    else if (splashing) puffs.puff(at, push, SPRAY, 0.2, 0.9, 0.45, 0.3);
    else if (onVerge) puffs.puff(at, push, DUST, 0.3, 1.5, 0.6, 0.5);
    if (boosting) {
      at.y = floor + 0.4;
      push.multiplyScalar(1.8).setY(0.3);
      if (turbo) puffs.puff(at, push, HOT[Math.floor(Math.random() * HOT.length)]!, 1.15, 0.2, 0.5, 1);
      else puffs.puff(at, push, FLAME, 0.75, 0.15, 0.34, 0.9);
    }
  }
  smoke.set(kart.id, due);
}

// Start with every row, and give some up if the phone cannot keep pace.
let sharpness = 1;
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
  if (slowSpells >= 2 && grain !== "chunky" && sharpness > 0.5) {
    sharpness = Math.max(0.5, sharpness * 0.82);
    slowSpells = 0;
    resize();
  }
  if (!hud.perf.hidden) {
    const { render } = renderer.info;
    hud.perf.textContent = `${fps.toFixed(0)} fps\n${grain}, ${renderer.domElement.height} rows\n${render.calls} draws\n${Math.round(render.triangles / 1000)}k triangles${live && mates.link ? `\n${live.stats.lead} ahead, ${live.stats.spare} spare\n${live.stats.fix.toFixed(2)} m fix\n${mates.link.delay} ms added` : ""}`;
  }
}

/** Everything before the first tap: the way in from space, then the race on the telly. */
interface Intro {
  space: Space | null; // until he's down
  show: ShowRace;
  reel: Reel;
  root: HTMLElement;
  veil: HTMLElement;
  white: number;
  part: Space["part"];
  gone: boolean; // the lights have
  ear: { id: string; away: number; boost: number; bend: number };
}
let intro: Intro | null = null;

function raise(): void {
  const root = document.querySelector<HTMLElement>("#intro")!;
  const show = new ShowRace(road);
  const reel = new Reel(road, () => {
    show.skip(4);
    before = show.state.karts;
    owed = 0;
  });
  const otto = lineUp(road, ["me"]).karts[0]!;
  intro = { space: new Space({ ...otto, x: 0, y: 0, s: 0, heading: 0 }, getup(), called), show, reel, root, veil: root.querySelector<HTMLElement>("i")!, white: 0, part: "spin", gone: false, ear: { id: "", away: 0, boost: 0, bend: 1 } };
  mode = "intro";
  root.hidden = false;
  sound.tryWake();
  intro.space!.waiting = true;
  document.documentElement.classList.add("waiting");
  root.addEventListener("click", lower);
  addEventListener("keydown", lower, { capture: true });
}

/** Sets off from space, with the sound on. Most browsers keep a page quiet until it's tapped, so the first tap's for this. */
function setOff({ space, root }: Intro): void {
  space!.waiting = false;
  root.setAttribute("aria-label", "Go to the menu");
  document.documentElement.classList.remove("waiting");
  hear.hidden = false;
  sound.wake();
}

const hear = document.querySelector<HTMLElement>("#hear")!;
hear.addEventListener("click", () => (sound.on ? hush(true) : (sound.wake(), hush(false))));
hear.addEventListener("pointerdown", (e) => e.stopPropagation()); // or it's already on by the time of the click

function hush(quiet: boolean): void {
  for (const each of document.querySelectorAll("[data-mute]")) each.setAttribute("aria-pressed", String(!quiet));
  menu.name();
  sound.mute(quiet);
}

/** A tap or a key, once we're on the way, goes to the home screen. */
function lower(e: Event): void {
  if (!intro) return;
  if (e instanceof KeyboardEvent && (e.ctrlKey || e.metaKey || e.altKey || e.key === "Shift")) return;
  e.preventDefault();
  e.stopImmediatePropagation(); // or it would press a button on the way through
  if (intro.space?.waiting) return setOff(intro);
  removeEventListener("keydown", lower, { capture: true });
  intro.space?.dispose();
  intro.root.hidden = hear.hidden = true;
  intro = null;
  document.documentElement.classList.remove("intro", "landed");
  sound.wake();
  sound.blip(true);
  sound.space(0);
  above.drift("sunny", 0, Infinity);
  puffs.update(9);
  toTitle("[data-home]");
}

/** Out in space, and down through the clouds. */
function spaceFrame(on: Intro, space: Space, elapsed: number, dt: number): void {
  const { width, height } = renderer.domElement;
  if (space.waiting && sound.on && !navigator.userActivation?.hasBeenActive) setOff(on); // it's allowed to play without being tapped
  const down = space.update(dt, width / height, Math.min(width, height), scenery !== null);
  on.veil.style.opacity = String(space.veil);
  if (scenery) pace(elapsed); // building the town is slow on anything
  spaceSound(on, space, dt);
  picture.draw(space.scene, space.camera);
  if (!down) return;
  space.dispose();
  on.space = null;
  on.white = 1;
  // It's our dog that lands, so whichever of the bots that is goes further back.
  const names = [called, ...BOTS.map((b) => b.name).filter((name) => name !== called)];
  show(on.show, BOTS.map((bot, slot) => ({ id: botId(bot), name: names[slot]!, slot, getup: slot ? dressUp(names[slot]!) : getup() })));
  document.documentElement.classList.add("landed");
  sound.whistle(1300, 260, 1.7);
}

let twinkled = 0;

/** What there is to hear out there. */
function spaceSound(on: Intro, space: Space, dt: number): void {
  const { part, near, kart } = space;
  const falling = part === "fall";
  sound.space(falling ? 0 : 1);
  if (part === "spin") sound.rest();
  else sound.drive(kart, clock, near * 0.8, part === "leap" ? 2.4 - near * 1.4 : 1); // squeakier as he shrinks
  twinkled += dt;
  if (!falling && twinkled > 0.42) {
    twinkled = Math.random() * 0.25;
    sound.twinkle();
  }
  if (part === on.part) return;
  on.part = part;
  if (part === "leap") {
    sound.whoosh();
    sound.yip();
    sound.whistle(1500, 420, 4.6);
  } else if (falling) sound.whoosh();
}

/** Whichever kart's nearest the camera, going by. */
function trackside(on: Intro, dt: number): void {
  const far = (k: KartState) => chase.camera.position.distanceTo(toWorld(k.x, k.y, beneath(k) + (k.id === race.myId ? on.reel.lift : 0)));
  const kart = shown.reduce((a, b) => (far(b) < far(a) ? b : a));
  const away = far(kart);
  const { ear } = on;
  const closing = ear.id === kart.id && dt > 0 ? (ear.away - away) / dt : 0;
  if (Math.abs(closing) < 70) ear.bend += (1 + closing / 110 - ear.bend) * Math.min(1, dt * 10); // more than that is a cut
  sound.drive(kart, clock, 1.1 / (1 + away / 11), ear.bend);
  if (kart.boostLeft > ear.boost + 0.2 && ear.id === kart.id && away < 16) sound.whoosh();
  Object.assign(ear, { id: kart.id, away, boost: kart.boostLeft });
}

/** The tune plays from the green light in the introduction, and on through the home screen. */
function tuneLoud(): number {
  if (intro) return intro.gone && !intro.space ? 0.5 : 0;
  return mode === "title" && !lobby && !playing ? 0.3 : 0;
}

let last = 0;
let clock = 0;
let scenery: Scenery | null = null; // comes in while everyone's already in the park
let arrive = () => {};
const loaded = new Promise<void>((done) => (arrive = done));
mates.loaded = loaded;

/** The park, for as long as there's no race on. */
function yardFrame(elapsed: number, dt: number): void {
  if (!park) return;
  owed += Math.min(0.1, elapsed);
  for (; owed >= DT; owed -= DT) {
    if (playing) controls = input.read(DT);
    park.step(playing ? controls : null, DT);
  }
  const time = timeOf(0, hours, usual);
  turn(time.gold, dt);
  park.update(clock, dt, chase.camera.position, time);
  if (playing) {
    chase.update(park.me, clock, dt);
    sound.drive(park.me, clock);
    sound.weather(0, 0, clock);
  } else {
    chase.showOff(park.me, null, clock, cover);
    sound.rest();
  }
  told += dt;
  if (mates.link && told > 0.1) {
    told = 0;
    const news = park.news();
    if (news) mates.link.send("yard", news);
  }
  above.drift("sunny", dt, 1.5);
  above.update(clock, dt, chase.camera);
  shadows("park");
  pace(elapsed);
  park.setScale(renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(chase.camera.fov / 2)));
  picture.draw(park.scene, chase.camera, chase.rush);
}

const shades: { town?: Shade; park?: Shade } = {};

/** Neither place moves, so shadows are only drawn when we first turn up, and again if the sun has moved. */
const stale = new Set(["town", "park"]);

function turn(gold: number, dt: number): void {
  if (!turnSun(gold, dt)) return;
  sunlight(road, sun);
  if (park) aim(park.sun);
  stale.add("town").add("park");
}

function shadows(where: "town" | "park"): void {
  const { shadow } = where === "park" ? park!.sun : sun;
  shadow.autoUpdate = false;
  shades[where] ??= where === "park" ? bake(renderer, park!.scene, YARD_BOX) : bake(renderer, scene, lapBox(road));
  if (stale.delete(where)) shadow.needsUpdate = true;
  if (freshly !== where) shadeWith(shades[where]);
  freshly = where;
}

function frame(now: number): void {
  const elapsed = Math.min(1, (now - last) / 1000);
  last = now;
  const dt = Math.min(0.1, Math.max(0, elapsed));
  clock += dt;
  howls.hidden = !mates.link || !(playing || mode === "race");
  sound.music(tuneLoud());
  if (intro) hear.textContent = sound.on ? "Sound off" : "Sound on";
  if (changing) return; // nothing to see behind it, and phones have enough to do
  if (intro?.space) return spaceFrame(intro, intro.space, elapsed, dt);
  if (!scenery || (mode === "title" && lobby)) return yardFrame(elapsed, dt);
  stand(null);
  if (mode !== "title" && !frozen) {
    owed += Math.min(live ? 0.5 : 0.1, elapsed) * race.pace; // the server won't wait for a slow frame
    for (; owed >= DT; owed -= DT) {
      if (!intro) tick();
      else {
        before = race.state.karts;
        const wait = race.state.greenTick - race.state.tick;
        race.step(controls);
        // Not until he's down, or the beeps would be over the whistle.
        if (intro.reel.landed) for (const second of [2, 1, 0]) if (wait - 1 === second * STEP_HZ) sound.light(second === 0);
        intro.gone ||= wait <= 1;
      }
    }
  }
  const wasUp = intro && !intro.reel.landed;
  intro?.reel.advance(dt, race.state);
  shown = race.state.karts.map((kart) => {
    const was = before.find((k) => k.id === kart.id);
    return was ? blend(was, kart, owed / DT) : kart;
  });
  const kart = mine(shown);
  if (mode === "title") {
    chase.showOff(kart, shown.find((k) => k !== kart) ?? null, clock, cover);
    sound.rest();
  } else if (intro) {
    intro.reel.update(chase.camera, shown, dt);
    chase.rush = 0;
    intro.veil.style.opacity = String((intro.white = Math.max(0, intro.white - dt * 2.2)));
    for (const each of shown) trails(each, dt);
    trackside(intro, dt);
    if (wasUp && intro.reel.landed) thump(kart);
  } else {
    // Once we're knocked out there's nothing to see at our end, so watch the leader.
    const leader = kart.outTick >= 0 ? shown.find((k) => k.id === placings(road, race.state)[0]!.id)! : kart;
    chase.update(leader, clock, dt);
    sound.drive(kart, clock);
    sound.weather(air.rain.value, air.gale.value, clock);
    if (mode === "race") spatter(kart, dt);
    for (const each of shown) trails(each, dt);
    const place = shown.length > 1 ? placings(road, race.state).findIndex((k) => k.id === race.myId) + 1 : 0;
    const cut = race.state.rules.knockout && kart.outTick < 0 && kart.finishTick < 0 ? nextCut(road, race.state) : null;
    hud.party(kart, cut && { room: cut.at - progress(road, kart), keep: cut.keep, safe: place <= cut.keep });
    cards.update(mode === "race" && !chase.looking && race.state.tick >= race.state.greenTick);
    hud.update({ ...race.state, karts: shown }, kart, course.laps, place, road.raceLength - progress(road, kart));
  }
  field.update(shown, race.myId, controls.steer, chase.camera.position, clock, dt, intro === null);
  if (intro) field.lift(race.myId, intro.reel.lift);
  pace(elapsed); // before drawing, because a change of sharpness wipes the canvas
  boxes.update(shown, chase.camera.position, dt);
  party.update(race.state, clock, dt);
  puffs.update(dt);
  skids.update(shown, clock);
  puffs.setScale(renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(chase.camera.fov / 2)));
  scent.forEach((trail, i) => {
    const until = Math.max(0, ...race.state.hotScents.filter((h) => h.line === i).map((h) => h.untilTick));
    trail.update(Math.min(1, Math.max(0, (until - race.state.tick) / STEP_HZ)), clock, dt);
  });
  const done = mode === "title" ? 0 : progress(road, kart) / road.raceLength;
  const time = held ?? timeOf(done, hours, usual);
  turn(time.gold, held ? Infinity : dt);
  scenery.update(clock, chase.camera.position, stale.has("town"), race.state.tick);
  if (!held) {
    // It changes gently on the way round, and straight away for a new race or a press of the button.
    const turned = done > 0.42;
    if (skies !== "as it comes") above.drift(skies, dt, 1.5);
    else above.drift(chase.looking ? "sunny" : coming[turned ? 1 : 0], dt, turned ? 0.3 : 1.5);
  }
  above.update(clock, dt, chase.camera);
  drops.update(dt, chase.camera.position);
  const { x, y, z } = chase.camera.position;
  drops.root.visible = ground(x, -z) < y + 1.5; // it doesn't rain underground
  daylight.drift(time, held ? Infinity : dt);
  shadows("town");
  picture.draw(scene, chase.camera, chase.rush);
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
  const enter = (doing: () => Promise<void>, drive = false) => () => {
    sound.wake();
    sound.blip(true);
    left = -1;
    toTitle("[data-lobby]");
    if (drive) play(true);
    void doing();
  };
  click("[data-mates]", () => {
    sound.blip(true);
    location.href = "./place.html";
  });
  click("[data-trip]", enter(() => mates.make("cup")));
  click("[data-quick]", enter(() => mates.quick(), true));
  const tap = () => {
    sound.wake();
    sound.blip(true);
  };
  click("[data-ready]", tap);
  click("[data-ready-too]", () => {
    tap();
    mates.press();
  });
  for (const button of document.querySelectorAll("[data-wait]"))
    button.addEventListener("click", () => {
      tap();
      mates.wait();
    });
  click("[data-fold]", () => {
    tap();
    play(true);
  });
  click("[data-drop]", () => {
    tap();
    drop(document.querySelector("[data-drop]")!.getAttribute("aria-expanded") !== "true");
  });
  click("[data-unfold]", () => {
    tap();
    play(false);
  });
  click("[data-stroll]", stroll);
  const says = howls.querySelector<HTMLElement>("[data-says]")!;
  const mouth = howls.querySelector<HTMLElement>("[data-howl]")!;
  const open = (on: boolean) => {
    says.hidden = !on;
    mouth.setAttribute("aria-expanded", String(on));
  };
  mouth.addEventListener("click", () => open(!!says.hidden));
  HOWLS.forEach((words, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = words;
    button.addEventListener("click", () => {
      howl(i);
      open(false);
    });
    says.append(button);
  });
  click("[data-cards]", () => {
    tap();
    if (import.meta.env.MODE !== "single") void import("./book").then(({ openBook }) => openBook(cards, (chosen) => sound.blip(chosen)));
  });
  for (const button of document.querySelectorAll("[data-dress]"))
    button.addEventListener("click", () => {
      tap();
      if (import.meta.env.MODE === "single" || changing) return;
      void import("./wardrobe").then(({ openWardrobe }) => {
        if (changing || mode !== "title") return;
        changing = openWardrobe(mates.me?.slot ?? 0, sound, () => {
          changing = null;
          alone[0]!.getup = getup();
          mates.dress();
          if (mode === "title") gather();
        }).shut;
      });
    });
  for (const button of document.querySelectorAll("[data-open], [data-back]")) button.addEventListener("click", tap);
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
      sound.wake();
      hush(!on);
      if (on) sound.blip(true);
    });
  }
  // Buttons keep focus after a click, and then Space would press them instead of drifting.
  document.addEventListener("click", (e) => (e.target as HTMLElement).closest<HTMLElement>("#hud button, #howls button, .strip button, [data-fold]")?.blur());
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
    const loud = Number(/^Digit([1-4])$/.exec(e.code)?.[1] ?? 0);
    if (loud) howl(loud - 1);
    if (e.code === "Escape" && mode === "title" && lobby) play(!playing);
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.code === "KeyL") mates.nextDelay();
    if (e.code === "KeyR" && mode !== "title" && !live) drive();
    if (e.code !== "Enter" || onButton || mode === "race") return;
    if (mode === "done") rematch();
    else if (playing) mates.press();
    else if (lobby) document.querySelector<HTMLElement>("[data-lobby] [data-first]")!.click();
    else {
      e.preventDefault(); // or it'd carry on into whatever that opens
      menu.press();
    }
  });
  addEventListener("resize", resize);
  addEventListener("hashchange", () => invitation() && location.reload()); // someone pasted a mate's link over ours
  document.addEventListener("visibilitychange", () => sound.hide(document.hidden));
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
  const query = new URLSearchParams(location.search);
  // Developer comparison laps never overwrite a town on the player's shelf.
  if (import.meta.env.DEV && query.get("review") === "terrain") {
    const json = query.has("original")
      ? await import("../../../tools/reference/standard.json?raw")
      : await import("../../../tools/reference/terrain.json?raw");
    return JSON.parse(json.default) as TownFile;
  }
  if (import.meta.env.DEV && query.get("review") === "nelson-bay") {
    const json = query.has("original")
      ? await import("../../../tools/reference/original.json?raw")
      : await import("../../../tools/reference/nelson-bay.json?raw");
    return JSON.parse(json.default) as TownFile;
  }
  const id = query.get("town");
  if (!id || import.meta.env.MODE === "single") return null;
  const file = await (isKey(id) ? fetchTown(id) : take(id)).catch(() => null);
  if (!file) location.replace("./maker.html");
  return file;
}

async function scene3d(): Promise<Scenery> {
  if (!made || import.meta.env.MODE === "single") {
    const models = loadModels();
    return buildBay(road, surroundings, await models);
  }
  const [{ buildTown }, kit] = await Promise.all([import("./scene/anywhere"), loadKit()]);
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
  document.querySelector("[data-called]")!.textContent = called.toUpperCase();
  document.querySelector("[data-view]")!.innerHTML = roadMap(road, made ? undefined : surroundings.coast[0]);
  if (made) {
    document.querySelector("[data-town]")!.textContent = course.name;
    document.querySelector("[data-credit]")!.textContent = made.credits.join(", ");
    document.body.classList.add("made");
  }
  const cube = document.querySelector<HTMLElement>("[data-open='course']")!;
  cube.setAttribute("aria-label", proper(course.name));
  cube.dataset.hint = "The map and your best time";
  document.querySelector("[data-length]")!.textContent = (made?.sort ? `${SORTS[made.sort]}. ` : "") + (course.closed ? `${course.laps} laps, ${(road.length / 1000).toFixed(1)} km each` : `One way, ${(road.raceLength / 1000).toFixed(1)} km`);
  hud.drawMap(roadMap(road));
  document.querySelector("[data-lap]")!.innerHTML = roadMap(road);
  document.querySelector("[data-spot-name]")!.textContent = course.name;
  try {
    const best = Number(localStorage.getItem(BEST_KEY));
    if (best) document.querySelector("[data-record]")!.textContent = showTime(best);
  } catch {
    // Private window: no best time kept.
  }
}

async function open(): Promise<void> {
  describe();
  const button = (name: string) => document.querySelector<HTMLElement>(`[data-${name}]`)!;
  for (const name of ["mates", "quick", "trip"]) button(name).hidden = !canRaceMates;
  for (const name of ["cards", "maker"]) button(name).hidden = import.meta.env.MODE === "single";
  menu.wheel.lay();
  menu.name();
  await lettering();
  park = new Park(look, { splash: () => playing && sound.splash(), boing: (speed) => playing && sound.boing(speed) });
  gather();
  resize();
  listen();
  if (new URLSearchParams(location.search).has("perf")) hud.perf.hidden = false;
  last = performance.now();
  renderer.setAnimationLoop(frame);
  const asked = canRaceMates ? invitation() : null;
  if (document.documentElement.classList.contains("intro")) raise();
  void moveIn();
  document.documentElement.classList.remove("arriving");
  if (!asked) {
    if (canRaceMates && new URLSearchParams(location.search).has("mates")) {
      toTitle("[data-lobby]");
      mates.plan();
    }
    return canBuild ? next.resume() : undefined;
  }
  toTitle("[data-lobby]");
  const picked = brought(asked);
  void mates.invited(asked, picked !== null).then(async () => {
    if (mates.info?.mode === "quick" && mode === "title") play(true);
    const town = picked?.town && mates.link ? await take(picked.town).catch(() => null) : null;
    if (town && town.course.fingerprint !== course.fingerprint) await mates.lineUp(town).catch(() => undefined); // they can add one after the race
    next.resume(); // once we're in, so the town goes to the room
  });
  // A page the room moved here hasn't been touched yet, and sound has to wait for that.
  addEventListener("pointerdown", () => sound.wake(), { once: true });
  addEventListener("keydown", () => sound.wake(), { once: true });
}

/** Builds the town behind the park, and swaps to it once it's ready to draw without a hitch. */
async function moveIn(): Promise<void> {
  const built = await scene3d();
  scene.add(built.root);
  await renderer.compileAsync(scene, chase.camera);
  scenery = built;
  const { sight } = built;
  if (sight) {
    admire(built, sight);
    cards.arrive(new Spotter(chase.camera, [sight, ...sight.others], watching(renderer.getContext() as WebGL2RenderingContext)), course.name, () => mode === "race");
  }
  if (mode === "title" && !lobby) chase.cut();
  if (intro) void sound.load();
  arrive();
}

const SMALL = 30; // metres: anything under this is a dot from a few streets away

/** Puts what the place is known for on its card, and works out where to see it from before a race. */
function admire({ root }: Scenery, sight: Sight): void {
  const { name } = sight;
  document.querySelector("[data-sight]")!.textContent = name && `See ${name.replace(/^The /, "the ")}`;
  const shot = document.querySelector<HTMLImageElement>("[data-shot]")!;
  shot.src = portrait(renderer, sight);
  shot.hidden = false;
  const start = road.course.gates[0]!;
  const { x, y } = road.at(start - 8);
  const line = (up: number) => toWorld(x, y, rise(start - 8) + 4 + up); // not under(), which is the park's floor while you wait there
  /** Places to look at it from, best first: just over the start line, then right in front of it, then way up over the roofs. */
  const eyes = ({ at, reach }: View): THREE.Vector3[] => {
    const small = reach < SMALL;
    const facing = Math.atan2(line(0).z - at.z, line(0).x - at.x);
    const near = [0, 0.6, -0.6, 1.3, -1.3, 2.2, -2.2, Math.PI].flatMap((turn) =>
      [0.5, 1.2, 2].map((up) => new THREE.Vector3(Math.cos(facing + turn), up / 4, Math.sin(facing + turn)).multiplyScalar(reach * (small ? 4 : 2.2)).add(at)),
    );
    const town = ({ x, z }: THREE.Vector3) => Math.max(Math.abs(x), Math.abs(z)) < 950; // there's nothing much to stand on outside it
    const plain = small && at.distanceTo(line(0)) > reach * 14 ? [] : (small ? [3, 9, 18] : [3, 9, 18, 32]).map(line);
    return [...plain, ...(town(at) ? near.filter((eye) => town(eye) && outside(eye)) : []), ...[32, 55, 85, 130].map(line)];
  };
  /** Not down a hole or inside a shop. */
  const outside = (eye: THREE.Vector3) => {
    const top = new THREE.Raycaster(eye.clone().setY(eye.y + 300), new THREE.Vector3(0, -1, 0)).intersectObject(root)[0];
    return !top || top.point.y < eye.y - 2;
  };
  const seen = ({ at, reach }: View, eye: THREE.Vector3) => {
    const side = new THREE.Vector3(eye.z - at.z, 0, at.x - eye.x).normalize();
    // Its top and its middle, and both sides of a small one, so there's never just an ear poking out from behind a pub.
    const spots = [[0, 0.7], [0, 0.1], ...(reach > SMALL ? [] : [[0.35, 0.4], [-0.35, 0.4]])] as [number, number][];
    return spots.every(([across, over]) => {
      const spot = at.clone().addScaledVector(side, across * reach);
      spot.y += over * reach;
      const ray = new THREE.Raycaster(eye, spot.sub(eye).clone().normalize(), 1, THREE.MathUtils.clamp(spot.length() - reach * 1.05, 1, 800));
      // The far ones are drawn closer than they are, so they'd be in their own way.
      return ray.intersectObject(root).every(({ object }) => object.parent?.name === "landmarks");
    });
  };
  root.updateMatrixWorld();
  for (const view of [sight, ...sight.others]) {
    const eye = eyes(view).find((eye) => seen(view, eye));
    if (eye) return void (lookout = [view, eye]);
  }
}

void open();

// For checking the game from a script.
Object.assign(window, {
  __bk: {
    state: () => race.state,
    before: () => before,
    myId: () => race.myId,
    net: () => live && { ...live.stats, pace: live.pace, delay: mates.link?.delay },
    mode: () => mode,
    autopilot: (on: boolean) => (autopilot = on),
    freeze: (on: boolean) => (frozen = on),
    scene,
    road,
    chase,
    cards,
    boxes,
    lens,
    park: () => park,
    extras: () => extras(road),
    air,
    hour: (gold: number, dusk: number, dawn = 0) => void (held = { gold, dusk, dawn }),
    weather: (kind: Weather, flash = false) => {
      held ??= timeOf(0, "daytime");
      above.drift(kind, 0, Infinity);
      above.hold(flash);
    },
    intro: () => intro,
    frame,
    sound,
    renderer,
    draws: () => ({ ...renderer.info.render }),
  },
});
