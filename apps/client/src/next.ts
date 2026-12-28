// Builds the next town while this race is on, in a worker so the race never notices.

import { search, type Found, type TownFile } from "@beagle/town";
import type { Answer, Ask } from "./maker/worker";
import { HOME } from "./home";

const DOING = "beagle-kart:building"; // so moving to another town doesn't lose a build half way

const pick = <T extends HTMLElement>(root: HTMLElement, selector: string) => root.querySelector<T>(selector)!;

/** The "Next town" box. It sits in the lobby or on the results, wherever it's put. */
export class NextTown {
  private readonly root = document.querySelector<HTMLElement>("[data-next]")!;
  private readonly where = pick<HTMLInputElement>(this.root, "[data-where]");
  private readonly add = pick<HTMLButtonElement>(this.root, "[data-build]");
  private readonly word = pick(this.root, "[data-building]");
  private worker: Worker | null = null;
  private job = 0; // answers to anything older are thrown away

  /** `built` does something with the town, and says what it did. */
  constructor(private readonly built: (town: TownFile) => Promise<string>) {
    this.add.addEventListener("click", () => void this.look());
    this.where.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault(); // the lobby is a form, and this isn't its button
      void this.look();
    });
  }

  /** Carries on with a town we were part way through on the last page. */
  resume(): void {
    try {
      const doing = JSON.parse(sessionStorage.getItem(DOING) ?? "null") as Found | null;
      if (doing) this.build(doing);
    } catch {
      // Nothing was kept.
    }
  }

  put(into: HTMLElement, before: Element | null = null): void {
    if (this.root.parentElement !== into) into.insertBefore(this.root, before);
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  private async look(): Promise<void> {
    const text = this.where.value.trim();
    if (!text) return this.where.focus();
    const job = this.stop();
    this.where.blur();
    this.say(`Looking for ${text}`, true);
    try {
      let [found] = await search(text, HOME);
      if (!found && HOME) {
        await new Promise((done) => setTimeout(done, 1000)); // the search asks for a second between goes
        [found] = job === this.job ? await search(text) : [];
      }
      if (job !== this.job) return;
      if (found) this.build(found);
      else this.say(`No town called ${text}. Check the spelling, or add its state.`);
    } catch {
      if (job === this.job) this.say("Couldn't reach the town search. Try again in a minute.");
    }
  }

  private build(found: Found): void {
    const job = this.stop();
    remember(found);
    // Its state too, since there's more than one Richmond.
    const state = found.long.split(", ").filter((part) => part !== found.name && !/\d|Council|Shire|City of|Region/.test(part)).slice(-2)[0];
    this.say(`Building ${found.name}${state ? `, ${state}` : ""}`, true);
    this.worker = new Worker(new URL("./maker/worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if ("sorry" in data) this.done(data.sorry);
      else if ("town" in data) void this.hand(job, data.town);
    };
    this.worker.onerror = () => this.done("Something broke while building that town. Try another one.");
    this.worker.postMessage({ job, found, best: true } satisfies Ask);
  }

  private async hand(job: number, town: TownFile): Promise<void> {
    let word: string;
    try {
      word = await this.built(town);
    } catch (error) {
      const { code, message } = error as { code?: number; message: string };
      word = code ? message : `${town.course.name} is built, but it couldn't be saved. Have another go.`;
    }
    if (job !== this.job) return;
    this.where.value = "";
    this.done(word);
  }

  private done(word: string): void {
    this.stop();
    this.say(word);
  }

  /** Gives up on whatever was being built, and starts a new job. */
  private stop(): number {
    this.worker?.terminate();
    this.worker = null;
    remember(null);
    return ++this.job;
  }

  private say(text: string, busy = false): void {
    this.word.textContent = text;
    this.word.classList.toggle("busy", busy);
  }
}

function remember(found: Found | null): void {
  try {
    if (found) sessionStorage.setItem(DOING, JSON.stringify(found));
    else sessionStorage.removeItem(DOING);
  } catch {
    // Private window: moving on means typing it again.
  }
}
