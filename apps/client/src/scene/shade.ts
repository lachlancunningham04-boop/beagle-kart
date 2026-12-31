// Soft shade where things meet the ground: round the foot of a building, under a tree, down in a cutting.
// Neither the town nor the park moves, so we look down on it once, see how high everything stands, and
// work out how much sky each bit of ground can see. After that it costs one look at a small picture.

import * as THREE from "three";
import { hour } from "./hours";
import { air } from "./weather";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
type Box = readonly [west: number, north: number, wide: number, deep: number]; // in scene metres, x and z

const SIZE = 1024;
const [FLOOR, TALL] = [1, 2]; // layers
const NOTHING = -999; // where there's no ground at all, like out at sea

const nowhere = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
nowhere.needsUpdate = true;
/** The one everything is looking at: how open it is in red, how high the ground is in green, and lamplight in blue. */
const now = { map: { value: nowhere as THREE.Texture }, box: { value: new THREE.Vector4(0, 0, 0, 0) } };

export interface Shade {
  map: THREE.Texture;
  box: THREE.Vector4;
}

const heights = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `
    varying float high;
    #include <common>
    #include <batching_pars_vertex>
    void main() {
      #include <batching_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      high = (inverse(viewMatrix) * mvPosition).y;
    }`,
  fragmentShader: "varying float high;\nvoid main() { gl_FragColor = vec4(high, 0.0, 0.0, 1.0); }",
});

