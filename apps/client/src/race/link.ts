import { Client, CloseCode, type Room } from "@colyseus/sdk";
import {
  PROTOCOL_VERSION,
  ROOM,
  type FromPhone,
  type FromServer,
  type JoinRequest,
  type Mode,
  type RaceState,
  type RoomInfo,
  type Rules,
  type Yard,
} from "@beagle/protocol";

import { account, called, getup } from "../me";

const SEAT = "beagle-kart:seat"; // lets a refreshed page have its kart back

const CHECK = 500; // how often we check the line, in milliseconds
// How many checks in a row can go by without a word. The room talks 20 times a second.
const QUIET = 6;
const CONNECTING = 8;
const WAITING = 32; // the server can hold on to our old line for a while before it gives us the seat

/** The server that sent us this page. The one-file build has none, so it can only race alone. */
const server =
  import.meta.env.MODE === "single"
    ? null
    : import.meta.env.DEV
      ? `http://${location.hostname}:2567`
      : new URL(".", location.href).href.replace(/\/$/, "");

export const canRaceMates = server !== null;

export interface Ears {
  room(info: RoomInfo): void;
  state(state: RaceState): void;
  yard(yard: Yard): void;
  howl(howl: FromServer["howl"]): void;
  dropped(): void;
  back(): void;
  gone(): void;
}

/** Our seat in a room. Rejoins by itself when the signal drops. */
export class Link {
  /** Extra delay for testing, in milliseconds there and back. */
  delay = 0;
  private quiet = 0;
  private line: WebSocket | null = null;

  private constructor(
    private readonly room: Room,
    private readonly ears: Ears,
  ) {
    Object.assign(room.reconnection, { minUptime: 0, maxDelay: 1000, maxRetries: 60 });
    room.onMessage("room", (info: RoomInfo) => ears.room(info));
    room.onMessage("state", (state: RaceState) => this.later(() => ears.state(state)));
    room.onMessage("yard", (yard: Yard) => ears.yard(yard));
    room.onMessage("howl", (howl: FromServer["howl"]) => ears.howl(howl));
    const heard = () => (this.quiet = 0);
    for (const kind of ["room", "state", "yard", "howl"]) room.onMessage(kind, heard);
    const checking = setInterval(() => this.check(), CHECK);
    room.onDrop(() => ears.dropped());
    room.onReconnect(() => {
      this.keepSeat();
      ears.back();
    });
    room.onLeave(() => {
      clearInterval(checking);
      forgetSeat();
      ears.gone();
    });
    this.keepSeat();
  }

  /** `town` is the key of a built one, or null for Nelson Bay. */
  static async make(name: string, fingerprint: string, town: string | null, mode: Mode, rules: Rules, ears: Ears): Promise<Link> {
    return new Link(await client().create(ROOM, { ...request(name, fingerprint, false), mode, rules, ...(town && { town }) }), ears);
  }

  static async join(code: string, name: string, fingerprint: string, ready: boolean, ears: Ears): Promise<Link> {
    return new Link(await client().joinById(code, request(name, fingerprint, ready)), ears);
  }

  /** Back into the race this page was in before it was refreshed, if there was one. */
  static async resume(code: string, ears: Ears): Promise<Link | null> {
    const seat = readSeat();
    if (!canRaceMates || !seat?.startsWith(`${code}:`)) return null;
    try {
      return new Link(await client().reconnect(seat), ears);
    } catch {
      forgetSeat();
      return null;
    }
  }

  get myId(): string {
    return this.room.sessionId;
  }

  send<K extends keyof FromPhone>(kind: K, message: FromPhone[K]): void {
    if (this.room.reconnection.isReconnecting) return; // stale by the time it got there
    this.later(() => this.room.send(kind, message));
  }

  leave(): void {
    void this.room.leave();
  }

  /**
   * A phone that swaps from wifi to 4G can be left on a line that's dead but never closes, and we'd
   * sit there for good. So if it goes quiet we hang up and let the room get us back in. It counts
   * checks and not time, so a phone that was asleep or busy isn't taken for a dead line.
   */
  private check(): void {
    const { connection, reconnection } = this.room;
    const line = (connection.transport as unknown as { ws: WebSocket }).ws;
    if (line !== this.line) this.quiet = 0;
    this.line = line;
    if (line.readyState > WebSocket.OPEN) return; // it knows
    const most = !reconnection.isReconnecting ? QUIET : line.readyState === WebSocket.OPEN ? WAITING : CONNECTING;
    if (++this.quiet > most) connection.close(CloseCode.MAY_TRY_RECONNECT);
  }

  private later(act: () => void): void {
    if (this.delay) setTimeout(act, this.delay / 2);
    else act();
  }

  private keepSeat(): void {
    try {
      sessionStorage.setItem(SEAT, this.room.reconnectionToken);
    } catch {
      // Private window: a refresh just means joining again.
    }
  }
}

const client = () => new Client(server!);

const request = (name: string, fingerprint: string, ready: boolean): JoinRequest => ({
  version: PROTOCOL_VERSION,
  fingerprint,
  name: name.trim() || called,
  account,
  getup: getup(),
  ready,
});

function readSeat(): string | null {
  try {
    return sessionStorage.getItem(SEAT);
  } catch {
    return null;
  }
}

function forgetSeat(): void {
  try {
    sessionStorage.removeItem(SEAT);
  } catch {
    // Nothing was kept.
  }
}
