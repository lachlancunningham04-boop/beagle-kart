import { Road } from "@beagle/kart";
import { search, type Environment, type Found, type TownFile } from "@beagle/town";
import "./maker.css";
import { roadMap } from "../map";
import { all, drop, keep } from "../shelf";
import { TREES, drawTown } from "./map";
import type { Shown } from "./model";
import type { Answer, Ask } from "./worker";

/** What to call each sort of place. */
const PLACES: Record<Environment, string> = {
  coast: "Coast", bush: "Bush", outback: "Outback", desert: "Desert", tropics: "Tropics", sunny: "Sunny south", green: "Green country", snow: "Snow",
};

/** What to call the things a lap goes past. */
const SIGHTS: Record<string, string> = { sea: "the sea", railway: "the railway", station: "the station", silos: "the silos", river: "the water", park: "the park", factories: "the factories" };

const pick = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const notice = pick("[data-notice]");
const canvas = pick<HTMLCanvasElement>("[data-map]");
const view = pick(".map-view");
const table = pick("[data-model]");
const flip = pick<HTMLButtonElement>("[data-flip]");
const places = pick("[data-places]");
const choice = pick("[data-choice]");
const laps = pick("[data-laps]");
const go = pick<HTMLButtonElement>("[data-go]");
const seek = pick<HTMLFormElement>("[data-seek]");

const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
const ask = (each: Ask) => worker.postMessage(each);

let job = 0; // answers to anything older are thrown away
let wanted = 0; // which lap is picked
let began = 0;
let made: TownFile[] = []; // by lap, so going back to one is instant
let showing: TownFile | null = null;
let sights: string[] = []; // what each lap goes down and past, in words

let model: Shown | null = null;

/** Shows the model or the map, whichever there is. */
function face(solid: boolean): void {
  table.hidden = !solid || !model;
  canvas.hidden = solid || !showing;
  view.classList.toggle("solid", !table.hidden);
  model?.rest(table.hidden);
  flip.hidden = !model || !showing;
  flip.textContent = solid ? "Map" : "3D";
}

function clear(): void {
  model?.stop();
  model = showing = null;
  face(false);
}

/** What is going on, over the map. Nothing to say puts it away. */
function tell(text: string, busy = false): void {
  notice.textContent = text;
  notice.hidden = !text;
  notice.classList.toggle("busy", busy);
}

function button(name: string, about: string, act: () => void): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "small";
  const title = document.createElement("b");
  title.textContent = name;
  el.append(title, about);
  el.addEventListener("click", act);
  return el;
}

/** "down Main Street and Bank Street, past the railway and the park". */
function tour(along: string[], passes: string[]): string {
  const [down, past] = [listed(along), listed(passes.flatMap((p) => SIGHTS[p] ?? p))];
  return [down && `down ${down}`, past && `past ${past}`].filter(Boolean).join(", ");
}

/** "the railway, the station and the park", the best three. */
function listed(all: string[]): string {
  const names = all.slice(0, 3);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
}

/** The country this device is in, going by its clock and then its language. */
const HOME = Intl.DateTimeFormat().resolvedOptions().timeZone.startsWith("Australia/") ? "au" : (new Intl.Locale(navigator.language).region ?? "").toLowerCase();

/** Close to home first, since there is an Orange or a Richmond everywhere. */
async function look(text: string, country = HOME): Promise<void> {
  const mine = ++job;
  choice.hidden = places.hidden = true;
  clear();
  tell(`Looking for ${text}`, true);
  try {
    let found = await search(text, country);
    if (!found.length && country) {
      country = "";
      await new Promise((done) => setTimeout(done, 1000)); // the search asks for a second between goes
      found = mine === job ? await search(text) : [];
    }
    if (mine !== job) return;
    tell(found.length ? "Which one?" : `No town called ${text}. Check the spelling, or add its state.`);
    places.replaceChildren(...found.map((each) => button(each.name, each.long, () => start(each))));
    if (country) places.append(button("Somewhere else", "Look in the rest of the world", () => void look(text, "")));
    places.hidden = !found.length;
  } catch {
    if (mine === job) tell("Couldn't reach the town search. Check your connection and try again.");
  }
}

