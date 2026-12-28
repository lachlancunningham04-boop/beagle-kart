import type { InputPacket } from "@beagle/protocol";

export type Controls = Omit<InputPacket, "tick">;

const KEYS: Record<string, "left" | "right" | "brake" | "drift" | "item"> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowDown: "brake",
  KeyS: "brake",
  Space: "drift",
  ShiftLeft: "drift",
  ShiftRight: "drift",
  KeyE: "item",
};

const THUMB_REACH = 58; // pixels of thumb travel for full steering

/** Turns keys and thumbs into one input packet's worth of controls. */
export class Input {
  private readonly held = new Set<string>();
  private keySteer = 0;
  private thumb: { id: number; startX: number; steer: number } | null = null;
  private readonly buttons = { drift: new Set<number>(), brake: new Set<number>(), item: new Set<number>() };

  constructor(private readonly pad: HTMLElement) {
    addEventListener("keydown", (e) => {
      const action = KEYS[e.code];
      if (!action || e.target instanceof HTMLInputElement) return;
      if (!(e.target instanceof HTMLButtonElement)) e.preventDefault();
      this.held.add(e.code);
    });
    addEventListener("keyup", (e) => this.held.delete(e.code));
    addEventListener("blur", () => this.release());
    document.addEventListener("visibilitychange", () => this.release());
    addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") document.body.classList.add("touch");
    });
    this.bindThumb(pad.querySelector<HTMLElement>("[data-steer]")!);
    this.bindButton(pad.querySelector<HTMLElement>("[data-drift]")!, this.buttons.drift);
    this.bindButton(pad.querySelector<HTMLElement>("[data-brake]")!, this.buttons.brake);
    this.bindButton(pad.querySelector<HTMLElement>("[data-item]")!, this.buttons.item);
    pad.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  release(): void {
    this.held.clear();
    this.thumb = null;
    this.buttons.drift.clear();
    this.buttons.brake.clear();
    this.buttons.item.clear();
    this.pad.querySelectorAll(".down").forEach((el) => el.classList.remove("down"));
  }

  /** Call once a tick. */
  read(dt: number): Controls {
    const on = (action: string) => [...this.held].some((code) => KEYS[code] === action);
    const target = Number(on("right")) - Number(on("left"));
    // Keys are all or nothing, so ease them: quick to turn in, quicker to straighten.
    const rate = target === 0 || Math.sign(target) !== Math.sign(this.keySteer || target) ? 11 : 6.5;
    const gap = target - this.keySteer;
    this.keySteer += Math.sign(gap) * Math.min(Math.abs(gap), rate * dt);
    return {
      steer: this.thumb ? this.thumb.steer : this.keySteer,
      brake: on("brake") || this.buttons.brake.size > 0,
      drift: on("drift") || this.buttons.drift.size > 0,
      item: on("item") || this.buttons.item.size > 0,
    };
  }

  /** Steering starts wherever the thumb lands, so there is nothing to look down for. */
  private bindThumb(zone: HTMLElement): void {
    const knob = zone.querySelector<HTMLElement>(".knob")!;
    zone.addEventListener("pointerdown", (e) => {
      if (this.thumb) return;
      zone.setPointerCapture(e.pointerId);
      this.thumb = { id: e.pointerId, startX: e.clientX, steer: 0 };
      const box = zone.getBoundingClientRect();
      knob.style.left = `${e.clientX - box.left}px`;
      knob.style.top = `${e.clientY - box.top}px`;
      knob.style.setProperty("--steer", "0");
      zone.classList.add("down");
    });
    zone.addEventListener("pointermove", (e) => {
      if (this.thumb?.id !== e.pointerId) return;
      const raw = (e.clientX - this.thumb.startX) / THUMB_REACH;
      if (Math.abs(raw) > 1) this.thumb.startX = e.clientX - Math.sign(raw) * THUMB_REACH;
      const steer = Math.min(1, Math.max(-1, raw));
      this.thumb.steer = Math.sign(steer) * Math.abs(steer) ** 1.25; // finer near the middle
      knob.style.setProperty("--steer", String(steer));
    });
    const lift = (e: PointerEvent) => {
      if (this.thumb?.id !== e.pointerId) return;
      this.thumb = null;
      zone.classList.remove("down");
    };
    zone.addEventListener("pointerup", lift);
    zone.addEventListener("pointercancel", lift);
  }

  private bindButton(button: HTMLElement, fingers: Set<number>): void {
    button.addEventListener("pointerdown", (e) => {
      button.setPointerCapture(e.pointerId);
      fingers.add(e.pointerId);
      button.classList.add("down");
    });
    const lift = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (!fingers.size) button.classList.remove("down");
    };
    button.addEventListener("pointerup", lift);
    button.addEventListener("pointercancel", lift);
  }
}
