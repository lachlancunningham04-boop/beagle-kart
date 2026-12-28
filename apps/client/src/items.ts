import type { Item } from "@beagle/protocol";

/** What each thing in a snack bag is called, and the little picture of it (32 by 32). */
export const ITEMS: Record<Item, { name: string; art: string }> = {
  zoomies: {
    name: "Zoomies",
    art: `<path d="M19 2 7 18h7l-2 12 13-17h-8z" fill="#ffbf2e" stroke="#27408c" stroke-width="2.4" stroke-linejoin="round"/>`,
  },
  ball: {
    name: "Ball",
    art: `<circle cx="16" cy="16" r="12" fill="#d7f03c" stroke="#27408c" stroke-width="2.4"/><path d="M8 8c5 4 5 12 0 16M24 8c-5 4-5 12 0 16" fill="none" stroke="#fff" stroke-width="2.4"/>`,
  },
  mud: {
    name: "Mud",
    art: `<path d="M5 20c-3-5 3-8 6-7 1-6 9-6 10-1 6-1 9 5 6 9-3 5-19 5-22-1z" fill="#8a5a35" stroke="#27408c" stroke-width="2.4"/><path d="M11 18c1-2 4-2 5-1" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
  },
  cone: {
    name: "Cone",
    art: `<path d="M13.5 4h5l6 21H7.5z" fill="#ff8b2b" stroke="#27408c" stroke-width="2.4" stroke-linejoin="round"/><path d="M11.3 13h9.4l1.5 5H9.8z" fill="#fff"/><path d="M4 26.5h24" stroke="#27408c" stroke-width="4" stroke-linecap="round"/>`,
  },
};