function start(found: Found): void {
  job++;
  began = performance.now();
  made = [];
  clear();
  wanted = 0;
  places.hidden = choice.hidden = true;
  pick("[data-name]").textContent = found.name;
  pick("[data-about]").textContent = "";
  tell("Finding the main street", true);
  ask({ job, found });
}

function choose(lap: number): void {
  wanted = lap;
  [...laps.children].forEach((el, i) => el.setAttribute("aria-pressed", String(i === lap)));
  const ready = made[lap];
  go.disabled = !ready;
  if (ready) show(ready);
  else ask({ job, lap });
}

function show(file: TownFile): void {
  const first = !showing;
  showing = file;
  tell("");
  model?.lap(file.course);
  face(!first && !table.hidden);
  if (!canvas.hidden) drawTown(canvas, file);
  go.disabled = false;
  const homes = file.buildings.length;
  const trees = Object.keys(TREES).reduce((n, kind) => n + (file.things[kind]?.length ?? 0), 0);
  pick("[data-about]").textContent = `${PLACES[file.environment ?? "coast"]}: ${file.course.closed ? `${(new Road(file.course).length / 1000).toFixed(1)} km lap` : `${(new Road(file.course).raceLength / 1000).toFixed(1)} km sprint`}, ${homes} buildings, ${trees} trees.${sights[wanted] ? ` It goes ${sights[wanted]}.` : ""}`;
}

worker.onmessage = ({ data }: MessageEvent<Answer>) => {
  if (data.job !== job) return;
  if ("step" in data) tell(data.step, true);
  else if ("sorry" in data) tell(data.sorry);
  else if ("model" in data) {
    // Nobody waits for this. If it won't load or this phone can't draw it, there's the map.
    const mine = job;
    void import("./model").then(({ showModel }) => {
      if (mine !== job || showing) return;
      table.hidden = false;
      model = showModel(table, data.model);
      face(true);
    }).catch(() => (table.hidden = true));
  } else if ("laps" in data) {
    if (!data.laps.length) return tell("There isn't a kilometre of road here to race on. Try somewhere a bit bigger.");
    sights = data.laps.map(({ along, passes }) => tour(along, passes));
    laps.replaceChildren(
      ...data.laps.map(({ course, marks }, i) => {
        const el = button("", `${marks}`, () => choose(i));
        el.className = "tile";
        el.setAttribute("aria-label", `${course.closed ? "Lap" : "Sprint"} ${i + 1}, ${marks} out of 100${sights[i] ? `, ${sights[i]}` : ""}`);
        el.innerHTML = `${roadMap(new Road(course))}<span>${marks}</span>`;
        return el;
      }),
    );
    choice.hidden = false;
    model?.lap(data.laps[0]!.course);
    choose(0);
  } else {
    made[data.lap] = data.town;
    if (!showing) performance.measure("town", { start: began });
    if (data.lap === wanted) show(data.town);
  }
};
worker.onerror = () => tell("Something broke while building that town. Try another one.");

seek.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = String(new FormData(seek).get("where")).trim();
  if (text) void look(text);
});

go.addEventListener("click", async () => {
  if (!showing) return;
  go.disabled = true;
  try {
    await keep(showing);
    location.href = `./?town=${showing.course.id}`;
  } catch {
    go.disabled = false;
    tell("This browser won't save the town. A private window or a full phone can do that.");
  }
});

flip.addEventListener("click", () => {
  face(!!table.hidden);
  if (showing && !canvas.hidden) drawTown(canvas, showing);
});

addEventListener("resize", () => showing && !canvas.hidden && drawTown(canvas, showing));

async function shelf(): Promise<void> {
  const files = await all().catch(() => []);
  pick("[data-saved]").hidden = !files.length;
  pick("[data-towns]").replaceChildren(
    ...files.map(({ course }) => {
      const row = document.createElement("div");
      row.className = "saved";
      const link = document.createElement("a");
      link.className = "small";
      link.href = `./?town=${course.id}`;
      const name = document.createElement("b");
      name.textContent = course.name;
      link.append(name);
      const bin = document.createElement("button");
      bin.type = "button";
      bin.className = "small";
      bin.textContent = "Delete";
      bin.addEventListener("click", () => void drop(course.id).then(shelf));
      row.append(link, bin);
      return row;
    }),
  );
}

void shelf();
