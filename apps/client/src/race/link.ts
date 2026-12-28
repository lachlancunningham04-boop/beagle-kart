import { Client, type Room } from "@colyseus/sdk";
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

const SEAT = "beagle-kart:seat"; // lets a refreshed page have its kart back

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

  private constructor(
    private readonly room: Room,
    private readonly ears: Ears,
  ) {
    Object.assign(room.reconnection, { minUptime: 0, maxDelay: 1000, maxRetries: 60 });
    room.onMessage("room", (info: RoomInfo) => ears.room(info));
    room.onMessage("state", (state: RaceState) => this.later(() => ears.state(state)));
    room.onMessage("yard", (yard: Yard) => ears.yard(yard));
    room.onMessage("howl", (howl: FromServer["howl"]) => ears.howl(howl));
    room.onDrop(() => ears.dropped());
    room.onReconnect(() => {
      this.keepSeat();
      ears.back();
    });
    room.onLeave(() => {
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
  name,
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
