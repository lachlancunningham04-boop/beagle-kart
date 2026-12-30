import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// The home screen's frosted cubes. They're drawn over the buttons, which are only there to be pressed and read out.

const ICON = 256;
const TILT = 0.24; // leaning towards you, so you see a bit of the top
const FAR = 1400; // how far away we look from, in pixels
const QUARTER = 5; // seconds to come round to the next side

export interface Place {
  x: number; // the middle of its bottom edge, in pixels from the top left
  y: number;
  size: number;
  back: number; // as in Spot
  turn: number;
}

const VERTEX = `
varying vec3 vAt, vOut, vFacing, vEye;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vAt = position;
  vOut = normal;
  vFacing = normalize(mat3(modelMatrix) * normal);
  vEye = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

// The far sides go first, with what's behind it all blurred, and then the near ones over the top.
const FRAGMENT = `
uniform sampler2D icon, stage;
uniform vec2 screen;
uniform float hazy;
varying vec3 vAt, vOut, vFacing, vEye;

vec3 frost(vec2 at) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.047 + 0.4;
    sum += textureLod(stage, at + vec2(cos(a), sin(a)) * 9.0 / screen, 3.5).rgb;
  }
  return sum / 6.0;
}

void main() {
  vec3 side = abs(vAt);
  bool lid = side.y > side.x && side.y > side.z;
  vec2 at = lid ? vAt.xz : side.x > side.z ? vec2(-sign(vAt.x) * vAt.z, vAt.y) : vec2(sign(vAt.z) * vAt.x, vAt.y);
  // How far in from the soft edge of this side.
  vec2 q = abs(at) - 0.24;
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.16;
  float rim = smoothstep(-0.022, 0.012, edge);
  vec4 drawn = lid ? vec4(0.0) : texture2D(icon, at / 0.7 + 0.5, FAR_SIDE > 0 ? 3.2 : -0.6);
  drawn.rgb /= max(drawn.a, 0.001);
  drawn.a *= step(max(abs(at.x), abs(at.y)), 0.35); // or there's a hairline where two sides meet
  float light = dot(vFacing, normalize(vec3(-0.45, 0.75, 0.6)));

#if FAR_SIDE
  vec3 c = frost(gl_FragCoord.xy / screen - vFacing.xy * 0.02) * 0.9;
  c = mix(c, vec3(1.0), rim * 0.55);
  c = mix(c, drawn.rgb, drawn.a * 0.42);
  gl_FragColor = vec4(c, 1.0 - hazy);
#else
  float slope = 1.0 - max(0.0, dot(normalize(vFacing), normalize(vEye)));
  vec3 glass = mix(vec3(0.60, 0.64, 0.71), vec3(0.95, 0.96, 0.98), clamp(0.42 + light * 0.42 + at.y * 0.5, 0.0, 1.0));
  float thick = 0.34 + 0.3 * slope;
  // A band of light across the glass, from the top left.
  thick += 0.16 * smoothstep(0.2, 0.0, abs(at.x * 0.6 - at.y + 0.28));
  vec3 white = mix(vec3(0.80, 0.83, 0.89), vec3(1.0), smoothstep(-0.25, 0.55, light));
  vec4 c = mix(vec4(glass, thick), vec4(white, 0.84), rim);
  c.rgb = mix(c.rgb, vec3(1.0), pow(max(0.0, light), 14.0) * 0.6);
  c.rgb *= 1.0 - 0.16 * smoothstep(0.035, 0.0, abs(edge + 0.03)); // where the glass meets the rim
  c = mix(c, vec4(drawn.rgb * (0.86 + 0.14 * smoothstep(-0.2, 0.5, light)), 1.0), drawn.a);
  gl_FragColor = vec4(c.rgb, c.a * (1.0 - hazy));
#endif
}`;

const SHADOW = `
varying vec2 vUv;
uniform float hazy;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(0.2, 0.25, 0.4, 0.5 * pow(max(0.0, 1.0 - r), 1.6) * (1.0 - hazy));
}`;

interface Cube {
  button: HTMLElement;
  body: THREE.Group;
  shadow: THREE.Mesh;
  hazy: { value: number };
  late: number;
}

export class Cubes {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 10, FAR * 2);
  private readonly cubes = new Map<HTMLElement, Cube>();
  private readonly stage: THREE.CanvasTexture;
  private readonly screen = { value: new THREE.Vector2(1, 1) };
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");
  private frame = 0;
  private skipped = false;
  private moved = true;

  constructor(private readonly canvas: HTMLCanvasElement, backdrop: HTMLCanvasElement, buttons: HTMLElement[]) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, depth: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the colours in here are the ones on the screen
    this.stage = new THREE.CanvasTexture(backdrop);
    this.stage.minFilter = THREE.LinearMipmapLinearFilter;
    const box = new RoundedBoxGeometry(1, 1, 1, 6, 0.16);
    const flat = new THREE.PlaneGeometry(1, 1);
    buttons.forEach((button, n) => this.add(button, n, box, flat));
    new ResizeObserver(() => this.fit()).observe(canvas);
  }

  /** What's behind them has been drawn again. */
  behind(): void {
    this.stage.dispose(); // it may be another size now
    this.stage.needsUpdate = true;
    this.moved = true;
  }

  place(button: HTMLElement, { x, y, size, back, turn }: Place): void {
    const cube = this.cubes.get(button)!;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    cube.body.scale.setScalar(size);
    cube.body.position.set(x - w / 2, h / 2 - y + size * 0.54, 0);
    cube.shadow.scale.set(size * 1.75, size * 0.5, 1);
    cube.shadow.position.set(x - w / 2, h / 2 - y + size * 0.03, 0);
    cube.hazy.value = back * 0.12;
    const order = Math.round((1 - back) * 1000) * 3;
    cube.shadow.renderOrder = order;
    cube.body.children.forEach((side, i) => (side.renderOrder = order + 1 + i));
    if (this.calm.matches) cube.body.rotation.y = 0.45 - (turn * Math.PI) / 180;
    this.moved = true;
  }

  /** The ones that aren't in the ring. */
  hide(shown: HTMLElement[]): void {
    for (const { button, body, shadow } of this.cubes.values()) body.visible = shadow.visible = shown.includes(button);
  }

  private add(button: HTMLElement, n: number, box: THREE.BufferGeometry, flat: THREE.BufferGeometry): void {
    const paper = document.createElement("canvas");
    paper.width = paper.height = ICON;
    const icon = new THREE.CanvasTexture(paper);
    icon.anisotropy = 4;
    const hazy = { value: 0 };
    const uniforms = { icon: { value: icon }, stage: { value: this.stage }, screen: this.screen, hazy };
    const glass = (far: boolean) =>
      new THREE.Mesh(
        box,
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          defines: { FAR_SIDE: far ? 1 : 0 },
          side: far ? THREE.BackSide : THREE.FrontSide,
          transparent: true,
          depthTest: false,
        }),
      );
    const body = new THREE.Group();
    body.rotation.x = TILT;
    body.add(glass(true), glass(false));
    const shadow = new THREE.Mesh(
      flat,
      new THREE.ShaderMaterial({
        uniforms: { hazy },
        vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: SHADOW,
        transparent: true,
        depthTest: false,
      }),
    );
    this.scene.add(body, shadow);
    this.cubes.set(button, { button, body, shadow, hazy, late: n * 0.37 });
    const draw = () => void this.draw(button, paper).then(() => {
      icon.needsUpdate = true;
      this.moved = true;
    });
    draw();
    new MutationObserver(draw).observe(button, { attributeFilter: ["aria-pressed"] });
  }

  /** Copies the button's picture, in its one colour with white inside the lines. */
  private async draw(button: HTMLElement, paper: HTMLCanvasElement): Promise<void> {
    const svg = button.querySelector("svg")!.cloneNode(true) as SVGElement;
    svg.querySelector(button.getAttribute("aria-pressed") === "true" ? ".off" : ".on")?.remove();
    const set = { xmlns: "http://www.w3.org/2000/svg", width: ICON, height: ICON, viewBox: "-1 -1 50 50", color: button.style.getPropertyValue("--tint").trim(), fill: "#fff", stroke: "currentColor", "stroke-width": 3.4, "stroke-linecap": "round", "stroke-linejoin": "round" };
    for (const [name, value] of Object.entries(set)) svg.setAttribute(name, String(value));
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await image.decode();
    const g = paper.getContext("2d")!;
    g.clearRect(0, 0, ICON, ICON);
    g.drawImage(image, 0, 0, ICON, ICON);
  }

  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    cancelAnimationFrame(this.frame);
    if (!w || !h) return; // put away, so there's nothing to draw until it's back
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.setSize(w, h, false);
    this.renderer.getDrawingBufferSize(this.screen.value);
    this.camera.aspect = w / h;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / FAR));
    this.camera.position.z = FAR;
    this.camera.updateProjectionMatrix();
    this.moved = true;
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    // The spin's slow enough to do every other frame, which leaves more for the race behind it.
    this.skipped = !this.skipped;
    if (!this.moved && (this.skipped || this.calm.matches)) return;
    this.moved = false;
    if (!this.calm.matches) {
      for (const { body, late } of this.cubes.values()) {
        const turns = now / 1000 / QUARTER + late;
        // It lingers with a side towards you, so you can read it.
        body.rotation.y = (turns - (0.75 * Math.sin(turns * Math.PI * 2)) / (Math.PI * 2)) * (Math.PI / 2) - 0.3;
      }
    }
    this.renderer.render(this.scene, this.camera);
  };
}
