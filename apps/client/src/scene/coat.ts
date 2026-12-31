// What a dog looks like, all of it from one number: which of the two it is, what colour it came
// out, and where its white bits stop. Two accounts hardly ever get the same dog.

import { type Breed, breedOf } from "@beagle/protocol";
import * as THREE from "three";
import { seeded } from "./kit";

export interface Coat {
  breed: Breed;
  called: string; // the colour, for the wardrobe
  tan: string;
  dark: string;
  ear: string;
  white: string; // wherever it's palest
  under: string; // and the shaded side of that
  nose: string;
  eye: string;
  blaze: number; // how wide the stripe down its face is, or 0
  socks: number; // how far up its legs the white goes
  saddle: number; // how far down its sides the dark goes
  patch: -1 | 0 | 1; // an eye with a dark patch over it
  specks: number; // how freckly the white is
  tip: number; // how much of the tail's end is pale
  flop: -1 | 0 | 1; // a kelpie's ear that never quite stood up
}

type Dye = [called: string, tan: string, dark: string, ear: string, nose: string, eye: string];

const BEAGLES: Dye[] = [
  ["Tricolour", "#d08a4a", "#3a2f2f", "#6b4630", "#2b2429", "#4a2a1a"],
  ["Tricolour", "#c97b3d", "#2f2829", "#8a5530", "#2b2429", "#5a331c"],
  ["Lemon and white", "#efcb8c", "#dfae66", "#d9a458", "#6b4a45", "#5e3a20"],
  ["Red and white", "#cf7437", "#b85c28", "#b5602c", "#3a2a2a", "#4f2c1a"],
  ["Chocolate", "#c08250", "#5a3626", "#6b4029", "#5b372c", "#8a5a24"],
  ["Blue", "#d3a06c", "#5a667b", "#6a7288", "#444a58", "#5b4a3a"],
];
const KELPIES: Dye[] = [
  ["Black and tan", "#c07a3c", "#2c282d", "#2c282d", "#211d22", "#8a4f1e"],
  ["Red", "#b5673a", "#8a4524", "#7a3b1f", "#5b3024", "#c98a2e"],
  ["Red and tan", "#d99a5a", "#8c4623", "#7f3e20", "#5b3024", "#c98a2e"],
  ["Black", "#4a4249", "#2a262c", "#2a262c", "#1f1b20", "#7a4620"],
  ["Blue", "#7d8798", "#566176", "#4b5568", "#3b404c", "#b98238"],
  ["Fawn", "#ecc795", "#d6a56c", "#c08d56", "#6a463a", "#a86c2a"],
];

/** A bit lighter or darker, and a bit warmer or cooler, so no two of a colour match. */
const nudged = (paint: string, warm: number, light: number) => `#${new THREE.Color(paint).offsetHSL(warm, 0, light).getHexString()}`;

export function coatOf(dog: number): Coat {
  const luck = seeded(dog || 1);
  for (let i = 0; i < 3; i++) luck(); // small numbers start off much the same
  const breed = breedOf(dog);
  const dyes = breed === "beagle" ? BEAGLES : KELPIES;
  const [called, tan, dark, ear, nose, eye] = dyes[Math.floor(luck() * dyes.length)]!;
  const [warm, light] = [(luck() - 0.5) * 0.025, (luck() - 0.5) * 0.05];
  const sided = (chance: number): -1 | 0 | 1 => (luck() < chance ? (luck() < 0.5 ? 1 : -1) : 0);
  const pale = breed === "beagle" ? "#f9f1e7" : nudged(tan, warm, 0.05);
  return {
    breed,
    called,
    tan: nudged(tan, warm, light),
    dark: nudged(dark, warm, light * 0.6),
    ear: nudged(ear, warm, light),
    white: pale,
    under: breed === "beagle" ? "#dccdc2" : nudged(tan, warm, -0.03),
    nose,
    eye,
    blaze: breed === "beagle" ? 0.03 + luck() ** 1.5 * 0.09 : 0,
    socks: luck(),
    saddle: luck(),
    patch: sided(breed === "beagle" ? 0.3 : 0),
    specks: breed === "beagle" && luck() < 0.3 ? 0.1 + luck() * 0.12 : 0,
    tip: 0.3 + luck() * 0.35,
    flop: sided(breed === "kelpie" ? 0.3 : 0),
  };
}
