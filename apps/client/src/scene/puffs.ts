import * as THREE from "three";
import { MOONLIT, hour } from "./hours";

const MAX = 220;

/** Drift smoke, dust and boost sparks: one draw for the lot. */
export class Puffs {
  readonly points: THREE.Points;
  private readonly position = new Float32Array(MAX * 3);
  private readonly look = new Float32Array(MAX * 4); // r g b alpha
  private readonly size = new Float32Array(MAX);
  private readonly live = Array.from({ length: MAX }, () => ({
    age: 1,
    life: 1,
    from: 0,
    to: 0,
    alpha: 0,
    v: new THREE.Vector3(),
  }));
  private next = 0;

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.position, 3));
    geo.setAttribute("look", new THREE.BufferAttribute(this.look, 4));
    geo.setAttribute("size", new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { scale: { value: 500 }, dusk: hour.dusk },
        vertexShader: /* glsl */ `
          attribute vec4 look;
          attribute float size;
          uniform float scale;
          varying vec4 vLook;
          void main() {
            vLook = look;
            vec4 at = modelViewMatrix * vec4(position, 1.0);
            vLook.a *= smoothstep(1.5, 5.0, -at.z);
            // Drawn a little nearer than it is, so the road does not slice it in half.
            gl_Position = projectionMatrix * (at + vec4(0.0, 0.0, size * 0.6, 0.0));
            gl_PointSize = min(160.0, size * scale / max(0.5, -at.z));
          }`,
        fragmentShader: /* glsl */ `
          uniform float dusk;
          varying vec4 vLook;
          #include <common>
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            // Little round clouds: a crisp edge, lit from the top left.
            float alpha = min(1.0, vLook.a * 1.5) * (1.0 - smoothstep(0.86, 1.0, d));
            if (alpha < 0.01) discard;
            float lit = 1.0 - smoothstep(0.35, 1.15, length(gl_PointCoord - vec2(0.36, 0.32)) * 1.7);
            gl_FragColor = vec4(vLook.rgb * mix(0.8, 1.0, lit), alpha);
            // Smoke goes dark at night. The sparks off a boost don't.
            float spark = smoothstep(0.3, 0.8, vLook.r - vLook.b);
            gl_FragColor.rgb *= mix(${MOONLIT}, vec3(1.0), spark);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  /** Pixels per metre at one metre away, so puffs keep their size at any resolution. */
  setScale(scale: number): void {
    (this.points.material as THREE.ShaderMaterial).uniforms.scale!.value = scale;
  }

  puff(at: THREE.Vector3, v: THREE.Vector3, paint: THREE.Color, from: number, to: number, life: number, alpha: number): void {
    const i = this.next;
    this.next = (i + 1) % MAX;
    const p = this.live[i]!;
    p.age = 0;
    p.life = life;
    p.from = from;
    p.to = to;
    p.alpha = alpha;
    p.v.copy(v);
    this.position.set([at.x, at.y, at.z], i * 3);
    this.look.set([paint.r, paint.g, paint.b, alpha], i * 4);
  }

  update(dt: number): void {
    this.live.forEach((p, i) => {
      p.age += dt;
      const t = Math.min(1, p.age / p.life);
      this.size[i] = t >= 1 ? 0 : p.from + (p.to - p.from) * Math.sqrt(t);
      this.look[i * 4 + 3] = p.alpha * (1 - t);
      const drag = Math.exp(-2.5 * dt);
      p.v.multiplyScalar(drag);
      this.position[i * 3]! += p.v.x * dt;
      this.position[i * 3 + 1]! += p.v.y * dt;
      this.position[i * 3 + 2]! += p.v.z * dt;
    });
    for (const name of ["position", "look", "size"]) this.points.geometry.getAttribute(name).needsUpdate = true;
  }
}
