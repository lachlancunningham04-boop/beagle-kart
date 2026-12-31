// Painting your own shirt or your own car, a square at a time. What comes out is one letter for each
// square, which is all that goes to everybody else.

import { CANVAS, INKS } from "@beagle/protocol";
import type { Canvas } from "./me";
import { TIN } from "./scene/livery";

const BARE = ".";
const SQUARE = 16; // pixels across, before it's stretched to fit
const NAMES = ["White", "Silver", "Grey", "Black", "Red", "Dark red", "Orange", "Yellow", "Lime", "Green", "Teal", "Sky", "Blue", "Purple", "Pink", "Brown"];

const PAW = [".##..##.", ".##..##.", "#.#..#.#", "##....##", "##.##.##", "..####..", ".######.", ".######.", ".##..##."];

const light = (paint: string) => [1, 3, 5].reduce((sum, i, k) => sum + parseInt(paint.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k]!, 0) > 150;

/** Something to start from, so it's never an empty page. `on` is the colour underneath. */
export function paw(what: Canvas, on: string): string {
  const [wide, high] = CANVAS[what];
  const ink = INKS[TIN.indexOf(light(on) ? "#2f63d8" : "#fffaf0")]!;
  const all = Array<string>(wide * high).fill(BARE);
  const stamp = (left: number, top: number, by: number) =>
    PAW.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === "#") for (let k = 0; k < by * by; k++) all[(top + j * by + Math.floor(k / by)) * wide + left + i * by + (k % by)] = ink;
    }));
  if (what === "top") stamp(8, 5, 1);
  else [4, 20, 36].forEach((left, i) => stamp(left, i % 2 ? 3 : 8, 1));
  return all.join("");
}

export interface Painter {
  /** Leaves off listening, for when it's put away. */
  shut: () => void;
}

/** `behind` is a picture of what it goes on. `changed` hears after every stroke. */
export function openPainter(host: HTMLElement, what: Canvas, drawn: string, behind: CanvasImageSource, blip: () => void, changed: (drawn: string) => void): Painter {
  const [wide, high] = CANVAS[what];
  let squares = [...drawn];
  let ink = INKS[4]!;
  let tool: "brush" | "fill" | "rub" = "brush";
  let broad = what === "car";
  let mirror = false;
  const undone: string[] = [];
  const canvas = host.querySelector<HTMLCanvasElement>("[data-canvas]")!;
  canvas.width = wide * SQUARE;
  canvas.height = high * SQUARE;
  canvas.style.aspectRatio = `${wide} / ${high}`;
  canvas.style.setProperty("--wide", String(wide / high));
  const pen = canvas.getContext("2d")!;

  const draw = () => {
    pen.globalAlpha = 1;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(behind, 0, 0, canvas.width, canvas.height);
    squares.forEach((c, k) => {
      if (c === BARE) return;
      pen.fillStyle = TIN[INKS.indexOf(c)]!;
      pen.fillRect((k % wide) * SQUARE, Math.floor(k / wide) * SQUARE, SQUARE, SQUARE);
    });
    // You can still make out the door and the wheels under the paint.
    pen.globalAlpha = 0.16;
    pen.drawImage(behind, 0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#27408c";
    for (let i = 1; i < wide; i++) pen.fillRect(i * SQUARE, 0, 1, canvas.height);
    for (let j = 1; j < high; j++) pen.fillRect(0, j * SQUARE, canvas.width, 1);
    pen.globalAlpha = 1;
  };

  const put = (i: number, j: number, c: string) => {
    if (i < 0 || j < 0 || i >= wide || j >= high) return;
    squares[j * wide + i] = c;
    if (mirror) squares[j * wide + wide - 1 - i] = c;
  };
  const dab = (i: number, j: number) => {
    const c = tool === "rub" ? BARE : ink;
    for (const [di, dj] of broad ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) put(i + di!, j + dj!, c);
  };
  const pour = (i: number, j: number) => {
    const from = squares[j * wide + i]!;
    const next: [number, number][] = [[i, j]];
    if (from === ink) return;
    while (next.length) {
      const [x, y] = next.pop()!;
      if (x < 0 || y < 0 || x >= wide || y >= high || squares[y * wide + x] !== from) continue;
      squares[y * wide + x] = ink;
      next.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  };
  const remember = () => {
    undone.push(squares.join(""));
    if (undone.length > 40) undone.shift();
  };
  const finish = () => {
    draw();
    show();
    changed(squares.join(""));
  };

  let was: [number, number] | null = null;
  const over = (e: PointerEvent): [number, number] => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    return [Math.floor(((e.clientX - left) / width) * wide), Math.floor(((e.clientY - top) / height) * high)];
  };
  canvas.onpointerdown = (e) => {
    if (was) return;
    canvas.setPointerCapture(e.pointerId);
    remember();
    const at = over(e);
    if (tool === "fill") {
      pour(...at);
      return finish();
    }
    was = at;
    dab(...at);
    draw();
  };
  canvas.onpointermove = (e) => {
    if (!was) return;
    // A quick finger skips squares, so fill in the line between.
    const [from, to] = [was, over(e)];
    const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    if (!steps) return;
    for (let k = 1; k <= steps; k++) dab(Math.round(from[0] + ((to[0] - from[0]) * k) / steps), Math.round(from[1] + ((to[1] - from[1]) * k) / steps));
    was = to;
    draw();
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    if (!was) return;
    was = null;
    finish();
  };

  const buttons = [...host.querySelectorAll<HTMLButtonElement>("[data-tool]")];
  const tin = host.querySelector<HTMLElement>("[data-tin]")!;
  tin.replaceChildren(
    ...TIN.map((paint, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dab";
      button.style.setProperty("--dab", paint);
      button.setAttribute("aria-label", NAMES[i]!);
      button.onclick = () => {
        blip();
        ink = INKS[i]!;
        if (tool === "rub") tool = "brush";
        show();
      };
      return button;
    }),
  );
  function show(): void {
    [...tin.children].forEach((each, i) => each.setAttribute("aria-pressed", String(tool !== "rub" && INKS[i] === ink)));
    for (const button of buttons) {
      const which = button.dataset.tool;
      const on = { broad, mirror }[which as "broad"] ?? (["brush", "fill", "rub"].includes(which!) ? which === tool : null);
      if (on !== null) button.setAttribute("aria-pressed", String(on));
      if (which === "undo") button.disabled = !undone.length;
    }
  }
  for (const button of buttons)
    button.onclick = () => {
      blip();
      const which = button.dataset.tool;
      if (which === "brush" || which === "fill" || which === "rub") tool = which;
      if (which === "broad") broad = !broad;
      if (which === "mirror") mirror = !mirror;
      if (which === "undo" && undone.length) {
        squares = [...undone.pop()!];
        return finish();
      }
      if (which === "clear") {
        remember();
        squares.fill(BARE);
        return finish();
      }
      show();
    };
  draw();
  show();
  return { shut: () => (canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null) };
}
