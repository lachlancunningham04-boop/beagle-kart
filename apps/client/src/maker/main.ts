import { search, type Found } from "@beagle/town";
import "./maker.css";
import { HOME } from "../home";
import { all, drop, keep } from "../shelf";
import { Laps } from "./laps";

const pick = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const places = pick("[data-places]");
const seek = pick<HTMLFormElement>("[data-seek]");

const laps = new Laps(async (town) => {
  await keep(town);
  location.href = `./?town=${town.course.id}`;
});

let asked = 0; // answers to an older search are thrown away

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

/** Close to home first, since there is an Orange or a Richmond everywhere. */
async function look(text: string, country = HOME): Promise<void> {
  const mine = ++asked;
  places.hidden = true;
  laps.clear();
  laps.tell(`Looking for ${text}`, true);
  try {
    let found = await search(text, country);
    if (!found.length && country) {
      country = "";
      await new Promise((done) => setTimeout(done, 1000)); // the search asks for a second between goes
      found = mine === asked ? await search(text) : [];
    }
    if (mine !== asked) return;
    laps.tell(found.length ? "Which one?" : `No town called ${text}. Check the spelling, or add its state.`);
    places.replaceChildren(...found.map((each) => button(each.name, each.long, () => start(each))));
    if (country) places.append(button("Somewhere else", "Look in the rest of the world", () => void look(text, "")));
    places.hidden = !found.length;
  } catch {
    if (mine === asked) laps.tell("Couldn't reach the town search. Check your connection and try again.");
  }
}

function start(found: Found): void {
  asked++;
  places.hidden = true;
  laps.start(found);
}

seek.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = String(new FormData(seek).get("where")).trim();
  if (text) void look(text);
});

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
