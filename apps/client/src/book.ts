// The book the holiday cards go in: a page for each part of the coast, with a gap for every real
// landmark there, and pages at the front for all the big silly things.

import { LANDMARKS, PARTS, known, type Famed } from "@beagle/town";
import { back, front, proper, type Cards } from "./cards";
import type { Card } from "./shelf";

const BIG = 12; // to a page

interface Page {
  title: string;
  count: string;
  slots: { name: string; card: Card | undefined }[];
}

export function pages(have: ReadonlyMap<string, Card>): Page[] {
  const real = Object.keys(LANDMARKS) as Famed[];
  const starts = PARTS.map(([, from]) => real.indexOf(from));
  const big = [...have.values()].filter(({ id }) => !Object.hasOwn(LANDMARKS, id)).sort((a, b) => b.on - a.on);
  const count = big.length ? `${big.length} so far` : "Every town's got one";
  const front = Array.from({ length: Math.max(1, Math.ceil(big.length / BIG)) }, (_, i) => ({
    title: "Big things",
    count,
    slots: Array.from({ length: big.length > i * BIG + BIG ? BIG : Math.max(6, big.length - i * BIG) }, (_, k) => ({ name: "", card: big[i * BIG + k] })),
  }));
  const parts = PARTS.map(([title], i) => {
    const slots = real.slice(starts[i], starts[i + 1]).map((id) => ({ name: known(id).name, card: have.get(id) }));
    return { title, count: `${slots.filter(({ card }) => card).length} of ${slots.length}`, slots };
  });
  return [...front, ...parts];
}

export function openBook({ have }: Cards, blip: (chosen: boolean) => void): void {
  const book = document.querySelector<HTMLDialogElement>("#book")!;
  const find = (name: string) => book.querySelector<HTMLElement>(`[data-${name}]`)!;
  const [sheet, big] = [find("sheet"), find("big")];
  const all = pages(have);
  const newest = [...have.values()].sort((a, b) => b.on - a.on)[0];
  let at = Math.max(0, all.findIndex(({ slots }) => newest && slots.some(({ card }) => card === newest)));

  const turn = (to: number) => {
    at = (to + all.length) % all.length;
    const { title, count, slots } = all[at]!;
    find("page").textContent = title;
    find("count").textContent = count;
    big.hidden = true;
    sheet.hidden = false;
    sheet.scrollTop = 0;
    sheet.replaceChildren(
      ...slots.map(({ name, card }) => {
        if (!card) {
          const gap = document.createElement("div");
          gap.className = "gap";
          gap.textContent = name || "?";
          return gap;
        }
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", `${card.name}, ${proper(card.town)}`);
        button.append(front(card));
        button.addEventListener("click", () => show(card, button));
        return button;
      }),
    );
  };

  let from: HTMLElement | null = null;
  const show = (card: Card, button: HTMLElement) => {
    blip(true);
    from = button;
    big.replaceChildren(front(card), back(card));
    big.classList.remove("over");
    big.hidden = false;
    sheet.hidden = true;
    big.focus();
  };
  /** Back to the page, or out of the book. */
  const shut = () => {
    blip(true);
    if (big.hidden) return book.close();
    big.hidden = true;
    sheet.hidden = false;
    from?.focus();
  };

  big.onclick = () => {
    blip(false);
    big.classList.toggle("over");
  };
  find("before").onclick = () => (blip(false), turn(at - 1));
  find("after").onclick = () => (blip(false), turn(at + 1));
  find("shut").onclick = shut;
  book.oncancel = (e) => {
    e.preventDefault();
    shut();
  };
  book.onkeydown = (e) => {
    e.stopPropagation(); // the menu underneath uses the same keys
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!way) return;
    e.preventDefault();
    blip(false);
    turn(at + way);
  };
  turn(at);
  if (!book.open) book.showModal();
  sheet.children[all[at]!.slots.findIndex(({ card }) => card && card === newest)]?.scrollIntoView({ block: "center" });
  find("after").focus({ preventScroll: true });
}
