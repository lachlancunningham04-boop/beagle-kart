// Fetches the town that was built in Blender (tools/map-builder) and dresses it in the
// game's own skins.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import pictureUrl from "../../../../art/nelson-bay/ground.png?url";
import plantsUrl from "../../../../art/kit/plants.glb.gz?url";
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
  const [model, picture] = await Promise.all([unpack(townUrl), image(pictureUrl)]);
  return { ...model, picture };
}

/** Only the trees and cars, for a town that was made in the browser. */
export async function loadKit(): Promise<Models["kit"]> {
  return (await unpack(plantsUrl)).kit;
}

async function unpack(url: string): Promise<Omit<Models, "picture">> {
  const { scene } = await new GLTFLoader().parseAsync(await unzipped(url), "");
  const material = painted();
  const out: Omit<Models, "picture"> = { blocks: [], detail: [], kit: new Map() };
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
