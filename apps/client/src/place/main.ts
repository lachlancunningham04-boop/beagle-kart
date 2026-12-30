// The start of a race with mates: spin the Earth, get in close, mark out a square, and pick one of
// the four races in it. Anyone who's been sent a link comes through here too.

import { CODE_LENGTH, CODE_LETTERS } from "@beagle/protocol";
import { search, type Found, type TownFile } from "@beagle/town";
import "./place.css";
import { HOME } from "../home";
import { Laps } from "../maker/laps";
import { findRace } from "../race/towns";
import { keep } from "../shelf";
import { bring } from "./bring";
import { Earth, furthest } from "./earth";
import { Flat } from "./flat";
import { clamp, flight, latOf, lonOf, metresAt, onScreen, pixels, spotOf, tidy, under, zoomFor, type Flight, type Spot, type View } from "./view";

// A town takes in 750 m each way from its middle, so a square this big is as much as it can use.
const [SMALLEST, BIGGEST] = [900, 1500];
const CLOSE = 8; // near enough to mark out a square
const SPIN = 0.02; // times round a second, while nobody's touched it

const pick = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const root = pick("#place");
const flatCanvas = pick<HTMLCanvasElement>("[data-flat]");
const box = pick("[data-square]");
const tool = pick("[data-tool]");
const find = pick("[data-find]");
const says = pick("[data-says]");
const places = pick("[data-places]");
const tracks = pick("#maker");
const seek = pick<HTMLFormElement>("[data-seek]");
const typed = pick<HTMLInputElement>("[data-code]");

const earth = new Earth(pick<HTMLCanvasElement>("[data-earth]"));
const flat = new Flat(flatCanvas);

let [wide, high] = [1, 1];
let view: View = { at: spotOf(-22, 165), z: 0 };
let goal: { z: number; hold: Spot; at: Spot } | null = null; // zooming, with the place `at` staying `hold` from the middle
let trip: { flight: Flight; t: number } | null = null;
let push: Spot = [0, 0]; // still sliding after a flick, in points a second
let spinning = true;
let square: { at: Spot; side: number } | null = null;
let shown = 0; // how much of the flat map is showing
let was = ""; // where we were last frame
let word = ""; // something to say that isn't the usual
let mate: string | null = null; // the race we've been asked to

const least = () => furthest(view.at, wide, high);
/** Close enough for the smallest square to fill the screen, or the one that's out. */
const most = () => zoomFor(view.at, (square?.side ?? SMALLEST) / Math.min(wide * 0.92, high * 0.62));
/** Puts `place` this far from the middle of the screen. */
const holding = (place: Spot, [x, y]: Spot, z: number): View => ({ at: tidy([place[0] - x / pixels(z), place[1] - y / pixels(z)]), z });

function resize(): void {
  const out = view.z <= least() + 0.05;
  [wide, high] = [root.clientWidth || 1, root.clientHeight || 1];
  view.z = out ? least() : clamp(view.z, least(), most());
  earth.resize(wide, high);
  flat.resize(wide, high);
  was = "";
}

/** Somebody's got hold of it. */
function stop(): void {
  spinning = false;
  goal = trip = null;
  push = [0, 0];
}

function zoom(by: number, at: Spot): void {
  const z = clamp((goal?.z ?? view.z) + by, least(), most());
  const place = under(view, at);
  stop();
  goal = { z, hold: at, at: place };
}

/** Points across for the biggest square, with room left for the buttons. */
const roomy = () => Math.min(wide * 0.62, high * 0.5);

function fly(at: Spot): void {
  stop();
  trip = { flight: flight(view, { at, z: zoomFor(at, BIGGEST / roomy()) }, Math.min(wide, high)), t: 0 };
}

function move(dt: number): void {
  if (trip) {
    trip.t = Math.min(1, trip.t + dt / trip.flight.seconds);
    view = trip.flight.at(trip.t);
    if (trip.t === 1) trip = null;
  } else if (goal) {
    const z = view.z + (goal.z - view.z) * (1 - Math.exp(-dt * 12));
    view = holding(goal.at, goal.hold, z);
    if (Math.abs(goal.z - z) < 0.002) goal = null;
  } else if (spinning) view = { ...view, at: tidy([view.at[0] - SPIN * dt, view.at[1]]) };
  else if (Math.hypot(...push) > 4) {
    view = { ...view, at: under(view, [-push[0] * dt, -push[1] * dt]) };
    view.at = tidy(view.at);
    push = push.map((v) => v * Math.exp(-dt * 4)) as Spot;
  }
  view.z = Math.max(view.z, least());
}

/** What to do next, in a few words. */
function hint(): string {
  if (word) return word;
  if (flat.lost && view.z > 4) return "Can't reach the map. Check your signal.";
  if (square) return "Drag it about, or pull a corner.";
  if (view.z > 11) return "Press the square to mark out where to race.";
  if (mate) return "Where should you all race after your mate's place?";
  return "Where do you want to race?";
}

