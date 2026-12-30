// The way in: the Earth turning in the dark, then Otto over the top of it in his ute, shrinking away
// down to Nelson Bay. It's all built here, so there's nothing to download.

import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { KartModel } from "./kart";
import { seeded } from "./kit";
import { LIVERIES } from "./livery";
import { Lump } from "./lowpoly";
import { Puffs } from "./puffs";
import { stand } from "./relief";

const R = 10; // the Earth, next to a ute about four long
const [BIG, SMALL] = [1, 0.05]; // the ute, on the way up and by the time he's down
const [OVER, LEAP, DOWN] = [3, 6.8, 11.6]; // seconds in: up over the top, off it, and gone
const FALL = 1.5; // seconds in the clouds, or longer if the town isn't ready
const HOME = { lat: -32.72, lon: 152.15 };
const HERE = 1.36; // where Nelson Bay ends up, as an angle down from the top
const [BEHIND, EDGE] = [-1.3, 0.3]; // and where he starts, round the back, and jumps
const SPACE = new THREE.Color("#02030b");
const SKY = new THREE.Color("#55b4f2");

/** Which bits are land, two degrees at a time from the top left. From Natural Earth, which is anyone's to use. */
const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf8Af/AAAAAAAAAAAAAAAAAAAAAAAA//////+AAAAAAAADgAAAAAAAAAAAABf+f///4AA/AAAAAB8AAAAAAAAAABwAz4f///wAAYAAAEAAOAAAAAAAAAAAPi/wAf//wAAAAADgAf/4AHAAAAAAAH4n38AP//gAAAAAMBD///8DAAAADwACfw3/gP//gAAA4AMH///////gAAf////59jwH/+AAAP/gA//////////8P//////h+H/gAAAf/z///////////M///////n8D8A+AA+/f///////////AP/////4g4D4AAAH9/////////////Af/////gHgA4AAAP5///////////PwAHgP///gH0AAAAAH4/////////+CMAADAB///4H+AAAAGCx/////////8A8AAAAA////n/gAAAODj/////////wA4AAAAAf///v/wAAAbP///////////AwAAAAAP/////wAAAH////////////AAAAAAAH////8YAAAB///////////9AAAAAAAD////8EAAAB///////////9AAAAAAAD////+AAAAB//5fP//////5AAAAAAAD////gAAAAfxvwPP//////jAAAAAAAD////AAAAAfif//n/////+CAAAAAAAD///+AAAAAfADf/n////+MCAAAAAAAB///8AAAAAOeRP/3/////mOAAAAAAAA///8AAAAAH+AA///////E8AAAAAAAAf//wAAAAAP/gB///////hgAAAAAAAAP//gAAAAAf/7////////gAAAAAAAAAH/gwAAAAAf////f/////gAAAAAAAAAF+AQAAAAB///+/v/////AAAAAAAAAAC+AAAAAAD/////0/////gAAAAAAAAAAeAwAAAAD////f/D///8gAAAAAAAAAAfEEAAAAH////v/B/z/QAAAAAAAAAAAPMBwAAAD////v+A/h+gAAAAAAAAAAAD8AAAAAD////38AeB/AgAAAAAAAAAAAPAAAAAH////3wAcAfggAAAAAAAAAAADAAAAAH////+AAcAfggAAAAAAAAAAABDwAAAD////9wAMATAYAAAAAAAAAAAA//AAAB/////gAOAQAYAAAAAAAAAAAAH/gAAA/////gACAIAIAAAAAAAAAAAAH/8AAAfH///AAAAsGAAAAAAAAAAAAAH/+AAAAB//+AAAAcOAAAAAAAAAAAAAP/+AAAAB//8AAAAc+gAAAAAAAAAAAAP//gAAAD//4AAAAMeggAAAAAAAAAAAP//8AAAB//wAAAAGdg+AAAAAAAAAAAf///AAAA//wAAAACAAPkAAAAAAAAAAP///gAAA//wAAAABwAHwAAAAAAAAAAP///gAAA//wAAAAAAIDYAAAAAAAAAAH///AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAA//wgAAAAABxAAAAAAAAAAAD//+AAAA//xgAAAAAPxgAAAAAAAAAAA//+AAAA//zgAAAAAf/gAAAAAAAAAAAf/8AAAA//DgAAAAAf/wAAAAAAAAAAAf/8AAAAf/DAAAAAD//4CAAAAAAAAAAf/4AAAAf/DAAAAAH//8AAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAA//AAAAAf+AAAAAAH//+AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AAAAAAAAAAA/+AAAAAH4AAAAAAD//+AAAAAAAAAAA/8AAAAAHwAAAAAADwf8AAAAAAAAAAA/4AAAAAAAAAAAAACAH8AAAAAAAAAAB/wAAAAAAAAAAAAAAAD4AEAAAAAAAAB/AAAAAAAAAAAAAAAAAAAGAAAAAAAAB+AAAAAAAAAAAAAAAAAQAMAAAAAAAAB8AAAAAAAAAAAAAAAAAQAYAAAAAAAAB4AAAAAAAAAAAAAAAAAAAwAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAA+AA/////gAAAAAAAAAAAMAAAAAAADv/+H//////AAAAAAAAAAB+AAAAJf////8////////gAAAAAAPGB/AAAD///////////////gAAAf/////8AAAH//////////////+AABn/////+AAAH///////////////8AAE//////4ABw////////////////+AAAX//////nHg////////////////4AAAf//////////////////////////A/4H///////////////////////////////////////////////////////////////////////////////////////";
const bits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From `a` to `b` as `t` goes 0 to 1, setting off at one speed and arriving at another, so two can join without a jolt. */
const glide = (a: number, b: number, off: number, on: number, t: number) => {
  const [t2, t3] = [t * t, t * t * t];
  return a * (2 * t3 - 3 * t2 + 1) + off * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + on * (t3 - t2);
};

