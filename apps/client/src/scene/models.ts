// Fetches the town that was built in Blender (tools/map-builder) and dresses it in the
// game's own skins.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import pictureUrl from "../../../../art/nelson-bay/ground.png?url";
import townUrl from "../../../../art/nelson-bay/town.glb.gz?url";
import { painted } from "./skins";

export interface Models {
  blocks: THREE.Mesh[]; // buildings, joined up a block at a time
  detail: THREE.Mesh[]; // pot plants and the like, for close up
  kit: Map<string, { near: THREE.BufferGeometry; far: THREE.BufferGeometry }>;
  picture: HTMLImageElement; // the ground from above
}

/** In the one-page build the file is inside the page, where fetch can't always go. */
async function bytes(url: string): Promise<Uint8Array<ArrayBuffer>> {
  if (url.startsWith("data:")) return Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} said ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
}

async function unzipped(url: string): Promise<ArrayBuffer> {
  const packed = await bytes(url);
  if (packed[0] !== 0x1f || packed[1] !== 0x8b) return packed.buffer; // the server got there first
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

async function image(url: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  return picture;
}

export async function loadModels(): Promise<Models> {
  const [file, picture] = await Promise.all([unzipped(townUrl), image(pictureUrl)]);
  const { scene } = await new GLTFLoader().parseAsync(file, "");
  const material = painted();
  const out: Models = { blocks: [], detail: [], kit: new Map(), picture };
  for (const node of [...scene.children] as THREE.Mesh[]) {
    const { geometry } = node;
    geometry.setAttribute("skin", geometry.getAttribute("_skin"));
    geometry.deleteAttribute("_skin");
    const [kind, size] = node.name.split("_") as [string, string]; // "gum_near", "block_-1_2"
    if (kind === "block" || kind === "detail") {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      out[kind === "block" ? "blocks" : "detail"].push(mesh);
    } else {
      const pair = out.kit.get(kind) ?? { near: geometry, far: geometry };
      pair[size as "near" | "far"] = geometry;
      out.kit.set(kind, pair);
    }
  }
  return out;
}