let last = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (root.hidden) return;
  if (!hands.size) move(dt);
  const here = `${view.at.join()} ${view.z} ${wide}`;
  const moved = here !== was;
  was = here;
  if (view.z > 3.9) flat.draw(view, wide, high, moved);
  // Only once there's some of it to see.
  const want = flat.covers(view) ? clamp((view.z - 4.6) / 0.8, 0, 1) : 0;
  shown = clamp(want, shown - dt * 4, shown + dt * 4);
  flatCanvas.style.opacity = String(shown);
  if (shown < 1) earth.draw(view, now / 1000);
  root.classList.toggle("far", shown < 0.5);
  if (square) {
    const [x, y] = onScreen(view, square.at);
    const size = square.side / metresAt({ at: square.at, z: view.z });
    box.style.width = box.style.height = `${size}px`;
    box.style.transform = `translate(${wide / 2 + x - size / 2}px, ${high / 2 + y - size / 2}px)`;
  }
  const next = hint();
  if (says.textContent !== next) says.textContent = next;
}

function mark(on: boolean): void {
  square = on ? { at: view.at, side: BIGGEST } : null;
  box.hidden = find.hidden = !on;
  tool.setAttribute("aria-pressed", String(on));
  size();
}

function size(): void {
  if (square) pick("[data-size]").textContent = `${(square.side / 1000).toFixed(1)} km`;
}

tool.addEventListener("click", () => {
  places.hidden = true;
  word = "";
  if (square) return mark(false);
  if (view.z < CLOSE) return void (word = "Get in close to a town first, or search for one.");
  mark(true);
  const across = BIGGEST / metresAt(view) / roomy();
  if (across < 0.7 || across > 1.3) fly(square!.at);
});

// ---- Hands

const hands = new Map<number, Spot>();
let grip: { corner: Spot | null } | null = null; // on the square, by a corner or by the middle
let flick: Array<{ at: Spot; when: number }> = [];

const spotAt = (e: MouseEvent): Spot => [e.clientX - wide / 2, e.clientY - high / 2];
const middle = () => [0, 1].map((i) => [...hands.values()].reduce((sum, at) => sum + at[i as 0 | 1], 0) / hands.size) as Spot;
const spread = () => {
  const [a, b] = [...hands.values()];
  return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
};

for (const el of [flatCanvas, box]) {
  el.addEventListener("pointerdown", (e) => {
    (document.activeElement as HTMLElement | null)?.blur();
    el.setPointerCapture(e.pointerId);
    hands.set(e.pointerId, spotAt(e));
    stop();
    word = "";
    places.hidden = true;
    flick = [];
    const corner = (e.target as HTMLElement).dataset.corner;
    grip = hands.size === 1 && el === box ? { corner: corner ? (corner.split(",").map(Number) as Spot) : null } : null;
  });
  el.addEventListener("pointermove", (e) => {
    const from = hands.get(e.pointerId);
    if (!from) return;
    const [before, apart] = [middle(), spread()];
    const to = spotAt(e);
    hands.set(e.pointerId, to);
    if (grip && square) return grip.corner ? pull(square, grip.corner, to) : void (square.at = under({ at: square.at, z: view.z }, [to[0] - from[0], to[1] - from[1]]));
    const z = apart ? clamp(view.z + Math.log2(spread() / apart), least(), most()) : view.z;
    view = holding(under(view, before), middle(), z);
    if (hands.size === 1) flick = [...flick.filter(({ when }) => when > e.timeStamp - 90), { at: to, when: e.timeStamp }];
  });
  const up = (e: PointerEvent) => {
    if (!hands.delete(e.pointerId)) return;
    const [a, b] = [flick[0], flick.at(-1)];
    if (!hands.size && !grip && a && b && b.when > a.when && e.timeStamp - b.when < 60) push = [0, 1].map((i) => clamp(((b.at[i]! - a.at[i]!) / (b.when - a.when)) * 1000, -2500, 2500)) as Spot;
    grip = null;
    flick = [];
  };
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoom(clamp(-e.deltaY * (e.ctrlKey ? 0.012 : e.deltaMode ? 0.06 : 0.0024), -1, 1), spotAt(e));
  }, { passive: false });
  el.addEventListener("dblclick", (e) => zoom(1.4, spotAt(e)));
}

/** Drags a corner, with the one opposite staying where it is. */
function pull(from: { at: Spot; side: number }, corner: Spot, to: Spot): void {
  const scale = metresAt({ at: from.at, z: view.z });
  const [x, y] = onScreen(view, from.at);
  const half = from.side / scale / 2;
  const still: Spot = [x - corner[0] * half, y - corner[1] * half];
  const long = Math.max((to[0] - still[0]) * corner[0], (to[1] - still[1]) * corner[1]) * scale;
  from.side = clamp(Math.round(long / 50) * 50, SMALLEST, BIGGEST);
  const now = from.side / scale / 2;
  from.at = under(view, [still[0] + corner[0] * now, still[1] + corner[1] * now]);
  size();
}