function land(lat: number, lon: number): boolean {
  const row = Math.min(89, Math.floor((90 - lat) / 2));
  const at = row * 180 + (Math.floor((lon + 180) / 2) % 180);
  return ((bits[at >> 3]! >> (7 - (at & 7))) & 1) === 1;
}

const onGlobe = (lat: number, lon: number) => {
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
function clouds(count: number, size: number, seed: number, put: (luck: () => number, i: number) => THREE.Matrix4): THREE.InstancedMesh {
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

export class Space {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
  /** How white the screen is, for getting from one place to the next. */
  veil = 0;
  /** For the sound: which bit we're up to, and how near he is, 0 to 1. */
  waiting = false; // the earth just turns until somebody taps
  private idle = 0;
  part: "spin" | "over" | "leap" | "fall" = "spin";
  near = 0;
  private age = 0;
  private below = 0; // seconds in the clouds
  private readonly orbit = new THREE.Group(); // everything out there
  private readonly earth = new THREE.Group();
  private readonly drift: THREE.InstancedMesh; // clouds round the Earth
  private readonly puffy: THREE.InstancedMesh[]; // and the ones he falls through
  private readonly stars = stars();
  private readonly ute = new THREE.Group();
  private readonly otto: KartModel;
  private readonly puffs = new Puffs();
  private due = 0;

  constructor(readonly kart: KartState, name: string) {
    this.otto = new KartModel(LIVERIES[0]!, name, () => {});
    this.otto.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.ShadowMaterial) o.visible = false; // nothing flat to throw it on
    });
    this.ute.add(this.otto.root);
    const up = new THREE.Vector3(0, 1, 0);
    const home = onGlobe(HOME.lat, HOME.lon);
    this.drift = clouds(26, 0.62, 4, (luck) => {
      let way = onGlobe(Math.asin(luck() * 1.8 - 0.9) * 57.3, luck() * 360 - 180);
      if (way.distanceTo(home) < 0.6) way = onGlobe(-55, luck() * 60 - 40); // not where he's off to
      return new THREE.Matrix4().compose(way.clone().multiplyScalar(R * 1.075), new THREE.Quaternion().setFromUnitVectors(up, way), new THREE.Vector3(1, 1, 1));
    });
    this.puffy = [0, 1].map((i) =>
      clouds(18, 2.3, 30 + i, (luck, k) => {
        const [round, out] = [luck() * 6.28, 7 + luck() * 22];
        return new THREE.Matrix4().makeTranslation(Math.cos(round) * out, (k / 18) * 60 - 30, Math.sin(round) * out);
      }),
    );
    const moon = new THREE.Mesh(new Lump(2.1, 1), new THREE.MeshLambertMaterial({ color: "#d9dbe6", flatShading: true }));
    moon.position.set(-21, 13, -30);
    this.earth.add(globe(), this.drift);
    this.orbit.add(this.earth, air(), moon, this.stars);
    const sun = new THREE.DirectionalLight("#fff3da", 3.3);
    sun.position.set(-7, 8, 9);
    this.scene.add(this.orbit, this.ute, this.puffs.points, ...this.puffy, sun, new THREE.HemisphereLight("#9db8ff", "#2a3a78", 1.15));
    this.scene.background = SPACE.clone();
    for (const each of this.puffy) each.visible = false;
  }

  /** `rows` is how many the picture has. True once he's through the clouds and there's a town under them. */
  update(dt: number, aspect: number, rows: number, ready: boolean): boolean {
    if (this.waiting) this.idle += dt;
    else this.age += dt;
    const { age, camera } = this;
    camera.aspect = aspect;
    const pixel = this.stars.material as THREE.ShaderMaterial;
    pixel.uniforms.pixel!.value = Math.max(1, Math.round(rows / 260));
    pixel.uniforms.time!.value = age + this.idle;
    const falling = age >= DOWN;
    this.part = falling ? "fall" : age >= LEAP ? "leap" : age >= OVER ? "over" : "spin";
    this.near = falling ? 0.7 : age >= LEAP ? 1 - (0.85 * (age - LEAP)) / (DOWN - LEAP) : ease((age - OVER) / (LEAP - OVER));
    this.orbit.visible = !falling;
    for (const each of this.puffy) each.visible = falling;
    (this.scene.background as THREE.Color).copy(falling ? SKY : SPACE);
    // He and his scarf are worked out standing still, then put where they belong.
    this.kart.speed = age < OVER ? 0 : 21;
    this.kart.boostLeft = age > LEAP ? 1 : 0;
    this.ute.position.set(0, 0, 0);
    this.ute.quaternion.identity();
    this.ute.scale.setScalar(1);
    stand(() => 0);
    this.otto.update(this.kart, 0, age, dt);
    stand(null);
    this.ute.visible = age >= OVER;
    if (falling) {
      this.below += dt;
      this.fall();
    } else this.fly(dt);
    // Enough of a view sideways, for a phone held upright.
    const tall = (deg: number, least: number) => Math.max(deg, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(least)) / aspect)));
    camera.fov = falling ? tall(50, 17) : tall(40, 18.5);
    camera.updateProjectionMatrix();
    this.puffs.setScale(rows / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    this.puffs.update(dt);
    const out = ready ? clamp((this.below - FALL) / 0.28) : 0;
    if (!ready) this.below = Math.min(this.below, FALL);
    this.veil = falling ? Math.max(1 - this.below / 0.35, out) : ease((age - DOWN + 0.7) / 0.7);
    return out >= 1;
  }

  private fly(dt: number): void {
    const { age, camera, ute } = this;
    // It slows down as he comes in, and stops with Nelson Bay where he's going to land.
    const late = Math.max(0, DOWN - 0.6 - age);
    const spin = late > 4 ? (late - 2) * 0.45 : (late * late * 0.45) / 8;
    const near = ease((age - LEAP + 1) / (DOWN - LEAP));
    // However far round it got while we waited, it's back where it should be before he lands.
    const round = Math.PI * 2;
    const extra = this.idle ? mix((this.idle * 0.45) % round, round, ease(age / LEAP)) : 0;
    this.earth.rotation.set(mix(0.12, HERE - THREE.MathUtils.degToRad(90 - HOME.lat), near), -Math.PI / 2 - THREE.MathUtils.degToRad(HOME.lon) - spin + extra, 0, "XYZ");
    this.drift.rotation.y = (age + this.idle) * 0.05;

    const rise = ease((age - 1.2) / 3.4);
    const back = new THREE.Vector3(0, 2.4 + rise * 6.5, 33 - rise * 3);
    const at = new THREE.Vector3(0, rise * 5.2, 0);
    if (age >= OVER) {
      const up = clamp((age - OVER) / (LEAP - OVER));
      const off = clamp((age - LEAP) / (DOWN - LEAP));
      const pace = 0.36; // over the edge, in angle a second
      const way = off > 0 ? glide(EDGE, HERE, pace * (DOWN - LEAP), 0, off) : glide(BEHIND, EDGE, 0.5 * (LEAP - OVER), pace * (LEAP - OVER), up);
      const size = BIG * (SMALL / BIG) ** ease(off);
      const high = 24 * off * (1 - off) ** 2 * ease(off / 0.3);
      const out = new THREE.Vector3(0, Math.cos(way), Math.sin(way));
      const ahead = new THREE.Vector3(0, -Math.sin(way), Math.cos(way));
      ute.position.copy(out).multiplyScalar(R * 1.018 + high);
      // One flip on the way out, nose over tail.
      const flip = ease((off - 0.04) / 0.62) * Math.PI * 2;
      ute.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ahead, out, new THREE.Vector3().crossVectors(ahead, out))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), flip - high * 0.03));
      ute.scale.setScalar(size);
      this.smoke(dt, size, ahead, off > 0);
      // Down after him, but not as fast as he's shrinking, so he goes from a ute to a speck.
      const far = mix(24, 5, ease(off));
      const chase = ute.position.clone().addScaledVector(out, far * 0.85).addScaledVector(ahead, -far * 0.5).add(new THREE.Vector3(far * 0.1, 0, 0));
      back.lerp(chase, ease(off / 0.85));
      at.lerp(ute.position, ease(off / 0.6));
    }
    camera.position.copy(back);
    camera.up.set(0, 1, 0);
    camera.lookAt(at);
  }

  private smoke(dt: number, size: number, ahead: THREE.Vector3, flat: boolean): void {
    const [at, push] = [new THREE.Vector3(), new THREE.Vector3()];
    for (this.due += dt * 46; this.due > 1; this.due--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      at.set(-1.3, 0.35, side * 0.6);
      this.ute.updateMatrixWorld();
      this.ute.localToWorld(at);
      push.copy(ahead).multiplyScalar(-size * 3).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(size * 1.4));
      if (flat && Math.random() < 0.6) this.puffs.puff(at, push, FLAME, size * 0.75, size * 0.15, 0.4, 0.95);
      else this.puffs.puff(at, push, SMOKE, size * 0.35, size * 1.3, 0.75, 0.6);
    }
  }

  /** Down through the clouds, a real size again. They go past him, and round again for as long as it takes. */
  private fall(): void {
    const { camera, ute, below, age } = this;
    ute.scale.setScalar(1);
    ute.position.set(Math.sin(below * 2.1) * 0.5, Math.sin(below * 3.3) * 0.35, 0);
    ute.rotation.set(Math.sin(below * 2.6) * 0.35, 0.5 + Math.sin(below * 1.3) * 0.4, -0.5 + Math.sin(below * 3.1) * 0.22);
    this.puffy.forEach((each, i) => (each.position.y = ((((age - DOWN) * 46) / 60 + i / 2) % 1) * 120 - 60));
    camera.position.set(3.6, 5.6, 6.2).multiplyScalar(1.7 + below * 0.3); // and away from us
    camera.up.set(0, 1, 0);
    camera.lookAt(ute.position.x * 0.5, 0.7, 0);
  }

  dispose(): void {
    this.otto.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points) || (o.material as THREE.Material).userData.shared) return;
      let up: THREE.Object3D | null = o;
      while (up && up !== this.ute) up = up.parent;
      if (up) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}

const FLAME = new THREE.Color("#ff9d2e");
const SMOKE = new THREE.Color("#ffffff");
