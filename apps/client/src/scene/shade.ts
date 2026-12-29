// Soft shade where things meet the ground: round the foot of a building, under a tree, down in a cutting.
// Neither the town nor the park moves, so we look down on it once, see how high everything stands, and
// work out how much sky each bit of ground can see. After that it costs one look at a small picture.

import * as THREE from "three";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
type Box = readonly [west: number, north: number, wide: number, deep: number]; // in scene metres, x and z

const SIZE = 1024;
const [FLOOR, TALL] = [1, 2]; // layers
const NOTHING = -999; // where there's no ground at all, like out at sea

const nowhere = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
nowhere.needsUpdate = true;
/** The one everything is looking at: how open it is in red, and how high the ground is in green. */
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
    `if (shadeBox.z > 0.0) {
       // A wall looks at the ground just in front of it, not at the floor inside.
       vec2 spot_ = (vStands.xz + inverseTransformDirection(normal, viewMatrix).xz * 1.1 - shadeBox.xy) / shadeBox.zw;
       vec2 rim_ = min(spot_, 1.0 - spot_);
       vec2 seen_ = texture2D(shadeMap, vec2(spot_.x, 1.0 - spot_.y)).rg;
       float shut_ = min(1.0, (1.0 - seen_.r) * 1.7) * exp(-max(vStands.y - seen_.g, 0.0) / 2.4) * smoothstep(0.0, 0.03, min(rim_.x, rim_.y));
       reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.2, 0.24, 0.36), shut_);
       reflectedLight.directDiffuse *= 1.0 - 0.5 * shut_;
     }`,
  );
}

/** The same, for a material that has nothing else done to it. */
export function shady<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = shaded;
  material.customProgramCacheKey = () => "shady";
  return material;
}