const openness = new THREE.ShaderMaterial({
  uniforms: { ground: { value: null }, tops: { value: null }, metre: { value: new THREE.Vector2() } },
  vertexShader: "varying vec2 at;\nvoid main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `
    uniform sampler2D ground, tops;
    uniform vec2 metre;
    varying vec2 at;
    void main() {
      float foot = texture2D(ground, at).r;
      float shut = 0.0;
      for (int i = 0; i < 16; i++) {
        float turn = float(i) * 0.3927;
        vec2 way = vec2(cos(turn), sin(turn)) * metre;
        float most = 0.0;
        float out_ = 0.9;
        for (int j = 0; j < 5; j++) {
          float steep = max(0.0, texture2D(tops, at + way * out_).r - foot - 0.15) / out_;
          most = max(most, steep * steep / (1.0 + steep * steep) * (1.0 - out_ / 15.0));
          out_ *= 1.75;
        }
        shut += most / 16.0;
      }
      gl_FragColor = vec4(1.0 - shut, foot, 0.0, 1.0);
    }`,
});

/** A round pool of lamplight. Has to match the ones lamps.ts lays on the road. */
const pools = new THREE.ShaderMaterial({
  blending: THREE.AdditiveBlending,
  depthTest: false,
  depthWrite: false,
  vertexShader: "varying vec2 at;\nvoid main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec2 at;\nvoid main() { float near = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(0.0, 0.0, near * near, 1.0); }",
});

/** Looks down on everything in `scene` that takes a shadow. What casts one too is standing on the rest. */
export function bake(renderer: THREE.WebGLRenderer, scene: THREE.Scene, [west, north, wide, deep]: Box): Shade {
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.receiveShadow || o.userData.moves) return;
    o.layers.enable(o.castShadow ? TALL : FLOOR);
  });
  const camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, deep / 2, -deep / 2, 1, 3000);
  camera.position.set(west + wide / 2, 1500, north + deep / 2);
  camera.up.set(0, 0, -1);
  camera.lookAt(camera.position.x, 0, camera.position.z);

  const target = () => new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat });
  const [ground, tops, made] = [target(), target(), target()];
  const was = { target: renderer.getRenderTarget(), colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), background: scene.background };
  const redraw = renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate = false;
  scene.background = null;
  scene.overrideMaterial = heights;
  renderer.setClearColor(new THREE.Color(NOTHING, NOTHING, NOTHING), 1);
  for (const [into, layers] of [[ground, [FLOOR]], [tops, [FLOOR, TALL]]] as const) {
    camera.layers.disableAll();
    layers.forEach((layer) => camera.layers.enable(layer));
    renderer.setRenderTarget(into);
    renderer.clear();
    renderer.render(scene, camera);
  }
  scene.overrideMaterial = null;
  scene.background = was.background;

  const { uniforms } = openness;
  uniforms.ground!.value = ground.texture;
  uniforms.tops!.value = tops.texture;
  uniforms.metre!.value.set(1 / wide, 1 / deep);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), openness);
  sheet.frustumCulled = false;
  camera.layers.set(0);
  renderer.setRenderTarget(made);
  renderer.render(sheet, camera);
  sheet.geometry.dispose();
  const bulbs: THREE.Vector3[] = [];
  scene.traverse((o) => bulbs.push(...((o.userData.bulbs as THREE.Vector3[] | undefined) ?? [])));
  if (bulbs.length) {
    const lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), pools, bulbs.length);
    bulbs.forEach((bulb, i) => lit.setMatrixAt(i, new THREE.Matrix4().makeTranslation(bulb)));
    lit.frustumCulled = false;
    const clears = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(lit, camera);
    renderer.autoClear = clears;
    lit.geometry.dispose();
    lit.dispose();
  }
  ground.dispose();
  tops.dispose();
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.colour, was.alpha);
  renderer.shadowMap.needsUpdate = redraw;
  return { map: made.texture, box: new THREE.Vector4(west, north, wide, deep) };
}

/** Which place we're in. */
export function shadeWith(shade: Shade): void {
  now.map.value = shade.map;
  now.box.value.copy(shade.box);
}

/** Teaches a lit material to go darker where it can't see much sky. */
export function shaded(shader: Shader): void {
  if (shader.uniforms.shadeMap) return;
  shader.uniforms.shadeMap = now.map;
  shader.uniforms.shadeBox = now.box;
  shader.vertexShader = `varying vec3 vStands;\n${shader.vertexShader}`.replace(
    "#include <project_vertex>",
    `#include <project_vertex>
     vec4 stands_ = vec4(transformed, 1.0);
     #ifdef USE_BATCHING
       stands_ = batchingMatrix * stands_;
     #endif
     #ifdef USE_INSTANCING
       stands_ = instanceMatrix * stands_;
     #endif
     vStands = (modelMatrix * stands_).xyz;`,
  );
  shader.fragmentShader = `uniform sampler2D shadeMap;\nuniform vec4 shadeBox;\nvarying vec3 vStands;\n${shader.fragmentShader}`.replace(
    "#include <aomap_fragment>",
    `#include <aomap_fragment>
     if (shadeBox.z > 0.0) {
       // A wall looks at the ground just in front of it, not at the floor inside.
       vec2 spot_ = (vStands.xz + inverseTransformDirection(normal, viewMatrix).xz * 1.1 - shadeBox.xy) / shadeBox.zw;
       vec2 rim_ = min(spot_, 1.0 - spot_);
       vec2 seen_ = texture2D(shadeMap, vec2(spot_.x, 1.0 - spot_.y)).rg;
       float shut_ = min(1.0, (1.0 - seen_.r) * 1.7) * exp(-max(vStands.y - seen_.g, 0.0) / 2.4) * smoothstep(0.0, 0.03, min(rim_.x, rim_.y));
       reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.2, 0.24, 0.36), shut_);
       reflectedLight.directDiffuse *= 1.0 - 0.5 * shut_;
       // Underground it's always the same time of day.
       float deep_ = smoothstep(2.0, 6.0, seen_.g - vStands.y);
       reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * vec3(0.27, 0.26, 0.33) * (0.8 + 0.2 * normal.y), deep_);
     }`,
  );
}

/** The same, for a material that has nothing else done to it. */
export function shady<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = shaded;
  material.customProgramCacheKey = () => "shady";
  return material;
}

/**
 * For whatever is racing. The shadow of a tree is full of holes, and picked out in spots on a dog and a ute
 * it only looks dirty. So each part asks how much sun there is around the middle of it, a dozen looks in all,
 * and mostly goes lighter and darker in one piece. Worked out per part, so karts can share their paint.
 */
export function racer(shader: Shader): void {
  shaded(shader);
  shader.uniforms.lampsOn = hour.lamps;
  shader.uniforms.overcast = air.cover;
  shader.vertexShader = `uniform sampler2D shadeMap;\nuniform vec4 shadeBox;\nvarying float vSun, vLamp;\n${shader.vertexShader}`
    .replace(
      "#include <shadowmap_pars_vertex>",
      `#include <shadowmap_pars_vertex>
       #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
         uniform sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
         float sunAt(vec3 at) {
           vec4 on = directionalShadowMatrix[0] * vec4(at, 1.0);
           vec3 p = on.xyz / on.w;
           if (min(p.x, p.y) < 0.0 || max(p.x, max(p.y, p.z)) > 1.0) return 1.0;
           return textureLod(directionalShadowMap[0], vec3(p.xy, p.z + directionalLightShadows[0].shadowBias), 0.0);
         }
       #endif`,
    )
    .replace(
      "#include <shadowmap_vertex>",
      `#include <shadowmap_vertex>
       vec3 middle_ = modelMatrix[3].xyz;
       vSun = 1.0;
       #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
         float got_ = 0.0;
         for (int i = 0; i < 12; i++) {
           float turn_ = float(i) * 2.4;
           got_ += sunAt(middle_ + vec3(cos(turn_), 0.0, sin(turn_)) * 1.25 * sqrt((float(i) + 0.5) / 12.0) + vec3(0.0, 0.5, 0.0));
         }
         got_ /= 12.0;
         vSun = mix(1.0, got_ * got_, directionalLightShadows[0].shadowIntensity); // squared, so thin leaves still count
       #endif
       vec2 pool_ = (middle_.xz - shadeBox.xy) / max(shadeBox.zw, 1.0);
       vLamp = shadeBox.z > 0.0 ? min(1.0, textureLod(shadeMap, vec2(pool_.x, 1.0 - pool_.y), 0.0).b) : 0.0;`,
    );
  shader.fragmentShader = `uniform float lampsOn, overcast;\nvarying float vSun, vLamp;\n${shader.fragmentShader}`.replace(
    "#include <aomap_fragment>",
    `#if NUM_DIR_LIGHTS > 0
       vec3 full_ = directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
       float side_ = dot(normal, directionalLights[0].direction);
       vec3 flat_ = full_ * max(side_, 0.0);
       float speck_ = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(flat_, vec3(1.0)), 0.0001), 0.0, 1.0);
       // The light wraps round a little past where it should stop, which is what makes them look like toys.
       reflectedLight.directDiffuse = full_ * max((side_ + 0.22) / 1.22, 0.0) * mix(vSun, speck_, side_ > 0.02 ? 0.25 : 0.0);
     #endif
     // Less light off the sky under a tree, and bluer.
     reflectedLight.indirectDiffuse *= mix(vec3(1.0), mix(vec3(0.68, 0.8, 0.98), vec3(1.0), vSun), 1.0 - 0.7 * overcast);
     reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.62, 0.24) * (vLamp * lampsOn * (0.6 + 1.3 * max(dot(normal, viewMatrix[1].xyz), 0.0)));
     #include <aomap_fragment>`,
  );
}

/** The same, for something with no shine to it. */
export function raced<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = racer;
  material.customProgramCacheKey = () => "raced";
  return material;
}
