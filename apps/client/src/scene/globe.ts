// The Earth and what's round it, all made of a few hundred flat bits. The way in starts out here, and
// so does picking somewhere to race.

import * as THREE from "three";
import { seeded } from "./kit";
import { Lump } from "./lowpoly";

export const R = 10; // the Earth, next to a ute about four long
export const HOME = { lat: -32.72, lon: 152.15 };
export const SPACE = new THREE.Color("#02030b");

/** Which bits are land, two degrees at a time from the top left. From Natural Earth, which is anyone's to use. */
const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf8Af/AAAAAAAAAAAAAAAAAAAAAAAA//////+AAAAAAAADgAAAAAAAAAAAABf+f///4AA/AAAAAB8AAAAAAAAAABwAz4f///wAAYAAAEAAOAAAAAAAAAAAPi/wAf//wAAAAADgAf/4AHAAAAAAAH4n38AP//gAAAAAMBD///8DAAAADwACfw3/gP//gAAA4AMH///////gAAf////59jwH/+AAAP/gA//////////8P//////h+H/gAAAf/z///////////M///////n8D8A+AA+/f///////////AP/////4g4D4AAAH9/////////////Af/////gHgA4AAAP5///////////PwAHgP///gH0AAAAAH4/////////+CMAADAB///4H+AAAAGCx/////////8A8AAAAA////n/gAAAODj/////////wA4AAAAAf///v/wAAAbP///////////AwAAAAAP/////wAAAH////////////AAAAAAAH////8YAAAB///////////9AAAAAAAD////8EAAAB///////////9AAAAAAAD////+AAAAB//5fP//////5AAAAAAAD////gAAAAfxvwPP//////jAAAAAAAD////AAAAAfif//n/////+CAAAAAAAD///+AAAAAfADf/n////+MCAAAAAAAB///8AAAAAOeRP/3/////mOAAAAAAAA///8AAAAAH+AA///////E8AAAAAAAAf//wAAAAAP/gB///////hgAAAAAAAAP//gAAAAAf/7////////gAAAAAAAAAH/gwAAAAAf////f/////gAAAAAAAAAF+AQAAAAB///+/v/////AAAAAAAAAAC+AAAAAAD/////0/////gAAAAAAAAAAeAwAAAAD////f/D///8gAAAAAAAAAAfEEAAAAH////v/B/z/QAAAAAAAAAAAPMBwAAAD////v+A/h+gAAAAAAAAAAAD8AAAAAD////38AeB/AgAAAAAAAAAAAPAAAAAH////3wAcAfggAAAAAAAAAAADAAAAAH////+AAcAfggAAAAAAAAAAABDwAAAD////9wAMATAYAAAAAAAAAAAA//AAAB/////gAOAQAYAAAAAAAAAAAAH/gAAA/////gACAIAIAAAAAAAAAAAAH/8AAAfH///AAAAsGAAAAAAAAAAAAAH/+AAAAB//+AAAAcOAAAAAAAAAAAAAP/+AAAAB//8AAAAc+gAAAAAAAAAAAAP//gAAAD//4AAAAMeggAAAAAAAAAAAP//8AAAB//wAAAAGdg+AAAAAAAAAAAf///AAAA//wAAAACAAPkAAAAAAAAAAP///gAAA//wAAAABwAHwAAAAAAAAAAP///gAAA//wAAAAAAIDYAAAAAAAAAAH///AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAA//wgAAAAABxAAAAAAAAAAAD//+AAAA//xgAAAAAPxgAAAAAAAAAAA//+AAAA//zgAAAAAf/gAAAAAAAAAAAf/8AAAA//DgAAAAAf/wAAAAAAAAAAAf/8AAAAf/DAAAAAD//4CAAAAAAAAAAf/4AAAAf/DAAAAAH//8AAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAA//AAAAAf+AAAAAAH//+AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AAAAAAAAAAA/+AAAAAH4AAAAAAD//+AAAAAAAAAAA/8AAAAAHwAAAAAADwf8AAAAAAAAAAA/4AAAAAAAAAAAAACAH8AAAAAAAAAAB/wAAAAAAAAAAAAAAAD4AEAAAAAAAAB/AAAAAAAAAAAAAAAAAAAGAAAAAAAAB+AAAAAAAAAAAAAAAAAQAMAAAAAAAAB8AAAAAAAAAAAAAAAAAQAYAAAAAAAAB4AAAAAAAAAAAAAAAAAAAwAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAA+AA/////gAAAAAAAAAAAMAAAAAAADv/+H//////AAAAAAAAAAB+AAAAJf////8////////gAAAAAAPGB/AAAD///////////////gAAAf/////8AAAH//////////////+AABn/////+AAAH///////////////8AAE//////4ABw////////////////+AAAX//////nHg////////////////4AAAf//////////////////////////A/4H///////////////////////////////////////////////////////////////////////////////////////";
const bits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));

