/**
 * The only source of chance in the race. The state is one number, so it can be saved,
 * rewound and sent like anything else. Returns a roll in [0, 1) and the next state.
 * (mulberry32)
 */
export function roll(state: number): [value: number, next: number] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}
