// The four races through a place, and the model and map to choose between them on. The map maker
// and the start of a race with mates both have this.

import { Road } from "@beagle/kart";
import type { Environment, Found, Sort, TownFile } from "@beagle/town";
import { roadMap } from "../map";
import { TREES, drawTown } from "./map";
import type { Shown } from "./model";
import type { Answer, Ask } from "./worker";

/** What to call each sort of place. */
const PLACES: Record<Environment, string> = {
  coast: "Coast", bush: "Bush", outback: "Outback", desert: "Desert", tropics: "Tropics", sunny: "Sunny south", green: "Green country", snow: "Snow",
};

/** What to call the things a lap goes past. */
const SIGHTS: Record<string, string> = { beach: "the beach", sea: "the sea", railway: "the railway", station: "the station", silos: "the silos", river: "the water", park: "the park", factories: "the factories" };

/** And what to call each of the four races. */
const SORTS: Record<Sort, string> = {
  beach: "Beach", rally: "Rally", twisty: "Twisty", "flat out": "Flat out", hilly: "Hilly", long: "Long haul", quick: "Quick", sprint: "Sprint", "main street": "Main street", "back streets": "Back streets",
};

const pick = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** "down Main Street and Bank Street, past the railway and the park". */
function tour(along: string[], passes: string[]): string {
  const [down, past] = [listed(along), listed(passes.flatMap((p) => SIGHTS[p] ?? p.replace(/^The /, "the ")))];
  return [down && `down ${down}`, past && `past ${past}`].filter(Boolean).join(", ");
}

/** "the railway, the station and the park", the best three. */
function listed(all: string[]): string {
  const names = all.slice(0, 3);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
}

export class Laps {
  showing: TownFile | null = null;
  private readonly notice = pick("[data-notice]");
  private readonly canvas = pick<HTMLCanvasElement>("[data-map]");
  private readonly view = pick(".map-view");
  private readonly table = pick("[data-model]");
  private readonly flip = pick<HTMLButtonElement>("[data-flip]");
  private readonly choice = pick("[data-choice]");
  private readonly tiles = pick("[data-laps]");
  private readonly go = pick<HTMLButtonElement>("[data-go]");
  private readonly worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  private job = 0; // answers to anything older are thrown away
  private wanted = 0; // which lap is picked
  private began = 0;
  private made: TownFile[] = []; // by lap, so going back to one is instant
  private sights: string[] = []; // what each lap goes down and past, in words
  private model: Shown | null = null;

  /** `take` does something with the town they've picked. */
  constructor(take: (town: TownFile) => Promise<void>) {
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => this.heard(data);
    this.worker.onerror = () => this.tell("Something broke while building that town. Try another one.");
    this.flip.addEventListener("click", () => {
      this.face(!!this.table.hidden);
      this.redraw();
    });
    addEventListener("resize", () => this.redraw());
    this.go.addEventListener("click", async () => {
      if (!this.showing) return;
      this.go.disabled = true;
      try {
        await take(this.showing);
      } catch {
        this.go.disabled = false;
        this.tell("This browser won't save the town. A private window or a full phone can do that.");
      }
    });
  }

  /** What is going on, over the map. Nothing to say puts it away. */
  tell(text: string, busy = false): void {
    this.notice.textContent = text;
    this.notice.hidden = !text;
    this.notice.classList.toggle("busy", busy);
  }

  /** Drops whatever was being built. */
  clear(): void {
    this.job++;
    this.model?.stop();
    this.model = this.showing = null;
    this.choice.hidden = true;
    this.face(false);
  }

  start(found: Found): void {
    this.clear();
    this.began = performance.now();
    this.made = [];
    this.wanted = 0;
    pick("[data-name]").textContent = found.name;
    pick("[data-about]").textContent = "";
    this.tell(found.side ? "Getting the map" : "Finding the main street", true);
    this.ask({ job: this.job, found });
  }

  private ask(each: Ask): void {
    this.worker.postMessage(each);
  }

  /** Shows the model or the map, whichever there is. */
  private face(solid: boolean): void {
    const { model, showing, table, flip } = this;
    table.hidden = !solid || !model;
    this.canvas.hidden = solid || !showing;
    this.view.classList.toggle("solid", !table.hidden);
    model?.rest(table.hidden);
    flip.hidden = !model || !showing;
    flip.textContent = solid ? "Map" : "3D";
  }

  private redraw(): void {
    if (this.showing && !this.canvas.hidden) drawTown(this.canvas, this.showing);
  }

  private choose(lap: number): void {
    this.wanted = lap;
    [...this.tiles.children].forEach((el, i) => el.setAttribute("aria-pressed", String(i === lap)));
    const ready = this.made[lap];
    this.go.disabled = !ready;
    if (ready) this.show(ready);
    else this.ask({ job: this.job, lap });
  }

  private show(file: TownFile): void {
    const first = !this.showing;
    this.showing = file;
    this.tell("");
    this.model?.lap(file.course);
    this.face(!first && !this.table.hidden);
    this.redraw();
    this.go.disabled = false;
    const homes = file.buildings.length;
    const trees = Object.keys(TREES).reduce((n, kind) => n + (file.things[kind]?.length ?? 0), 0);
    const road = new Road(file.course);
    const long = file.course.closed ? `${(road.length / 1000).toFixed(1)} km lap` : `${(road.raceLength / 1000).toFixed(1)} km sprint`;
    const past = this.sights[this.wanted];
    pick("[data-about]").textContent = `${PLACES[file.environment ?? "coast"]}: ${long}, ${homes} buildings, ${trees} trees.${past ? ` It goes ${past}.` : ""}`;
  }

  private heard(data: Answer): void {
    if (data.job !== this.job) return;
    if ("step" in data) this.tell(data.step, true);
    else if ("sorry" in data) this.tell(data.sorry);
    else if ("model" in data) {
      // Nobody waits for this. If it won't load or this phone can't draw it, there's the map.
      const mine = this.job;
      void import("./model").then(({ showModel }) => {
        if (mine !== this.job || this.showing) return;
        this.table.hidden = false;
        this.model = showModel(this.table, data.model);
        this.face(true);
      }).catch(() => (this.table.hidden = true));
    } else if ("laps" in data) {
      if (!data.laps.length) return this.tell("There isn't a kilometre of road here to race on. Try somewhere a bit bigger.");
      const sights = (this.sights = data.laps.map(({ along, passes }) => tour(along, passes)));
      this.tiles.replaceChildren(
        ...data.laps.map(({ course, marks, sort }, i) => {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "tile";
          el.addEventListener("click", () => this.choose(i));
          el.setAttribute("aria-label", `${SORTS[sort]}, ${marks} out of 100${sights[i] ? `, ${sights[i]}` : ""}`);
          el.innerHTML = `${roadMap(new Road(course))}<span>${marks}</span><b>${SORTS[sort]}</b>`;
          return el;
        }),
      );
      this.choice.hidden = false;
      this.model?.lap(data.laps[0]!.course);
      this.choose(0);
    } else {
      this.made[data.lap] = data.town;
      if (!this.showing) performance.measure("town", { start: this.began });
      if (data.lap === this.wanted) this.show(data.town);
    }
  }
}