function land(lat: number, lon: number): boolean {
  const row = Math.min(89, Math.floor((90 - lat) / 2));
  const at = row * 180 + (Math.floor((lon + 180) / 2) % 180);
  return ((bits[at >> 3]! >> (7 - (at & 7))) & 1) === 1;
}

export const onGlobe = (lat: number, lon: number) => {
  const [up, round] = [THREE.MathUtils.degToRad(lat), THREE.MathUtils.degToRad(lon)];
  return new THREE.Vector3(Math.cos(up) * Math.cos(round), Math.sin(up), -Math.cos(up) * Math.sin(round));
};
const latLon = ({ x, y, z }: THREE.Vector3): [number, number] => [THREE.MathUtils.radToDeg(Math.asin(y)), THREE.MathUtils.radToDeg(Math.atan2(-z, x))];

function paintOf(lat: number, lon: number): string {
  const within = (n: number, s: number, w: number, e: number) => lat < n && lat > s && lon > w && lon < e;
  if (lat > 72 || lat < -60 || within(90, 60, -56, -20)) return "#f2f8ff";
  if (within(-18.5, -31, 117, 143)) return "#e08a45"; // the red middle
  if (within(33, 14, -17, 60) || within(-17, -29, 12, 22)) return "#f0cf7c";
  if (within(47, 34, 55, 110) || within(40, 25, -118, -103) || within(-20, -50, -73, -67)) return "#d9bd72";
  if (lat > 52) return "#4f9a63";
  return Math.abs(lat) < 14 ? "#2fa548" : "#6cc24a";
}

function globe(): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(R, 15);
  const at = geo.getAttribute("position");
  const paint = new Float32Array(at.count * 3);
  const luck = seeded(8);
  const colour = new THREE.Color();
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 3) {
    const middle = new THREE.Vector3();
    let dry = 0;
    for (let k = i; k < i + 3; k++) {
      p.fromBufferAttribute(at, k).normalize();
      middle.add(p);
      if (!land(...latLon(p))) continue;
      dry++;
      // Hills, the same whichever side they're reached from.
      const lump = Math.abs(Math.sin(p.x * 91.7 + p.y * 47.3 + p.z * 73.1));
      p.multiplyScalar(R * (1.012 + lump * lump * 0.022));
      at.setXYZ(k, p.x, p.y, p.z);
    }
    const where = latLon(middle.normalize());
    colour.set(land(...where) ? paintOf(...where) : dry ? "#4fc6e8" : "#1f74d6");
    colour.multiplyScalar(0.92 + luck() * 0.16);
    for (let k = 0; k < 3; k++) colour.toArray(paint, (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(paint, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/** The blue edge of the air. */
function air(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.IcosahedronGeometry(R * 1.13, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: "varying vec3 vOut, vEye;\nvoid main() { vec4 at = modelViewMatrix * vec4(position, 1.0); vOut = normalMatrix * normalize(position); vEye = normalize(at.xyz); gl_Position = projectionMatrix * at; }",
      fragmentShader: "varying vec3 vOut, vEye;\nvoid main() { float in_ = max(0.0, dot(normalize(vOut), normalize(vEye))); gl_FragColor = vec4(vec3(0.16, 0.5, 1.0) * pow(in_, 2.2) * 1.9, 1.0); }",
    }),
  );
}

/** Square ones, a few of them crosses, and some that blink. */
function stars(): THREE.Points {
  const luck = seeded(21);
  const COUNT = 1700;
  const [at, look, paint] = [new Float32Array(COUNT * 3), new Float32Array(COUNT * 2), new Float32Array(COUNT * 3)];
  const paints = ["#ffffff", "#ffffff", "#bcd6ff", "#ffe9a8", "#ffc1dc", "#9ff0ff"].map((c) => new THREE.Color(c));
  const p = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    p.set(luck() - 0.5, luck() - 0.5, luck() - 0.5);
    if (p.length() > 0.5) p.multiplyScalar(0.5);
    p.setLength(180).toArray(at, i * 3);
    const big = luck();
    look.set([big > 0.975 ? 5 : big > 0.8 ? 2 : 1, luck() * 40], i * 2);
    paints[Math.floor(luck() * paints.length)]!.toArray(paint, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
  geo.setAttribute("look", new THREE.BufferAttribute(look, 2));
  geo.setAttribute("color", new THREE.BufferAttribute(paint, 3));
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { pixel: { value: 2 }, time: { value: 0 } },
      vertexShader: `
        attribute vec2 look;
        attribute vec3 color;
        uniform float pixel, time;
        varying vec3 vPaint;
        varying float vSize;
        void main() {
          vSize = look.x;
          float blink = step(0.82, fract(time * 0.45 + look.y)) * step(20.0, look.y);
          vPaint = color * (1.0 - 0.75 * blink) * (look.x > 1.5 ? 1.0 : 0.72);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = look.x * pixel;
        }`,
      fragmentShader: `
        varying vec3 vPaint;
        varying float vSize;
        void main() {
          vec2 cell = abs(floor(gl_PointCoord * vSize) - floor(vSize * 0.5));
          if (vSize > 4.0 && min(cell.x, cell.y) > 0.5) discard; // a cross
          gl_FragColor = vec4(vPaint * (vSize > 4.0 && cell.x + cell.y > 1.5 ? 0.45 : 1.0), 1.0);
        }`,
    }),
  );
  points.frustumCulled = false;
  return points;
}

