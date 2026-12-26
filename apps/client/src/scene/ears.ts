// Floppy ears. Cosmetic only: lives on this phone and never touches the race.

export interface EarForces {
  speed: number; // m/s
  sideways: number; // m/s2, positive pushing to the driver's left
  forward: number; // m/s2
  bump: number; // m/s, upward kick
}

class Spring {
  value = 0;
  private rate = 0;

  constructor(
    private readonly stiffness: number,
    private readonly damping: number,
    private readonly low: number,
    private readonly high: number,
  ) {}

  step(target: number, dt: number, kick = 0): number {
    this.rate += ((target - this.value) * this.stiffness - this.rate * this.damping) * dt + kick;
    this.value += this.rate * dt;
    if (this.value < this.low || this.value > this.high) {
      this.value = Math.min(this.high, Math.max(this.low, this.value));
      this.rate *= -0.35; // slaps against the head and bounces off
    }
    return this.value;
  }
}

/** One ear in two joints. `side` is 1 for the dog's left ear, -1 for its right. */
export class Ear {
  private readonly lift = new Spring(75, 5, -0.12, 2.1);
  private readonly sweep = new Spring(60, 5, -0.7, 1.5);
  private readonly tipLift = new Spring(48, 3.6, -0.7, 1.1);
  private readonly tipSweep = new Spring(44, 3.6, -0.8, 1.1);

  constructor(readonly side: 1 | -1) {}

  step(forces: EarForces, time: number, dt: number) {
    const wind = Math.min(1.3, forces.speed / 20);
    const flutter = Math.sin(time * (17 + this.side) + this.side) * 0.16 * wind * wind;
    const lift = 0.16 + wind * 0.5 + forces.sideways * 0.036 * this.side + flutter;
    const sweep = wind * 0.62 + forces.forward * 0.02;
    const before = this.lift.value;
    this.lift.step(lift, dt, forces.bump * 1.6);
    this.sweep.step(sweep, dt);
    // The tip trails whatever the root just did.
    this.tipLift.step((before - this.lift.value) * 9 + flutter * 1.6 + wind * 0.18, dt, forces.bump * 1.1);
    this.tipSweep.step(this.sweep.value * 0.45 + flutter, dt);
    return {
      lift: this.lift.value,
      sweep: this.sweep.value,
      tipLift: this.tipLift.value,
      tipSweep: this.tipSweep.value,
    };
  }
}
