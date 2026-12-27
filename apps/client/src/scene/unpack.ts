// Reads the small model files that tools/map-builder/pack.py writes. FIELDS, RED and BLUE have
// to match the ones there.

import * as THREE from "three";
import { lightUp } from "./windows";

const FIELDS = { place: [60, 3, 2], facing: [64, 3, 1], skin: [32, 2, 2], layer: [1, 1, 1], shade: [32, 1, 2], tint: [16, 2, 1] } as const;
const RED = 1.12 / 1.03;
const BLUE = 0.86 / 1.03;

type Field = keyof typeof FIELDS;

export function unpacked(file: ArrayBuffer): Map<string, THREE.BufferGeometry> {
  const data = new Uint8Array(file);
  const size = new DataView(file).getUint32(0, true);
  const names = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size))) as Array<[name: string, corners: number, edges: number]>;
  let at = 4 + size;

  /** The next `count` steps. Each one's low bytes are all together, then its high bytes. */
  const steps = (count: number, wide: number): Int32Array => {
    const out = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      const folded = data[at + i]! | (wide > 1 ? data[at + count + i]! << 8 : 0);
      out[i] = (folded >> 1) ^ -(folded & 1);
    }
    at += count * wide;
    return out;
  };

  const models = names.map(() => ({}) as Record<Field, Float32Array>);
  for (const field of Object.keys(FIELDS) as Field[]) {
    const [scale, across, wide] = FIELDS[field];
    const unused = 32 - 8 * wide; // shifting up and back again wraps a number to its size
    names.forEach(([, corners], n) => {
      const out = (models[n]![field] = new Float32Array(corners * across));
      for (let column = 0; column < across; column++) {
        let value = 0;
        steps(corners, wide).forEach((step, i) => {
          value = ((value + step) << unused) >> unused;
          out[i * across + column] = value / scale;
        });
      }
    });
  }

  return new Map(
    names.map(([name, corners, edges], n) => {
      const { place, facing, skin, layer, shade, tint } = models[n]!;
      const skins = new Float32Array(corners * 3);
      const colours = new Float32Array(corners * 3);
      for (let i = 0; i < corners; i++) {
        skins.set([skin[i * 2]!, skin[i * 2 + 1]!, layer[i]!], i * 3);
        const green = -shade[i]!;
        colours.set([2 ** (green * RED + tint[i * 2]!), 2 ** green, 2 ** (green * BLUE + tint[i * 2 + 1]!)], i * 3);
      }
      let newest = -1;
      const index = Uint32Array.from(steps(edges, 2), (step) => {
        const corner = newest + step;
        newest = Math.max(newest, corner);
        return corner;
      });
      const shape = new THREE.BufferGeometry();
      shape.setAttribute("position", new THREE.BufferAttribute(place, 3));
      shape.setAttribute("normal", new THREE.BufferAttribute(facing, 3));
      shape.setAttribute("skin", new THREE.BufferAttribute(skins, 3));
      shape.setAttribute("color", new THREE.BufferAttribute(colours, 3));
      shape.setIndex(new THREE.BufferAttribute(corners > 65535 ? index : Uint16Array.from(index), 1));
      if (/^(block|detail)_/.test(name)) lightUp(shape);
      return [name, shape];
    }),
  );
}