/** Fat little clouds, `count` of them, a few lumps each. `put` says where each one's middle is, and which way is up. */
export function clouds(count: number, size: number, seed: number, put: (luck: () => number, i: number) => THREE.Matrix4): THREE.InstancedMesh {
  const luck = seeded(seed);
  const LUMPS = 4;
  const mesh = new THREE.InstancedMesh(new Lump(1, 1), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#5b6f96", flatShading: true }), count * LUMPS);
  const lump = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const middle = put(luck, i);
    for (let k = 0; k < LUMPS; k++) {
      const r = size * (0.55 + luck() * 0.6) * (k ? 0.8 : 1.15);
      lump.makeScale(r * 1.25, r * 0.62, r).setPosition((k - 1.5) * size * 0.85, luck() * size * 0.2, (luck() - 0.5) * size);
      mesh.setMatrixAt(i * LUMPS + k, lump.premultiply(middle));
    }
  }
  mesh.frustumCulled = false;
  return mesh;
}

export interface Heavens {
  orbit: THREE.Group;
  earth: THREE.Group; // turns, and its clouds with it
  lights: THREE.Light[];
  /** Twinkles the stars and moves the clouds along. `rows` is how many the picture has. */
  tick(time: number, rows: number): void;
}

/** The Earth with its clouds, the moon, the stars and the sun. */
export function heavens(): Heavens {
  const [orbit, earth] = [new THREE.Group(), new THREE.Group()];
  const up = new THREE.Vector3(0, 1, 0);
  const home = onGlobe(HOME.lat, HOME.lon);
  const drift = clouds(26, 0.62, 4, (luck) => {
    let way = onGlobe(Math.asin(luck() * 1.8 - 0.9) * 57.3, luck() * 360 - 180);
    if (way.distanceTo(home) < 0.6) way = onGlobe(-55, luck() * 60 - 40); // not where he's off to
    return new THREE.Matrix4().compose(way.clone().multiplyScalar(R * 1.075), new THREE.Quaternion().setFromUnitVectors(up, way), new THREE.Vector3(1, 1, 1));
  });
  const moon = new THREE.Mesh(new Lump(2.1, 1), new THREE.MeshLambertMaterial({ color: "#d9dbe6", flatShading: true }));
  moon.position.set(-21, 13, -30);
  const far = stars();
  earth.add(globe(), drift);
  orbit.add(earth, air(), moon, far);
  const sun = new THREE.DirectionalLight("#fff3da", 3.3);
  sun.position.set(-7, 8, 9);
  return {
    orbit,
    earth,
    lights: [sun, new THREE.HemisphereLight("#9db8ff", "#2a3a78", 1.15)],
    tick(time, rows) {
      const { uniforms } = far.material as THREE.ShaderMaterial;
      uniforms.pixel!.value = Math.max(1, Math.round(rows / 260));
      uniforms.time!.value = time;
      drift.rotation.y = time * 0.05;
    },
  };
}