addEventListener("keydown", (e) => {
  if (root.hidden || e.target instanceof HTMLInputElement) return;
  const [x, y] = { ArrowLeft: [-90, 0], ArrowRight: [90, 0], ArrowUp: [0, -90], ArrowDown: [0, 90] }[e.key] ?? [0, 0];
  if (e.key === "+" || e.key === "=") zoom(0.7, [0, 0]);
  else if (e.key === "-") zoom(-0.7, [0, 0]);
  else if (x || y) {
    stop();
    push = [-x! * 4, -y! * 4];
  }
});

// ---- Searching

let asked = 0; // answers to an older search are thrown away

/** Close to home first, since there is an Orange or a Richmond everywhere. */
async function look(text: string, country = HOME): Promise<void> {
  const mine = ++asked;
  places.hidden = true;
  word = `Looking for ${text}`;
  try {
    let found = await search(text, country);
    if (!found.length && country) {
      country = "";
      await new Promise((done) => setTimeout(done, 1000)); // the search asks for a second between goes
      found = mine === asked ? await search(text) : [];
    }
    if (mine !== asked) return;
    word = found.length ? "" : `Can't find ${text}. Check the spelling, or add its state.`;
    if (found.length === 1) return go(found[0]!);
    places.replaceChildren(...found.map((each) => row(each.name, each.long, () => go(each))));
    if (country) places.append(row("Somewhere else", "Look in the rest of the world", () => void look(text, "")));
    places.hidden = !found.length;
  } catch {
    if (mine === asked) word = "Couldn't reach the search. Try again in a minute.";
  }
}

function go({ where }: Found): void {
  places.hidden = true;
  word = "";
  if (square) mark(false);
  fly(spotOf(...where));
}

function row(name: string, about: string, act: () => void): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "small";
  const title = document.createElement("b");
  title.textContent = name;
  el.append(title, about);
  el.addEventListener("click", act);
  return el;
}

seek.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = String(new FormData(seek).get("where")).trim();
  if (!text) return;
  (document.activeElement as HTMLElement | null)?.blur();
  void look(text);
});

// ---- The four races

const laps = new Laps(async (town) => {
  await keep(town);
  await leave(town);
});

find.addEventListener("click", () => {
  if (!square) return;
  root.hidden = true;
  tracks.hidden = false;
  const name = flat.nameOf(square.at) || "The Middle of Nowhere";
  laps.start({ name, long: name, where: [latOf(square.at), lonOf(square.at)], side: square.side });
});

pick("[data-back]").addEventListener("click", () => {
  laps.clear();
  tracks.hidden = true;
  root.hidden = false;
});

/** Off to the race: our own to set up, or the one we were asked to, with our town for the one after. */
async function leave(town: TownFile | null): Promise<void> {
  if (mate) {
    try {
      const { town: key } = await findRace(mate);
      bring(mate, town && town.course.id);
      location.href = `./${key ? `?town=${key}` : ""}#${mate}`;
      return;
    } catch {
      packedUp();
      if (!town) return;
    }
  }
  location.href = `./?town=${town!.course.id}&mates`;
}

// ---- Mates

const codeIn = (text: string) => [...text.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join("").slice(0, CODE_LENGTH);

function packedUp(): void {
  mate = null;
  word = "That race has packed up, or the code's wrong. Pick a place and start your own.";
  history.replaceState(null, "", location.pathname);
  invited();
}

function invited(): void {
  pick("[data-skip]").hidden = !mate;
  pick("[data-join]").hidden = mate !== null;
}

/** Someone's sent us a link or a code. */
async function answer(code: string): Promise<void> {
  mate = code;
  word = "";
  invited();
  try {
    await findRace(code);
  } catch (error) {
    if ((error as { code?: number }).code) packedUp(); // or it's only our signal
  }
}

typed.addEventListener("input", () => (typed.value = codeIn(typed.value)));
pick("[data-join]").addEventListener("submit", (e) => {
  e.preventDefault();
  if (typed.value.length < CODE_LENGTH) return void (word = "A code is four letters.");
  typed.blur();
  void answer(typed.value);
});
pick("[data-skip]").addEventListener("click", () => void leave(null));

function arrive(): void {
  const code = codeIn(location.hash.slice(1));
  if (code.length === CODE_LENGTH) void answer(code);
  else invited();
}

addEventListener("resize", resize);
addEventListener("hashchange", arrive);
resize();
view.z = least();
arrive();
requestAnimationFrame(frame);

Object.assign(window, { __place: { view: () => view, go, square: () => square, flat, laps } });
