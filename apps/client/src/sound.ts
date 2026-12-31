// Every sound is made here from tones and noise. The one thing to download is the tune.

import type { KartState } from "@beagle/protocol";
// "Sunny City" by MintoDog, given away as CC0: https://opengameart.org/content/sunny-city
import tune from "./music/sunny-city.mp3?url";

const TUNE = { from: 0.2, long: 80 }; // seconds; the file runs on a bit past the end so the join can't be heard
const TWINKLES = [698, 784, 880, 1047, 1175, 1397, 1568]; // in the same key as the tune

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private hiss!: AudioBuffer;
  private engine!: { low: OscillatorNode; high: OscillatorNode; tone: BiquadFilterNode; gain: GainNode };
  private tyres!: { tone: BiquadFilterNode; gain: GainNode };
  private wind!: GainNode;
  private rain!: GainNode;
  private gale!: ReturnType<Sound["noise"]>;
  private pad!: GainNode;
  private band!: GainNode;
  private early: AudioContext | null = null; // made before anybody has tapped, and not allowed to play yet
  private muted = false;
  private song: AudioBuffer | null = null;
  private fetched = false;
  private playing: AudioBufferSourceNode | null = null;
  private loud = 0;

  /** Whether anything can be heard. */
  get on(): boolean {
    return this.ctx?.state === "running" && !this.muted;
  }

  /** Some browsers let a page they know play straight away. If this one doesn't, nothing's lost. */
  tryWake(): void {
    if (this.ctx || this.early) return;
    try {
      const ctx = (this.early = new AudioContext());
      const go = () => {
        if (ctx.state === "running" && !this.ctx) this.build(ctx);
      };
      ctx.addEventListener("statechange", go);
      go();
    } catch {
      // No sound on this device.
    }
  }

  /** Browsers only allow sound after a tap, so call this from one. */
  wake(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    let ctx: AudioContext;
    try {
      ctx = this.early ?? new AudioContext();
    } catch {
      return; // no sound on this device; the race carries on
    }
    void ctx.resume();
    this.build(ctx);
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.7;
    this.out.connect(ctx.destination);

    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const low = ctx.createOscillator();
    const high = ctx.createOscillator();
    low.type = "sawtooth";
    high.type = "square";
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 2;
    const blend = ctx.createGain();
    blend.gain.value = 0.3;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    low.connect(tone);
    high.connect(blend).connect(tone);
    tone.connect(gain).connect(this.out);
    low.start();
    high.start();
    this.engine = { low, high, tone, gain };

    this.tyres = this.noise("bandpass", 900, 2.5);
    this.wind = this.noise("lowpass", 520, 0.4).gain;
    this.rain = this.noise("bandpass", 2400, 0.3).gain;
    this.gale = this.noise("bandpass", 380, 1.6);

    this.band = ctx.createGain();
    this.band.gain.value = 0;
    this.band.connect(this.out);

    // One soft wide chord, for space.
    this.pad = ctx.createGain();
    this.pad.gain.value = 0;
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 620;
    soft.connect(this.pad).connect(this.out);
    const sway = ctx.createOscillator();
    const swing = ctx.createGain();
    sway.frequency.value = 0.21;
    swing.gain.value = 260;
    sway.connect(swing).connect(soft.frequency);
    sway.start();
    for (const pitch of [87.3, 130.8, 174.6, 220, 329.6, 392]) {
      for (const off of [-5, 5]) {
        const voice = ctx.createOscillator();
        voice.type = "sawtooth";
        voice.frequency.value = pitch;
        voice.detune.value = off;
        voice.connect(soft);
        voice.start();
      }
    }
  }

  /** Nothing while nobody's looking at the page, and back where it was after. */
  hide(hidden: boolean): void {
    if (hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  /** Gets the tune ready, so it can come in on time. */
  async load(): Promise<void> {
    if (this.fetched) return;
    this.fetched = true;
    try {
      const file = await (await fetch(tune)).arrayBuffer();
      this.song = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(file);
    } catch {
      // It carries on without.
    }
  }

  /** How loud the tune should be, once a frame. It starts from the top, and stops once it has faded out. */
  music(loud: number): void {
    if (!this.ctx || (this.muted && !this.playing)) return;
    if (loud > 0) void this.load();
    if (!this.song || loud === this.loud) return;
    this.loud = loud;
    const now = this.ctx.currentTime;
    if (loud > 0 && !this.playing) {
      const source = (this.playing = this.ctx.createBufferSource());
      source.buffer = this.song;
      source.loop = true;
      source.loopStart = TUNE.from;
      source.loopEnd = TUNE.from + TUNE.long;
      source.connect(this.band);
      this.band.gain.cancelScheduledValues(now);
      this.band.gain.setValueAtTime(loud, now);
      source.start(now, 0);
    } else this.band.gain.setTargetAtTime(loud, now, loud ? 0.4 : 0.25);
    if (loud === 0) {
      this.playing?.stop(now + 1.5);
      this.playing = null;
    }
  }

  /** The chord, 0 to 1, once a frame. */
  space(loud: number): void {
    this.pad?.gain.setTargetAtTime(loud * 0.055, this.ctx!.currentTime, 0.3);
  }

  /** A star, and its echoes. */
  twinkle(): void {
    const pitch = TWINKLES[Math.floor(Math.random() * TWINKLES.length)]!;
    [0.07, 0.035, 0.015].forEach((loud, i) => this.tone(pitch * 2, 0.5, loud, "sine", i * 0.27));
  }

  /** Something small a long way up, on its way down. */
  whistle(from: number, to: number, long: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const voice = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    voice.type = "triangle";
    voice.frequency.setValueAtTime(from, now);
    voice.frequency.exponentialRampToValueAtTime(to, now + long);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.1, now + 0.12);
    gain.gain.setValueAtTime(0.1, now + long * 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + long);
    voice.connect(gain).connect(this.out);
    voice.start(now);
    voice.stop(now + long);
  }

  mute(muted: boolean): void {
    this.muted = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.02);
  }

  /** Silence while the tab is hidden or the title is up. */
  rest(): void {
    if (!this.ctx) return;
    for (const gain of [this.engine.gain, this.tyres.gain, this.wind, this.rain, this.gale.gain]) {
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  /** Engine, tyres and wind, once a frame. `near` is 1 on board, and `bend` is the pitch, for one going by. */
  drive(kart: KartState, time: number, near = 1, bend = 1): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const boost = kart.turbo > 0 ? 1.6 : kart.boostLeft > 0 ? 1 : 0;
    const pace = kart.rev > 0 ? Math.min(0.9, 0.3 + kart.rev * 0.4) : kart.speed / 27; // 1 is flat out
    // Three soft gears, so it climbs instead of droning.
    const gear = Math.min(2, Math.floor(pace * 2.6));
    const revs = (46 + (pace * 2.6 - gear) * 26 + gear * 15 + boost * 16 + Math.sin(time * 40) * 1.5) * bend;
    this.engine.low.frequency.setTargetAtTime(revs, now, 0.05);
    this.engine.high.frequency.setTargetAtTime(revs * 2.01, now, 0.05);
    this.engine.tone.frequency.setTargetAtTime((260 + pace * 480 + boost * 500) * bend, now, 0.06);
    this.engine.gain.gain.setTargetAtTime((0.13 + pace * 0.07) * near, now, 0.08);
    const sliding = kart.air > 0 ? 0 : kart.driftDir !== 0 || kart.dizzy > 0.2 ? 1 : kart.rev > 0 ? 0.5 : 0;
    this.tyres.tone.frequency.setTargetAtTime(760 + kart.driftCharge * 520 + Math.sin(time * 23) * 60, now, 0.03);
    this.tyres.gain.gain.setTargetAtTime(sliding * 0.2 * near, now, 0.05);
    this.wind.gain.setTargetAtTime((pace * pace * 0.09 + boost * 0.1) * near, now, 0.12);
  }

  /** Rain on the bonnet and wind round the houses, once a frame. */
  weather(rain: number, gale: number, time: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const gust = 0.5 + 0.3 * Math.sin(time * 0.9) + 0.2 * Math.sin(time * 2.3);
    this.rain.gain.setTargetAtTime(rain * 0.13, now, 0.2);
    this.gale.tone.frequency.setTargetAtTime(260 + gust * 320, now, 0.2);
    this.gale.gain.gain.setTargetAtTime(gale * gale * (0.08 + gust * 0.14), now, 0.2);
  }

  /** The further away it is, the later and softer. */
  thunder(away: number): void {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + away;
    const { tone, gain } = this.noise("lowpass", 240, 0.7, away + 3.6);
    tone.frequency.setValueAtTime(240, at);
    tone.frequency.exponentialRampToValueAtTime(60, at + 3);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(1 / (1 + away), at + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.4 / (1 + away), at + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 3.5);
  }

  light(go: boolean): void {
    this.tone(go ? 880 : 440, go ? 0.55 : 0.2, 0.22, "square");
  }

  /** Menu buttons: a small tick to move, a rising pair to choose. */
  blip(chosen: boolean): void {
    this.tone(chosen ? 988 : 740, 0.07, 0.1, "square");
    if (chosen) this.tone(1319, 0.14, 0.1, "square", 0.07);
  }

  /** Tapping something famous. Each one's higher than the last. */
  pop(times: number): void {
    this.tone(520 + times * 180, 0.09, 0.16, "triangle");
  }

  /** A new card. */
  ding(): void {
    [1047, 1319, 1568, 2093].forEach((pitch, i) => this.tone(pitch, 0.3, 0.12, "triangle", 0.06 + i * 0.08));
  }

  whoosh(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const { tone, gain } = this.noise("bandpass", 300, 0.9, 0.8);
    tone.frequency.setValueAtTime(300, now);
    tone.frequency.exponentialRampToValueAtTime(2600, now + 0.35);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
  }

  /** The big one: a whoosh that keeps climbing. */
  turbo(): void {
    this.whoosh();
    [392, 523, 659, 784, 1047, 1319].forEach((pitch, i) => this.tone(pitch, 0.22, 0.13, "square", i * 0.055));
  }

  thud(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const { gain } = this.noise("lowpass", 340, 0.8, 0.3);
    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
  }

  /** Two happy yips from Otto. */
  yip(): void {
    if (!this.ctx) return;
    for (const [delay, pitch] of [[0, 1], [0.17, 1.15]] as const) {
      const at = this.ctx.currentTime + delay;
      const voice = this.ctx.createOscillator();
      const mouth = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      voice.type = "sawtooth";
      voice.frequency.setValueAtTime(430 * pitch, at);
      voice.frequency.exponentialRampToValueAtTime(900 * pitch, at + 0.05);
      voice.frequency.exponentialRampToValueAtTime(380 * pitch, at + 0.13);
      mouth.type = "bandpass";
      mouth.Q.value = 1.6;
      mouth.frequency.setValueAtTime(900, at);
      mouth.frequency.linearRampToValueAtTime(1700, at + 0.05);
      mouth.frequency.linearRampToValueAtTime(700, at + 0.13);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.42, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      voice.connect(mouth).connect(gain).connect(this.out);
      voice.start(at);
      voice.stop(at + 0.16);
    }
  }

  /** Four different ones, `away` metres off. */
  howl(which: number, away: number): void {
    if (!this.ctx || away > 120) return;
    const at = this.ctx.currentTime;
    const [from, up, down, long] = [
      [340, 620, 480, 0.55], // nice one
      [520, 900, 760, 0.3], // watch out
      [300, 460, 640, 0.7], // rematch
      [380, 840, 420, 1], // woohoo
    ][which % 4]! as [number, number, number, number];
    const voice = this.ctx.createOscillator();
    const wobble = this.ctx.createOscillator();
    const depth = this.ctx.createGain();
    const mouth = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(from, at);
    voice.frequency.exponentialRampToValueAtTime(up, at + long * 0.35);
    voice.frequency.exponentialRampToValueAtTime(down, at + long);
    wobble.frequency.value = 6.5;
    depth.gain.value = 14;
    wobble.connect(depth).connect(voice.frequency);
    mouth.type = "bandpass";
    mouth.Q.value = 1.4;
    mouth.frequency.setValueAtTime(500, at);
    mouth.frequency.linearRampToValueAtTime(1300, at + long * 0.4);
    mouth.frequency.linearRampToValueAtTime(700, at + long);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.5 / (1 + away / 20), at + 0.05);
    gain.gain.setValueAtTime(0.5 / (1 + away / 20), at + long * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    voice.connect(mouth).connect(gain).connect(this.out);
    for (const each of [voice, wobble]) {
      each.start(at);
      each.stop(at + long + 0.05);
    }
  }

  /** A bag tearing open. */
  rustle(): void {
    [659, 880, 1175].forEach((pitch, i) => this.tone(pitch, 0.1, 0.11, "square", i * 0.055));
  }

  /** Whatever was in it going off. */
  toss(): void {
    this.tone(520, 0.12, 0.14, "triangle");
    this.tone(780, 0.16, 0.12, "triangle", 0.06);
  }

  /** Round and round. */
  dizzy(): void {
    this.thud();
    [740, 622, 523, 440, 370].forEach((pitch, i) => this.tone(pitch, 0.16, 0.12, "triangle", i * 0.09));
  }

  /** A big rubber ball, or a van off a fence. */
  boing(speed: number): void {
    const loud = Math.min(0.2, 0.05 + speed * 0.01);
    this.tone(190, 0.14, loud, "sine");
    this.tone(310, 0.1, loud * 0.6, "sine", 0.03);
  }

  splash(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const { gain } = this.noise("bandpass", 1500, 0.7, 0.4);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
  }

  /** Over the line with laps to go. The last one rings twice. */
  bell(last: boolean): void {
    for (const delay of last ? [0, 0.22] : [0]) {
      this.tone(1319, 0.5, 0.14, "triangle", delay);
      this.tone(2637, 0.3, 0.05, "sine", delay);
    }
  }

  fanfare(): void {
    [523, 659, 784, 1047].forEach((pitch, i) => this.tone(pitch, 0.32, 0.16, "triangle", i * 0.1));
  }

  private tone(pitch: number, length: number, volume: number, type: OscillatorType, delay = 0): void {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = pitch;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(this.out);
    osc.start(at);
    osc.stop(at + length);
  }

  /** Filtered noise. Runs forever unless given a length. */
  private noise(type: BiquadFilterType, pitch: number, q: number, length?: number) {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.hiss;
    source.loop = true;
    const tone = ctx.createBiquadFilter();
    tone.type = type;
    tone.frequency.value = pitch;
    tone.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(tone).connect(gain).connect(this.out);
    source.start();
    if (length) source.stop(ctx.currentTime + length);
    return { tone, gain };
  }
}
