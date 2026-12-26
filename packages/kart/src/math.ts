// Browsers may disagree in the last digit of Math.sin, Math.cos, Math.atan2 and
// Math.hypot, which is enough for a phone, the server and a replayed ghost to drift
// apart. These use only + - * / and Math.sqrt, which give the same answer everywhere.

export function wrapAngle(a: number): number {
  return a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
}

export function sin(a: number): number {
  let x = wrapAngle(a);
  if (x > Math.PI / 2) x = Math.PI - x;
  else if (x < -Math.PI / 2) x = -Math.PI - x;
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let n = 2; n <= 14; n += 2) {
    term *= -x2 / (n * (n + 1));
    sum += term;
  }
  return sum;
}

export function cos(a: number): number {
  return sin(a + Math.PI / 2);
}

export function atan2(y: number, x: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  // Halve the angle twice so the series only has to cover a small slope.
  let z = Math.min(ax, ay) / Math.max(ax, ay);
  z /= 1 + Math.sqrt(1 + z * z);
  z /= 1 + Math.sqrt(1 + z * z);
  const z2 = z * z;
  let power = z;
  let sum = z;
  for (let n = 3; n <= 17; n += 2) {
    power *= -z2;
    sum += power / n;
  }
  let angle = sum * 4;
  if (ay > ax) angle = Math.PI / 2 - angle;
  if (x < 0) angle = Math.PI - angle;
  return y < 0 ? -angle : angle;
}

export function length(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}
